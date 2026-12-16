package sysmon

import (
	"bytes"
	"crypto/rand"
	"encoding/xml"
	"errors"
	"fmt"
	"strings"
	"time"
)

const CanonicalSchemaVersion = "0.1.0"

// HostMeta matches packages/contracts/schemas/event-v0.schema.json and services/ingest.
type HostMeta struct {
	Hostname string `json:"hostname"`
	OS       string `json:"os"`
	Distro   string `json:"distro,omitempty"`
	Kernel   string `json:"kernel,omitempty"`
	Arch     string `json:"arch"`
}

// EventV0 matches the authoritative Event Schema v0 (0.1.0) wire contract.
type EventV0 struct {
	SchemaVersion string         `json:"schema_version"`
	EventID       string         `json:"event_id"`
	TenantID      string         `json:"tenant_id"`
	AgentID       string         `json:"agent_id"`
	EventType     string         `json:"event_type"`
	SeverityHint  string         `json:"severity_hint"`
	OccurredAt    string         `json:"occurred_at"`
	Host          HostMeta       `json:"host"`
	Payload       map[string]any `json:"payload"`
}

// WindowsEventRecord represents a parsed Windows Event Log / Sysmon record prior to EventV0 normalization.
type WindowsEventRecord struct {
	Channel    string
	EventID    int
	RecordID   uint64
	Computer   string
	TimeCreated string
	Fields     map[string]string
}

type xmlEventEnvelope struct {
	System struct {
		Channel     string `xml:"Channel"`
		EventID     int    `xml:"EventID"`
		EventRecord uint64 `xml:"EventRecordID"`
		Computer    string `xml:"Computer"`
		TimeCreated struct {
			SystemTime string `xml:"SystemTime,attr"`
		} `xml:"TimeCreated"`
	} `xml:"System"`
	EventData struct {
		Data []struct {
			Name  string `xml:"Name,attr"`
			Value string `xml:",chardata"`
		} `xml:"Data"`
	} `xml:"EventData"`
}

// ParseWindowsEventXML decodes a single <Event> XML element emitted by wevtutil or EvtRender.
func ParseWindowsEventXML(raw []byte) (WindowsEventRecord, error) {
	trimmed := bytes.TrimSpace(raw)
	if len(trimmed) == 0 {
		return WindowsEventRecord{}, errors.New("empty Windows Event XML payload")
	}
	if len(trimmed) > 256*1024 {
		return WindowsEventRecord{}, errors.New("Windows Event XML exceeds 256 KiB limit")
	}

	var env xmlEventEnvelope
	if err := xml.Unmarshal(trimmed, &env); err != nil {
		return WindowsEventRecord{}, fmt.Errorf("decode Windows Event XML: %w", err)
	}
	if env.System.EventID <= 0 {
		return WindowsEventRecord{}, errors.New("missing or invalid System.EventID in XML")
	}

	fields := make(map[string]string, len(env.EventData.Data))
	for _, item := range env.EventData.Data {
		name := sanitizeValue(item.Name, 64)
		if name == "" || len(fields) >= 48 {
			continue
		}
		fields[name] = sanitizeValue(item.Value, 4096)
	}

	return WindowsEventRecord{
		Channel:     sanitizeValue(env.System.Channel, 128),
		EventID:     env.System.EventID,
		RecordID:    env.System.EventRecord,
		Computer:    sanitizeValue(env.System.Computer, 255),
		TimeCreated: sanitizeValue(env.System.TimeCreated.SystemTime, 64),
		Fields:      fields,
	}, nil
}

// NormalizeToEventV0 maps Sysmon, Security Log, System (7045), and PowerShell (4104)
// events into canonical GovShield EventV0 envelopes without altering wire contracts.
func NormalizeToEventV0(
	rec WindowsEventRecord,
	tenantID string,
	agentID string,
	host HostMeta,
) (EventV0, error) {
	if rec.EventID <= 0 {
		return EventV0{}, errors.New("invalid Windows EventID")
	}
	if host.Hostname == "" && rec.Computer != "" {
		host.Hostname = rec.Computer
	}
	if host.Hostname == "" {
		host.Hostname = "windows-endpoint"
	}
	host.OS = "windows"
	if host.Arch != "amd64" && host.Arch != "arm64" {
		host.Arch = "amd64"
	}

	occurredAt := parseTimestampOrNow(rec.TimeCreated)
	eventType, severityHint := classifyWindowsEvent(rec)

	payload := map[string]any{
		"win_event_id":   rec.EventID,
		"source_channel": rec.Channel,
		"telemetry_mode": "windows_evtx_passive",
	}
	if rec.RecordID > 0 {
		payload["event_record_id"] = rec.RecordID
	}

	// Map well-known Sysmon / Security / PowerShell fields onto canonical detection keys
	copyIfPresent(payload, rec.Fields, "Image", "image")
	copyIfPresent(payload, rec.Fields, "CommandLine", "cmdline")
	copyIfPresent(payload, rec.Fields, "ImagePath", "cmdline")
	copyIfPresent(payload, rec.Fields, "ScriptBlockText", "cmdline")
	copyIfPresent(payload, rec.Fields, "ParentImage", "parent_image")
	copyIfPresent(payload, rec.Fields, "User", "user")
	copyIfPresent(payload, rec.Fields, "TargetUserName", "user")
	copyIfPresent(payload, rec.Fields, "SubjectUserName", "actor")
	copyIfPresent(payload, rec.Fields, "TargetFilename", "path")
	copyIfPresent(payload, rec.Fields, "SourceIp", "src_ip")
	copyIfPresent(payload, rec.Fields, "IpAddress", "src_ip")
	copyIfPresent(payload, rec.Fields, "DestinationIp", "dst_ip")
	copyIfPresent(payload, rec.Fields, "DestinationPort", "dst_port")
	copyIfPresent(payload, rec.Fields, "QueryName", "dns_query")
	copyIfPresent(payload, rec.Fields, "ServiceName", "service_name")
	copyIfPresent(payload, rec.Fields, "Hashes", "hashes")

	// Enforce EventV0 <= 64 payload key bound
	if len(payload) > 64 {
		return EventV0{}, errors.New("normalized EventV0 payload exceeds 64 keys")
	}

	return EventV0{
		SchemaVersion: CanonicalSchemaVersion,
		EventID:       newUUIDv4(),
		TenantID:      tenantID,
		AgentID:       agentID,
		EventType:     eventType,
		SeverityHint:  severityHint,
		OccurredAt:    occurredAt,
		Host:          host,
		Payload:       payload,
	}, nil
}

func classifyWindowsEvent(rec WindowsEventRecord) (string, string) {
	switch rec.EventID {
	case 1, 4688: // Sysmon ProcessCreate / Security Process Create
		return "process_exec", "info"
	case 3, 22: // Sysmon NetworkConnect / DNSQuery
		return "network_conn", "info"
	case 11: // Sysmon FileCreate
		return "file_integrity", "medium"
	case 4104: // PowerShell ScriptBlock Logging
		return "process_exec", "medium"
	case 7045: // System Service Installed
		return "process_exec", "high"
	case 4624: // Successful Logon
		return "auth_event", "info"
	case 4625: // Failed Logon
		return "auth_event", "medium"
	default:
		return "agent_heartbeat", "info"
	}
}

func copyIfPresent(dst map[string]any, src map[string]string, srcKey, dstKey string) {
	if _, exists := dst[dstKey]; exists {
		return
	}
	if val, ok := src[srcKey]; ok && strings.TrimSpace(val) != "" {
		dst[dstKey] = sanitizeValue(val, 4096)
	}
}

func parseTimestampOrNow(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed != "" {
		if t, err := time.Parse(time.RFC3339Nano, trimmed); err == nil {
			return t.UTC().Format(time.RFC3339)
		}
		if t, err := time.Parse(time.RFC3339, trimmed); err == nil {
			return t.UTC().Format(time.RFC3339)
		}
	}
	return time.Now().UTC().Format(time.RFC3339)
}

func sanitizeValue(input string, maxLen int) string {
	cleaned := strings.Map(func(r rune) rune {
		if r == 0 || (r < 32 && r != '\t' && r != '\n' && r != '\r') {
			return -1
		}
		return r
	}, input)
	cleaned = strings.TrimSpace(cleaned)
	if len(cleaned) > maxLen {
		return cleaned[:maxLen]
	}
	return cleaned
}

func newUUIDv4() string {
	var b [16]byte
	_, _ = rand.Read(b[:])
	b[6] = (b[6] & 0x0f) | 0x40
	b[8] = (b[8] & 0x3f) | 0x80
	return fmt.Sprintf("%08x-%04x-%04x-%04x-%012x",
		b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}
