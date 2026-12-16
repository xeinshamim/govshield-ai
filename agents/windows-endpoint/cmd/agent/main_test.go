package main

import "testing"

func TestSplitAndParseEventXMLBlocksAndTrackerDedup(t *testing.T) {
	stream := []byte(`<Events>
<Event><System><Channel>Security</Channel><EventID>4625</EventID><EventRecordID>101</EventRecordID></System></Event>
<Event><System><Channel>System</Channel><EventID>7045</EventID><EventRecordID>102</EventRecordID></System><EventData><Data Name="ServiceName">SvcA</Data></EventData></Event>
</Events>`)

	recs := splitAndParseEventXMLBlocks(stream)
	if len(recs) != 2 {
		t.Fatalf("expected 2 parsed events, got %d", len(recs))
	}

	tracker := newChannelTracker()
	if !tracker.accept("Security", 101) {
		t.Fatal("first acceptance of record 101 must succeed")
	}
	if tracker.accept("Security", 101) {
		t.Fatal("duplicate record 101 must be suppressed")
	}
	if !tracker.accept("Security", 102) {
		t.Fatal("newer record 102 must succeed")
	}
}
