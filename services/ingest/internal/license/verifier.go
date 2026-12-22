// Package license implements asymmetric Ed25519 GS2 offline license verification
// for GovShield AI Technologies' Go telemetry ingest gateway using Go stdlib only.
package license

import (
	"crypto/ed25519"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"
)

const TokenPrefixV2 = "GS2"
const ClockSkewTolerance = 5 * time.Minute

type Entitlement struct {
	LicenseVersion    string   `json:"license_version"`
	ProductID         string   `json:"product_id"`
	LicenseID         string   `json:"license_id"`
	TenantID          string   `json:"tenant_id"`
	Organization      string   `json:"organization"`
	Tier              string   `json:"tier"`
	Region            string   `json:"region"`
	DeploymentProfile string   `json:"deployment_profile"`
	Modules           []string `json:"modules"`
	MaxEndpoints      int      `json:"max_endpoints"`
	IssuedAt          string   `json:"issued_at"`
	NotBefore         string   `json:"not_before"`
	ExpiresAt         string   `json:"expires_at"`
	RevocationEpoch   int      `json:"revocation_epoch"`
	KeyID             string   `json:"-"`
}

func (e *Entitlement) HasModule(name string) bool {
	for _, m := range e.Modules {
		if m == name || m == "*" {
			return true
		}
	}
	return false
}

// ParsePublicKeyRing parses a JSON map of kid -> base64url raw 32-byte Ed25519 public key.
func ParsePublicKeyRing(rawJSON string) (map[string]ed25519.PublicKey, error) {
	trimmed := strings.TrimSpace(rawJSON)
	if trimmed == "" {
		return nil, errors.New("license public key ring is empty")
	}
	var encoded map[string]string
	if err := json.Unmarshal([]byte(trimmed), &encoded); err != nil {
		return nil, fmt.Errorf("invalid license public key ring JSON: %w", err)
	}
	ring := make(map[string]ed25519.PublicKey, len(encoded))
	for kid, pubB64 := range encoded {
		raw, err := base64.RawURLEncoding.DecodeString(strings.TrimSpace(pubB64))
		if err != nil {
			return nil, fmt.Errorf("invalid base64url public key for kid %q: %w", kid, err)
		}
		if len(raw) != ed25519.PublicKeySize {
			return nil, fmt.Errorf("invalid Ed25519 public key length for kid %q: got %d", kid, len(raw))
		}
		ring[kid] = ed25519.PublicKey(raw)
	}
	if len(ring) == 0 {
		return nil, errors.New("no valid Ed25519 public keys found")
	}
	return ring, nil
}

// VerifyGS2 verifies a GS2.<kid>.<payload>.<sig> offline license token using ONLY public keys.
func VerifyGS2(
	token string,
	ring map[string]ed25519.PublicKey,
	expectedProfile string,
	requiredModule string,
	revokedLicenseIDs map[string]bool,
	now time.Time,
) (*Entitlement, error) {
	if len(ring) == 0 {
		return nil, errors.New("no license public keys configured")
	}
	parts := strings.Split(strings.TrimSpace(token), ".")
	if len(parts) != 4 || parts[0] != TokenPrefixV2 || parts[1] == "" || parts[2] == "" || parts[3] == "" {
		return nil, errors.New("malformed GS2 license token")
	}
	kid, payloadB64, sigB64 := parts[1], parts[2], parts[3]
	pubKey, ok := ring[kid]
	if !ok {
		return nil, errors.New("unknown license signing key identifier")
	}
	sig, err := base64.RawURLEncoding.DecodeString(sigB64)
	if err != nil || len(sig) != ed25519.SignatureSize {
		return nil, errors.New("invalid Ed25519 signature encoding")
	}
	signingInput := []byte(TokenPrefixV2 + "." + kid + "." + payloadB64)
	if !ed25519.Verify(pubKey, signingInput, sig) {
		return nil, errors.New("license Ed25519 cryptographic signature mismatch")
	}
	payloadBytes, err := base64.RawURLEncoding.DecodeString(payloadB64)
	if err != nil {
		return nil, errors.New("invalid license payload encoding")
	}
	var ent Entitlement
	if err := json.Unmarshal(payloadBytes, &ent); err != nil {
		return nil, errors.New("invalid license payload JSON")
	}
	ent.KeyID = kid
	if ent.LicenseVersion != "2.0" || ent.LicenseID == "" || ent.TenantID == "" {
		return nil, errors.New("license missing required GS2 identity claims")
	}
	if revokedLicenseIDs != nil && revokedLicenseIDs[ent.LicenseID] {
		return nil, errors.New("license entitlement has been revoked")
	}
	if expectedProfile != "" && ent.DeploymentProfile != expectedProfile {
		return nil, errors.New("license deployment profile mismatch")
	}
	if ent.MaxEndpoints <= 0 || ent.MaxEndpoints > 1_000_000 {
		return nil, errors.New("license max_endpoints out of valid range")
	}
	issuedAt, err := time.Parse(time.RFC3339, ent.IssuedAt)
	if err != nil {
		return nil, errors.New("invalid license issued_at timestamp")
	}
	notBefore := issuedAt
	if ent.NotBefore != "" {
		notBefore, err = time.Parse(time.RFC3339, ent.NotBefore)
		if err != nil {
			return nil, errors.New("invalid license not_before timestamp")
		}
	}
	expiresAt, err := time.Parse(time.RFC3339, ent.ExpiresAt)
	if err != nil {
		return nil, errors.New("invalid license expires_at timestamp")
	}
	nowUTC := now.UTC()
	if !expiresAt.After(issuedAt) || !expiresAt.After(notBefore) {
		return nil, errors.New("invalid license validity window")
	}
	if nowUTC.Add(ClockSkewTolerance).Before(notBefore) {
		return nil, errors.New("license entitlement not yet valid")
	}
	if !nowUTC.Before(expiresAt) {
		return nil, errors.New("license entitlement expired")
	}
	if requiredModule != "" && !ent.HasModule(requiredModule) {
		return nil, fmt.Errorf("license missing required module %q", requiredModule)
	}
	return &ent, nil
}
