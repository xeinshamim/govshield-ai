package stream

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"time"

	"github.com/govshield-ai/govshield/services/ingest/internal/schema"
	"github.com/nats-io/nats.go"
)

// PublishReceipt captures durable broker confirmation metadata returned by JetStream.
type PublishReceipt struct {
	Stream    string `json:"stream"`
	Sequence  uint64 `json:"sequence"`
	Duplicate bool   `json:"duplicate"`
}

type traceContextKey struct{}

// TraceContext holds W3C traceparent and request correlation IDs propagated across JetStream.
type TraceContext struct {
	Traceparent string
	RequestID   string
}

// WithTraceContext attaches W3C traceparent and request ID metadata to a Go context.
func WithTraceContext(ctx context.Context, traceparent, requestID string) context.Context {
	return context.WithValue(ctx, traceContextKey{}, TraceContext{
		Traceparent: traceparent,
		RequestID:   requestID,
	})
}

// TraceContextFrom retrieves propagated trace context from ctx if present.
func TraceContextFrom(ctx context.Context) TraceContext {
	if ctx == nil {
		return TraceContext{}
	}
	tc, _ := ctx.Value(traceContextKey{}).(TraceContext)
	return tc
}

// EventPublisher abstracts durable telemetry publication so unit tests can verify
// ingest handler behavior without an external NATS server.
type EventPublisher interface {
	PublishEvent(ctx context.Context, ev schema.EventV0) (PublishReceipt, error)
	Ready() bool
	Close()
}

// NATSConfig holds connection, TLS, and authentication settings for NATS JetStream.
type NATSConfig struct {
	URL            string
	StreamName     string
	StreamReplicas int
	CredsFile      string
	NKeySeedFile   string
	Token          string
	User           string
	Password       string
	TLSCAFile      string
	TLSCertFile    string
	TLSKeyFile     string
	PublishTimeout time.Duration
}

// JetStreamPublisher publishes validated EventV0 records to NATS JetStream with
// per-event MsgId deduplication and synchronous durable PubAck verification.
type JetStreamPublisher struct {
	nc             *nats.Conn
	js             nats.JetStreamContext
	streamName     string
	publishTimeout time.Duration
}

// NewJetStreamPublisher connects to NATS, verifies JetStream availability, and ensures
// the GOVSHIELD_TELEMETRY stream exists covering `events.>`.
func NewJetStreamPublisher(cfg NATSConfig) (*JetStreamPublisher, error) {
	if cfg.URL == "" {
		return nil, errors.New("GOVSHIELD_NATS_URL is required")
	}
	streamName := cfg.StreamName
	if streamName == "" {
		streamName = "GOVSHIELD_TELEMETRY"
	}
	streamReplicas := cfg.StreamReplicas
	if streamReplicas < 1 {
		streamReplicas = 1
	}
	pubTimeout := cfg.PublishTimeout
	if pubTimeout <= 0 {
		pubTimeout = 5 * time.Second
	}

	opts := []nats.Option{
		nats.Name("govshield-ingest"),
		nats.MaxReconnects(-1),
		nats.ReconnectWait(2 * time.Second),
		nats.Timeout(5 * time.Second),
	}

	if cfg.CredsFile != "" {
		opts = append(opts, nats.UserCredentials(cfg.CredsFile))
	} else if cfg.NKeySeedFile != "" {
		opt, err := nats.NkeyOptionFromSeed(cfg.NKeySeedFile)
		if err != nil {
			return nil, fmt.Errorf("load NATS NKey seed: %w", err)
		}
		opts = append(opts, opt)
	} else if cfg.Token != "" {
		opts = append(opts, nats.Token(cfg.Token))
	} else if cfg.User != "" {
		opts = append(opts, nats.UserInfo(cfg.User, cfg.Password))
	}

	if cfg.TLSCAFile != "" {
		caPEM, err := os.ReadFile(cfg.TLSCAFile)
		if err != nil {
			return nil, fmt.Errorf("read NATS TLS CA file: %w", err)
		}
		caPool := x509.NewCertPool()
		if !caPool.AppendCertsFromPEM(caPEM) {
			return nil, errors.New("invalid NATS TLS CA PEM")
		}
		tlsCfg := &tls.Config{
			MinVersion: tls.VersionTLS13,
			RootCAs:    caPool,
		}
		if cfg.TLSCertFile != "" && cfg.TLSKeyFile != "" {
			cert, err := tls.LoadX509KeyPair(cfg.TLSCertFile, cfg.TLSKeyFile)
			if err != nil {
				return nil, fmt.Errorf("load NATS client mTLS cert: %w", err)
			}
			tlsCfg.Certificates = []tls.Certificate{cert}
		}
		opts = append(opts, nats.Secure(tlsCfg))
	}

	nc, err := nats.Connect(cfg.URL, opts...)
	if err != nil {
		return nil, fmt.Errorf("connect NATS JetStream (%s): %w", cfg.URL, err)
	}

	js, err := nc.JetStream(nats.PublishAsyncMaxPending(256))
	if err != nil {
		nc.Close()
		return nil, fmt.Errorf("initialize JetStream context: %w", err)
	}

	if _, err := js.StreamInfo(streamName); err != nil {
		if _, addErr := js.AddStream(&nats.StreamConfig{
			Name:       streamName,
			Subjects:   []string{"events.>"},
			Storage:    nats.FileStorage,
			Retention:  nats.LimitsPolicy,
			MaxAge:     7 * 24 * time.Hour,
			Duplicates: 10 * time.Minute,
			Replicas:   streamReplicas,
		}); addErr != nil {
			nc.Close()
			return nil, fmt.Errorf("ensure JetStream stream %s: %w", streamName, addErr)
		}
	}

	return &JetStreamPublisher{
		nc:             nc,
		js:             js,
		streamName:     streamName,
		publishTimeout: pubTimeout,
	}, nil
}

func (p *JetStreamPublisher) PublishEvent(ctx context.Context, ev schema.EventV0) (PublishReceipt, error) {
	payload, err := json.Marshal(ev)
	if err != nil {
		return PublishReceipt{}, fmt.Errorf("marshal EventV0: %w", err)
	}

	msg := nats.NewMsg(ev.NATSSubject())
	msg.Data = payload
	msg.Header.Set("GovShield-Tenant-ID", ev.TenantID)
	msg.Header.Set("GovShield-Agent-ID", ev.AgentID)
	msg.Header.Set("GovShield-Event-Type", ev.EventType)
	msg.Header.Set("GovShield-Schema-Version", ev.SchemaVersion)
	if tc := TraceContextFrom(ctx); tc.Traceparent != "" || tc.RequestID != "" {
		if tc.Traceparent != "" {
			msg.Header.Set("traceparent", tc.Traceparent)
		}
		if tc.RequestID != "" {
			msg.Header.Set("X-Request-Id", tc.RequestID)
		}
	}

	pubCtx, cancel := context.WithTimeout(ctx, p.publishTimeout)
	defer cancel()

	ack, err := p.js.PublishMsg(
		msg,
		nats.Context(pubCtx),
		nats.MsgId(ev.TenantID+":"+ev.EventID),
	)
	if err != nil {
		return PublishReceipt{}, fmt.Errorf("JetStream durable publish failed: %w", err)
	}

	return PublishReceipt{
		Stream:    ack.Stream,
		Sequence:  ack.Sequence,
		Duplicate: ack.Duplicate,
	}, nil
}

func (p *JetStreamPublisher) Ready() bool {
	return p.nc != nil && p.nc.IsConnected()
}

func (p *JetStreamPublisher) Close() {
	if p.nc != nil {
		_ = p.nc.Drain()
		p.nc.Close()
	}
}
