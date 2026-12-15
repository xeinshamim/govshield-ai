# ADR-001: Dual Runtime Architecture (Go Endpoint/Ingest + Python API/Detection)

- **Status**: Accepted (Phase 2 Foundation)
- **Date**: 2026-12-12
- **Decision Makers**: CTO & Chief Architect, Core Engineering

## Context
GovShield AI must run on resource-constrained on-premises Linux servers in banks and government ministries while delivering Sigma rule evaluation, MITRE ATT&CK enrichment, and local LLM orchestration.

## Decision
1. Implement **Endpoint Agents** (`agents/linux-endpoint`) and **High-Throughput Ingest** (`services/ingest`) in **Go 1.23+** using Linux eBPF (with userspace fallback) and native concurrency.
2. Implement **Control Plane API, Detection Engine, and AI Orchestration** (`services/api`) in **Python 3.11+ / FastAPI / Pydantic v2**.

## Consequences
- Endpoint CPU/RAM design targets (`<2% CPU`, `<100 MB RAM`) are achievable via compiled static Go binaries with zero runtime VM overhead.
- Sigma YAML parsing, STIX/TAXII mapping, and local vLLM/Ollama integrations benefit directly from the Python ecosystem.
- Services communicate strictly through versioned JSON Schema contracts (`packages/contracts/schemas/event-v0.schema.json`) over NATS JetStream and OpenAPI 3 HTTP interfaces.
