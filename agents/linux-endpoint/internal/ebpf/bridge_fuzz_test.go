package ebpf

import "testing"

// FuzzParseBridgeNDJSON verifies that arbitrary or truncated NDJSON lines from
// govshield-ebpf-bridge never panic ParseBridgeNDJSON or IsHighValueSecurityPath.
func FuzzParseBridgeNDJSON(f *testing.F) {
	f.Add([]byte(`{"timestamp_ns":1700000000,"pid":421,"tgid":421,"uid":0,"kind":"process_exec","comm":"sh","path":"/bin/sh","argv":"-c id"}`))
	f.Add([]byte(`{"kind":"file_write_open","path":"/etc/passwd"}`))
	f.Add([]byte(`{"kind":""}`))
	f.Add([]byte(`{`))
	f.Add([]byte{})

	f.Fuzz(func(t *testing.T, line []byte) {
		ev, err := ParseBridgeNDJSON(line)
		if err != nil {
			return
		}
		if ev.Kind == "" {
			t.Fatalf("ParseBridgeNDJSON succeeded with empty Kind")
		}
		_ = IsHighValueSecurityPath(ev.Kind, ev.Path)
	})
}
