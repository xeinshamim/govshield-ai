package buffer

import "testing"

func TestRingBufferBoundedFIFO(t *testing.T) {
	rb := New[string](3)
	rb.Push("e1")
	rb.Push("e2")
	rb.Push("e3")
	rb.Push("e4") // evicts e1

	if rb.Len() != 3 {
		t.Fatalf("Len() = %d, want 3", rb.Len())
	}
	if rb.Dropped() != 1 {
		t.Fatalf("Dropped() = %d, want 1", rb.Dropped())
	}

	got := rb.Drain(2)
	if len(got) != 2 || got[0] != "e2" || got[1] != "e3" {
		t.Fatalf("Drain(2) = %v, want [e2 e3]", got)
	}

	rest := rb.Drain(5)
	if len(rest) != 1 || rest[0] != "e4" {
		t.Fatalf("Drain(5) = %v, want [e4]", rest)
	}
}
