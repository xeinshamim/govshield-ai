package main

import (
	"fmt"
	"strings"
	"testing"
)

func TestSplitAndParseEventXMLBlocksAndTrackerDedup(t *testing.T) {
	stream := []byte(`<Events>
<Event><System><Channel>Security</Channel><EventID>4625</EventID><EventRecordID>101</EventRecordID></System></Event>
<Event><System><Channel>System</Channel><EventID>7045</EventID><EventRecordID>102</EventRecordID></System><EventData><Data Name="ServiceName">SvcA</Data></EventData></Event>
</Events>`)

	recs := splitAndParseEventXMLBlocks(stream)
	if len(recs) != 2 {
		t.Fatalf("expected 2 parsed events, got %d", len(recs))
	}
	if recs[0].Channel != "Security" || recs[0].EventID != 4625 || recs[0].RecordID != 101 {
		t.Fatalf("unexpected first record: %+v", recs[0])
	}
	if recs[1].Channel != "System" || recs[1].EventID != 7045 || recs[1].RecordID != 102 || recs[1].Fields["ServiceName"] != "SvcA" {
		t.Fatalf("unexpected second record: %+v", recs[1])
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

func TestSplitAndParseEventXMLBlocksConcatenatedWithNamespaces(t *testing.T) {
	stream := []byte(`<?xml version="1.0" encoding="utf-8"?>
<Event xmlns="http://schemas.microsoft.com/win/2004/08/events/event"><System><Channel>Microsoft-Windows-Sysmon/Operational</Channel><EventID>1</EventID><EventRecordID>5001</EventRecordID></System></Event>
<Event
  xmlns="http://schemas.microsoft.com/win/2004/08/events/event"><System><Channel>Microsoft-Windows-PowerShell/Operational</Channel><EventID>4104</EventID><EventRecordID>5002</EventRecordID></System><EventData><Data Name="ScriptBlockText">whoami</Data></EventData></Event>`)

	recs := splitAndParseEventXMLBlocks(stream)
	if len(recs) != 2 {
		t.Fatalf("expected 2 concatenated namespaced events, got %d", len(recs))
	}
	if recs[0].EventID != 1 || recs[0].RecordID != 5001 {
		t.Fatalf("unexpected first namespaced event: %+v", recs[0])
	}
	if recs[1].EventID != 4104 || recs[1].RecordID != 5002 || recs[1].Fields["ScriptBlockText"] != "whoami" {
		t.Fatalf("unexpected second namespaced event: %+v", recs[1])
	}
}

func TestSplitAndParseEventXMLBlocksRecoversFromMalformedAndTruncated(t *testing.T) {
	stream := []byte(`<Events>
<Event><System><Channel>Security</Channel><EventID>4624</EventID><EventRecordID>10</EventRecordID></System></Event>
<Event><System><BrokenTag></Event>
<Event><System><EventID>9999</EventID>
<Event xmlns="http://schemas.microsoft.com/win/2004/08/events/event"><System><Channel>Security</Channel><EventID>4625</EventID><EventRecordID>11</EventRecordID></System></Event>
<Event><System><Channel>System</Channel><EventID>7045</EventID>
</Events>`)

	recs := splitAndParseEventXMLBlocks(stream)
	if len(recs) != 2 {
		t.Fatalf("expected 2 valid events recovered around malformed/truncated blocks, got %d (%+v)", len(recs), recs)
	}
	if recs[0].RecordID != 10 || recs[1].RecordID != 11 {
		t.Fatalf("unexpected recovered RecordIDs: %+v", recs)
	}

	if got := splitAndParseEventXMLBlocks(nil); len(got) != 0 {
		t.Fatalf("expected 0 records for nil input, got %d", len(got))
	}
	if got := splitAndParseEventXMLBlocks([]byte("<Events></Events>")); len(got) != 0 {
		t.Fatalf("expected 0 records for empty <Events>, got %d", len(got))
	}
}

func TestSplitAndParseEventXMLBlocksLargeBatchOrderingAndDedup(t *testing.T) {
	var sb strings.Builder
	sb.WriteString("<Events>\n")
	for i := 1; i <= 50; i++ {
		sb.WriteString(fmt.Sprintf(
			`<Event xmlns="http://schemas.microsoft.com/win/2004/08/events/event"><System><Channel>Security</Channel><EventID>4625</EventID><EventRecordID>%d</EventRecordID></System></Event>`+"\n",
			i,
		))
	}
	sb.WriteString("</Events>")

	recs := splitAndParseEventXMLBlocks([]byte(sb.String()))
	if len(recs) != 50 {
		t.Fatalf("expected 50 parsed events, got %d", len(recs))
	}

	tracker := newChannelTracker()
	for i, rec := range recs {
		wantID := uint64(i + 1)
		if rec.RecordID != wantID {
			t.Fatalf("record %d mismatch: got RecordID=%d want %d", i, rec.RecordID, wantID)
		}
		if !tracker.accept(rec.Channel, rec.RecordID) {
			t.Fatalf("expected initial acceptance for RecordID=%d", wantID)
		}
	}
	for _, rec := range recs {
		if tracker.accept(rec.Channel, rec.RecordID) {
			t.Fatalf("expected replay suppression for RecordID=%d", rec.RecordID)
		}
	}
}
