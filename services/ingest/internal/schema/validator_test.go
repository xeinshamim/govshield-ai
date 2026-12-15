package schema

import "testing"

func TestEventV0ValidationAndSubject(t *testing.T) {
	ev := EventV0{
		SchemaVersion: EventSchemaVersion,
		EventID:       "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
		TenantID:      "11111111-1111-4111-8111-111111111111",
		AgentID:       "bd-gov-node-01",
		Host: HostInfo{
			Hostname: "portal-01.gov.bd",
			OS:       "linux",
			Arch:     "amd64",
		},
		EventType:    "file_integrity",
		SeverityHint: "high",
		OccurredAt:   "2026-12-12T10:00:00Z",
		Payload:      map[string]any{"path": "/var/www/index.php"},
	}

	if err := ev.Validate(); err != nil {
		t.Fatalf("expected valid event, got error: %v", err)
	}

	want := "govshield.v0.tenants.11111111-1111-4111-8111-111111111111.events.file_integrity"
	if got := ev.NATSSubject(); got != want {
		t.Fatalf("NATSSubject() = %q, want %q", got, want)
	}

	ev.SchemaVersion = "9.9.9"
	if err := ev.Validate(); err == nil {
		t.Fatalf("expected error for invalid schema_version")
	}
}
