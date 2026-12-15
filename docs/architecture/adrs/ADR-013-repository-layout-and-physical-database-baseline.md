# ADR-013: Repository Layout & Physical Database Design Baseline

- **Status:** Proposed / Approved Baseline
- **Date:** 13 December 2026
- **Reference:** GovShield AI System Architecture & Engineering Specification v2.0 (Appendices E & F)

## Context
To ensure GovShield AI operates as a sovereign, enterprise-scale national cybersecurity platform across public, SOC, privileged-management and collector trust domains, we adopt the recommended monorepo repository layout (Appendix E) and the bounded-context physical database design baseline with PostgreSQL Row-Level Security (Appendix F).

## Monorepo Layout Structure (Appendix E)
The repository is structured to cleanly separate deployable applications from shared domain contracts and infrastructure:
- `apps/`: public-web, soc-web, command-web, docs-public, control-plane-api
- `services/`: ingestion-gateway, normalization-worker, detection-engine, threat-intel-connectors, evidence-worker, soar-orchestrator, ai-gateway, audit-verifier, site-collector, ot-collector
- `packages/`: api-contracts, event-schemas, authz, crypto-adapters, observability, policy, shared-types
- `database/`: migrations, policies, seeds, tests
- `deploy/`: helm, kustomize, network, admission, clusters
- `infra/`: modules, environments
- `security/`: threat-models, sbom-policy, signing, test-plans
- `tests/`: unit, contract, integration, e2e, tenant-isolation, performance, resilience, chaos, ai-evaluation, ot-lab
- `docs/`: architecture/adrs, data-governance, runbooks/operations

### Ownership Rules (Appendix E.1)
1. **CODEOWNERS:** Enforced for identity, cryptography, authorization, tenant isolation, ingestion, evidence, AI, OT and deployment-sensitive paths.
2. **Shared Packages:** Restricted to contracts and libraries; no privileged cross-domain business logic or universal database access.
3. **Isolation:** Public-web and public documentation pipelines must not receive SOC secrets, signing keys, production telemetry or management-plane credentials.

## Physical Database Design Baseline (Appendix F)
Schema ownership follows strict bounded contexts across 13 PostgreSQL schemas:
- `org`: organizations, tenants, memberships, org_settings
- `asset`: assets, asset_relationships, asset_owners, asset_tags, asset_criticality
- `source`: collectors, connectors, source_credentials_refs, source_health, source_cursors
- `telemetry`: security_events, event_receipts, event_schemas, processing_offsets
- `detection`: rule_packs, rules, rule_versions, rule_tests, deployments, detections
- `soc`: alerts, alert_events, incidents, incident_tasks, incident_timeline, assignments
- `intel`: feeds, feed_runs, indicators, indicator_relationships, sightings, markings
- `exposure`: vulnerabilities, findings, affected_assets, remediation_tasks, exceptions
- `evidence`: evidence_items, acquisitions, manifests, custody_events, access_events, legal_holds, exports
- `automation`: playbooks, playbook_versions, executions, approvals, action_results
- `ai`: model_registry, prompt_templates, invocations, evaluations, human_reviews
- `audit`: audit_events, audit_checkpoints, verifier_runs, signing_key_refs
- `governance`: controls, control_mappings, assessments, evidence_links, findings, corrective_actions

### Key & RLS Conventions (Appendix F.1 - F.3)
- Tenant-owned tables carry `tenant_id UUID NOT NULL` and `organization_id` where appropriate.
- Composite primary keys `PRIMARY KEY (tenant_id, id)` for tenant-owned parent rows.
- PostgreSQL Row-Level Security (`ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`) enforced on every tenant-bearing table using session settings (`app.tenant_id`).
