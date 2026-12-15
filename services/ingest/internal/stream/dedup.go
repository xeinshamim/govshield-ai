package stream

import (
	"sync"
	"time"
)

// EventDeduplicator provides bounded, TTL-based event_id deduplication per tenant
// before publishing validated telemetry to NATS JetStream subjects.
type EventDeduplicator struct {
	mu      sync.Mutex
	ttl     time.Duration
	maxSize int
	seen    map[string]time.Time
}

func NewEventDeduplicator(ttl time.Duration, maxSize int) *EventDeduplicator {
	if ttl <= 0 {
		ttl = 10 * time.Minute
	}
	if maxSize < 100 {
		maxSize = 100
	}
	return &EventDeduplicator{
		ttl:     ttl,
		maxSize: maxSize,
		seen:    make(map[string]time.Time, maxSize),
	}
}

// MarkIfNew returns true if (tenantID, eventID) has not been observed within TTL.
func (d *EventDeduplicator) MarkIfNew(tenantID, eventID string, now time.Time) bool {
	d.mu.Lock()
	defer d.mu.Unlock()

	key := tenantID + ":" + eventID
	if exp, ok := d.seen[key]; ok && now.Before(exp) {
		return false
	}

	if len(d.seen) >= d.maxSize {
		for k, exp := range d.seen {
			if !now.Before(exp) {
				delete(d.seen, k)
			}
		}
	}

	d.seen[key] = now.Add(d.ttl)
	return true
}
