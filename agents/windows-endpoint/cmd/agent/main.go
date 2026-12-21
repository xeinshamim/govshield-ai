package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"os/exec"
	"os/signal"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/govshield-ai/govshield/agents/windows-endpoint/internal/buffer"
	"github.com/govshield-ai/govshield/agents/windows-endpoint/internal/collector"
	"github.com/govshield-ai/govshield/agents/windows-endpoint/internal/sysmon"
	"github.com/govshield-ai/govshield/agents/windows-endpoint/internal/transport"
)

func newHeartbeatUUID() string {
	var b [16]byte
	_, _ = rand.Read(b[:])
	b[6] = (b[6] & 0x0f) | 0x40
	b[8] = (b[8] & 0x3f) | 0x80
	return fmt.Sprintf("%08x-%04x-%04x-%04x-%012x",
		b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}

func defaultWindowsFIMRoots() []string {
	if runtime.GOOS != "windows" {
		return nil
	}
	return []string{
		`C:\Windows\System32\drivers\etc`,
		`C:\inetpub\wwwroot`,
	}
}

type channelTracker struct {
	mu      sync.Mutex
	lastIDs map[string]uint64
}

func newChannelTracker() *channelTracker {
	return &channelTracker{lastIDs: make(map[string]uint64)}
}

func (c *channelTracker) accept(channel string, recordID uint64) bool {
	if recordID == 0 {
		return true
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if prev, ok := c.lastIDs[channel]; ok && recordID <= prev {
		return false
	}
	c.lastIDs[channel] = recordID
	return true
}

// pollWindowsEventChannel executes passive read-only `wevtutil qe` queries on Windows hosts.
func pollWindowsEventChannel(ctx context.Context, channel string, maxEvents int) []sysmon.WindowsEventRecord {
	if runtime.GOOS != "windows" {
		return nil
	}
	queryCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()

	cmd := exec.CommandContext(
		queryCtx,
		"wevtutil.exe",
		"qe",
		channel,
		"/rd:true",
		"/c:"+strconv.Itoa(maxEvents),
		"/f:xml",
	)
	out, err := cmd.Output()
	if err != nil || len(out) == 0 {
		return nil
	}
	return splitAndParseEventXMLBlocks(out)
}

const (
	eventOpenPrefix = "<Event"
	eventCloseTag   = "</Event>"
)

func isXMLTagBoundary(b byte) bool {
	return b == '>' || b == ' ' || b == '\t' || b == '\n' || b == '\r'
}

// findNextEventStart locates the byte offset of the next opening <Event> or <Event ...> tag,
// ignoring wrapper or child tags that merely share the prefix (e.g., <Events>, <EventData>, <EventID>).
func findNextEventStart(data []byte) int {
	offset := 0
	for offset < len(data) {
		idx := bytes.Index(data[offset:], []byte(eventOpenPrefix))
		if idx < 0 {
			return -1
		}
		pos := offset + idx
		after := pos + len(eventOpenPrefix)
		if after < len(data) && isXMLTagBoundary(data[after]) {
			return pos
		}
		offset = after
	}
	return -1
}

func splitAndParseEventXMLBlocks(raw []byte) []sysmon.WindowsEventRecord {
	var records []sysmon.WindowsEventRecord
	remaining := raw
	for len(remaining) > 0 {
		start := findNextEventStart(remaining)
		if start < 0 {
			break
		}
		remaining = remaining[start:]
		end := bytes.Index(remaining, []byte(eventCloseTag))
		if end < 0 {
			break
		}
		// If an unclosed <Event> fragment precedes a subsequent <Event>, resync to the next opening tag.
		if nextStart := findNextEventStart(remaining[len(eventOpenPrefix):end]); nextStart >= 0 {
			remaining = remaining[len(eventOpenPrefix)+nextStart:]
			continue
		}
		block := remaining[:end+len(eventCloseTag)]
		remaining = remaining[end+len(eventCloseTag):]
		if rec, err := sysmon.ParseWindowsEventXML(block); err == nil {
			records = append(records, rec)
		}
	}
	return records
}

func main() {
	hostname, _ := os.Hostname()
	agentID := strings.TrimSpace(os.Getenv("GOVSHIELD_AGENT_ID"))
	if agentID == "" {
		agentID = "windows-agent-local"
	}
	tenantID := strings.TrimSpace(os.Getenv("GOVSHIELD_TENANT_ID"))
	if tenantID == "" {
		tenantID = "00000000-0000-0000-0000-000000000000"
	}
	spoolDir := strings.TrimSpace(os.Getenv("GOVSHIELD_SPOOL_DIR"))
	if spoolDir == "" {
		if runtime.GOOS == "windows" {
			spoolDir = `C:\ProgramData\GovShield\Spool`
		} else {
			spoolDir = "/tmp/govshield-windows-spool"
		}
	}

	var fimRoots []string
	fimRootsEnv := strings.TrimSpace(os.Getenv("GOVSHIELD_FIM_ROOTS"))
	switch {
	case strings.EqualFold(fimRootsEnv, "none"):
	case fimRootsEnv != "":
		for _, r := range strings.Split(fimRootsEnv, ",") {
			if clean := strings.TrimSpace(r); clean != "" {
				fimRoots = append(fimRoots, clean)
			}
		}
	default:
		fimRoots = defaultWindowsFIMRoots()
	}

	channels := []string{
		"Microsoft-Windows-Sysmon/Operational",
		"Security",
		"System",
		"Microsoft-Windows-PowerShell/Operational",
	}
	if customChannels := strings.TrimSpace(os.Getenv("GOVSHIELD_WIN_CHANNELS")); customChannels != "" {
		channels = nil
		for _, ch := range strings.Split(customChannels, ",") {
			if clean := strings.TrimSpace(ch); clean != "" {
				channels = append(channels, clean)
			}
		}
	}

	fim := collector.NewFIMWatcher(fimRoots)
	ring := buffer.NewRing[sysmon.EventV0](4096)
	tracker := newChannelTracker()

	var diskSpool *buffer.DiskSpool[sysmon.EventV0]
	if sp, err := buffer.NewDiskSpool[sysmon.EventV0](spoolDir, 10*1024*1024); err == nil {
		diskSpool = sp
	} else {
		log.Printf("disk spool unavailable (%v); buffering in RAM only", err)
	}

	var mtlsClient *transport.MTLSClient
	if ingestURL := strings.TrimSpace(os.Getenv("GOVSHIELD_INGEST_URL")); ingestURL != "" {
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

	arch := "amd64"
	if runtime.GOARCH == "arm64" {
		arch = "arm64"
	}
	hostMeta := sysmon.HostMeta{
		Hostname: hostname,
		OS:       "windows",
		Distro:   "Windows",
		Arch:     arch,
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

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
				log.Printf("mTLS delivery failed (%d events): %v", len(batch), err)
				if diskSpool != nil {
					if spErr := diskSpool.Append(batch); spErr == nil {
						return
					}
				}
				for _, ev := range batch {
					ring.Push(ev)
				}
			}
			return
		}
		for _, item := range batch {
			raw, _ := json.Marshal(item)
			log.Printf("windows telemetry ready (dry-run local): %s", string(raw))
		}
	}

	collectCycle := func() {
		for _, ch := range channels {
			recs := pollWindowsEventChannel(ctx, ch, 32)
			for _, rec := range recs {
				if !tracker.accept(ch, rec.RecordID) {
					continue
				}
				if ev, err := sysmon.NormalizeToEventV0(rec, tenantID, agentID, hostMeta); err == nil {
					ring.Push(ev)
				}
			}
		}

		if len(fimRoots) > 0 {
			if changes, err := fim.Scan(); err == nil {
				for _, ch := range changes {
					ring.Push(sysmon.EventV0{
						SchemaVersion: sysmon.CanonicalSchemaVersion,
						EventID:       newHeartbeatUUID(),
						TenantID:      tenantID,
						AgentID:       agentID,
						EventType:     "file_integrity",
						SeverityHint:  "high",
						OccurredAt:    ch.DetectedAt,
						Host:          hostMeta,
						Payload: map[string]any{
							"fim_action":     ch.Action,
							"path":           ch.Path,
							"prev_sha256":    ch.PrevSHA256,
							"new_sha256":     ch.NewSHA256,
							"telemetry_mode": "windows_fim_passive",
						},
					})
				}
			}
		}

		ring.Push(sysmon.EventV0{
			SchemaVersion: sysmon.CanonicalSchemaVersion,
			EventID:       newHeartbeatUUID(),
			TenantID:      tenantID,
			AgentID:       agentID,
			EventType:     "agent_heartbeat",
			SeverityHint:  "info",
			OccurredAt:    time.Now().UTC().Format(time.RFC3339),
			Host:          hostMeta,
			Payload: map[string]any{
				"buffer_depth":   ring.Len(),
				"buffer_dropped": ring.Dropped(),
				"telemetry_mode": "windows_evtx_passive",
			},
		})
		flushRing(ctx)
	}

	collectCycle()
	ticker := time.NewTicker(15 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			log.Println("govshield windows-endpoint draining telemetry prior to exit")
			shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			flushRing(shutdownCtx)
			cancel()
			if diskSpool != nil {
				if rem := ring.Drain(4096); len(rem) > 0 {
					_ = diskSpool.Append(rem)
				}
			}
			return
		case <-ticker.C:
			collectCycle()
		}
	}
}
