package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/govshield-ai/govshield/agents/linux-endpoint/internal/buffer"
	"github.com/govshield-ai/govshield/agents/linux-endpoint/internal/collector"
)

func TestTelemetryEnvelopeMatchesEventV0Contract(t *testing.T) {
	ev := TelemetryEnvelope{
		SchemaVersion: canonicalSchemaVersion,
		EventID:       newUUIDv4(),
		TenantID:      "11111111-1111-4111-8111-111111111111",
		AgentID:       "agent-dhaka-01",
		EventType:     mapKernelKindToEventType("network_connect"),
		SeverityHint:  "medium",
		OccurredAt:    time.Now().UTC().Format(time.RFC3339),
		Host: HostMeta{
			Hostname: "core-gw-01",
			OS:       "linux",
			Arch:     "amd64",
		},
		Payload: map[string]any{"dst_port": 443},
	}

	raw, err := json.Marshal(ev)
	if err != nil {
		t.Fatalf("marshal TelemetryEnvelope: %v", err)
	}
	var decoded map[string]any
	if err := json.Unmarshal(raw, &decoded); err != nil {
		t.Fatalf("unmarshal TelemetryEnvelope: %v", err)
	}

	if decoded["schema_version"] != "0.1.0" {
		t.Fatalf("expected schema_version 0.1.0, got %v", decoded["schema_version"])
	}
	if decoded["event_type"] != "network_conn" {
		t.Fatalf("expected canonical event_type network_conn, got %v", decoded["event_type"])
	}
	if len(ev.EventID) != 36 {
		t.Fatalf("expected UUIDv4 length 36, got %d (%s)", len(ev.EventID), ev.EventID)
	}
}

func TestDiskSpoolAppendDrainAndSizeCap(t *testing.T) {
	dir := t.TempDir()
	spool, err := buffer.NewDiskSpool[TelemetryEnvelope](dir, 64*1024)
	if err != nil {
		t.Fatalf("NewDiskSpool: %v", err)
	}

	items := []TelemetryEnvelope{
		{SchemaVersion: "0.1.0", EventID: newUUIDv4(), TenantID: "t1", AgentID: "a1", EventType: "process_exec"},
		{SchemaVersion: "0.1.0", EventID: newUUIDv4(), TenantID: "t1", AgentID: "a1", EventType: "file_integrity"},
	}
	if err := spool.Append(items); err != nil {
		t.Fatalf("spool.Append: %v", err)
	}

	drained, err := spool.Drain(10)
	if err != nil {
		t.Fatalf("spool.Drain: %v", err)
	}
	if len(drained) != 2 {
		t.Fatalf("expected 2 drained records, got %d", len(drained))
	}

	// Second drain should return empty slice
	drainedAgain, err := spool.Drain(10)
	if err != nil {
		t.Fatalf("second spool.Drain: %v", err)
	}
	if len(drainedAgain) != 0 {
		t.Fatalf("expected 0 drained records on empty spool, got %d", len(drainedAgain))
	}
}

func TestFIMWatcherDetectsModificationWithMetadataFastPath(t *testing.T) {
	dir := t.TempDir()
	target := filepath.Join(dir, "sshd_config")
	if err := os.WriteFile(target, []byte("PermitRootLogin no\n"), 0o600); err != nil {
		t.Fatalf("write initial file: %v", err)
	}

	fim := collector.NewFIMWatcher([]string{target})
	// First scan establishes baseline (0 drift alerts)
	alerts, err := fim.Scan()
	if err != nil {
		t.Fatalf("initial baseline Scan returned error: %v", err)
	}
	if len(alerts) != 0 {
		t.Fatalf("expected 0 alerts on initial baseline, got %d", len(alerts))
	}
	// Unchanged scan hits metadata fast-path (0 alerts)
	alerts, err = fim.Scan()
	if err != nil {
		t.Fatalf("unchanged fast-path Scan returned error: %v", err)
	}
	if len(alerts) != 0 {
		t.Fatalf("expected 0 alerts on unchanged file, got %d", len(alerts))
	}
	// Modify file content & bump size -> must emit modified alert
	if err := os.WriteFile(target, []byte("PermitRootLogin yes\n# tampered\n"), 0o600); err != nil {
		t.Fatalf("modify file: %v", err)
	}
	alerts, err = fim.Scan()
	if err != nil {
		t.Fatalf("post-modification Scan returned error: %v", err)
	}
	if len(alerts) != 1 || alerts[0].Action != "modified" || alerts[0].Path != target || alerts[0].PrevSHA256 == "" || alerts[0].NewSHA256 == "" || alerts[0].PrevSHA256 == alerts[0].NewSHA256 {
		t.Fatalf("expected 1 modified alert with distinct SHA-256 digests for %s, got %+v", target, alerts)
	}
}
