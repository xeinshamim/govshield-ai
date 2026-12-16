package ebpf

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"os/exec"
	"strings"
	"time"
)

type bridgeRawEvent struct {
	TimestampNs uint64 `json:"timestamp_ns"`
	PID         uint32 `json:"pid"`
	TGID        uint32 `json:"tgid"`
	UID         uint32 `json:"uid"`
	Kind        string `json:"kind"`
	DstPort     uint16 `json:"dst_port"`
	AddrFamily  uint16 `json:"addr_family"`
	Flags       uint32 `json:"flags"`
	DstIPv4     string `json:"dst_ipv4,omitempty"`
	Comm        string `json:"comm"`
	Path        string `json:"path"`
	Argv        string `json:"argv,omitempty"`
}

// ParseBridgeNDJSON parses a single NDJSON line emitted by govshield-ebpf-bridge.
func ParseBridgeNDJSON(line []byte) (TelemetryEvent, error) {
	var raw bridgeRawEvent
	if err := json.Unmarshal(line, &raw); err != nil {
		return TelemetryEvent{}, fmt.Errorf("invalid eBPF bridge NDJSON: %w", err)
	}
	if raw.Kind == "" {
		return TelemetryEvent{}, fmt.Errorf("missing kind in eBPF bridge telemetry line")
	}
	return TelemetryEvent{
		TimestampNs: raw.TimestampNs,
		OccurredAt:  time.Now().UTC().Format(time.RFC3339),
		PID:         raw.PID,
		TGID:        raw.TGID,
		UID:         raw.UID,
		Kind:        raw.Kind,
		DstPort:     raw.DstPort,
		AddrFamily:  raw.AddrFamily,
		Flags:       raw.Flags,
		DstIPv4:     raw.DstIPv4,
		Comm:        raw.Comm,
		Path:        raw.Path,
		Argv:        raw.Argv,
	}, nil
}

// IsHighValueSecurityPath returns true for sensitive system/web paths so openat write noise
// from /tmp or caches does not flood downstream SIEM queues.
func IsHighValueSecurityPath(kind, p string) bool {
	if kind != "file_write_open" {
		return true
	}
	prefixes := []string{
		"/etc/",
		"/var/www/",
		"/usr/local/bin/",
		"/usr/bin/",
		"/root/.ssh/",
		"/home/",
		"/opt/govshield/",
	}
	for _, pref := range prefixes {
		if strings.HasPrefix(p, pref) {
			return true
		}
	}
	return false
}

// StartBridgeStream spawns govshield-ebpf-bridge under a supervised restart loop (HIGH-08)
// whenever the binary and BTF capability exist, forwarding kernel ring-buffer events onto outCh.
func StartBridgeStream(
	ctx context.Context,
	bridgeBinaryPath string,
	bpfObjectPath string,
) (<-chan TelemetryEvent, bool) {
	if bridgeBinaryPath == "" {
		bridgeBinaryPath = "/usr/local/bin/govshield-ebpf-bridge"
	}
	if _, err := os.Stat(bridgeBinaryPath); err != nil {
		return nil, false
	}
	caps := ProbeKernelCapabilities(bpfObjectPath)
	if caps.ActiveMode != "ebpf_ringbuf_ready" {
		return nil, false
	}

	outCh := make(chan TelemetryEvent, 512)
	go func() {
		defer close(outCh)
		backoff := 1 * time.Second
		const maxBackoff = 30 * time.Second

		for {
			if ctx.Err() != nil {
				return
			}
			started := time.Now()
			cmd := exec.CommandContext(ctx, bridgeBinaryPath, bpfObjectPath)
			stdout, err := cmd.StdoutPipe()
			if err != nil {
				log.Printf("eBPF bridge stdout pipe error: %v", err)
			} else if err := cmd.Start(); err != nil {
				log.Printf("eBPF bridge start error: %v", err)
			} else {
				scanner := bufio.NewScanner(stdout)
				scanner.Buffer(make([]byte, 0, 16*1024), 64*1024)
				for scanner.Scan() {
					ev, parseErr := ParseBridgeNDJSON(scanner.Bytes())
					if parseErr != nil {
						continue
					}
					if !IsHighValueSecurityPath(ev.Kind, ev.Path) {
						continue
					}
					select {
					case outCh <- ev:
					default:
						// Non-blocking backpressure: drop newest frame rather than stalling kernel poll
					}
				}
				waitErr := cmd.Wait()
				if ctx.Err() != nil {
					return
				}
				log.Printf("eBPF bridge exited unexpectedly (%v); restarting in %s", waitErr, backoff)
				if time.Since(started) > 60*time.Second {
					backoff = 1 * time.Second
				}
			}

			select {
			case <-ctx.Done():
				return
			case <-time.After(backoff):
			}
			backoff *= 2
			if backoff > maxBackoff {
				backoff = maxBackoff
			}
		}
	}()

	return outCh, true
}
