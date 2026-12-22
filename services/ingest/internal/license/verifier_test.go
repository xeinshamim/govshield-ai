package license

import (
	"crypto/ed25519"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"testing"
	"time"
)

func signTestToken(t *testing.T, priv ed25519.PrivateKey, kid string, payload map[string]any) string {
	t.Helper()
	b, err := json.Marshal(payload)
	if err != nil {
		t.Fatalf("marshal payload: %v", err)
	}
	payloadB64 := base64.RawURLEncoding.EncodeToString(b)
	input := []byte("GS2." + kid + "." + payloadB64)
	sig := ed25519.Sign(priv, input)
	return "GS2." + kid + "." + payloadB64 + "." + base64.RawURLEncoding.EncodeToString(sig)
}

func TestVerifyGS2ValidAndTampered(t *testing.T) {
	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatalf("generate ed25519 key: %v", err)
	}
	now := time.Date(2026, 12, 22, 12, 0, 0, 0, time.UTC)
	payload := map[string]any{
		"license_version":    "2.0",
		"product_id":         "govshield-ai-enterprise",
		"license_id":         "lic-bd-001",
		"tenant_id":          "agency-alpha",
		"organization":       "Ministry Test Unit",
		"tier":               "sovereign_airgapped",
		"region":             "bd_primary",
		"deployment_profile": "airgapped",
		"modules":            []string{"ingest_gateway", "siem_core"},
		"max_endpoints":      5000,
		"issued_at":          now.Add(-time.Hour).Format(time.RFC3339),
		"not_before":         now.Add(-time.Hour).Format(time.RFC3339),
		"expires_at":         now.Add(24 * time.Hour).Format(time.RFC3339),
		"revocation_epoch":   1,
	}
	tok := signTestToken(t, priv, "k2026-01", payload)
	ring := map[string]ed25519.PublicKey{"k2026-01": pub}

	ent, err := VerifyGS2(tok, ring, "airgapped", "ingest_gateway", nil, now)
	if err != nil {
		t.Fatalf("expected valid GS2 token, got error: %v", err)
	}
	if ent.LicenseID != "lic-bd-001" {
		t.Fatalf("unexpected license_id: %s", ent.LicenseID)
	}

	if _, err := VerifyGS2(tok+"x", ring, "airgapped", "ingest_gateway", nil, now); err == nil {
		t.Fatal("expected tampered token rejection")
	}

	if _, err := VerifyGS2(tok, ring, "airgapped", "ingest_gateway", map[string]bool{"lic-bd-001": true}, now); err == nil {
		t.Fatal("expected revoked token rejection")
	}

	if _, err := VerifyGS2(tok, ring, "airgapped", "ingest_gateway", nil, now.Add(48*time.Hour)); err == nil {
		t.Fatal("expected expired token rejection")
	}
}
