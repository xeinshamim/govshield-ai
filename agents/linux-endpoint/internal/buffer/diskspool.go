package buffer

import (
	"bufio"
	"encoding/json"
	"os"
	"path/filepath"
	"sync"
)

// DiskSpool provides a bounded, crash-resilient NDJSON spool file so telemetry events
// survive ingest outages and agent restarts without exhausting endpoint disk (HIGH-08).
type DiskSpool[T any] struct {
	mu       sync.Mutex
	path     string
	maxBytes int64
}

func NewDiskSpool[T any](dir string, maxBytes int64) (*DiskSpool[T], error) {
	if maxBytes <= 0 {
		maxBytes = 10 * 1024 * 1024 // 10 MiB default cap
	}
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return nil, err
	}
	return &DiskSpool[T]{
		path:     filepath.Join(dir, "telemetry-spool.ndjson"),
		maxBytes: maxBytes,
	}, nil
}

// Append writes failed events to disk if the spool file is under maxBytes.
func (s *DiskSpool[T]) Append(items []T) error {
	if len(items) == 0 {
		return nil
	}
	s.mu.Lock()
	defer s.mu.Unlock()

	var currentSize int64
	if info, err := os.Stat(s.path); err == nil {
		currentSize = info.Size()
	}
	if currentSize >= s.maxBytes {
		return nil
	}

	f, err := os.OpenFile(s.path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	defer f.Close()

	for _, item := range items {
		raw, err := json.Marshal(item)
		if err != nil {
			continue
		}
		if currentSize+int64(len(raw)+1) > s.maxBytes {
			break
		}
		if _, err := f.Write(append(raw, '\n')); err != nil {
			return err
		}
		currentSize += int64(len(raw) + 1)
	}
	return nil
}

// Drain reads up to limit items from the head of the spool and rewrites the remainder atomically.
func (s *DiskSpool[T]) Drain(limit int) ([]T, error) {
	if limit <= 0 {
		limit = 64
	}
	s.mu.Lock()
	defer s.mu.Unlock()

	f, err := os.Open(s.path)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, nil
		}
		return nil, err
	}

	out := make([]T, 0, limit)
	remaining := make([][]byte, 0)
	scanner := bufio.NewScanner(f)
	scanner.Buffer(make([]byte, 0, 16*1024), 256*1024)
	for scanner.Scan() {
		line := append([]byte(nil), scanner.Bytes()...)
		if len(line) == 0 {
			continue
		}
		if len(out) < limit {
			var item T
			if err := json.Unmarshal(line, &item); err == nil {
				out = append(out, item)
				continue
			}
		} else {
			remaining = append(remaining, line)
		}
	}
	_ = f.Close()

	if len(out) == 0 {
		return nil, nil
	}

	if len(remaining) == 0 {
		_ = os.Remove(s.path)
		return out, nil
	}

	tmpPath := s.path + ".tmp"
	tf, err := os.OpenFile(tmpPath, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o600)
	if err != nil {
		return out, err
	}
	for _, line := range remaining {
		_, _ = tf.Write(append(line, '\n'))
	}
	_ = tf.Close()
	_ = os.Rename(tmpPath, s.path)
	return out, nil
}
