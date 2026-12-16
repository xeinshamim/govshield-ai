package main

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"os/signal"
	"runtime"
	"strings"
	"syscall"
	"time"

	"github.com/govshield-ai/govshield/agents/linux-endpoint/internal/buffer"
	"github.com/govshield-ai/govshield/agents/linux-endpoint/internal/collector"
	"github.com/govshield-ai/govshield/agents/linux-endpoint/internal/ebpf"
	"github.com/govshield-ai/govshield/agents/linux-endpoint/internal/transport"
)

const canonicalSchemaVersion = "0.1.0"

// HostMeta matches services/ingest/internal/schema.HostMeta (CRIT-03).
type HostMeta struct {
	Hostname string `json:"hostname"`
	OS       string `json:"os"`
	Distro   string `json:"distro,omitempty"`
	Kernel   string `json:"kernel,omitempty"`
	Arch     string `json:"arch"`
}

// TelemetryEnvelope matches services/ingest/internal/schema.EventV0 1:1 (CRIT-03).
type TelemetryEnvelope struct {
	SchemaVersion string         `json:"schema_version"`
	EventID       string         `json:"event_id"`
	TenantID      string         `json:"tenant_id"`
	AgentID       string         `json:"agent_id"`
	EventType     string         `json:"event_type"`
	SeverityHint  string         `json:"severity_hint"`
	OccurredAt    string         `json:"occurred_at"`
	Host          HostMeta       `json:"host"`
	Payload       map[string]any `json:"payload"`
}

func newUUIDv4() string {
	var b [16]byte
	_, _ = rand.Read(b[:])
	b[6] = (b[6] & 0x0f) | 0x40
	b[8] = (b[8] & 0x3f) | 0x80
	return fmt.Sprintf("%08x-%04x-%04x-%04x-%012x",
		b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}

// mapKernelKindToEventType normalizes kernel/userspace event kinds onto the canonical
// EventV0 allowlist: process_exec | file_integrity | network_conn | auth_event | agent_heartbeat.
func mapKernelKindToEventType(kind string) string {
	switch kind {
	case "process_exec":
		return "process_exec"
	case "network_connect", "network_conn":
		return "network_conn"
	case "file_unlink", "file_write_open", "file_integrity":
		return "file_integrity"
	case "auth_event":
		return "auth_event"
	default:
		return "agent_heartbeat"
	}
}

func main() {
	hostname, _ := os.Hostname()
	agentID := os.Getenv("GOVSHIELD_AGENT_ID")
	if agentID == "" {
		agentID = "linux-agent-local"
	}
	tenantID := os.Getenv("GOVSHIELD_TENANT_ID")
	if tenantID == "" {
		tenantID = "00000000-0000-0000-0000-000000000000"
	}
	bpfObjPath := os.Getenv("GOVSHIELD_EBPF_OBJECT")
	if bpfObjPath == "" {
		bpfObjPath = "/app/govshield_sensor.bpf.o"
	}
	bridgeBin := os.Getenv("GOVSHIELD_EBPF_BRIDGE")
	if bridgeBin == "" {
		bridgeBin = "/usr/local/bin/govshield-ebpf-bridge"
	}
	spoolDir := os.Getenv("GOVSHIELD_SPOOL_DIR")
	if spoolDir == "" {
		spoolDir = "/var/lib/govshield-agent/spool"
	}
	fimRootsEnv := strings.TrimSpace(os.Getenv("GOVSHIELD_FIM_ROOTS"))
	var fimRoots []string
	switch {
	case strings.EqualFold(fimRootsEnv, "none"):
		// Explicit operator opt-out for FIM scanning
	case fimRootsEnv != "":
		for _, r := range strings.Split(fimRootsEnv, ",") {
			if clean := strings.TrimSpace(r); clean != "" {
				fimRoots = append(fimRoots, clean)
			}
		}
	case runtime.GOOS == "linux":
		// MED-05: Default critical Linux identity/SSH configuration files for FIM
		fimRoots = []string{
			"/etc/passwd",
			"/etc/group",
			"/etc/ssh/sshd_config",
			"/etc/sudoers",
		}
	}

	sensor := ebpf.NewSensor(bpfObjPath)
	caps := sensor.Status()
	fim := collector.NewFIMWatcher(fimRoots)
	ring := buffer.New[TelemetryEnvelope](4096)

	var diskSpool *buffer.DiskSpool[TelemetryEnvelope]
	if sp, err := buffer.NewDiskSpool[TelemetryEnvelope](spoolDir, 10*1024*1024); err == nil {
		diskSpool = sp
	} else {
		log.Printf("disk spool unavailable (%v); continuing with in-memory ring buffer", err)
	}

	var mtlsClient *transport.MTLSClient
	if ingestURL := os.Getenv("GOVSHIELD_INGEST_URL"); ingestURL != "" {
		client, err := transport.NewMTLSClient(transport.MTLSConfig{
			IngestURL:  ingestURL,
			CertFile:   os.Getenv("GOVSHIELD_MTLS_CERT"),
			KeyFile:    os.Getenv("GOVSHIELD_MTLS_KEY"),
			CAFile:     os.Getenv("GOVSHIELD_MTLS_CA"),
			ServerName: os.Getenv("GOVSHIELD_MTLS_SERVER_NAME"),
		})
		if err != nil {
			log.Printf("mTLS transport disabled (%v); buffering locally", err)
		} else {
			mtlsClient = client
		}
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	hostMeta := HostMeta{
		Hostname: hostname,
		OS:       runtime.GOOS,
		Arch:     runtime.GOARCH,
	}

	// flushRing transmits batches via gzip+mTLS and never silently drops the tail of a failed batch (HIGH-08, MED-05).
	flushRing := func(flushCtx context.Context) {
		if diskSpool != nil {
			if spooled, err := diskSpool.Drain(64); err == nil && len(spooled) > 0 {
				for _, ev := range spooled {
					ring.Push(ev)
				}
			}
		}

		batch := ring.Drain(64)
		if len(batch) == 0 {
			return
		}

		if mtlsClient != nil {
			if err := mtlsClient.SendBatch(flushCtx, batch); err != nil {
				log.Printf("mTLS batch ingest delivery error (re-queuing all %d events): %v", len(batch), err)
				// Re-enqueue ALL undelivered events; spill to disk spool if configured
				if diskSpool != nil {
					if spErr := diskSpool.Append(batch); spErr == nil {
						return
					}
				}
				for _, ev := range batch {
					ring.Push(ev)
				}
				return
			}
			return
		}

		for _, item := range batch {
			raw, _ := json.Marshal(item)
			log.Printf("telemetry event ready: %s", string(raw))
		}
	}

	bridgeCh, bridgeActive := ebpf.StartBridgeStream(ctx, bridgeBin, bpfObjPath)
	if bridgeActive {
		log.Printf("eBPF kernel ring-buffer bridge active (%s)", bpfObjPath)
	} else {
		log.Printf("eBPF kernel stream inactive (%s); running userspace /proc + FIM telemetry", caps.Reason)
	}

	emitCycle := func() {
		if !bridgeActive {
			if procEvents, err := sensor.PollUserspaceProcessDiff(); err == nil {
				for _, pev := range procEvents {
					ring.Push(TelemetryEnvelope{
						SchemaVersion: canonicalSchemaVersion,
						EventID:       newUUIDv4(),
						TenantID:      tenantID,
						AgentID:       agentID,
						EventType:     mapKernelKindToEventType(pev.Kind),
						SeverityHint:  "info",
						OccurredAt:    pev.OccurredAt,
						Host:          hostMeta,
						Payload: map[string]any{
							"pid":            pev.PID,
							"comm":           pev.Comm,
							"path":           pev.Path,
							"telemetry_mode": caps.ActiveMode,
						},
					})
				}
			}
		}

		if len(fimRoots) > 0 {
			if changes, err := fim.Scan(); err == nil {
				for _, ch := range changes {
					ring.Push(TelemetryEnvelope{
						SchemaVersion: canonicalSchemaVersion,
						EventID:       newUUIDv4(),
						TenantID:      tenantID,
						AgentID:       agentID,
						EventType:     "file_integrity",
						SeverityHint:  "high",
						OccurredAt:    ch.DetectedAt,
						Host:          hostMeta,
						Payload: map[string]any{
							"fim_action":  ch.Action,
							"path":        ch.Path,
							"prev_sha256": ch.PrevSHA256,
							"new_sha256":  ch.NewSHA256,
						},
					})
				}
			}
		}

		ring.Push(TelemetryEnvelope{
			SchemaVersion: canonicalSchemaVersion,
			EventID:       newUUIDv4(),
			TenantID:      tenantID,
			AgentID:       agentID,
			EventType:     "agent_heartbeat",
			SeverityHint:  "info",
			OccurredAt:    time.Now().UTC().Format(time.RFC3339),
			Host:          hostMeta,
			Payload: map[string]any{
				"buffer_depth":    ring.Len(),
				"buffer_dropped":  ring.Dropped(),
				"telemetry_mode":  caps.ActiveMode,
				"ebpf_bridge":     bridgeActive,
				"btf_available":   caps.BTFAvailable,
				"bpf_obj_present": caps.BPFObjectExists,
				"ebpf_reason":     caps.Reason,
			},
		})
		flushRing(ctx)
	}

	emitCycle()
	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			log.Println("govshield linux-endpoint agent draining buffered telemetry before shutdown")
			shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 5*time.Second)
			flushRing(shutdownCtx)
			shutdownCancel()
			if diskSpool != nil {
				if rem := ring.Drain(4096); len(rem) > 0 {
					_ = diskSpool.Append(rem)
				}
			}
			return
		case kev, ok := <-bridgeCh:
			if !ok {
				bridgeCh = nil
				bridgeActive = false
				continue
			}
			sev := "info"
			if kev.Kind == "file_unlink" || kev.Kind == "file_write_open" {
				sev = "medium"
			}
			ring.Push(TelemetryEnvelope{
				SchemaVersion: canonicalSchemaVersion,
				EventID:       newUUIDv4(),
				TenantID:      tenantID,
				AgentID:       agentID,
				EventType:     mapKernelKindToEventType(kev.Kind),
				SeverityHint:  sev,
				OccurredAt:    kev.OccurredAt,
				Host:          hostMeta,
				Payload: map[string]any{
					"kernel_event_kind": kev.Kind,
					"pid":               kev.PID,
					"tid":               kev.TGID,
					"uid":               kev.UID,
					"comm":              kev.Comm,
					"path":              kev.Path,
					"argv":              kev.Argv,
					"dst_ipv4":          kev.DstIPv4,
					"dst_port":          kev.DstPort,
					"addr_family":       kev.AddrFamily,
					"flags":             kev.Flags,
					"telemetry_mode":    "ebpf_ringbuf_active",
				},
			})
			if ring.Len() >= 32 {
				flushRing(ctx)
			}
		case <-ticker.C:
			emitCycle()
		}
	}
}
