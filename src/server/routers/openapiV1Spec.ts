/**
 * OpenAPI 3.0.3 specification for GovShield AI Express /api/v1 endpoints.
 * Extracted from src/server/v1Router.ts to keep routing logic modular and auditable.
 */

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

interface OpenApiOperationSpec {
  summary: string;
  tags: string[];
  security?: Array<Record<string, string[]>>;
  parameters?: Array<Record<string, unknown>>;
  requestBody?: Record<string, unknown>;
  responses: Record<string, unknown>;
}

const BEARER_SECURITY = [{ bearerAuth: [] }];

function buildAuthResponses(okDescription: string, includeConflict = false): Record<string, unknown> {
  const responses: Record<string, unknown> = {
    '200': {
      description: okDescription,
      content: { 'application/json': { schema: { type: 'object' } } },
    },
    '400': { $ref: '#/components/responses/ProblemDetails' },
    '401': { $ref: '#/components/responses/ProblemDetails' },
    '403': { $ref: '#/components/responses/ProblemDetails' },
  };
  if (includeConflict) {
    responses['409'] = { $ref: '#/components/responses/ProblemDetails' };
  }
  return responses;
}

function op(
  summary: string,
  tag: string,
  options?: {
    public?: boolean;
    okDescription?: string;
    includeConflict?: boolean;
    withBody?: boolean;
    pathParams?: string[];
  },
): OpenApiOperationSpec {
  const isPublic = options?.public ?? false;
  const spec: OpenApiOperationSpec = {
    summary,
    tags: [tag],
    responses: isPublic
      ? {
          '200': {
            description: options?.okDescription ?? 'OK',
            content: { 'application/json': { schema: { type: 'object' } } },
          },
        }
      : buildAuthResponses(options?.okDescription ?? 'OK', options?.includeConflict),
  };
  if (!isPublic) {
    spec.security = BEARER_SECURITY;
  }
  if (options?.pathParams && options.pathParams.length > 0) {
    spec.parameters = options.pathParams.map((name) => ({
      name,
      in: 'path',
      required: true,
      schema: { type: 'string' },
    }));
  }
  if (options?.withBody) {
    spec.requestBody = {
      required: true,
      content: { 'application/json': { schema: { type: 'object' } } },
    };
  }
  return spec;
}

export const V1_OPENAPI_SPEC = {
  openapi: '3.0.3',
  info: {
    title: 'GovShield AI Express Control-Plane API (Track B)',
    version: '1.0.0',
    description:
      'REST API contract for the GovShield AI Track B Express /api/v1 backend serving SOC, SIEM, Detection Engineering, Digital Forensics, Sector Infrastructure, Platform Administration, Governance, Assurance, Federated Benchmarking, and Multi-SIEM Transpiler workflows.',
  },
  servers: [{ url: '/api/v1', description: 'Track B API v1 base path' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Firebase ID token or server-verified OIDC JWT with custom RBAC/MFA claims.',
      },
    },
    responses: {
      ProblemDetails: {
        description: 'RFC 9457 Problem Details error response',
        content: {
          'application/problem+json': {
            schema: {
              type: 'object',
              required: ['type', 'title', 'status'],
              properties: {
                type: { type: 'string' },
                title: { type: 'string' },
                status: { type: 'integer' },
                detail: { type: 'string' },
                instance: { type: 'string' },
                correlationId: { type: 'string' },
              },
            },
          },
        },
      },
    },
  },
  paths: {
    '/openapi.json': {
      get: op('Return OpenAPI 3.0.3 contract for /api/v1', 'Platform', { public: true }),
    },
    '/me': {
      get: op('Return authenticated operator profile and effective portal scope', 'Identity'),
    },
    '/session': {
      get: op('Inspect current verified session metadata and MFA posture', 'Identity'),
    },
    '/navigation': {
      get: op('Return permission-scoped navigation manifest for the caller', 'Identity'),
    },
    '/command/overview': {
      get: op('Return agency-level command portal overview metrics', 'Command'),
    },
    '/platform/readiness': {
      get: op('Return server-verified subsystem readiness posture', 'Platform'),
    },
    '/events/stream': {
      get: op('Server-Sent Events stream for authenticated workspace updates', 'Platform'),
    },
    '/auth/step-up/verify': {
      post: op('Verify step-up MFA challenge for privileged actions', 'Identity', { withBody: true }),
    },
    '/auth/logout': {
      post: op('Revoke the current session token server-side', 'Identity'),
    },
    '/auth/logout-all': {
      post: op('Revoke all active sessions for the authenticated operator', 'Identity'),
    },
    '/audit/hash-entry': {
      post: op('Compute canonical SHA-256 hash-chain entry for an audit event', 'Audit', { withBody: true }),
    },
    '/audit/verify-jobs': {
      post: op('Queue or run Merkle/hash-chain integrity verification', 'Audit', { withBody: true }),
    },
    '/audit/reconcile-chain': {
      post: op('Reconcile audit chain segments and report divergence', 'Audit', { withBody: true }),
    },
    '/ai/analysis-requests': {
      post: op('Submit governed AI analysis request with redaction and guardrails', 'AI Governance', { withBody: true }),
    },
    '/ai/governance/audit-inference': {
      post: op('Record governed AI inference provenance entry', 'AI Governance', { withBody: true }),
    },
    '/ai/governance/list-logs': {
      get: op('List AI governance audit logs for authorized portals', 'AI Governance'),
    },
    '/ai/kill-switch/status': {
      get: op('Inspect 5-level runtime AI kill-switch posture', 'AI Kill Switch'),
    },
    '/ai/kill-switch/global': {
      post: op('Toggle global AI kill switch (MFA + dual-control gated)', 'AI Kill Switch', { withBody: true, includeConflict: true }),
    },
    '/ai/kill-switch/external-egress': {
      post: op('Toggle external AI provider egress switch', 'AI Kill Switch', { withBody: true, includeConflict: true }),
    },
    '/ai/kill-switch/model': {
      post: op('Disable or re-enable an individual AI model', 'AI Kill Switch', { withBody: true }),
    },
    '/ai/kill-switch/feature': {
      post: op('Disable or re-enable an individual AI capability flag', 'AI Kill Switch', { withBody: true }),
    },
    '/ai/kill-switch/agency': {
      post: op('Toggle tenant/agency-scoped AI kill switch', 'AI Kill Switch', { withBody: true }),
    },
    '/ai/kill-switch/break-glass/review': {
      post: op('Post-action review of emergency AI kill-switch break-glass event', 'AI Kill Switch', { withBody: true }),
    },
    '/registry/taxonomy': {
      get: op('Return asset registry taxonomy and verification transitions', 'Registry'),
    },
    '/registry/stage-import': {
      post: op('Stage candidate asset import batch for verification', 'Registry', { withBody: true }),
    },
    '/authorizations/evaluate': {
      post: op('Evaluate authorization gate decision for an asset activity', 'Registry', { withBody: true }),
    },
    '/siem/pipeline-spec': {
      get: op('Return OCSF SIEM pipeline normalization specification', 'SIEM'),
    },
    '/siem/connectors': {
      get: op('List registered telemetry connectors for the tenant', 'SIEM'),
      post: op('Register a new telemetry connector', 'SIEM', { withBody: true }),
    },
    '/siem/connectors/{connectorId}/status': {
      patch: op('Update telemetry connector status', 'SIEM', { pathParams: ['connectorId'], withBody: true }),
    },
    '/siem/events': {
      get: op('Query normalized OCSF security events', 'SIEM'),
    },
    '/siem/ingest': {
      post: op('Ingest normalized security event batch', 'SIEM', { withBody: true }),
    },
    '/siem/alerts': {
      get: op('List correlated SOC alerts', 'SIEM'),
    },
    '/siem/correlate': {
      post: op('Run baseline alert correlation over recent events', 'SIEM', { withBody: true }),
    },
    '/siem/alerts/{alertId}/triage': {
      post: op('Triage an alert with analyst disposition', 'SIEM', { pathParams: ['alertId'], withBody: true }),
    },
    '/siem/alerts/{alertId}/promote': {
      post: op('Promote triaged alert into an incident', 'SIEM', { pathParams: ['alertId'], withBody: true }),
    },
    '/siem/incidents': {
      get: op('List active and archived security incidents', 'SIEM'),
      post: op('Create a new security incident', 'SIEM', { withBody: true }),
    },
    '/siem/incidents/{incidentId}/transition': {
      post: op('Transition incident lifecycle status', 'SIEM', { pathParams: ['incidentId'], withBody: true }),
    },
    '/siem/mitre-coverage': {
      get: op('Return MITRE ATT&CK coverage summary', 'SIEM'),
    },
    '/siem/audit-logs': {
      get: op('List immutable SIEM operational audit logs', 'SIEM'),
    },
    '/detections/rules': {
      get: op('List detection engineering rules', 'Detections'),
      post: op('Create a draft detection rule', 'Detections', { withBody: true }),
    },
    '/detections/rules/{ruleId}/validate': {
      post: op('Validate a detection rule syntax and schema', 'Detections', { pathParams: ['ruleId'], withBody: true }),
    },
    '/detections/rules/{ruleId}/test-run': {
      post: op('Execute detection rule test suite and persist results', 'Detections', { pathParams: ['ruleId'], withBody: true }),
    },
    '/detections/rules/{ruleId}/submit-approval': {
      post: op('Submit tested detection rule for dual-control approval', 'Detections', { pathParams: ['ruleId'], withBody: true }),
    },
    '/detections/rules/{ruleId}/approve': {
      post: op('Approve detection rule for deployment', 'Detections', { pathParams: ['ruleId'], withBody: true }),
    },
    '/detections/rules/{ruleId}/deploy': {
      post: op('Deploy approved detection rule version', 'Detections', { pathParams: ['ruleId'], withBody: true }),
    },
    '/detections/rules/{ruleId}/rollback': {
      post: op('Rollback detection rule to a previous signed version', 'Detections', { pathParams: ['ruleId'], withBody: true }),
    },
    '/detections/rules/{ruleId}/versions': {
      get: op('List version history for a detection rule', 'Detections', { pathParams: ['ruleId'] }),
    },
    '/detections/test-runs': {
      get: op('List detection test execution records', 'Detections'),
    },
    '/detections/validate': {
      post: op('Validate standalone Sigma/detection rule draft', 'Detections', { withBody: true }),
    },
    '/detections/test-run': {
      post: op('Run standalone rule dry-run against sample fixtures', 'Detections', { withBody: true }),
    },
    '/detections/ai-draft': {
      post: op('Generate human-reviewed Sigma rule draft using governed AI', 'Detections', { withBody: true }),
    },
    '/detections/sign-release': {
      post: op('Cryptographically sign approved detection release bundle', 'Detections', { withBody: true }),
    },
    '/forensics/cases': {
      get: op('List digital forensics cases', 'Forensics'),
      post: op('Open a new digital forensics case', 'Forensics', { withBody: true }),
    },
    '/forensics/cases/{caseId}/evidence': {
      get: op('List evidence artifacts for a case', 'Forensics', { pathParams: ['caseId'] }),
      post: op('Register evidence artifact with provenance digest', 'Forensics', { pathParams: ['caseId'], withBody: true }),
    },
    '/forensics/cases/{caseId}/custody': {
      get: op('List chain-of-custody entries for a case', 'Forensics', { pathParams: ['caseId'] }),
      post: op('Append chain-of-custody transfer record', 'Forensics', { pathParams: ['caseId'], withBody: true }),
    },
    '/forensics/cases/{caseId}/verify-custody': {
      post: op('Verify chain-of-custody hash continuity', 'Forensics', { pathParams: ['caseId'], withBody: true }),
    },
    '/forensics/cases/{caseId}/timeline': {
      get: op('Get forensic investigation timeline', 'Forensics', { pathParams: ['caseId'] }),
      post: op('Append timeline event to forensic case', 'Forensics', { pathParams: ['caseId'], withBody: true }),
    },
    '/forensics/cases/{caseId}/syntheses': {
      get: op('List AI-assisted forensic syntheses awaiting review', 'Forensics', { pathParams: ['caseId'] }),
    },
    '/forensics/syntheses/{synthesisId}/review': {
      post: op('Approve or reject AI forensic synthesis draft', 'Forensics', { pathParams: ['synthesisId'], withBody: true }),
    },
    '/forensics/cases/{caseId}/submit-signoff': {
      post: op('Submit forensic case for legal sign-off', 'Forensics', { pathParams: ['caseId'], withBody: true }),
    },
    '/forensics/cases/{caseId}/signoff': {
      post: op('Record legal/forensic sign-off approval', 'Forensics', { pathParams: ['caseId'], withBody: true }),
    },
    '/forensics/cases/{caseId}/seal-export': {
      post: op('Seal forensic dossier bundle with integrity manifest', 'Forensics', { pathParams: ['caseId'], withBody: true }),
    },
    '/forensics/cases/{caseId}/dossiers': {
      get: op('List sealed forensic dossiers for a case', 'Forensics', { pathParams: ['caseId'] }),
    },
    '/forensics/dossiers/{dossierId}/verify': {
      get: op('Verify sealed dossier integrity signature', 'Forensics', { pathParams: ['dossierId'] }),
    },
    '/forensics/seal-manifest': {
      post: op('Seal standalone forensic manifest', 'Forensics', { withBody: true }),
    },
    '/forensics/custody-hash': {
      post: op('Compute chain-of-custody entry hash', 'Forensics', { withBody: true }),
    },
    '/forensics/verify-custody': {
      post: op('Verify submitted custody chain sequence', 'Forensics', { withBody: true }),
    },
    '/forensics/ai-synthesize': {
      post: op('Generate evidence-linked forensic narrative draft', 'Forensics', { withBody: true }),
    },
    '/forensics/export-package': {
      post: op('Build exportable forensic package metadata', 'Forensics', { withBody: true }),
    },
    '/intel/parse-stix': {
      post: op('Parse STIX 2.1 threat intelligence bundle', 'Threat Intel', { withBody: true }),
    },
    '/intel/correlate': {
      post: op('Correlate indicators against active telemetry', 'Threat Intel', { withBody: true }),
    },
    '/intel/export-stix': {
      post: op('Export indicators as STIX 2.1 bundle', 'Threat Intel', { withBody: true }),
    },
    '/vulnerabilities/score-risk': {
      post: op('Calculate contextual vulnerability risk score', 'Vulnerabilities', { withBody: true }),
    },
    '/soar/validate-playbook': {
      post: op('Validate SOAR playbook schema and guardrails', 'SOAR', { withBody: true }),
    },
    '/soar/dry-run': {
      post: op('Simulate SOAR playbook without live side effects (PLAN_APPROVED_NO_CONNECTOR)', 'SOAR', { withBody: true }),
    },
    '/soar/evaluate-execution': {
      post: op('Evaluate SOAR execution eligibility and approval gates', 'SOAR', { withBody: true }),
    },
    '/soar/rollback-plan': {
      post: op('Generate playbook rollback plan checklist', 'SOAR', { withBody: true }),
    },
    '/governance/executive-summary': {
      get: op('Return executive governance summary', 'Governance'),
    },
    '/governance/attestations': {
      get: op('List governance attestations', 'Governance'),
      post: op('Record governance attestation', 'Governance', { withBody: true }),
    },
    '/governance/attestations/{attestationId}/verify': {
      get: op('Verify governance attestation signature', 'Governance', { pathParams: ['attestationId'] }),
    },
    '/governance/policies': {
      get: op('List security governance policies', 'Governance'),
      post: op('Create or update governance policy', 'Governance', { withBody: true }),
    },
    '/governance/data-classification': {
      get: op('Return platform data classification tiers', 'Governance'),
    },
    '/governance/risks': {
      get: op('List organizational risk register entries', 'Governance'),
      post: op('Create risk register entry', 'Governance', { withBody: true }),
    },
    '/governance/risks/{riskId}/accept': {
      post: op('Record formal risk acceptance decision', 'Governance', { pathParams: ['riskId'], withBody: true }),
    },
    '/sector/profiles': {
      get: op('List critical infrastructure sector profiles', 'Sector Defense'),
      post: op('Register sector profile', 'Sector Defense', { withBody: true }),
    },
    '/sector/profiles/{profileId}/sign-off': {
      post: op('Approve sector profile sign-off', 'Sector Defense', { pathParams: ['profileId'], withBody: true }),
    },
    '/sector/ot-observations': {
      get: op('List passive-only OT/SCADA observations', 'Sector Defense'),
      post: op('Record passive OT observation (active control rejected with HTTP 403)', 'Sector Defense', { withBody: true }),
    },
    '/sector/pqc-assets': {
      get: op('List post-quantum cryptography inventory assets', 'Sector Defense'),
      post: op('Register PQC asset inventory record', 'Sector Defense', { withBody: true }),
    },
    '/sector/evaluate-compliance': {
      post: op('Evaluate sector compliance readiness', 'Sector Defense', { withBody: true }),
    },
    '/sector/ot-passive-evaluate': {
      post: op('Evaluate passive OT/ICS telemetry safety rules', 'Sector Defense', { withBody: true }),
    },
    '/sector/assess-pqc': {
      post: op('Assess cryptographic algorithm migration readiness', 'Sector Defense', { withBody: true }),
    },
    '/live/inspect-surface': {
      post: op('Inspect external HTTP/TLS attack surface for authorized domain', 'Live Sensors', { withBody: true }),
    },
    '/live/inspect-asn': {
      post: op('Inspect BGP/ASN routing metadata', 'Live Sensors', { withBody: true }),
    },
    '/live/scan-sbom': {
      post: op('Scan SBOM dependencies against OSV advisories', 'Live Sensors', { withBody: true }),
    },
    '/live/check-hibp-pwned': {
      post: op('Check k-anonymity password breach prefix via HIBP', 'Live Sensors', { withBody: true }),
    },
    '/live/analyze-media': {
      post: op('Run structural media integrity inspection', 'Live Sensors', { withBody: true }),
    },
    '/live/compliance-attestation': {
      post: op('Generate live compliance posture attestation snapshot', 'Live Sensors', { withBody: true }),
    },
    '/live/runtime-stack': {
      get: op('Return non-secret runtime stack capabilities', 'Live Sensors'),
    },
    '/roles/requests': {
      get: op('List caller role elevation requests', 'Identity'),
      post: op('Submit role elevation request', 'Identity', { withBody: true }),
    },
    '/admin/roles/requests/{id}/decision': {
      post: op('Approve or reject pending role request', 'Platform Admin', { pathParams: ['id'], withBody: true }),
    },
    '/admin/roles': {
      get: op('List active role assignments across governed tenants', 'Platform Admin'),
    },
    '/admin/roles/grant': {
      post: op('Grant RBAC role with audit rationale', 'Platform Admin', { withBody: true }),
    },
    '/admin/roles/revoke': {
      post: op('Revoke RBAC role and invalidate active access', 'Platform Admin', { withBody: true }),
    },
    '/admin/break-glass': {
      post: op('Activate time-bound break-glass emergency grant', 'Platform Admin', { withBody: true }),
    },
    '/admin/break-glass/{id}/revoke': {
      post: op('Revoke active break-glass emergency grant', 'Platform Admin', { pathParams: ['id'], withBody: true }),
    },
    '/admin/break-glass/{id}/review': {
      post: op('Complete mandatory post-incident break-glass review', 'Platform Admin', { pathParams: ['id'], withBody: true }),
    },
    '/admin/sessions/revoke': {
      post: op('Force-revoke sessions for a target principal', 'Platform Admin', { withBody: true }),
    },
    '/admin/portal-assignments': {
      get: op('List assigned portal scopes with status/scopeType filters and summary counts', 'Platform Admin'),
      post: op('Create tenant/portal/module assignment for an operator', 'Platform Admin', { withBody: true }),
    },
    '/admin/portal-assignments/{id}/revoke': {
      post: op('Revoke an active portal assignment', 'Platform Admin', { pathParams: ['id'], withBody: true }),
    },
    '/admin/portal-assignments/{id}/renew': {
      post: op('Renew an expiring or expired portal assignment (MFA-gated)', 'Platform Admin', { pathParams: ['id'], withBody: true, includeConflict: true }),
    },
    '/operations/backups': {
      get: op('List sovereign backup manifests', 'Operations'),
      post: op('Create encrypted backup manifest', 'Operations', { withBody: true }),
    },
    '/operations/backups/{id}/drill': {
      post: op('Record restore verification drill outcome', 'Operations', { pathParams: ['id'], withBody: true }),
    },
    '/operations/bulletins': {
      get: op('List operational security bulletins', 'Operations'),
      post: op('Publish operational security bulletin', 'Operations', { withBody: true }),
    },
    '/operations/bulletins/{id}/ack': {
      post: op('Acknowledge operational security bulletin', 'Operations', { pathParams: ['id'], withBody: true }),
    },
    '/cases/create': {
      post: op('Create SOC case record', 'Cases', { withBody: true }),
    },
    '/cases/list': {
      get: op('List SOC case records', 'Cases'),
    },
    '/cases/transition': {
      post: op('Transition SOC case workflow state', 'Cases', { withBody: true }),
    },
    '/cases/seal': {
      post: op('Seal completed SOC case dossier', 'Cases', { withBody: true }),
    },
    '/asm/scan-surface': {
      post: op('Initiate authorized attack-surface scan job', 'ASM', { withBody: true }),
    },
    '/asm/findings': {
      get: op('List attack-surface management findings', 'ASM'),
    },
    '/critical-actions': {
      get: op('List critical action types and dual-control policy rules', 'Critical Actions'),
    },
    '/critical-actions/proposals': {
      post: op('Create dual-control proposal for a critical action', 'Critical Actions', { withBody: true }),
    },
    '/critical-actions/proposals/{id}/decide': {
      post: op('Approve or reject critical action proposal', 'Critical Actions', { pathParams: ['id'], withBody: true, includeConflict: true }),
    },
    '/devices': {
      get: op('List registered operator client devices', 'Devices'),
    },
    '/devices/register': {
      post: op('Register client device attestation metadata', 'Devices', { withBody: true }),
    },
    '/devices/{deviceId}/revoke': {
      post: op('Revoke registered device access', 'Devices', { pathParams: ['deviceId'], withBody: true }),
    },
    '/assurance/overview': {
      get: op('Return compliance assurance overview and window status', 'Assurance'),
    },
    '/assurance/windows': {
      post: op('Create assurance assessment window', 'Assurance', { withBody: true }),
    },
    '/assurance/controls/{controlCode}': {
      post: op('Update control readiness assessment', 'Assurance', { pathParams: ['controlCode'], withBody: true }),
    },
    '/assurance/evidence/upload': {
      post: op('Upload assurance evidence artifact to integrity vault', 'Assurance', { withBody: true }),
    },
    '/assurance/evidence/collect': {
      post: op('Collect automated platform assurance evidence snapshot', 'Assurance', { withBody: true }),
    },
    '/assurance/evidence/{evidenceId}/review': {
      post: op('Review and attest uploaded assurance evidence', 'Assurance', { pathParams: ['evidenceId'], withBody: true }),
    },
    '/assurance/evidence/{evidenceId}/download': {
      get: op('Download verified assurance evidence artifact', 'Assurance', { pathParams: ['evidenceId'] }),
    },
    '/assurance/vapt-findings': {
      post: op('Register VAPT finding for remediation tracking', 'Assurance', { withBody: true }),
    },
    '/assurance/vapt-findings/{findingId}': {
      patch: op('Update VAPT finding lifecycle status', 'Assurance', { pathParams: ['findingId'], withBody: true }),
    },
    '/assurance/assessor-grants': {
      post: op('Create time-bound external assessor read grant', 'Assurance', { withBody: true }),
    },
    '/assurance/assessor-grants/{grantId}/revoke': {
      post: op('Revoke external assessor grant', 'Assurance', { pathParams: ['grantId'], withBody: true }),
    },
    '/assurance/exports': {
      post: op('Generate assurance export bundle', 'Assurance', { withBody: true }),
    },
    '/assurance/exports/{exportId}/download': {
      get: op('Download generated assurance export bundle', 'Assurance', { pathParams: ['exportId'] }),
    },
    '/docs/catalog': {
      get: op('Return public technical documentation catalog', 'Docs', { public: true }),
    },
    '/docs/document': {
      get: op('Fetch a public technical document from repository disk', 'Docs', { public: true }),
    },
    '/docs/restricted': {
      get: op('Return restricted operational runbook catalog for verified operators', 'Docs'),
    },
    '/docs/restricted-document': {
      get: op('Fetch a restricted operational document for verified operators', 'Docs'),
    },
    '/benchmarks/tenant/overview': {
      get: op('Return tenant federated benchmarking participation overview', 'Benchmarks'),
    },
    '/benchmarks/tenant/consent': {
      post: op('Update opt-in consent for federated benchmarking', 'Benchmarks', { withBody: true }),
    },
    '/benchmarks/tenant/submit': {
      post: op('Submit anonymized posture metrics for federated aggregation', 'Benchmarks', { withBody: true }),
    },
    '/benchmarks/national/aggregate': {
      get: op('Return k-anonymous national aggregate posture benchmarks', 'Benchmarks'),
    },
    '/benchmarks/audit': {
      get: op('List federated benchmark participation audit trail', 'Benchmarks'),
    },
    '/transpiler/targets': {
      get: op('List supported Multi-SIEM transpilation targets', 'Transpiler'),
    },
    '/transpiler/artifacts': {
      get: op('List transpiled SIEM rule artifacts', 'Transpiler'),
    },
    '/transpiler/soc-coverage': {
      get: op('Return multi-SIEM SOC rule coverage matrix', 'Transpiler'),
    },
    '/transpiler/transpile': {
      post: op('Transpile Sigma rule into target SIEM query formats', 'Transpiler', { withBody: true }),
    },
    '/transpiler/artifacts/{artifactId}/submit': {
      post: op('Submit transpiled rule artifact for peer review', 'Transpiler', { pathParams: ['artifactId'], withBody: true }),
    },
    '/transpiler/artifacts/{artifactId}/review': {
      post: op('Approve or reject transpiled rule artifact', 'Transpiler', { pathParams: ['artifactId'], withBody: true }),
    },
    '/transpiler/artifacts/{artifactId}/deploy': {
      post: op('Mark approved transpiled rule artifact ready for target deployment', 'Transpiler', { pathParams: ['artifactId'], withBody: true }),
    },
    '/governance-suite': {
      get: op('Return tenant-scoped Enterprise Governance Suite (Overview + M1–M7) records and SHA-256 audit metadata', 'GovernanceSuite'),
    },
    '/governance-suite/records': {
      post: op('Create an Enterprise Governance Suite (M1–M7) record across all sub-registers (MFA-gated, read-only denied, private-key rejected)', 'GovernanceSuite', { withBody: true }),
    },
    '/governance-suite/actions': {
      post: op('Execute governed M1–M7 workflow actions (four-eyes ratification, DOC-259 claim verification, legal-hold disposal check, metadata crypto scan, escrow SHA-256 verification, CAPA closure)', 'GovernanceSuite', { withBody: true }),
    },
    '/governance-suite/audit/verify': {
      get: op('Recompute and verify per-tenant SHA-256 governance audit hash chain from genesis', 'GovernanceSuite'),
    },
    '/siem/shifts': {
      get: op('List tenant-scoped SOC shift handover records (SOC-005 / DOC-004 / 29H)', 'SIEM'),
    },
    '/siem/shifts/handover': {
      post: op('Record an attributable SOC shift handover between outgoing and incoming analysts', 'SIEM', { withBody: true }),
    },
  } satisfies Record<string, Partial<Record<HttpMethod, OpenApiOperationSpec>>>,
} as const;
