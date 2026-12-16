package sysmon

import "testing"

func TestParseAndNormalizeSysmonProcessCreate(t *testing.T) {
	rawXML := []byte(`<Event xmlns="http://schemas.microsoft.com/win/2004/08/events/event">
  <System>
    <Channel>Microsoft-Windows-Sysmon/Operational</Channel>
    <EventID>1</EventID>
    <EventRecordID>40219</EventRecordID>
    <TimeCreated SystemTime="2026-12-15T10:30:00.123456Z" />
    <Computer>MINISTRY-DC01.gov.bd</Computer>
  </System>
  <EventData>
    <Data Name="Image">C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe</Data>
    <Data Name="CommandLine">powershell.exe -NoP -EncodedCommand SQBFAFgA</Data>
    <Data Name="User">MINISTRY\admin-ops</Data>
  </EventData>
</Event>`)

	rec, err := ParseWindowsEventXML(rawXML)
	if err != nil {
		t.Fatalf("ParseWindowsEventXML failed: %v", err)
	}
	if rec.EventID != 1 || rec.RecordID != 40219 {
		t.Fatalf("unexpected System fields: %+v", rec)
	}

	ev, err := NormalizeToEventV0(
		rec,
		"11111111-1111-4111-8111-111111111111",
		"windows-sysmon-dc01",
		HostMeta{OS: "windows", Arch: "amd64"},
	)
	if err != nil {
		t.Fatalf("NormalizeToEventV0 failed: %v", err)
	}
	if ev.SchemaVersion != "0.1.0" {
		t.Fatalf("unexpected schema_version: %s", ev.SchemaVersion)
	}
	if ev.EventType != "process_exec" || ev.Host.OS != "windows" || ev.Host.Hostname != "MINISTRY-DC01.gov.bd" {
		t.Fatalf("unexpected normalized EventV0: %+v", ev)
	}
	if ev.Payload["cmdline"] != "powershell.exe -NoP -EncodedCommand SQBFAFgA" {
		t.Fatalf("missing cmdline mapping: %+v", ev.Payload)
	}
}

func TestNormalizeClassifiesServiceInstallAndFailedLogon(t *testing.T) {
	svcRec := WindowsEventRecord{
		Channel:  "System",
		EventID:  7045,
		Computer: "FINANCE-SRV02",
		Fields: map[string]string{
			"ServiceName": "EvilUpdater",
			"ImagePath":   `C:\ProgramData\evil.exe`,
		},
	}
	svcEv, err := NormalizeToEventV0(
		svcRec,
		"11111111-1111-4111-8111-111111111111",
		"windows-srv02",
		HostMeta{Arch: "amd64"},
	)
	if err != nil {
		t.Fatalf("NormalizeToEventV0 failed: %v", err)
	}
	if svcEv.EventType != "process_exec" || svcEv.SeverityHint != "high" {
		t.Fatalf("expected process_exec/high for EID 7045, got %s/%s", svcEv.EventType, svcEv.SeverityHint)
	}
	if svcEv.Payload["cmdline"] != `C:\ProgramData\evil.exe` {
		t.Fatalf("expected ImagePath mapped to cmdline, got %+v", svcEv.Payload)
	}

	logonRec := WindowsEventRecord{
		Channel:  "Security",
		EventID:  4625,
		Computer: "FINANCE-SRV02",
		Fields: map[string]string{
			"TargetUserName": "Administrator",
			"IpAddress":      "192.0.2.99",
		},
	}
	logonEv, err := NormalizeToEventV0(
		logonRec,
		"11111111-1111-4111-8111-111111111111",
		"windows-srv02",
		HostMeta{Arch: "amd64"},
	)
	if err != nil {
		t.Fatalf("NormalizeToEventV0 failed: %v", err)
	}
	if logonEv.EventType != "auth_event" || logonEv.SeverityHint != "medium" {
		t.Fatalf("expected auth_event/medium for EID 4625, got %s/%s", logonEv.EventType, logonEv.SeverityHint)
	}
}
