# Enterprise IP Protection Architecture — GovShield AI Technologies

- **Copyright Owner:** GovShield AI Technologies
- **Repository License:** Proprietary — All rights reserved (root `/LICENSE`)
- **Package Manifests:** `package.json`, `apps/console/package.json`, `apps/corporate-web/package.json` all enforce `"private": true` and `"license": "SEE LICENSE IN LICENSE"`

## Defense-in-Depth IP Protection Layers
1. **Legal & Contractual Layer:** Root proprietary `LICENSE`, private npm workspace manifests, non-open-source notices.
2. **Cryptographic Licensing Layer (`ADR-018`):** Asymmetric **Ed25519 `GS2`** offline license verification (`services/api/app/commercial/licensing.py`, `services/ingest/internal/license/verifier.go`). Deployed nodes hold **only public verification keys**.
3. **Detached Export Watermarking (`services/api/app/commercial/watermarking.py`):** Signed provenance manifests bound to `tenant_id`, `build_id`, `product_version`, and SHA-256 digest **without mutating raw forensic evidence**.
4. **Model Artifact Protection (`ADR-019`):** Signed `ModelManifest v1` + SHA-256 + Ed25519 + pluggable KMS/HSM/air-gapped envelope encryption interface.
5. **Container Hardening & Supply Chain:** Multi-stage, digest-pinned, non-root Dockerfiles (`UID 1001`/`10001`), read-only root filesystems, SBOM/Cosign/Trivy CI hooks.

## Security Realism Disclosure
No software control makes reverse engineering or inspection **impossible** against an adversary with physical or root-level host control. GovShield AI combines technical deterrence, cryptographic integrity, tamper detection, and legal/contractual controls.
