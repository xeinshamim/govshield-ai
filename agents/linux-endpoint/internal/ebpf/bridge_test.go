package ebpf

import "testing"

func TestParseBridgeNDJSONValidLine(t *testing.T) {
	line := []byte(`{"timestamp_ns":99123,"pid":700,"tgid":700,"uid":0,"kind":"file_write_open","dst_port":0,"addr_family":0,"flags":577,"comm":"nano","path":"/etc/sudoers"}`)
	ev, err := ParseBridgeNDJSON(line)
	if err != nil {
		t.Fatalf("expected valid NDJSON parse, got error: %v", err)
	}
	if ev.Kind != "file_write_open" || ev.PID != 700 || ev.Flags != 577 || ev.Path != "/etc/sudoers" {
		t.Fatalf("unexpected decoded bridge event: %+v", ev)
	}
}

func TestIsHighValueSecurityPathFilter(t *testing.T) {
	if !IsHighValueSecurityPath("file_write_open", "/etc/passwd") {
		t.Fatal("expected /etc/passwd write to pass filter")
	}
	if IsHighValueSecurityPath("file_write_open", "/tmp/cache-123.tmp") {
		t.Fatal("expected /tmp cache write to be filtered out")
	}
	if !IsHighValueSecurityPath("process_exec", "/tmp/dropper") {
		t.Fatal("expected all process_exec events to pass regardless of directory")
	}
}
