# ADR-005: Dual Deployment Profiles & Progression (Docker Compose -> 3-Node HA Helm/K8s)

- **Status:** Accepted (Phase 2 Foundation — Reconciled through Phase 11)
- **Date:** 2026-12-12
- **Decision Makers:** CTO & Chief Architect, DevSecOps & Cloud Infrastructure Lead
- **Related ADRs:** `ADR-002` (NATS JetStream), `ADR-003` (Sovereign Storage), `ADR-006` (Sovereign Local AI), `ADR-018` (Zero-Trust Helm Runtime Posture)

---

## 1. Context & Customer Environment Diversity

GovShield AI serves government ministries, scheduled banks, and Critical Information Infrastructure (CII) operators whose infrastructure maturity spans two distinct operational stages and two network connectivity profiles:

1. **Stage 1 — Authorized Lab / Pilot Evaluation (30–60 Days):** Many agencies initiate evaluation on a single hardened Linux VM (`16 vCPU / 64 GB RAM`) inside an isolated testing VLAN before committing to a multi-node Kubernetes cluster.
2. **Stage 2 — Sovereign Production High Availability:** National SOCs and Tier-1 banks require 3-node (or multi-AZ) HA Kubernetes clusters with rolling zero-downtime upgrades, PodDisruptionBudgets, strict `NetworkPolicy` isolation, Vault secret injection, and Prometheus/Alertmanager SLO monitoring.
3. **Connectivity Profiles:**
   - **Profile A — Connected On-Premises:** Deployed inside the customer's sovereign datacenter with controlled outbound access (e.g., to verified STIX/TAXII threat feeds or private upstream registries via egress proxy).
   - **Profile B — Strictly Air-Gapped Enclave:** Zero outbound internet routing (`0` `0.0.0.0/0` egress rules), offline Harbor container registry, offline Cosign/Syft verification bundles, offline license entitlements (`GS1.*`), and strictly local `vLLM`/`Ollama` AI inference.

Maintaining separate forks or divergent codebases for pilot vs. production or connected vs. air-gapped customers would create severe security drift and double QA costs.

---

## 2. Decision

Enforce a **Single Codebase, Progressive Topology, Dual Profile** deployment architecture:

1. **Stage 1 — Hardened Docker Compose (`infrastructure/docker/docker-compose.platform.yml`):**
   - Runs the complete Track A sovereign stack (PostgreSQL 16 + TimescaleDB, NATS JetStream, MinIO, Redis, Keycloak 26, `services/ingest`, `services/api`, `apps/console`) using immutable `@sha256:` pinned base images, non-root numeric UIDs (`1001:1001`), read-only filesystems, explicit healthchecks, and isolated bridge networks.
2. **Stage 2 — Sovereign HA Kubernetes Helm Chart (`infrastructure/helm/govshield-platform/`):**
   - Composable overlay hierarchy:
     - `values.yaml` (safe baseline defaults)
     - `values-production.yaml` (3-node HA replicas, `PodDisruptionBudget`, HPA, Vault `ExternalSecret`, `ServiceMonitor`)
     - `values-airgapped.yaml` (private Harbor registry override, zero-egress `NetworkPolicy`, local AI enforcement, offline license verification)
     - Regional sovereign overlays: `values-south-asia.yaml`, `values-gcc.yaml`.
3. **Configuration-Driven Profile Switch (`GOVSHIELD_DEPLOYMENT_PROFILE`):**
   - Identical signed container images run in both Profile A (`connected`) and Profile B (`airgapped`).
   - Setting `GOVSHIELD_DEPLOYMENT_PROFILE=airgapped` disables external telemetry enrichment connectors, enforces `EXTERNAL_EGRESS` AI lockdown, and restricts verification strictly to offline bundles built via `infrastructure/airgap/build-airgap-bundle.sh` and validated via `infrastructure/airgap/verify-airgap-bundle.sh`.

---

## 3. Verification & Supply-Chain Guarantees

- **Zero Wildcard Egress Check:** CI renders Helm templates with `values-airgapped.yaml` and `values-gcc.yaml` and fails the build if any `0.0.0.0/0` egress CIDR appears in rendered `NetworkPolicy` manifests.
- **Cryptographic Provenance:** All container images ship via `infrastructure/harbor/harbor-build-sign-push.sh` with immutable `@sha256:` digests, Trivy `0 Critical/High` scan pass, CycloneDX SBOMs (`syft`), and Cosign signatures/attestations verified prior to air-gapped import.

---

## 4. Consequences

- **Zero Code Divergence:** Security patches and Sigma detection improvements tested in Connected environments transfer identically to Air-Gapped enclaves without bespoke backport branches.
- **Frictionless Pilot-to-Production Graduation:** Agencies can validate telemetry, Sigma rules, and WORM audit logs in Docker Compose during a 30-day pilot, then export encrypted sovereign state and migrate cleanly onto 3-node HA Kubernetes for national production rollout.
