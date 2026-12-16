package transport

import "testing"

func TestNewMTLSClientRejectsInsecureHTTPAndMissingCerts(t *testing.T) {
	if _, err := NewMTLSClient(MTLSConfig{
		IngestURL: "http://ingest.govshield.local:8081/v0/ingest",
		CertFile:  "cert.pem",
		KeyFile:   "key.pem",
		CAFile:    "ca.pem",
	}); err == nil {
		t.Fatal("expected http:// IngestURL to be rejected")
	}

	if _, err := NewMTLSClient(MTLSConfig{
		IngestURL: "https://ingest.govshield.local:8081/v0/ingest",
	}); err == nil {
		t.Fatal("expected missing mTLS certificate configuration to be rejected")
	}
}
