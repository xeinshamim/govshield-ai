package collector

import (
	"crypto/sha256"
	"encoding/hex"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"time"
)

type FileChange struct {
	Path       string `json:"path"`
	Action     string `json:"action"` // created | modified | deleted
	PrevSHA256 string `json:"prev_sha256,omitempty"`
	NewSHA256  string `json:"new_sha256,omitempty"`
	DetectedAt string `json:"detected_at"`
}

type fileBaselineEntry struct {
	sha256  string
	size    int64
	modNano int64
}

// FIMWatcher computes SHA-256 digests over monitored directories (e.g. /var/www, /etc)
// with a (size, mtime) metadata fast-path so unchanged files avoid re-hashing every cycle (MED-05).
type FIMWatcher struct {
	roots    []string
	baseline map[string]fileBaselineEntry
}

func NewFIMWatcher(roots []string) *FIMWatcher {
	return &FIMWatcher{
		roots:    append([]string(nil), roots...),
		baseline: make(map[string]fileBaselineEntry),
	}
}

func (w *FIMWatcher) Scan() ([]FileChange, error) {
	current := make(map[string]fileBaselineEntry, len(w.baseline))

	for _, root := range w.roots {
		cleanRoot := filepath.Clean(root)
		err := filepath.WalkDir(cleanRoot, func(path string, d fs.DirEntry, walkErr error) error {
			if walkErr != nil {
				return nil
			}
			if d.IsDir() || d.Type()&os.ModeSymlink != 0 {
				return nil
			}
			info, statErr := d.Info()
			if statErr != nil {
				return nil
			}
			size := info.Size()
			modNano := info.ModTime().UnixNano()

			// Metadata fast-path: skip re-hashing when size and nanosecond mtime match baseline
			if prev, ok := w.baseline[path]; ok && prev.size == size && prev.modNano == modNano {
				current[path] = prev
				return nil
			}

			digest, hashErr := hashFileSHA256(path)
			if hashErr != nil {
				return nil
			}
			current[path] = fileBaselineEntry{
				sha256:  digest,
				size:    size,
				modNano: modNano,
			}
			return nil
		})
		if err != nil {
			return nil, err
		}
	}

	now := time.Now().UTC().Format(time.RFC3339)
	changes := make([]FileChange, 0)

	// First scan establishes baseline without noisy false alerts
	if len(w.baseline) == 0 {
		w.baseline = current
		return changes, nil
	}

	for path, cur := range current {
		prev, existed := w.baseline[path]
		if !existed {
			changes = append(changes, FileChange{
				Path:       path,
				Action:     "created",
				NewSHA256:  cur.sha256,
				DetectedAt: now,
			})
		} else if prev.sha256 != cur.sha256 {
			changes = append(changes, FileChange{
				Path:       path,
				Action:     "modified",
				PrevSHA256: prev.sha256,
				NewSHA256:  cur.sha256,
				DetectedAt: now,
			})
		}
	}

	for path, prev := range w.baseline {
		if _, exists := current[path]; !exists {
			changes = append(changes, FileChange{
				Path:       path,
				Action:     "deleted",
				PrevSHA256: prev.sha256,
				DetectedAt: now,
			})
		}
	}

	w.baseline = current
	return changes, nil
}

func hashFileSHA256(path string) (string, error) {
	f, err := os.Open(path)
	if err != nil {
		return "", err
	}
	defer f.Close()

	h := sha256.New()
	if _, err := io.Copy(h, io.LimitReader(f, 32*1024*1024)); err != nil {
		return "", err
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}
