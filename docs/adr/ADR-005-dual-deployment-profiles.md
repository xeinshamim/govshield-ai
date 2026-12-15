# ADR-005: Dual Deployment Profiles & Progression (Docker Compose → 3-Node HA Helm/K8s)

- **Status**: Accepted (Phase 2 Foundation)
- **Date**: 2026-12-12

## Context
GovShield AI must deploy smoothly for 30–60 day bank/government lab pilots (single hardened VM) and scale to 3-node HA production clusters in both **Connected On-Premises (Profile A)** and **Air-Gapped On-Premises (Profile B)** environments.

## Decision
1. **Stage 1 (Phase 2–5 Pilots)**: Hardened Docker Compose (`infrastructure/docker/docker-compose.platform.yml`) with pinned container images, non-root users, healthchecks, and isolated internal networks.
2. **Stage 2 (Phase 6+ Production HA)**: Helm charts targeting 3-node Kubernetes clusters with PodDisruptionBudgets, NetworkPolicies, and zero-downtime migrations.
3. **Single Codebase, Dual Profiles**: Air-gapped deployments use identical container images exported with `cosign` signatures and `Syft` SBOMs, toggled purely by configuration (`GOVSHIELD_DEPLOYMENT_PROFILE=airgapped`).

## Consequences
- Zero code divergence between connected and air-gapped customers.
- Automated egress tests can verify zero outbound network connections when `airgapped` profile is active.
