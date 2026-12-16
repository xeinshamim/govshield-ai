package ebpf

import (
	"bytes"
	"encoding/binary"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"time"
)

const (
	EventKindExecve      uint32 = 1
	EventKindConnect     uint32 = 2
	EventKindUnlinkat    uint32 = 3
	EventKindOpenatWrite uint32 = 4

	CommLen = 16
	PathLen = 128
	ArgvLen = 128

	// BinaryRecordSize matches struct govshield_ebpf_event in bpf/govshield_sensor.bpf.c:
	// 8 + 4 + 4 + 4 + 4 + 2 + 2 + 4 + 4 + 4 + 16 + 128 + 128 = 312 bytes
	BinaryRecordSize = 312
)

type KernelCapabilities struct {
	OS              string `json:"os"`
	Arch            string `json:"arch"`
	BTFAvailable    bool   `json:"btf_available"`
	BPFObjectExists bool   `json:"bpf_object_exists"`
	HasPrivileges   bool   `json:"has_privileges"`
	ActiveMode      string `json:"active_mode"` // ebpf_ringbuf_ready | userspace_procfs_fallback
	Reason          string `json:"reason"`
}

type TelemetryEvent struct {
	TimestampNs uint64 `json:"timestamp_ns"`
	OccurredAt  string `json:"occurred_at"`
	PID         uint32 `json:"pid"`
	TGID        uint32 `json:"tgid"`
	UID         uint32 `json:"uid"`
	Kind        string `json:"kind"` // process_exec | network_connect | file_unlink | file_write_open
	DstPort     uint16 `json:"dst_port,omitempty"`
	AddrFamily  uint16 `json:"addr_family,omitempty"`
	Flags       uint32 `json:"flags,omitempty"`
	DstIPv4     string `json:"dst_ipv4,omitempty"`
	Comm        string `json:"comm"`
	Path        string `json:"path,omitempty"`
	Argv        string `json:"argv,omitempty"`
}

// DecodeRingRecord decodes a little-endian C struct govshield_ebpf_event from BPF_MAP_TYPE_RINGBUF.
func DecodeRingRecord(raw []byte) (TelemetryEvent, error) {
	if len(raw) < BinaryRecordSize {
		return TelemetryEvent{}, fmt.Errorf("short eBPF ringbuf record: got %d bytes, want %d", len(raw), BinaryRecordSize)
	}

	tsNs := binary.LittleEndian.Uint64(raw[0:8])
	pid := binary.LittleEndian.Uint32(raw[8:12])
	tgid := binary.LittleEndian.Uint32(raw[12:16])
	uid := binary.LittleEndian.Uint32(raw[16:20])
	kindCode := binary.LittleEndian.Uint32(raw[20:24])
	dstPort := binary.LittleEndian.Uint16(raw[24:26])
	addrFamily := binary.LittleEndian.Uint16(raw[26:28])
	syscallFlags := binary.LittleEndian.Uint32(raw[28:32])
	dstIPv4 := ""
	if addrFamily == 2 && (raw[32]|raw[33]|raw[34]|raw[35]) != 0 {
		dstIPv4 = fmt.Sprintf("%d.%d.%d.%d", raw[32], raw[33], raw[34], raw[35])
	}
	// bytes 36..40 are reserved padding
	comm := trimCString(raw[40 : 40+CommLen])
	path := trimCString(raw[40+CommLen : 40+CommLen+PathLen])
	argv := trimCString(raw[40+CommLen+PathLen : 40+CommLen+PathLen+ArgvLen])

	var kind string
	switch kindCode {
	case EventKindExecve:
		kind = "process_exec"
	case EventKindConnect:
		kind = "network_connect"
	case EventKindUnlinkat:
		kind = "file_unlink"
	case EventKindOpenatWrite:
		kind = "file_write_open"
	default:
		return TelemetryEvent{}, fmt.Errorf("unknown eBPF event kind: %d", kindCode)
	}

	return TelemetryEvent{
		TimestampNs: tsNs,
		OccurredAt:  time.Now().UTC().Format(time.RFC3339),
		PID:         pid,
		TGID:        tgid,
		UID:         uid,
		Kind:        kind,
		DstPort:     dstPort,
		AddrFamily:  addrFamily,
		Flags:       syscallFlags,
		DstIPv4:     dstIPv4,
		Comm:        comm,
		Path:        path,
		Argv:        argv,
	}, nil
}

func trimCString(b []byte) string {
	if idx := bytes.IndexByte(b, 0); idx >= 0 {
		b = b[:idx]
	}
	return strings.TrimSpace(string(b))
}

// ProbeKernelCapabilities evaluates whether this host supports Linux CO-RE eBPF attachment.
func ProbeKernelCapabilities(bpfObjectPath string) KernelCapabilities {
	caps := KernelCapabilities{
		OS:         runtime.GOOS,
		Arch:       runtime.GOARCH,
		ActiveMode: "userspace_procfs_fallback",
	}

	if runtime.GOOS != "linux" {
		caps.Reason = fmt.Sprintf("host OS %s does not expose Linux eBPF tracepoints", runtime.GOOS)
		return caps
	}

	if _, err := os.Stat("/sys/kernel/btf/vmlinux"); err == nil {
		caps.BTFAvailable = true
	}

	if bpfObjectPath != "" {
		if info, err := os.Stat(bpfObjectPath); err == nil && !info.IsDir() && info.Size() > 0 {
			caps.BPFObjectExists = true
		}
	}

	caps.HasPrivileges = os.Geteuid() == 0 || hasLinuxCapBPF()

	if !caps.BTFAvailable {
		caps.Reason = "kernel BTF (/sys/kernel/btf/vmlinux) unavailable; using userspace /proc + FIM"
		return caps
	}
	if !caps.HasPrivileges {
		caps.Reason = "CAP_BPF / root privileges absent; running unprivileged userspace /proc + FIM fallback"
		return caps
	}
	if !caps.BPFObjectExists {
		caps.Reason = "compiled eBPF ELF object missing; compile bpf/govshield_sensor.bpf.c via clang"
		return caps
	}

	caps.ActiveMode = "ebpf_ringbuf_ready"
	caps.Reason = "Linux BTF + CAP_BPF + CO-RE eBPF object verified"
	return caps
}

func hasLinuxCapBPF() bool {
	data, err := os.ReadFile("/proc/self/status")
	if err != nil {
		return false
	}
	for _, line := range strings.Split(string(data), "\n") {
		if strings.HasPrefix(line, "CapEff:") {
			hexMask := strings.TrimSpace(strings.TrimPrefix(line, "CapEff:"))
			mask, parseErr := strconv.ParseUint(hexMask, 16, 64)
			if parseErr != nil {
				return false
			}
			const capSysAdmin = uint64(1) << 21
			const capBPF = uint64(1) << 39
			return (mask&capSysAdmin) != 0 || (mask&capBPF) != 0
		}
	}
	return false
}

// Sensor provides a unified process & kernel-telemetry collector backed by Linux eBPF when capable,
// with safe deterministic /proc process-diff fallback in unprivileged containers.
type Sensor struct {
	caps      KernelCapabilities
	seenPIDs  map[uint32]string
	procRoot  string
	bpfObjDir string
}

func NewSensor(bpfObjectPath string) *Sensor {
	return &Sensor{
		caps:      ProbeKernelCapabilities(bpfObjectPath),
		seenPIDs:  make(map[uint32]string),
		procRoot:  "/proc",
		bpfObjDir: filepath.Dir(bpfObjectPath),
	}
}

func (s *Sensor) Status() KernelCapabilities {
	return s.caps
}

// PollUserspaceProcessDiff inspects /proc/<pid>/comm cleanly to surface new Linux process spawns
// when running without CAP_BPF (e.g., restricted container runtimes).
func (s *Sensor) PollUserspaceProcessDiff() ([]TelemetryEvent, error) {
	if runtime.GOOS != "linux" {
		return nil, nil
	}

	entries, err := os.ReadDir(s.procRoot)
	if err != nil {
		if errors.Is(err, os.ErrPermission) || errors.Is(err, os.ErrNotExist) {
			return nil, nil
		}
		return nil, err
	}

	now := time.Now().UTC().Format(time.RFC3339)
	nowNs := uint64(time.Now().UnixNano())
	current := make(map[uint32]string)
	events := make([]TelemetryEvent, 0)

	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		pidVal, parseErr := strconv.ParseUint(entry.Name(), 10, 32)
		if parseErr != nil {
			continue
		}
		pid := uint32(pidVal)
		commBytes, readErr := os.ReadFile(filepath.Join(s.procRoot, entry.Name(), "comm"))
		if readErr != nil {
			continue
		}
		comm := strings.TrimSpace(string(commBytes))
		current[pid] = comm

		if len(s.seenPIDs) > 0 {
			if _, existed := s.seenPIDs[pid]; !existed {
				exePath, _ := os.Readlink(filepath.Join(s.procRoot, entry.Name(), "exe"))
				events = append(events, TelemetryEvent{
					TimestampNs: nowNs,
					OccurredAt:  now,
					PID:         pid,
					TGID:        pid,
					Kind:        "process_exec",
					Comm:        comm,
					Path:        exePath,
				})
			}
		}
	}

	s.seenPIDs = current
	sort.Slice(events, func(i, j int) bool { return events[i].PID < events[j].PID })
	if len(events) > 64 {
		events = events[:64]
	}
	return events, nil
}
