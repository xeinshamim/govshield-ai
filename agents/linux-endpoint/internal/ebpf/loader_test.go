package ebpf

import (
	"encoding/binary"
	"testing"
)

func TestDecodeRingRecordExecveAndConnect(t *testing.T) {
	buf := make([]byte, BinaryRecordSize)
	binary.LittleEndian.PutUint64(buf[0:8], 123456789)
	binary.LittleEndian.PutUint32(buf[8:12], 4242)
	binary.LittleEndian.PutUint32(buf[12:16], 4242)
	binary.LittleEndian.PutUint32(buf[16:20], 1001)
	binary.LittleEndian.PutUint32(buf[20:24], EventKindExecve)
	copy(buf[32:48], []byte("curl\x00"))
	copy(buf[48:176], []byte("/usr/bin/curl\x00"))

	ev, err := DecodeRingRecord(buf)
	if err != nil {
		t.Fatalf("unexpected decode error: %v", err)
	}
	if ev.Kind != "process_exec" || ev.PID != 4242 || ev.UID != 1001 || ev.Comm != "curl" || ev.Path != "/usr/bin/curl" {
		t.Fatalf("decoded mismatch: %+v", ev)
	}

	// Test network_connect event with port 443 and AF_INET (2)
	binary.LittleEndian.PutUint32(buf[20:24], EventKindConnect)
	binary.LittleEndian.PutUint16(buf[24:26], 443)
	binary.LittleEndian.PutUint16(buf[26:28], 2)
	evConn, err := DecodeRingRecord(buf)
	if err != nil {
		t.Fatalf("unexpected connect decode error: %v", err)
	}
	if evConn.Kind != "network_connect" || evConn.DstPort != 443 || evConn.AddrFamily != 2 {
		t.Fatalf("connect decoded mismatch: %+v", evConn)
	}
}

func TestDecodeRingRecordRejectsShortPayload(t *testing.T) {
	if _, err := DecodeRingRecord([]byte{1, 2, 3}); err == nil {
		t.Fatal("expected error for short eBPF ring record")
	}
}

func TestProbeKernelCapabilitiesDoesNotPanic(t *testing.T) {
	caps := ProbeKernelCapabilities("/nonexistent/govshield_sensor.bpf.o")
	if caps.ActiveMode == "" || caps.Reason == "" {
		t.Fatalf("expected non-empty mode and reason, got: %+v", caps)
	}
}
