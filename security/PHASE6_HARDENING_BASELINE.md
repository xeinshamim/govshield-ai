# Phase 6 Security Hardening & Air-Gap Readiness Baseline

Updated: 12 December 2026 · Scope: KPI Gate G5 Engineering Hardening Controls

> Note: This document specifies verifiable engineering controls implemented in the repository. Independent third-party VAPT and ISO/IEC 27001 certification remain formal external audit milestones (Phase 6–8) and are not claimed prior to completion.

## 1. Kubernetes Runtime Hardening (PodSecurity `restricted`)
- Namespace enforces `pod-security.kubernetes.io/enforce: restricted`, `audit: restricted`, and `warn: restricted`.
- Every workload (`govshield-api`, `govshield-ingest`, `govshield-console`) runs with:
  - Dedicated `ServiceAccount` with `automountServiceAccountToken: false`.
  - `runAsNonRoot: true`, explicit non-zero UID/GID (`1001`), `seccompProfile.type: RuntimeDefault`.
  - `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, `capabilities.drop: ["ALL"]`, and size-bounded `/tmp` `emptyDir` (`128Mi`).
  - Zero plaintext secrets in Helm charts (`secretKeyRef` to Vault/SOPS-managed `existingSecretName`).

## 2. 3-Node High Availability Controls
- Default `replicaCount: 3` per stateless tier (`govshield-api`, `govshield-ingest`, `govshield-console`).
- `topologySpreadConstraints` across `kubernetes.io/hostname` (`maxSkew: 1`, `DoNotSchedule`) plus preferred pod anti-affinity.
- `PodDisruptionBudget` (`minAvailable: 2`) and zero-downtime `RollingUpdate` (`maxUnavailable: 0`, `maxSurge: 1`).

## 3. Strict Zero-Egress Air-Gap Proof
- `govshield-default-deny-all` drops all unspecified Ingress and Egress across the namespace.
- Zero `0.0.0.0/0` egress rules exist in `templates/networkpolicies.yaml`.
- `govshield-console` can talk **only** to `govshield-api:8000` + cluster CoreDNS; `govshield-ingest` talks **only** to `govshield-nats:4222` + CoreDNS; `govshield-api` talks **only** to internal `timescaledb`, `nats`, `keycloak`, optional local `ollama`/`vllm`, and CoreDNS.
- Application-layer sovereign host allowlists (`GOVSHIELD_ALLOWED_UPSTREAM_HOSTS`, `GOVSHIELD_AI_ALLOWED_HOSTS`) enforce defense-in-depth even outside Kubernetes.

## 4. Software Supply Chain (`cosign` + `Syft` + `Trivy`)
- `infrastructure/airgap/build-airgap-bundle.sh` exports pinned OCI images, generates CycloneDX & SPDX SBOMs with `syft`, produces `SHA256SUMS.txt`, and signs bundle artifacts with offline `cosign sign-blob`.
- `infrastructure/airgap/verify-airgap-bundle.sh` verifies SHA-256 digests, validates `cosign verify-blob` signatures offline without Rekor/Fulcio internet calls (`--insecure-ignore-tlog=true` with institutional public key), checks SBOM completeness, and runs a zero-egress cluster policy verification check.
- CI enforces `Trivy` filesystem vulnerability & misconfiguration scanning (`CRITICAL,HIGH`) on every pull request.

## 5. Pre-Pilot Verification & Performance Evidence
- `services/api/benchmarks/load_benchmark.py` measures reproducible EPS and p50/p95/p99 latency on both the in-process detection/WORM pipeline and live target clusters (`--http-target`, confined to allowlisted internal hosts), outputting JSON evidence artifacts for Gate G5 sign-off.
