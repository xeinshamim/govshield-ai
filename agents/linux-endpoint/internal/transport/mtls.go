package transport

import (
	"bytes"
	"compress/gzip"
	"context"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"
)

type MTLSConfig struct {
	IngestURL  string
	CertFile   string
	KeyFile    string
	CAFile     string
	ServerName string
	Timeout    time.Duration
}

type MTLSClient struct {
	endpoint      string
	batchEndpoint string
	certFile      string
	keyFile       string
	certMu        sync.RWMutex
	cachedCert    *tls.Certificate
	certModTime   time.Time
	keyModTime    time.Time
	client        *http.Client
}

// NewMTLSClient builds a strict TLS 1.3 mutual-TLS HTTP client binding each Linux
// endpoint agent to its enrolled X.509 client certificate with zero-downtime hot-reload (HIGH-08).
func NewMTLSClient(cfg MTLSConfig) (*MTLSClient, error) {
	if cfg.IngestURL == "" {
		return nil, errors.New("IngestURL is required")
	}
	parsedURL, err := url.Parse(cfg.IngestURL)
	if err != nil || parsedURL.Scheme != "https" || parsedURL.Host == "" {
		return nil, errors.New("IngestURL must be a valid https:// URL with an explicit host")
	}
	if cfg.CertFile == "" || cfg.KeyFile == "" || cfg.CAFile == "" {
		return nil, errors.New("CertFile, KeyFile, and CAFile are required for strict mTLS")
	}

	caPEM, err := os.ReadFile(cfg.CAFile)
	if err != nil {
		return nil, fmt.Errorf("read internal CA file: %w", err)
	}

	caPool := x509.NewCertPool()
	if !caPool.AppendCertsFromPEM(caPEM) {
		return nil, errors.New("failed to parse internal CA certificate PEM")
	}

	timeout := cfg.Timeout
	if timeout <= 0 {
		timeout = 10 * time.Second
	}

	batchEndpoint := strings.TrimRight(cfg.IngestURL, "/")
	if strings.HasSuffix(batchEndpoint, "/v0/ingest") {
		batchEndpoint += "/batch"
	} else if !strings.HasSuffix(batchEndpoint, "/batch") {
		batchEndpoint += "/v0/ingest/batch"
	}

	m := &MTLSClient{
		endpoint:      cfg.IngestURL,
		batchEndpoint: batchEndpoint,
		certFile:      cfg.CertFile,
		keyFile:       cfg.KeyFile,
	}

	// Validate initial keypair immediately on startup
	if _, err := m.loadOrReloadClientCert(); err != nil {
		return nil, fmt.Errorf("load agent mTLS keypair: %w", err)
	}

	tlsCfg := &tls.Config{
		MinVersion: tls.VersionTLS13,
		GetClientCertificate: func(_ *tls.CertificateRequestInfo) (*tls.Certificate, error) {
			return m.loadOrReloadClientCert()
		},
		RootCAs:    caPool,
		ServerName: cfg.ServerName,
	}

	m.client = &http.Client{
		Timeout: timeout,
		Transport: &http.Transport{
			TLSClientConfig:     tlsCfg,
			MaxIdleConns:        16,
			IdleConnTimeout:     60 * time.Second,
			TLSHandshakeTimeout: 5 * time.Second,
		},
	}

	return m, nil
}

// loadOrReloadClientCert reloads X.509 client certificates seamlessly when rotated on disk.
func (c *MTLSClient) loadOrReloadClientCert() (*tls.Certificate, error) {
	certInfo, err := os.Stat(c.certFile)
	if err != nil {
		return nil, err
	}
	keyInfo, err := os.Stat(c.keyFile)
	if err != nil {
		return nil, err
	}

	c.certMu.RLock()
	if c.cachedCert != nil && certInfo.ModTime().Equal(c.certModTime) && keyInfo.ModTime().Equal(c.keyModTime) {
		cert := c.cachedCert
		c.certMu.RUnlock()
		return cert, nil
	}
	c.certMu.RUnlock()

	loaded, err := tls.LoadX509KeyPair(c.certFile, c.keyFile)
	if err != nil {
		c.certMu.RLock()
		fallback := c.cachedCert
		c.certMu.RUnlock()
		if fallback != nil {
			return fallback, nil
		}
		return nil, err
	}

	c.certMu.Lock()
	c.cachedCert = &loaded
	c.certModTime = certInfo.ModTime()
	c.keyModTime = keyInfo.ModTime()
	c.certMu.Unlock()
	return &loaded, nil
}

func (c *MTLSClient) SendEvent(ctx context.Context, payload any) error {
	return c.postJSONWithRetry(ctx, c.endpoint, payload, false)
}

// SendBatch transmits a slice of telemetry events compressed with gzip and exponential backoff.
func (c *MTLSClient) SendBatch(ctx context.Context, events any) error {
	return c.postJSONWithRetry(ctx, c.batchEndpoint, events, true)
}

func (c *MTLSClient) postJSONWithRetry(ctx context.Context, targetURL string, payload any, useGzip bool) error {
	rawBody, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("marshal telemetry payload: %w", err)
	}

	bodyBytes := rawBody
	if useGzip {
		var buf bytes.Buffer
		gz := gzip.NewWriter(&buf)
		if _, err := gz.Write(rawBody); err != nil {
			return err
		}
		if err := gz.Close(); err != nil {
			return err
		}
		bodyBytes = buf.Bytes()
	}

	var lastErr error
	backoff := 250 * time.Millisecond
	for attempt := 0; attempt < 3; attempt++ {
		if attempt > 0 {
			jitter := cryptoJitter(backoff / 2)
			select {
			case <-ctx.Done():
				return ctx.Err()
			case <-time.After(backoff + jitter):
			}
			backoff *= 2
		}

		req, err := http.NewRequestWithContext(ctx, http.MethodPost, targetURL, bytes.NewReader(bodyBytes))
		if err != nil {
			return err
		}
		req.Header.Set("Content-Type", "application/json")
		if useGzip {
			req.Header.Set("Content-Encoding", "gzip")
		}

		resp, err := c.client.Do(req)
		if err != nil {
			lastErr = err
			continue
		}
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
		resp.Body.Close()

		if resp.StatusCode >= 200 && resp.StatusCode < 300 {
			return nil
		}
		lastErr = fmt.Errorf("ingest gateway rejected payload with HTTP %d", resp.StatusCode)
		// Do not retry 4xx client/schema/auth errors (except 429)
		if resp.StatusCode >= 400 && resp.StatusCode < 500 && resp.StatusCode != http.StatusTooManyRequests {
			return lastErr
		}
	}
	return lastErr
}

func cryptoJitter(max time.Duration) time.Duration {
	if max <= 0 {
		return 0
	}
	var b [8]byte
	if _, err := rand.Read(b[:]); err != nil {
		return max / 2
	}
	n := binary.LittleEndian.Uint64(b[:])
	return time.Duration(n % uint64(max))
}
