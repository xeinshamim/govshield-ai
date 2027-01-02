package sysmon

import "testing"

// FuzzParseAndNormalizeWindowsEventXML ensures malformed, truncated, or oversized
// Windows Event XML payloads never panic and always obey the EventV0 <= 64 payload
// key invariant when normalized.
func FuzzParseAndNormalizeWindowsEventXML(f *testing.F) {
	f.Add([]byte(`<Event><System><Channel>Microsoft-Windows-Sysmon/Operational</Channel><EventID>1</EventID><EventRecordID>101</EventRecordID><Computer>DC-01</Computer><TimeCreated SystemTime="2026-12-28T00:00:00Z"/></System><EventData><Data Name="Image">C:\Windows\System32\cmd.exe</Data><Data Name="CommandLine">cmd.exe /c whoami</Data></EventData></Event>`))
	f.Add([]byte(`<Event><System><EventID>7045</EventID></System></Event>`))
	f.Add([]byte(`<Event><System><EventID>0</EventID></System></Event>`))
	f.Add([]byte(`<>invalid xml`))
	f.Add([]byte{})

	f.Fuzz(func(t *testing.T, raw []byte) {
		rec, err := ParseWindowsEventXML(raw)
		if err != nil {
			return
		}
		if rec.EventID <= 0 {
			t.Fatalf("ParseWindowsEventXML accepted non-positive EventID: %d", rec.EventID)
		}
		ev, normErr := NormalizeToEventV0(
			rec,
			"11111111-1111-4111-8111-111111111111",
			"win-agent-fuzz",
			HostMeta{Hostname: "win-fuzz", OS: "windows", Arch: "amd64"},
		)
		if normErr != nil {
			return
		}
		if len(ev.Payload) > 64 {
			t.Fatalf("NormalizeToEventV0 exceeded 64 payload keys: %d", len(ev.Payload))
		}
		if ev.SchemaVersion != CanonicalSchemaVersion {
			t.Fatalf("unexpected schema version: %q", ev.SchemaVersion)
		}
	})
}
