package stream

import (
	"container/list"
	"sync"
	"time"
)

type dedupEntry struct {
	key       string
	expiresAt time.Time
}

// EventDeduplicator provides strictly bounded O(1) LRU + TTL event_id deduplication per tenant
// before publishing validated telemetry to NATS JetStream subjects.
// Guarantees len(seen) <= maxSize under arbitrary ingestion bursts (HIGH-09).
type EventDeduplicator struct {
	mu      sync.Mutex
	ttl     time.Duration
	maxSize int
	order   *list.List // front = newest, back = oldest
	seen    map[string]*list.Element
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
		order:   list.New(),
		seen:    make(map[string]*list.Element, maxSize),
	}
}

// MarkIfNew returns true if (tenantID, eventID) has not been observed within TTL.
// Runs in O(1) amortized time with bounded memory.
func (d *EventDeduplicator) MarkIfNew(tenantID, eventID string, now time.Time) bool {
	d.mu.Lock()
	defer d.mu.Unlock()

	key := tenantID + ":" + eventID
	if elem, ok := d.seen[key]; ok {
		entry := elem.Value.(*dedupEntry)
		if now.Before(entry.expiresAt) {
			d.order.MoveToFront(elem)
			return false
		}
		// Expired entry: refresh TTL and move to front
		entry.expiresAt = now.Add(d.ttl)
		d.order.MoveToFront(elem)
		return true
	}

	// Opportunistically evict expired tail entries first (bounded work: at most 4 pops)
	for popped := 0; popped < 4; popped++ {
		tail := d.order.Back()
		if tail == nil {
			break
		}
		entry := tail.Value.(*dedupEntry)
		if now.Before(entry.expiresAt) {
			break
		}
		d.order.Remove(tail)
		delete(d.seen, entry.key)
	}

	// Hard LRU bound enforcement: guarantee map never exceeds maxSize
	for len(d.seen) >= d.maxSize {
		tail := d.order.Back()
		if tail == nil {
			break
		}
		entry := tail.Value.(*dedupEntry)
		d.order.Remove(tail)
		delete(d.seen, entry.key)
	}

	elem := d.order.PushFront(&dedupEntry{
		key:       key,
		expiresAt: now.Add(d.ttl),
	})
	d.seen[key] = elem
	return true
}

// Len returns the current number of tracked deduplication keys.
func (d *EventDeduplicator) Len() int {
	d.mu.Lock()
	defer d.mu.Unlock()
	return len(d.seen)
}
