# GovShield AI — Container & Kubernetes Runtime Hardening Standard

> **Standard ID:** `GS-SEC-CTR-01`  
> **Baseline Alignment:** CIS Docker Benchmark v1.6, CIS Kubernetes Benchmark v1.9, Kubernetes Pod Security Standards (`restricted`)  
> **Enforcement Gate:** Automated Trivy + Dockerfile lint in `infrastructure/scripts/verify-production-release.sh`

---

## 1. Mandatory Image Build Rules

All production container images across GovShield AI (`Dockerfile`, `services/api/Dockerfile`, `services/ingest/Dockerfile`, `apps/corporate-web/Dockerfile`, `apps/console/Dockerfile`) MUST enforce:

1. **Pinned SHA-256 Base Digests:** Never pull mutable `:latest` tags. Every `FROM` statement pins an immutable SHA-256 digest (e.g., `node:22-slim@sha256:...`).
2. **Multi-Stage Production Builds:** Compilers, dev dependencies, test suites (`src/server/__tests__`), and source maps are stripped before the final runtime layer.
3. **Non-Root Runtime Identity:** Containers run under a dedicated low-privilege UID/GID (`10001:10001`, login shell `/usr/sbin/nologin`). Root execution (`UID 0`) is rejected by Kubernetes admission policies.
4. **Zero Embedded Secrets:** No `.env`, private keys, TLS certificates, or database credentials may exist inside any container layer. Secrets are mounted at runtime via Vault Agent Injector or CSI Secrets Store.
5. **SBOM & Cryptographic Attestation:** Every release image generates a CycloneDX SBOM via **Syft**, passes **Trivy** (`CRITICAL` = 0, `HIGH` = 0 unwaived), and is signed with **Cosign**.

---

## 2. Mandatory Kubernetes Pod SecurityContext

Every workload in `infrastructure/helm/govshield/` applies the `restricted` Pod Security Standard:

```yaml
securityContext:
  runAsNonRoot: true
  runAsUser: 10001
  runAsGroup: 10001
  fsGroup: 10001
  seccompProfile:
    type: RuntimeDefault

containers:
  - name: govshield-api
    securityContext:
      allowPrivilegeEscalation: false
      readOnlyRootFilesystem: true
      capabilities:
        drop:
          - ALL
    resources:
      requests:
        cpu: "250m"
        memory: "512Mi"
      limits:
        cpu: "2000m"
        memory: "2Gi"
    volumeMounts:
      - name: runtime-data
        mountPath: /var/lib/govshield
      - name: tmp-dir
        mountPath: /tmp
```

---

## 3. Immutable Filesystem & Writable Data Boundary

- `/app` is mounted **read-only** (`readOnlyRootFilesystem: true`), preventing runtime webshell drops, dependency tampering, or in-container code modification.
- Writable runtime state (temporary buffers, optional local staging files) is isolated strictly to `GOVSHIELD_DATA_DIR=/var/lib/govshield` (`chmod 0700`, owned by `10001:10001`) or `/tmp` (`emptyDir` with `sizeLimit`).

---

## 4. Network Segmentation & Zero-Egress Policies

| Zone Namespace | Ingress Allowed From | Egress Allowed To |
| :--- | :--- | :--- |
| `govshield-z1-public` | External HTTPS Ingress Controller (`443`) | Internal static assets only (zero DB / zero Z2/Z4 access) |
| `govshield-z3-ingest` | Enrolled Agents (`8443` mTLS) | NATS JetStream (`4222` TLS) |
| `govshield-z2-soc` | Authenticated Z2 Ingress / OIDC | PostgreSQL (`5432` TLS), Redis (`6379` TLS), MinIO (`9000` TLS), Local vLLM (`8000`) |
| `govshield-z4-command` | Dedicated Management VPN / Bastion + Hardware MFA | Keycloak (`8443`), Vault (`8200`), PostgreSQL (`5432` TLS) |

---

## 5. Verification Commands

```bash
# Verify container runs non-root (UID 10001)
docker run --rm --entrypoint id govshield-api:latest
# Expected: uid=10001(govshield) gid=10001(govshield) groups=10001(govshield)

# Verify zero test files shipped inside production image
docker run --rm --entrypoint sh govshield-api:latest -c 'ls /app/src/server/__tests__ 2>&1 || echo STRIPPED_OK'

# Scan built image with Trivy
trivy image --severity CRITICAL,HIGH --ignore-unfixed --exit-code 1 govshield-api:latest
```
