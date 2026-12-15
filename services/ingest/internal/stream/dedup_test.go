package stream

import (
	"testing"
	"time"
)

func TestEventDeduplicatorTenantScopedTTL(t *testing.T) {
	dedup := NewEventDeduplicator(5*time.Minute, 1000)
	now := time.Date(2026, 12, 12, 10, 0, 0, 0, time.UTC)

	if !dedup.MarkIfNew("tenant-a", "evt-1", now) {
		t.Fatalf("first observation should be accepted")
	}
	if dedup.MarkIfNew("tenant-a", "evt-1", now.Add(30*time.Second)) {
		t.Fatalf("duplicate within TTL should be rejected")
	}
	// Same event_id in different tenant must remain isolated
	if !dedup.MarkIfNew("tenant-b", "evt-1", now.Add(30*time.Second)) {
		t.Fatalf("different tenant must not collide")
	}
	// After TTL expiry, same event_id can be accepted again
	if !dedup.MarkIfNew("tenant-a", "evt-1", now.Add(6*time.Minute)) {
		t.Fatalf("event after TTL expiry should be accepted")
	}
}
