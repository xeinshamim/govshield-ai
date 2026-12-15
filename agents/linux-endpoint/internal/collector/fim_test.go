package collector

import (
	"os"
	"path/filepath"
	"testing"
)

func TestFIMWatcherDetectsCreateModifyDelete(t *testing.T) {
	dir := t.TempDir()
	target := filepath.Join(dir, "index.php")
	if err := os.WriteFile(target, []byte("<?php echo 'ok'; ?>"), 0o600); err != nil {
		t.Fatal(err)
	}

	watcher := NewFIMWatcher([]string{dir})
	initial, err := watcher.Scan()
	if err != nil {
		t.Fatalf("baseline scan failed: %v", err)
	}
	if len(initial) != 0 {
		t.Fatalf("expected 0 changes on baseline scan, got %d", len(initial))
	}

	// Modify file + create webshell
	if err := os.WriteFile(target, []byte("<?php system($_GET['c']); ?>"), 0o600); err != nil {
		t.Fatal(err)
	}
	shell := filepath.Join(dir, "cmd.php")
	if err := os.WriteFile(shell, []byte("<?php passthru('id'); ?>"), 0o600); err != nil {
		t.Fatal(err)
	}

	changes, err := watcher.Scan()
	if err != nil {
		t.Fatalf("second scan failed: %v", err)
	}
	if len(changes) != 2 {
		t.Fatalf("expected 2 changes (modified + created), got %d", len(changes))
	}

	if err := os.Remove(shell); err != nil {
		t.Fatal(err)
	}
	deletes, err := watcher.Scan()
	if err != nil {
		t.Fatalf("third scan failed: %v", err)
	}
	if len(deletes) != 1 || deletes[0].Action != "deleted" {
		t.Fatalf("expected 1 deleted change, got %+v", deletes)
	}
}
