package main

import (
	"context"
	"encoding/json"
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

type TelemetryEnvelope struct {
	SchemaVersion string         `json:"schema_version"`
	TenantID      string         `json:"tenant_id"`
	AgentID       string         `json:"agent_id"`
	EventType     string         `json:"event_type"`
	SeverityHint  string         `json:"severity_hint"`
	OccurredAt    string         `json:"occurred_at"`
	Host          map[string]any `json:"host"`
	Payload       map[string]any `json:"payload"`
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
	fimRootsEnv := os.Getenv("GOVSHIELD_FIM_ROOTS")
	var fimRoots []string
	if strings.TrimSpace(fimRootsEnv) != "" {
		for _, r := range strings.Split(fimRootsEnv, ",") {
			if clean := strings.TrimSpace(r); clean != "" {
				fimRoots = append(fimRoots, clean)
			}
		}
	}

	sensor := ebpf.NewSensor(bpfObjPath)
	caps := sensor.Status()
	fim := collector.NewFIMWatcher(fimRoots)
	ring := buffer.New[TelemetryEnvelope](4096)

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

	hostMeta := map[string]any{
		"hostname": hostname,
		"os":       runtime.GOOS,
		"arch":     runtime.GOARCH,
	}

	flushRing := func() {
		batch := ring.Drain(32)
		for _, item := range batch {
			if mtlsClient != nil {
				if err := mtlsClient.SendEvent(ctx, item); err != nil {
					log.Printf("mTLS ingest delivery error (re-buffering): %v", err)
					ring.Push(item)
					return
				}
			} else {
				raw, _ := json.Marshal(item)
				log.Printf("telemetry event ready: %s", string(raw))
			}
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
						SchemaVersion: "0.2.0",
						TenantID:      tenantID,
						AgentID:       agentID,
						EventType:     pev.Kind,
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
						SchemaVersion: "0.2.0",
						TenantID:      tenantID,
						AgentID:       agentID,
						EventType:     "fim_file_" + ch.Action,
						SeverityHint:  "high",
						OccurredAt:    ch.DetectedAt,
						Host:          hostMeta,
						Payload: map[string]any{
							"path":        ch.Path,
							"prev_sha256": ch.PrevSHA256,
							"new_sha256":  ch.NewSHA256,
						},
					})
				}
			}
		}

		ring.Push(TelemetryEnvelope{
			SchemaVersion: "0.2.0",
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
		flushRing()
	}

	emitCycle()
	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			log.Println("govshield linux-endpoint agent shutting down cleanly")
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
				SchemaVersion: "0.2.0",
				TenantID:      tenantID,
				AgentID:       agentID,
				EventType:     kev.Kind,
				SeverityHint:  sev,
				OccurredAt:    kev.OccurredAt,
				Host:          hostMeta,
				Payload: map[string]any{
					"pid":            kev.PID,
					"uid":            kev.UID,
					"comm":           kev.Comm,
					"path":           kev.Path,
					"dst_port":       kev.DstPort,
					"addr_family":    kev.AddrFamily,
					"flags":          kev.Flags,
					"telemetry_mode": "ebpf_ringbuf_active",
				},
			})
			if ring.Len() >= 16 {
				flushRing()
			}
		case <-ticker.C:
			emitCycle()
		}
	}
}
