package collector

import (
	"os"
	"path/filepath"
	"testing"
	"time"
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

func TestFIMWatcherEmptyAndMissingRoots(t *testing.T) {
	emptyWatcher := NewFIMWatcher(nil)
	changes, err := emptyWatcher.Scan()
	if err != nil {
		t.Fatalf("empty roots scan returned unexpected error: %v", err)
	}
	if len(changes) != 0 {
		t.Fatalf("expected 0 changes for empty roots, got %d", len(changes))
	}

	missingPath := filepath.Join(t.TempDir(), "does-not-exist")
	missingWatcher := NewFIMWatcher([]string{missingPath})
	changes, err = missingWatcher.Scan()
	if err != nil {
		t.Fatalf("missing root scan returned unexpected error: %v", err)
	}
	if len(changes) != 0 {
		t.Fatalf("expected 0 changes for missing root, got %d", len(changes))
	}
}

func TestFIMWatcherMetadataFastPathSameSizeModifyAndSymlinkSkip(t *testing.T) {
	dir := t.TempDir()
	target := filepath.Join(dir, "policy.conf")
	if err := os.WriteFile(target, []byte("mode=strict\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	// Symlinks must be ignored without causing scan errors or duplicate entries
	_ = os.Symlink(target, filepath.Join(dir, "policy.link"))

	watcher := NewFIMWatcher([]string{dir})
	if changes, err := watcher.Scan(); err != nil || len(changes) != 0 {
		t.Fatalf("baseline scan mismatch: changes=%+v err=%v", changes, err)
	}

	// Unchanged file hits metadata fast-path
	if changes, err := watcher.Scan(); err != nil || len(changes) != 0 {
		t.Fatalf("expected 0 changes on fast-path scan, got changes=%+v err=%v", changes, err)
	}

	// Same byte length modification with bumped mtime must re-hash and detect tamper
	if err := os.WriteFile(target, []byte("mode=bypass\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	future := time.Now().Add(2 * time.Second)
	if err := os.Chtimes(target, future, future); err != nil {
		t.Fatal(err)
	}

	changes, err := watcher.Scan()
	if err != nil {
		t.Fatalf("same-size modification scan failed: %v", err)
	}
	if len(changes) != 1 || changes[0].Action != "modified" || changes[0].PrevSHA256 == changes[0].NewSHA256 {
		t.Fatalf("expected 1 modified change with distinct digests, got %+v", changes)
	}
}

func TestFIMWatcherSkipsUnreadableFilesGracefully(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("skipping chmod 0000 unreadability test when running as root")
	}

	dir := t.TempDir()
	readable := filepath.Join(dir, "readable.conf")
	unreadable := filepath.Join(dir, "secret.key")
	if err := os.WriteFile(readable, []byte("ok\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(unreadable, []byte("private\n"), 0o000); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_ = os.Chmod(unreadable, 0o600)
	})

	watcher := NewFIMWatcher([]string{dir})
	changes, err := watcher.Scan()
	if err != nil {
		t.Fatalf("scan should skip unreadable files without aborting, got error: %v", err)
	}
	if len(changes) != 0 {
		t.Fatalf("expected 0 baseline changes, got %d", len(changes))
	}
}
