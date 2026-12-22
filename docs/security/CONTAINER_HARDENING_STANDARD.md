# Container Hardening & Supply-Chain Standard

## Audited Existing Dockerfiles (6/6)
- All 6 Dockerfiles are **multi-stage** and **SHA-256 digest-pinned**.
- Runtime containers run as **non-root** (`UID 1001` or `10001`).
- `services/api/Dockerfile`: `python:3.11-slim` pinned, root-owned read-only `./app` & `./rules`, `USER 1001:1001`, healthcheck configured.
- `services/ingest/Dockerfile`: `golang:1.23-alpine` builder → `alpine:3.21` runner, `CGO_ENABLED=0`, `-trimpath -ldflags="-s -w"`, `USER 1001:1001`.
- **Known Defect (`DEF-004`):** `go.sum` files require generation on a Go 1.23 CI runner (`go mod tidy && go mod verify`).

## Nuitka / Cython Compilation Feasibility Evaluation
- **Recommendation:** **Defer** enabling Nuitka/Cython for `govshield-api` until dedicated CI build benchmarks prove ABI compatibility with `PyJWT[crypto]`, `fastapi`, `pydantic`, and `uvicorn`.
- **Rationale:** Python binary compilation increases build complexity, debugging friction, and platform-matrix maintenance while offering deterrence rather than absolute reverse-engineering prevention. Combine digest-pinned non-root containers, Cosign signing, SBOM (Syft), and Trivy scanning first.

## Required CI Release Checks (External Runners)
- `syft` SBOM generation (SPDX/CycloneDX).
- `trivy` vulnerability & secret scan (fail on CRITICAL/HIGH unpatched).
- `cosign` keyless/KMS container image signing & provenance attestation.
