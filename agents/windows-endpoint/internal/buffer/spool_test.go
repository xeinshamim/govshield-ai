package buffer

import "testing"

func TestRingAndDiskSpoolRoundTrip(t *testing.T) {
	ring := NewRing[string](2)
	ring.Push("a")
	ring.Push("b")
	ring.Push("c")

	if ring.Dropped() != 1 {
		t.Fatalf("expected 1 dropped item on capacity wrap, got %d", ring.Dropped())
	}
	items := ring.Drain(4)
	if len(items) != 2 || items[0] != "b" || items[1] != "c" {
		t.Fatalf("unexpected ring drain result: %v", items)
	}

	spoolDir := t.TempDir()
	spool, err := NewDiskSpool[string](spoolDir, 4096)
	if err != nil {
		t.Fatalf("NewDiskSpool failed: %v", err)
	}
	if err := spool.Append([]string{"ev1", "ev2", "ev3"}); err != nil {
		t.Fatalf("Append failed: %v", err)
	}
	batch1, err := spool.Drain(2)
	if err != nil || len(batch1) != 2 || batch1[0] != "ev1" || batch1[1] != "ev2" {
		t.Fatalf("unexpected first spool drain: %v (%v)", batch1, err)
	}
	batch2, err := spool.Drain(2)
	if err != nil || len(batch2) != 1 || batch2[0] != "ev3" {
		t.Fatalf("unexpected second spool drain: %v (%v)", batch2, err)
	}
}
