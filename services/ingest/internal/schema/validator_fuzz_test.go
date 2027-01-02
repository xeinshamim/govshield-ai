package schema

import (
	"encoding/json"
	"strings"
	"testing"
)

// FuzzEventV0UnmarshalAndValidate ensures arbitrary untrusted JSON telemetry
// never panics during unmarshaling or validation, and that any accepted EventV0
// produces a wildcard-free, traversal-free NATS subject.
func FuzzEventV0UnmarshalAndValidate(f *testing.F) {
	f.Add([]byte(`{"schema_version":"0.1.0","event_id":"11111111-1111-4111-8111-111111111111","tenant_id":"22222222-2222-4222-8222-222222222222","agent_id":"agent-01","host":{"hostname":"web-01","os":"linux","arch":"amd64"},"event_type":"process_exec","severity_hint":"high","occurred_at":"2026-12-28T00:00:00Z","payload":{"cmdline":"id"}}`))
	f.Add([]byte(`{}`))
	f.Add([]byte(`{"schema_version":"0.1.0","tenant_id":"*.*.>","event_type":"process_exec"}`))
	f.Add([]byte(`not-json`))
	f.Add([]byte(`{"payload":null}`))

	f.Fuzz(func(t *testing.T, data []byte) {
		var ev EventV0
		if err := json.Unmarshal(data, &ev); err != nil {
			return
		}
		if err := ev.Validate(); err != nil {
			return
		}
		subj := ev.NATSSubject()
		if strings.ContainsAny(subj, "*> \t\r\n") {
			t.Fatalf("validated EventV0 produced unsafe NATS subject: %q", subj)
		}
		if len(ev.Payload) > 64 {
			t.Fatalf("validated EventV0 exceeded max payload keys: %d", len(ev.Payload))
		}
	})
}
