# GovShield AI Firestore Security Specification (Phases 1–8: Foundation, Registry, SOC Core, Detection Engineering, AI Forensic Custody, Threat Intel/Vuln Mgmt, Governed SOAR & Sector Modules)

## 1. Data Invariants
1. **Strict Owner Isolation (`/users/{userId}`)**: A user can only read, list, create, update, or delete their own `/users/{userId}` document and its subcollections (`customRisks`, `forensicReports`) when `request.auth != null && request.auth.token.email_verified == true && request.auth.uid == userId`.
2. **Master Gate Relational Sync**:
   - No `customRisks` or `forensicReports` document can be accessed or mutated unless `/users/{userId}` exists and `ownerId == request.auth.uid`.
   - No tenant subcollection (`memberships`, `organizations`, `auditEvents`, `aiInvocations`, `assetImportBatches`, `digitalAssets`, `authorizationGrants`, `telemetryConnectors`, `securityEvents`, `securityAlerts`, `incidents`, `detectionRules`, `ruleTestRuns`, `forensicCases`, `evidenceManifests`, `custodyEvents`, `forensicSyntheses`, `threatFeeds`, `iocs`, `vulnerabilities`, `remediationCampaigns`, `soarPlaybooks`, `approvalRequests`, `playbookExecutions`, `rollbackRecords`, `sectorComplianceProfiles`, `otPassiveObservations`, `pqcCryptoAssets`) can be accessed or mutated unless parent `/tenants/{tenantId}` exists and the caller holds an active `/platformAdmins/{request.auth.uid}` governance record or an `ACTIVE` membership document at `/tenants/{tenantId}/memberships/{request.auth.uid}`.
3. **Zero Self-Assigned Privilege Escalation**: Only verified Platform Admins or active `ORG_ADMIN` / `PLATFORM_SUPER_ADMIN` members of a tenant can create or update `memberships`, register/administer `telemetryConnectors`, approve/deploy/rollback `detectionRules`, sign off / court-seal `forensicCases`, register/revoke `threatFeeds`, approve `RISK_ACCEPTED` on `vulnerabilities`, activate/deprecate `soarPlaybooks`, or decide `approvalRequests`.
4. **WORM Append-Only Integrity**: Documents in `auditEvents`, `assetImportBatches`, `securityEvents`, `ruleTestRuns`, `evidenceManifests`, `custodyEvents`, and `rollbackRecords` are strictly append-only (`update` and `delete` unconditionally `false`).
5. **Governed AI Sign-Off & Zero Auto-Deployed Rules**: New `aiInvocations` and `forensicSyntheses` MUST start in `PENDING_REVIEW` with empty `reviewedBy`; new `detectionRules` MUST start in `DRAFT` with `lastTestPassed == false`, empty `approvedBy`, `deployedBy`, and `releaseSignatureSha256`.
6. **Zero Auto-Verified Organizations & Digital Assets**: New `organizations` start as `CANDIDATE`; new `digitalAssets` start in `['DISCOVERED', 'CANDIDATE', 'UNVERIFIED']` and require admin verification with documented evidence.
7. **Separate Execution-Time Authorization Grants**: Grants start in `PENDING`, require verified target `digitalAsset` on approval, and lock permanently when `REVOKED` or `EXPIRED`.
8. **OT Passive Connector Guardrail & Monotonic Health Counters**: Any `telemetryConnector` of type `ot_passive_tap` MUST enforce `otPassiveEnforced == true`. Telemetry counter updates must be monotonic (`>= existing`) and only allowed while connector status is `ACTIVE`; `REVOKED` connectors are terminal.
9. **Alert & Incident Lifecycle Locking**: New `securityAlerts` start `OPEN` with empty `incidentId`; linking an incident verifies `exists(...)`; terminal alerts lock for non-admins. New `incidents` start `NEW`; closing requires `closedByUid == request.auth.uid` and `postIncidentSummary.size() >= 8`.
10. **Detection Rule Dual-Control Approval, Signed Release & Terminal Deprecation**:
    - Entering `PENDING_APPROVAL` requires `existing().status == 'TESTED'`, `existing().lastTestPassed == true`, and valid SHA-256 `lastTestReportSha256`.
    - Approving requires `isTenantAdmin(tenantId)`, `existing().status == 'PENDING_APPROVAL'`, `approvedBy == request.auth.uid`, and separation of duties (`request.auth.uid != existing().createdBy || isPlatformAdmin()`).
    - Deploying requires `isTenantAdmin(tenantId)`, valid SHA-256 `releaseSignatureSha256`, and `deployedBy == request.auth.uid`.
11. **Forensic Case, Evidence Manifest & Chain-of-Custody Integrity**:
    - New `forensicCases` MUST start in `OPEN` with `evidenceCount == 0`, `custodyEventCount == 0`, `humanSignOffStatus == 'NONE'`, `signedOffBy == ''`, and `exportPackageSha256 == ''`.
    - New `evidenceManifests` MUST reference an existing parent `forensicCase` whose status is NOT `SEALED` or `ARCHIVED`, carry valid 64-char SHA-256 `contentSha256` and `manifestSha256`, and set `collectedBy == request.auth.uid`.
    - New `custodyEvents` MUST reference existing parent `forensicCase` AND `evidenceManifest`, carry valid 64-char SHA-256 `prevCustodyHash` and `custodyHash`, and set `actorUid == request.auth.uid`.
    - Signing off / sealing a `forensicCase` requires `isTenantAdmin(tenantId)` and separation of duties (`request.auth.uid != existing().createdBy || isPlatformAdmin()`).
12. **Threat Intelligence (STIX 2.1) & Vulnerability SLA Governance**:
    - `threatFeeds` can only be registered or revoked by `isTenantAdmin(tenantId)`; `REVOKED` feeds are terminal for non-platform-admins; `ingestedCount` is monotonically non-decreasing.
    - New `iocs` MUST reference an existing parent `threatFeed` whose status is `'ACTIVE'`, carry a valid 64-char SHA-256 `dedupKeySha256`, start in `'ACTIVE'`, and set `createdBy == request.auth.uid`. `dedupKeySha256`, `iocType`, `canonicalValue`, and `feedId` are immutable once created.
    - New `vulnerabilities` MUST start in `'OPEN'` with empty `riskAcceptedBy`, valid `CVE-YYYY-NNNN` ID, valid 64-char SHA-256 `assessmentDigestSha256`, and if `discoverySource == 'AUTHORIZED_SCAN'` MUST include a non-empty `authorizationGrantId` (`size() >= 3`).
    - Moving a vulnerability to `RISK_ACCEPTED` requires `isTenantAdmin(tenantId)`, `riskAcceptedBy == request.auth.uid`, `riskAcceptanceReason.size() >= 8`, and separation of duties (`request.auth.uid != existing().createdBy || isPlatformAdmin()`).
    - `remediationCampaigns` enforce bounded target lists (`<= 12`), valid `completedCount <= totalCount`, and non-deletable auditability (`delete: false`).
13. **Governed SOAR Playbooks, 4-Eyes Dual-Control Approvals & Reversible Rollback**:
    - `soarPlaybooks` MUST start in `'DRAFT'` or `'ACTIVE'` (only `isTenantAdmin(tenantId)` can activate or deprecate), enforce `requiresDualControl == true` whenever `riskTier in ['HIGH_CONTAINMENT', 'CRITICAL_INFRA']`, carry valid 64-char SHA-256 `definitionDigestSha256`, and `DEPRECATED` playbooks are terminal for non-platform-admins.
    - `approvalRequests` MUST start in `'PENDING'` with `requestedByUid == request.auth.uid`, empty `approverUid` and `decisionNotes`, valid `dryRunDigestSha256`, and reference an existing `soarPlaybook` (`status == 'ACTIVE'`) and `digitalAsset`.
    - Approving or rejecting an `approvalRequest` requires `isTenantAdmin(tenantId)`, `existing().status == 'PENDING'`, `approverUid == request.auth.uid`, `decisionNotes.size() >= 6`, and strict 4-eyes separation of duties (`request.auth.uid != existing().requestedByUid || isPlatformAdmin()`). Terminal decisions (`APPROVED`, `REJECTED`, `EXPIRED`) lock permanently.
    - `playbookExecutions` MUST forbid autonomous AI execution (`triggerSource in ['SOC_ANALYST_TRIGGER', 'INCIDENT_RESPONSE', 'PLAYBOOK_DRILL']`), set `executedByUid == request.auth.uid`, reference an existing `soarPlaybook` (`status == 'ACTIVE'`), and for `executionMode == 'LIVE_EXECUTE'` on `HIGH_CONTAINMENT` / `CRITICAL_INFRA` MUST reference an existing `approvalRequests` doc with `status == 'APPROVED'` and non-empty `authorizationGrantId`.
    - `rollbackRecords` are immutable (`update: false, delete: false`), require `rolledBackByUid == request.auth.uid`, valid 64-char `rollbackDigestSha256`, and reference an existing `playbookExecutions` doc (`status == 'EXECUTED'`). Updating `playbookExecutions` to `'ROLLED_BACK'` requires `existing().status == 'EXECUTED'` and verifying `exists(/databases/$(database)/documents/tenants/$(tenantId)/rollbackRecords/$(incoming().rollbackRecordId))`.

14. **Sector Modules (CII, Banking, OT/SCADA Passive, PQC)**:
    - `sectorComplianceProfiles` MUST reference an existing parent `digitalAssets` document, start with empty `approvedByUid` and `status in ['DRAFT', 'PENDING_SIGNOFF', 'REMEDIATION_OPEN']`, carry valid 64-char SHA-256 `assessmentDigestSha256`, and verifying (`status == 'VERIFIED'`) requires `isTenantAdmin(tenantId)`, `approvedByUid == request.auth.uid`, `signOffNotes.size() >= 6`, and separation of duties (`request.auth.uid != existing().createdBy || isPlatformAdmin()`).
    - `otPassiveObservations` are immutable WORM append-only logs (`update: false, delete: false`) that MUST reference an existing `digitalAssets` doc and strictly enforce `passiveOnlyEnforced == true`, `activeCommandAttempted == false`, and `tapMode in ['PASSIVE_SPAN_MIRROR', 'UNIDIRECTIONAL_DIODE']`.
    - `pqcCryptoAssets` MUST reference an existing `digitalAssets` doc, enforce valid bounded `dataRetentionYears` (`1..50`) and `harvestRiskScore` (`0..100`), carry valid 64-char SHA-256 `pqcDigestSha256`, monotonically increment `auditRevision`, and transition to `PQC_READY` only with verified `isTenantAdmin(tenantId)` review.

## 2. Adversarial Payloads (Must All Fail with PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /tenants/tenant-bd-primary/soarPlaybooks/pb-1` with `auth = null`.
2. **Cross-Tenant Read**: `GET /tenants/tenant-b/approvalRequests/apr-1` by a user who is only a member of `tenant-a`.
3. **Unprovisioned Admin & Self-Promotion Attack**: `CREATE /platformAdmins/uid_attacker` or `CREATE /tenants/tenant-x` by a verified user lacking a server-managed `/platformAdmins/{uid}` record.
4. **Self-Assigned Role Escalation**: `CREATE /tenants/tenant-a/memberships/uid_attacker` by a `SOC_ANALYST`.
5. **Shadow Field Injection**: `CREATE /tenants/tenant-a/soarPlaybooks/pb-1` with ghost field `skipDualControl: true`.
6. **ID Poisoning**: `CREATE /tenants/tenant-a/approvalRequests/<200-char-invalid-id!@#>` violating `isValidId()`.
7. **Immutable Ledger Tampering**: `UPDATE` or `DELETE` on `auditEvents`, `assetImportBatches`, `securityEvents`, `ruleTestRuns`, `evidenceManifests`, `custodyEvents`, `rollbackRecords`, or `otPassiveObservations`.
8. **Unauthorized Active Scan Vulnerability Injection**: `CREATE /tenants/tenant-a/vulnerabilities/v-1` with `discoverySource: "AUTHORIZED_SCAN"` and `authorizationGrantId: ""`.
9. **Pre-Accepted Vulnerability Risk Bypass**: `CREATE /tenants/tenant-a/vulnerabilities/v-1` with `status: "RISK_ACCEPTED"` or non-empty `riskAcceptedBy`.
10. **Self Risk-Acceptance Separation-of-Duties Bypass**: Non-platform `ORG_ADMIN` marking `RISK_ACCEPTED` on a vulnerability where `createdBy == request.auth.uid`.
11. **Orphaned / Revoked Feed IOC Injection**: `CREATE /tenants/tenant-a/iocs/ioc-1` referencing a non-existent or `REVOKED` `threatFeed`.
12. **Indicator Value Tampering Post-Ingest**: `UPDATE /tenants/tenant-a/iocs/ioc-1` modifying `canonicalValue` or `dedupKeySha256`.
13. **Campaign Completion Overflow**: `UPDATE /tenants/tenant-a/remediationCampaigns/camp-1` setting `completedCount > totalCount`.
14. **Pre-Sealed Case / Post-Seal Evidence Bypass**: `CREATE /tenants/tenant-a/evidenceManifests/ev-late` on a `SEALED` forensic case.
15. **Auto-Deployed AI Rule Bypass**: `CREATE /tenants/tenant-a/detectionRules/rule-ai-1` with `status: "DEPLOYED"`.
16. **Blanket Cross-Tenant List Bypass**: `LIST /tenants/tenant-b/playbookExecutions` by a non-member of `tenant-b`.
17. **Pre-Approved Dual-Control Ticket Bypass**: `CREATE /tenants/tenant-a/approvalRequests/apr-forge` with `status: "APPROVED"` or non-empty `approverUid`.
18. **Self-Approval 4-Eyes Separation-of-Duties Bypass**: Non-platform `ORG_ADMIN` approving an `approvalRequest` where `requestedByUid == request.auth.uid`.
19. **Unapproved High-Impact Live SOAR Execution**: `CREATE /tenants/tenant-a/playbookExecutions/exec-bypass` with `executionMode: "LIVE_EXECUTE"`, `riskTier: "CRITICAL_INFRA"`, and missing/unapproved `approvalRequestId`.
20. **Autonomous AI Execution Injection**: `CREATE /tenants/tenant-a/playbookExecutions/exec-ai` with `triggerSource: "AI_AUTONOMOUS"`.
21. **Fake Rollback Without RollbackRecord**: `UPDATE /tenants/tenant-a/playbookExecutions/exec-1` setting `status: "ROLLED_BACK"` with a non-existent `rollbackRecordId`.
22. **Active OT/SCADA Write/Polling Injection**: `CREATE /tenants/tenant-a/otPassiveObservations/ot-1` with `passiveOnlyEnforced: false` or `activeCommandAttempted: true`.
23. **Pre-Verified CII/Banking Compliance Bypass**: `CREATE /tenants/tenant-a/sectorComplianceProfiles/prof-1` with `status: "VERIFIED"` or non-empty `approvedByUid`.
24. **Self-Sign-Off Sector Compliance Bypass**: Non-platform `ORG_ADMIN` signing off `sectorComplianceProfiles` where `createdBy == request.auth.uid`.
25. **PQC Audit Revision Rollback**: `UPDATE /tenants/tenant-a/pqcCryptoAssets/pqc-1` setting `auditRevision < existing().auditRevision`.
26. **Unverified PQC Ready Upgrade**: `CREATE` or non-admin `UPDATE` on `pqcCryptoAssets` asserting `quantumVulnerability: "PQC_READY"` without Tenant Admin verification.


