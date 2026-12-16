# GovShield AI — Infrastructure & Kubernetes Audit

- **Audit Date:** 2026-12-16
- **Local Verification Status:** Helm Overlays, NetworkPolicies, Dockerfiles & Monitoring Manifests **`PASS (Static)`** | Live Cluster Deploy & Probes **`BLOCKED` (`docker`/`helm`/`kubectl` absent locally)**

## Verified Infrastructure Controls
- **Zero Plaintext Internal URLs:** Verified by `verify-production-release.sh` across `values-production.yaml`, `values-airgapped.yaml`, and `values-multidc.yaml` (`tls://govshield-nats:4222`, HTTPS only).
- **Decoupled Control Plane & Ingestion:** Dedicated PgBouncer (`templates/pgbouncer.yaml`), decoupled NATS Correlator worker (`templates/correlator.yaml`, zero ingress exposure, HPA + PDB + NetworkPolicy), and Go Ingest admin port separation (`:9091` internal admin/metrics vs `:8443` agent mTLS).
- **Pinned Immutable Base Images:** All 6 Dockerfiles (`Dockerfile`, `services/api`, `services/ingest`, `agents/linux-endpoint`, `apps/console`, `apps/corporate-web`) pin `@sha256:` base image digests (`verify-production-release.sh` check `8b`).
- **Observability & Alerting:** `infrastructure/monitoring/servicemonitor-and-alerts.yaml` scrapes `govshield-ingest` `:9091` and `govshield-correlator` `:9092` (fail-closed Bearer scrape auth verified in unit socket test).
- **Blocked Live Gates:** `helm template` / `helm lint` / `kubeconform` in live CI, live 3-node staging Kubernetes deployment, NetworkPolicy traffic-drop verification, and live Prometheus/Alertmanager alert firing drill.
