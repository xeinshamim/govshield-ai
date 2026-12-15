package schema

import (
	"errors"
	"fmt"
	"regexp"
	"time"
)

const EventSchemaVersion = "0.1.0"

var (
	uuidRegex    = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)
	agentIDRegex = regexp.MustCompile(`^[a-zA-Z0-9._-]{4,128}$`)
)

var validEventTypes = map[string]bool{
	"process_exec":    true,
	"file_integrity":  true,
	"network_conn":    true,
	"auth_event":      true,
	"agent_heartbeat": true,
}

var validSeverities = map[string]bool{
	"info":     true,
	"low":      true,
	"medium":   true,
	"high":     true,
	"critical": true,
}

type HostInfo struct {
	Hostname string `json:"hostname"`
	OS       string `json:"os"`
	Distro   string `json:"distro,omitempty"`
	Kernel   string `json:"kernel,omitempty"`
	Arch     string `json:"arch"`
	IPv4     string `json:"ip_v4,omitempty"`
}

type EventV0 struct {
	SchemaVersion string         `json:"schema_version"`
	EventID       string         `json:"event_id"`
	TenantID      string         `json:"tenant_id"`
	AgentID       string         `json:"agent_id"`
	Host          HostInfo       `json:"host"`
	EventType     string         `json:"event_type"`
	SeverityHint  string         `json:"severity_hint"`
	OccurredAt    string         `json:"occurred_at"`
	ReceivedAt    string         `json:"received_at,omitempty"`
	Payload       map[string]any `json:"payload"`
}

func (e *EventV0) Validate() error {
	if e.SchemaVersion != EventSchemaVersion {
		return fmt.Errorf("schema_version must equal %s", EventSchemaVersion)
	}
	if !uuidRegex.MatchString(e.EventID) {
		return errors.New("event_id must be a valid UUID")
	}
	if !uuidRegex.MatchString(e.TenantID) {
		return errors.New("tenant_id must be a valid UUID")
	}
	if !agentIDRegex.MatchString(e.AgentID) {
		return errors.New("agent_id must be 4-128 safe characters")
	}
	if len(e.Host.Hostname) == 0 || len(e.Host.Hostname) > 255 {
		return errors.New("host.hostname must be 1-255 characters")
	}
	if e.Host.OS != "linux" && e.Host.OS != "windows" {
		return errors.New("host.os must be linux or windows")
	}
	if e.Host.Arch != "amd64" && e.Host.Arch != "arm64" {
		return errors.New("host.arch must be amd64 or arm64")
	}
	if !validEventTypes[e.EventType] {
		return errors.New("invalid event_type")
	}
	if !validSeverities[e.SeverityHint] {
		return errors.New("invalid severity_hint")
	}
	if _, err := time.Parse(time.RFC3339, e.OccurredAt); err != nil {
		return errors.New("occurred_at must be valid RFC3339 timestamp")
	}
	if e.Payload == nil {
		return errors.New("payload object is required")
	}
	if len(e.Payload) > 64 {
		return errors.New("payload exceeds maximum of 64 keys")
	}
	return nil
}

func (e *EventV0) NATSSubject() string {
	return fmt.Sprintf("govshield.v0.tenants.%s.events.%s", e.TenantID, e.EventType)
}
