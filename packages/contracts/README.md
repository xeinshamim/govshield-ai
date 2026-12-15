# `@govshield/contracts` — Event Schema v0 & Shared Platform Contracts

Single source of truth for telemetry events, correlated alerts, and NATS JetStream subject conventions across:
- `agents/linux-endpoint` (Go eBPF agent)
- `services/ingest` (Go NATS JetStream ingestion)
- `services/api` (Python FastAPI control plane & Sigma detection engine)
- `apps/console` (Future authenticated enterprise security console)

## Schemas
- `schemas/event-v0.schema.json` — Raw endpoint & network telemetry envelope (`0.1.0`)
- `schemas/alert-v0.schema.json` — Correlated Sigma / MITRE ATT&CK alert (`0.1.0`)
- `src/events.ts` — Shared TypeScript types and NATS subject builder
