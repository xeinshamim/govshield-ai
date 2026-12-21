package ebpf

import (
	"bytes"
	"encoding/binary"
	"strings"
	"testing"
)

func TestBinaryRecordABILayoutMatchesCStruct(t *testing.T) {
	if OffsetTimestampNs != 0 ||
		OffsetPID != 8 ||
		OffsetTGID != 12 ||
		OffsetUID != 16 ||
		OffsetEventKind != 20 ||
		OffsetDstPort != 24 ||
		OffsetAddrFamily != 26 ||
		OffsetSyscallFlags != 28 ||
		OffsetDstIPv4 != 32 ||
		OffsetReserved != 36 ||
		OffsetComm != 40 ||
		OffsetPath != 56 ||
		OffsetArgv != 184 ||
		BinaryRecordSize != 312 {
		t.Fatalf("eBPF ABI offset drift detected: comm=%d path=%d argv=%d total=%d",
			OffsetComm, OffsetPath, OffsetArgv, BinaryRecordSize)
	}
}

func TestDecodeRingRecordExecveAndConnect(t *testing.T) {
	buf := make([]byte, BinaryRecordSize)
	binary.LittleEndian.PutUint64(buf[OffsetTimestampNs:OffsetTimestampNs+8], 123456789)
	binary.LittleEndian.PutUint32(buf[OffsetPID:OffsetPID+4], 4242)
	binary.LittleEndian.PutUint32(buf[OffsetTGID:OffsetTGID+4], 4243)
	binary.LittleEndian.PutUint32(buf[OffsetUID:OffsetUID+4], 1001)
	binary.LittleEndian.PutUint32(buf[OffsetEventKind:OffsetEventKind+4], EventKindExecve)
	copy(buf[OffsetComm:OffsetComm+CommLen], []byte("curl\x00"))
	copy(buf[OffsetPath:OffsetPath+PathLen], []byte("/usr/bin/curl\x00"))
	copy(buf[OffsetArgv:OffsetArgv+ArgvLen], []byte("https://198.51.100.10/payload.sh\x00"))

	ev, err := DecodeRingRecord(buf)
	if err != nil {
		t.Fatalf("unexpected decode error: %v", err)
	}
	if ev.TimestampNs != 123456789 ||
		ev.Kind != "process_exec" ||
		ev.PID != 4242 ||
		ev.TGID != 4243 ||
		ev.UID != 1001 ||
		ev.Comm != "curl" ||
		ev.Path != "/usr/bin/curl" ||
		ev.Argv != "https://198.51.100.10/payload.sh" ||
		ev.OccurredAt == "" {
		t.Fatalf("decoded execve mismatch: %+v", ev)
	}

	// Test network_connect event with port 443, AF_INET (2), and network-byte-order IPv4 203.0.113.42
	binary.LittleEndian.PutUint32(buf[OffsetEventKind:OffsetEventKind+4], EventKindConnect)
	binary.LittleEndian.PutUint16(buf[OffsetDstPort:OffsetDstPort+2], 443)
	binary.LittleEndian.PutUint16(buf[OffsetAddrFamily:OffsetAddrFamily+2], 2)
	copy(buf[OffsetDstIPv4:OffsetDstIPv4+4], []byte{203, 0, 113, 42})
	evConn, err := DecodeRingRecord(buf)
	if err != nil {
		t.Fatalf("unexpected connect decode error: %v", err)
	}
	if evConn.Kind != "network_connect" || evConn.DstPort != 443 || evConn.AddrFamily != 2 || evConn.DstIPv4 != "203.0.113.42" {
		t.Fatalf("connect decoded mismatch: %+v", evConn)
	}

	// Test AF_INET with all-zero address yields empty DstIPv4
	copy(buf[OffsetDstIPv4:OffsetDstIPv4+4], []byte{0, 0, 0, 0})
	evZeroIP, err := DecodeRingRecord(buf)
	if err != nil {
		t.Fatalf("unexpected zero-ip connect decode error: %v", err)
	}
	if evZeroIP.DstIPv4 != "" {
		t.Fatalf("expected empty DstIPv4 for 0.0.0.0, got %q", evZeroIP.DstIPv4)
	}

	// Test AF_INET6 (10) does not misinterpret dst_ipv4 bytes
	binary.LittleEndian.PutUint16(buf[OffsetDstPort:OffsetDstPort+2], 8443)
	binary.LittleEndian.PutUint16(buf[OffsetAddrFamily:OffsetAddrFamily+2], 10)
	copy(buf[OffsetDstIPv4:OffsetDstIPv4+4], []byte{203, 0, 113, 42})
	evIPv6, err := DecodeRingRecord(buf)
	if err != nil {
		t.Fatalf("unexpected ipv6 connect decode error: %v", err)
	}
	if evIPv6.Kind != "network_connect" || evIPv6.DstPort != 8443 || evIPv6.AddrFamily != 10 || evIPv6.DstIPv4 != "" {
		t.Fatalf("ipv6 connect decoded mismatch: %+v", evIPv6)
	}
}

func TestDecodeRingRecordFileEvents(t *testing.T) {
	buf := make([]byte, BinaryRecordSize)
	binary.LittleEndian.PutUint64(buf[OffsetTimestampNs:OffsetTimestampNs+8], 987654321)
	binary.LittleEndian.PutUint32(buf[OffsetPID:OffsetPID+4], 701)
	binary.LittleEndian.PutUint32(buf[OffsetTGID:OffsetTGID+4], 701)
	binary.LittleEndian.PutUint32(buf[OffsetUID:OffsetUID+4], 0)
	binary.LittleEndian.PutUint32(buf[OffsetEventKind:OffsetEventKind+4], EventKindUnlinkat)
	binary.LittleEndian.PutUint32(buf[OffsetSyscallFlags:OffsetSyscallFlags+4], 0x200)
	copy(buf[OffsetComm:OffsetComm+CommLen], []byte("rm\x00"))
	copy(buf[OffsetPath:OffsetPath+PathLen], []byte("/var/log/audit.log\x00"))

	evUnlink, err := DecodeRingRecord(buf)
	if err != nil {
		t.Fatalf("unexpected unlinkat decode error: %v", err)
	}
	if evUnlink.Kind != "file_unlink" || evUnlink.Flags != 0x200 || evUnlink.Comm != "rm" || evUnlink.Path != "/var/log/audit.log" {
		t.Fatalf("unlinkat decoded mismatch: %+v", evUnlink)
	}

	binary.LittleEndian.PutUint32(buf[OffsetEventKind:OffsetEventKind+4], EventKindOpenatWrite)
	binary.LittleEndian.PutUint32(buf[OffsetSyscallFlags:OffsetSyscallFlags+4], 577)
	copy(buf[OffsetComm:OffsetComm+CommLen], []byte("vim\x00"))
	copy(buf[OffsetPath:OffsetPath+PathLen], []byte("/etc/ssh/sshd_config\x00"))

	evOpen, err := DecodeRingRecord(buf)
	if err != nil {
		t.Fatalf("unexpected openat decode error: %v", err)
	}
	if evOpen.Kind != "file_write_open" || evOpen.Flags != 577 || evOpen.Comm != "vim" || evOpen.Path != "/etc/ssh/sshd_config" {
		t.Fatalf("openat decoded mismatch: %+v", evOpen)
	}
}

func TestDecodeRingRecordUnterminatedStringsAndOversizedPayload(t *testing.T) {
	buf := make([]byte, BinaryRecordSize+32)
	binary.LittleEndian.PutUint32(buf[OffsetEventKind:OffsetEventKind+4], EventKindExecve)
	// Fill comm and path completely without NUL terminators
	copy(buf[OffsetComm:OffsetComm+CommLen], bytes.Repeat([]byte{'a'}, CommLen))
	copy(buf[OffsetPath:OffsetPath+PathLen], bytes.Repeat([]byte{'p'}, PathLen))
	copy(buf[OffsetArgv:OffsetArgv+ArgvLen], bytes.Repeat([]byte{'x'}, ArgvLen))

	ev, err := DecodeRingRecord(buf)
	if err != nil {
		t.Fatalf("unexpected decode error for unterminated/oversized record: %v", err)
	}
	if ev.Comm != strings.Repeat("a", CommLen) || len(ev.Path) != PathLen || len(ev.Argv) != ArgvLen {
		t.Fatalf("unexpected string bounds: comm=%d path=%d argv=%d", len(ev.Comm), len(ev.Path), len(ev.Argv))
	}
}

func TestDecodeRingRecordRejectsShortPayloadAndUnknownKind(t *testing.T) {
	for _, length := range []int{0, 3, BinaryRecordSize - 1} {
		if _, err := DecodeRingRecord(make([]byte, length)); err == nil {
			t.Fatalf("expected error for short eBPF ring record of length %d", length)
		}
	}

	for _, badKind := range []uint32{0, 99} {
		buf := make([]byte, BinaryRecordSize)
		binary.LittleEndian.PutUint32(buf[OffsetEventKind:OffsetEventKind+4], badKind)
		if _, err := DecodeRingRecord(buf); err == nil {
			t.Fatalf("expected error for unknown eBPF event kind %d", badKind)
		}
	}
}

func TestProbeKernelCapabilitiesDoesNotPanic(t *testing.T) {
	caps := ProbeKernelCapabilities("/nonexistent/govshield_sensor.bpf.o")
	if caps.ActiveMode == "" || caps.Reason == "" {
		t.Fatalf("expected non-empty mode and reason, got: %+v", caps)
	}
}
