package buffer

import "sync"

// RingBuffer provides bounded, thread-safe store-and-forward buffering so
// endpoint agents never exceed RAM budgets during network disconnects.
type RingBuffer[T any] struct {
	mu       sync.Mutex
	items    []T
	head     int
	count    int
	dropped  uint64
	capacity int
}

func New[T any](capacity int) *RingBuffer[T] {
	if capacity < 1 {
		capacity = 1
	}
	return &RingBuffer[T]{
		items:    make([]T, capacity),
		capacity: capacity,
	}
}

func (r *RingBuffer[T]) Push(item T) {
	r.mu.Lock()
	defer r.mu.Unlock()

	if r.count == r.capacity {
		// Overwrite oldest item to keep memory strictly bounded
		r.items[r.head] = item
		r.head = (r.head + 1) % r.capacity
		r.dropped++
		return
	}

	tail := (r.head + r.count) % r.capacity
	r.items[tail] = item
	r.count++
}

func (r *RingBuffer[T]) Drain(max int) []T {
	r.mu.Lock()
	defer r.mu.Unlock()

	if r.count == 0 || max <= 0 {
		return nil
	}
	if max > r.count {
		max = r.count
	}

	out := make([]T, 0, max)
	var zero T
	for i := 0; i < max; i++ {
		out = append(out, r.items[r.head])
		r.items[r.head] = zero
		r.head = (r.head + 1) % r.capacity
		r.count--
	}
	return out
}

func (r *RingBuffer[T]) Len() int {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.count
}

func (r *RingBuffer[T]) Dropped() uint64 {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.dropped
}
