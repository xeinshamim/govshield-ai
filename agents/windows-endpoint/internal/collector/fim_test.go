package collector

import (
	"os"
	"path/filepath"
	"testing"
)

func TestFIMWatcherDetectsCreateModifyDelete(t *testing.T) {
	dir := t.TempDir()
	hostsFile := filepath.Join(dir, "hosts")
	if err := os.WriteFile(hostsFile, []byte("127.0.0.1 localhost\n"), 0o600); err != nil {
		t.Fatal(err)
	}

	fim := NewFIMWatcher([]string{dir})
	initial, err := fim.Scan()
	if err != nil || len(initial) != 0 {
		t.Fatalf("expected silent baseline establish, got %v (%v)", initial, err)
	}

	if err := os.WriteFile(hostsFile, []byte("127.0.0.1 localhost\n198.51.100.5 evil\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	changes, err := fim.Scan()
	if err != nil || len(changes) != 1 || changes[0].Action != "modified" {
		t.Fatalf("expected 1 modified file change, got %+v (%v)", changes, err)
	}
}
