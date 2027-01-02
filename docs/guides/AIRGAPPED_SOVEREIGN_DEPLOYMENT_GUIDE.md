# GovShield AI — Air-Gapped & Sovereign On-Premises Deployment Guide

> **Classification:** Sovereign Infrastructure Deployment Manual (All-Zones)  
> **Target Audience:** DevSecOps Engineers, Kubernetes / SRE Architects, Sovereign Data Center Operators  
> **Helm Overlays:** `infrastructure/helm/govshield/values-airgapped.yaml`, `values-onprem-ha.yaml`, `values-connected.yaml`

---

## 1. Sovereign Deployment Profiles

GovShield AI operates from a single auditable codebase across two formal deployment profiles (see `ADR-005`):

| Capability | Profile A: Connected On-Premises | Profile B: Air-Gapped On-Premises |
| :--- | :--- | :--- |
| **Data Residency** | Customer-controlled on-premises cluster | Physically isolated vault / dark-site cluster |
| **Outbound Internet Egress** | Restricted to allowlisted proxy (optional STIX/OSV updates) | **Zero mandatory outbound connections** (default-deny NetworkPolicy) |
| **Container Registry** | Private Harbor / Nexus mirror | Local air-gapped OCI registry populated via signed tarballs |
| **AI Inference Runtime** | Local vLLM / Ollama (default) + deterministic fallback | **100% offline local vLLM / Ollama** + signed model manifests |
| **Identity & MFA** | On-prem Keycloak OIDC + Hardware FIDO2/TOTP | On-prem Keycloak OIDC + offline FIDO2/TOTP (zero cloud IdP) |
| **Signing & Secrets** | HashiCorp Vault Transit / PKCS#11 HSM | Air-gapped Vault Transit / PKCS#11 HSM |
| **License Verification** | On-prem Ed25519 cryptographic license check | Offline Ed25519 hardware-bound license verification |

---

## 2. Air-Gapped Network Topology & Zero-Egress Enforcement

```text
                ┌────────────────────────────────────────────────────┐
                │            Z1 — Public / DMZ (Optional)            │
                │    Corporate Web (Zero CDN, Self-Hosted Fonts)     │
                └─────────────────────────┬──────────────────────────┘
                                          │ (No Direct DB/SOC Access)
   ═══════════════════════════════════════╪═══════════════════════════════
                      Physical / Firewall Air-Gap Boundary
   ═══════════════════════════════════════╪═══════════════════════════════
                                          │
   ┌──────────────────────────────────────┴──────────────────────────────┐
   │  Z3 — Telemetry Ingest DMZ                                          │
   │  Go Ingest Gateway (mTLS) -> NATS JetStream (TLS)                   │
   └─────────────────────────┬───────────────────────────────────────────┘
                             │ (Allowlisted Internal Mesh Only)
   ┌─────────────────────────▼───────────────────────────────────────────┐
   │  Z2 — SOC Core & Local AI Enclave                                   │
   │  FastAPI / Express API · SOC Console · Local vLLM/Ollama (GPU Node) │
   │  PostgreSQL 16 + TimescaleDB (RLS, verify-full TLS) · Redis Cluster │
   │  MinIO S3 Object Lock (WORM Compliance Mode)                        │
   └─────────────────────────┬───────────────────────────────────────────┘
                             │ (Dedicated Management VLAN + Hardware MFA)
   ┌─────────────────────────▼───────────────────────────────────────────┐
   │  Z4 — Privileged Command & HSM Plane                                │
   │  Command Portal (/command) · Keycloak IAM · Vault Transit / HSM     │
   └─────────────────────────────────────────────────────────────────────┘
```

---

## 3. Preparing the Signed Air-Gapped Transfer Bundle (Connected Staging Host)

Execute on an authorized connected build workstation to assemble a cryptographically verifiable transfer bundle:

```bash
# 1. Verify repository release pre-flight checks (49/49 gates)
bash infrastructure/scripts/verify-production-release.sh

# 2. Verify PostgreSQL migration SHA-256 checksums (22/22 locked)
bash database/verify_migration_checksums.sh

# 3. Export pinned container images into OCI archive
skopeo copy docker://registry.internal/govshield/api:v2.4.0 oci-archive:./bundle/govshield-api.oci.tar
skopeo copy docker://registry.internal/govshield/ingest:v2.4.0 oci-archive:./bundle/govshield-ingest.oci.tar
skopeo copy docker://registry.internal/govshield/console:v2.4.0 oci-archive:./bundle/govshield-console.oci.tar

# 4. Generate CycloneDX SBOM and verify zero CRITICAL CVEs
syft oci-archive:./bundle/govshield-api.oci.tar -o cyclonedx-json > ./bundle/govshield-api.sbom.json
trivy image --input ./bundle/govshield-api.oci.tar --severity CRITICAL,HIGH --exit-code 1

# 5. Sign manifest and bundle checksums with institutional Cosign key
sha256sum ./bundle/*.tar ./bundle/*.json > ./bundle/SHA256SUMS
cosign sign-blob --key /secure/keys/release-cosign.key ./bundle/SHA256SUMS > ./bundle/SHA256SUMS.sig
```

---

## 4. Verifying & Deploying Inside the Air-Gapped Enclave

After transferring `./bundle/` across the approved media transfer diode/station:

### Step 1: Verify Bundle Integrity Before Loading

```bash
cosign verify-blob \
  --key /etc/govshield/keys/release-cosign.pub \
  --signature ./bundle/SHA256SUMS.sig \
  ./bundle/SHA256SUMS

sha256sum -c ./bundle/SHA256SUMS
```

### Step 2: Load Images into Local Harbor / OCI Registry

```bash
for archive in ./bundle/*.oci.tar; do
  name=$(basename "$archive" .oci.tar)
  skopeo copy "oci-archive:${archive}" "docker://harbor.enclave.local/govshield/${name}:v2.4.0"
done
```

### Step 3: Initialize PostgreSQL + TimescaleDB & Lock Migrations

Ensure `sslmode=verify-full`, a dedicated non-superuser application role with `NOBYPASSRLS`, and execute migrations in strict numeric order:

```bash
export DATABASE_URL="postgresql://govshield_app:${DB_PASS}@pg-primary.enclave.local:5432/govshield?sslmode=verify-full&sslrootcert=/etc/govshield/ca.crt"
bash database/verify_migration_checksums.sh
for f in database/migrations/[0-9][0-9][0-9]_*.sql; do
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"
done
```

### Step 4: Deploy with Air-Gapped Helm Overlay

```bash
helm upgrade --install govshield ./infrastructure/helm/govshield \
  --namespace govshield-prod \
  --create-namespace \
  -f ./infrastructure/helm/govshield/values-airgapped.yaml \
  --set global.imageRegistry=harbor.enclave.local/govshield \
  --set ai.provider=local \
  --set ai.localEndpoint=http://vllm-service.govshield-ai.svc.cluster.local:8000 \
  --set security.egressPolicy=deny-all \
  --atomic \
  --timeout 10m
```

---

## 5. Post-Deployment Air-Gap Verification Checklist

Run these live checks inside the enclave before declaring the installation ready for operational acceptance:

1. **Zero-Egress Verification:** Execute a test pod in `govshield-prod` attempting DNS lookup and TCP egress to external IPs — confirm `NetworkPolicy` drops 100% of external packets.
2. **Database RLS Verification:** Connect as `govshield_app` (`NOBYPASSRLS`), set `app.current_tenant_id = 'tenant-a'`, and verify zero rows from `'tenant-b'` are returned.
3. **MinIO WORM Lock Check:** Attempt `s3:DeleteObject` on a committed forensic artifact and confirm MinIO rejects the deletion with `AccessDenied` under `COMPLIANCE` retention lock.
4. **AI Local Inference & Kill Switch Check:** Confirm `/api/v1/ai/triage` hits local vLLM/Ollama with zero external DNS queries, then toggle `GLOBAL` kill switch and verify immediate `HTTP 503` fail-closed response.
5. **Health & Readiness Probes:** Confirm `/api/health` returns minimized `{"status":"ok"}` while `/api/health/details` requires authenticated `PLATFORM_SUPER_ADMIN`.
