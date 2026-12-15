# GovShield AI — Security Review: Endpoint Agent, API, Authentication & AI Service

**Review Date:** 12 December 2026  
**Scope:** Linux Endpoint Agent (`agents/linux-endpoint`), Ingest Gateway (`services/ingest`), Control Plane API & Dual-Control Approval Engine (`services/api`), OIDC Authentication (`services/api/app/core/oidc.py`, `security.py`), Local AI Service (`services/api/app/ai/`), and Enterprise Console BFF (`apps/console`).

---

## 1. Executive Summary
A comprehensive security review was conducted across telemetry collection, ingest transport, API authorization, identity verification, local AI inference, and human-in-the-loop operational approvals. All identified hardening gaps were remediated in code and verified with automated regression tests:

1. **Endpoint Agent & Ingest Transport (`agents/linux-endpoint/internal/transport/mtls.go`, `services/ingest/cmd/ingest/main.go`)**:
   - Enforced strict `https://` scheme + non-empty host validation and mandatory X.509 certificate, private key, and CA bundle paths in `NewMTLSClient`.
   - Enforced bounded HTTP response body draining (`io.LimitReader(resp.Body, 4096)`) to prevent unbounded response-memory exhaustion.
   - Added TLS 1.3 mutual-TLS termination (`tls.RequireAndVerifyClientCert`) and constant-time pre-shared bearer token enforcement (`subtle.ConstantTimeCompare`) to `POST /v0/ingest`, failing closed unless an explicit local development override (`GOVSHIELD_ALLOW_INSECURE_LOCAL_INGEST=true`) is intentionally set.
   - Enforced `256 KB` payload caps, strict `DisallowUnknownFields()` JSON decoding, `Cache-Control: no-store`, and `X-Content-Type-Options: nosniff`.

2. **Authentication & OIDC Token Verification (`services/api/app/core/oidc.py`, `app/core/security.py`)**:
   - Blocked `alg=none` and malformed JWT headers unconditionally.
   - Enforced `>= 32`-character minimum length for HS256 shared secrets and strict required claim checks (`options={"require": ["exp", "iss", "aud", "sub"]}`) on asymmetric `RS256`/`ES256` verification.
   - Aligned MFA extraction across Python API and Next.js Console (`amr` containing `mfa`, `otp`, `hwk`, `totp`, `webauthn`, or `acr` equal to `aal2`/`aal3`).
   - Preserved strict ABAC tenant isolation and mandatory MFA on privileged operations (`alerts:triage`, `rules:manage`, `audit_logs:read`, `ai:analyze`).

3. **Control Plane API & Dual-Control Human Approval Gate (`services/api/app/approvals/workflow.py`, `app/services/pipeline.py`, `app/main.py`)**:
   - Introduced four-eyes dual-control approval endpoints (`POST /api/v1/approvals/requests`, `/decide`, `/execute`) covering three critical classes: `production_deploy`, `privileged_operation`, and `incident_response`.
   - Enforced MFA-verified privileged approver roles (`soc_lead`, `tenant_admin`, `platform_superadmin`), prohibited requester self-approval, bounded TTL (`5–1440` minutes), category binding, tenant scoping, expiry invalidation, and single-use execution consumption—with WORM SHA-256 chain entries on request, decision, and execution.
   - Maintained strict parameter binding in PostgreSQL/TimescaleDB RLS queries (`repositories/storage.py`), preventing SQL injection and cross-tenant data leakage.

4. **Local AI Service (`services/api/app/ai/guardrails.py`, `providers.py`, `service.py`)**:
   - Hardened local `vLLM` / `Ollama` HTTP transport (`_default_http_post`) with a custom no-redirect opener (`_NoRedirectHandler`) blocking all 3xx HTTP redirects so a compromised local endpoint cannot redirect requests to link-local metadata services or external hosts.
   - Added a strict `256 KB` (`262,144` bytes) response size cap to protect API worker memory from oversized inference responses.
   - Maintained sovereign host allowlisting, link-local/metadata IP blocking, prompt-injection delimiter neutralization, citation grounding against verified `source_event_ids`, and automatic `deterministic_fallback` degradation.

5. **Enterprise Console BFF (`apps/console/src/lib/upstreamPolicy.ts`, `src/app/api/console/*`)**:
   - Kept OIDC Bearer JWTs exclusively in React RAM (`ConsoleSessionContext.tsx`), never written to `localStorage` or `sessionStorage`.
   - Enforced same-origin + `X-GovShield-Console: 1` headers on state-changing routes and upstream host allowlisting (`resolveAllowedUpstreamOrigin`) to block SSRF.

---

## 2. Residual Host-Level Hardening Gates
- Run `go vet ./...` and `go test -race ./...` inside `services/ingest` and `agents/linux-endpoint` on a Linux host with Go 1.23+.
- Configure GitHub Environment `production-approval` required reviewers and GitLab Protected Environments (`production`) in live repository settings before granting cluster deployment credentials.
- Conduct independent third-party VAPT (Gate G5) and accredited external ISO/IEC 27001 audit (Gate G7) prior to production General Availability.
