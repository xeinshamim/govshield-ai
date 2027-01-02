import { type Router, json as expressJson, type Response } from 'express';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyPortalAccess,
  requireAnyRole,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import { identityGovernance } from '../identityGovernanceService.ts';
import { SovereignPolicyError } from '../sovereignAiGateway.ts';
import { socStoreService } from '../socStoreService.ts';
import { detectionStoreService } from '../detectionStoreService.ts';
import {
  assessPqcReadinessRequestSchema,
  createGovernanceAttestationRequestSchema,
  evaluateSectorComplianceRequestSchema,
  ingestOtPassiveTelemetryRequestSchema,
  signOffSectorProfileRequestSchema,
} from '../../shared/sectorSchema.ts';
import {
  assessPqcCryptoPosture,
  evaluateOtPassiveObservation,
  evaluateSectorCompliance,
} from '../sectorService.ts';
import { GovernanceDomainError, governanceStoreService } from '../governanceStoreService.ts';
import {
  analyzeMediaAuthenticity,
  analyzeMediaRequestSchema,
  checkPasswordExposureKAnon,
  evaluateLiveAttestation,
  hibpCheckRequestSchema,
  inspectAsnRequestSchema,
  inspectAsnViaRipeStat,
  inspectRuntimeArchitectureStack,
  inspectSurfaceRequestSchema,
  inspectTargetSurface,
  liveAttestationRequestSchema,
  scanSbomRequestSchema,
  scanSbomWithOsv,
} from '../liveOpsService.ts';
import { caseAsmService } from '../caseAsmService.ts';
import { AUDIT_ROLES, checkAiRateLimit, checkSiemRateLimit, formatZodErrors, safeIdSchema, SOC_ANALYST_ROLES, SOC_APPROVER_ROLES } from './routerHelpers.ts';

export function registerSectorAndLiveSensorsRoutes(v1Router: Router): void {
  // ==========================================
  // 12. PHASE 8: SECTOR MODULES (CII, BANKING, OT/SCADA PASSIVE, PQC)
  // ==========================================
  function handleGovernanceDomainError(res: Response, req: AuthenticatedRequest, err: unknown): void {
    const correlationId = req.correlationId!;
    if (err instanceof GovernanceDomainError) {
      sendProblem(res, {
        status: err.statusCode,
        typeSlug: err.typeSlug,
        title: err.typeSlug
          .split('-')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' '),
        detail: err.message,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    sendProblem(res, {
      status: 500,
      typeSlug: 'governance-operation-failed',
      title: 'Governance Operation Failed',
      detail: err instanceof Error ? err.message : 'Unexpected executive governance error.',
      instance: req.originalUrl,
      correlationId,
    });
  }

  v1Router.get('/governance/executive-summary', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const tenantId =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : 'tenant-bd-sovereign-pilot';
    if (!authorizeTenantAccess(req, res, tenantId)) return;

    try {
      const summary = governanceStoreService.getExecutiveSummary(tenantId);
      res.status(200).json({ ...summary, correlationId });
    } catch (err) {
      handleGovernanceDomainError(res, req, err);
    }
  });

  v1Router.get('/governance/attestations', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const tenantId =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : 'tenant-bd-sovereign-pilot';
    if (!authorizeTenantAccess(req, res, tenantId)) return;

    try {
      const attestations = governanceStoreService.listAttestations(tenantId);
      res.status(200).json({ provenance: 'REAL', tenantId, correlationId, attestations });
    } catch (err) {
      handleGovernanceDomainError(res, req, err);
    }
  });

  v1Router.post('/governance/attestations', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = createGovernanceAttestationRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Executive attestation request failed schema validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    if (
      !authorizeTenantAccess(req, res, parsed.data.tenantId, [
        'PLATFORM_SUPER_ADMIN',
        'ORG_ADMIN',
        'SOC_MANAGER',
        'AUDITOR',
        'CISO_VIEWER',
      ])
    ) {
      return;
    }

    try {
      const attestation = await governanceStoreService.createAndSignAttestation({
        ...parsed.data,
        actorUid: req.authIdentity!.uid,
      });
      res.status(201).json({ provenance: 'REAL', correlationId, attestation });
    } catch (err) {
      handleGovernanceDomainError(res, req, err);
    }
  });

  v1Router.get('/governance/attestations/:attestationId/verify', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const tenantId =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : 'tenant-bd-sovereign-pilot';
    if (!authorizeTenantAccess(req, res, tenantId)) return;

    try {
      const verification = await governanceStoreService.verifyAttestationSignature(
        tenantId,
        String(req.params.attestationId),
      );
      res.status(200).json({ provenance: 'REAL', correlationId, ...verification });
    } catch (err) {
      handleGovernanceDomainError(res, req, err);
    }
  });

  v1Router.get('/sector/profiles', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const tenantId =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : 'tenant-bd-sovereign-pilot';
    if (!authorizeTenantAccess(req, res, tenantId)) return;

    try {
      const profiles = governanceStoreService.listComplianceProfiles(tenantId);
      res.status(200).json({ provenance: 'REAL', tenantId, correlationId, profiles });
    } catch (err) {
      handleGovernanceDomainError(res, req, err);
    }
  });

  v1Router.post('/sector/profiles', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = evaluateSectorComplianceRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Sector compliance evaluation request failed schema validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    if (
      !authorizeTenantAccess(req, res, parsed.data.tenantId, [
        'PLATFORM_SUPER_ADMIN',
        'ORG_ADMIN',
        'SOC_MANAGER',
        'AUDITOR',
        'SOC_ANALYST',
      ])
    ) {
      return;
    }

    try {
      const profile = governanceStoreService.evaluateAndPersistComplianceProfile(
        parsed.data,
        req.authIdentity!.uid,
      );
      res.status(201).json({ provenance: 'REAL', correlationId, profile });
    } catch (err) {
      handleGovernanceDomainError(res, req, err);
    }
  });

  v1Router.post('/sector/profiles/:profileId/sign-off', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = signOffSectorProfileRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Sector profile sign-off payload failed schema validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    if (
      !authorizeTenantAccess(req, res, parsed.data.tenantId, [
        'PLATFORM_SUPER_ADMIN',
        'ORG_ADMIN',
        'AUDITOR',
      ])
    ) {
      return;
    }

    try {
      const profile = governanceStoreService.signOffComplianceProfile({
        tenantId: parsed.data.tenantId,
        profileId: String(req.params.profileId),
        signOffNotes: parsed.data.signOffNotes,
        actorUid: req.authIdentity!.uid,
        isPlatformAdmin: req.authIdentity!.isPlatformAdmin,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, profile });
    } catch (err) {
      handleGovernanceDomainError(res, req, err);
    }
  });

  v1Router.get('/sector/ot-observations', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const tenantId =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : 'tenant-bd-sovereign-pilot';
    if (!authorizeTenantAccess(req, res, tenantId)) return;

    try {
      const observations = governanceStoreService.listOtObservations(tenantId);
      res.status(200).json({ provenance: 'REAL', tenantId, correlationId, observations });
    } catch (err) {
      handleGovernanceDomainError(res, req, err);
    }
  });

  v1Router.post('/sector/ot-observations', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = ingestOtPassiveTelemetryRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'OT/SCADA passive telemetry payload failed schema validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    if (
      !authorizeTenantAccess(req, res, parsed.data.tenantId, [
        'PLATFORM_SUPER_ADMIN',
        'ORG_ADMIN',
        'SOC_MANAGER',
        'SOC_ANALYST',
        'DETECTION_ENGINEER',
      ])
    ) {
      return;
    }

    try {
      const observation = await governanceStoreService.recordOtPassiveObservation(
        parsed.data,
        req.authIdentity!.uid,
      );
      res.status(201).json({ provenance: 'REAL', correlationId, observation });
    } catch (err) {
      handleGovernanceDomainError(res, req, err);
    }
  });

  v1Router.get('/sector/pqc-assets', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const tenantId =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : 'tenant-bd-sovereign-pilot';
    if (!authorizeTenantAccess(req, res, tenantId)) return;

    try {
      const assets = governanceStoreService.listPqcAssets(tenantId);
      res.status(200).json({ provenance: 'REAL', tenantId, correlationId, assets });
    } catch (err) {
      handleGovernanceDomainError(res, req, err);
    }
  });

  v1Router.post('/sector/pqc-assets', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = assessPqcReadinessRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'PQC cryptographic readiness assessment failed schema validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    if (
      !authorizeTenantAccess(req, res, parsed.data.tenantId, [
        'PLATFORM_SUPER_ADMIN',
        'ORG_ADMIN',
        'SOC_MANAGER',
        'AUDITOR',
        'DETECTION_ENGINEER',
      ])
    ) {
      return;
    }

    try {
      const asset = governanceStoreService.assessAndPersistPqcAsset(
        parsed.data,
        req.authIdentity!.uid,
      );
      res.status(201).json({ provenance: 'REAL', correlationId, asset });
    } catch (err) {
      handleGovernanceDomainError(res, req, err);
    }
  });

  v1Router.post(
    '/sector/evaluate-compliance',
    requireVerifiedAuth,
    requireAnyRole(AUDIT_ROLES),
    requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]),
    (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = evaluateSectorComplianceRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Sector compliance evaluation request failed schema validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    const evaluated = evaluateSectorCompliance(parsed.data, req.authIdentity!.uid);
    if (!evaluated.ok) {
      sendProblem(res, {
        status: evaluated.statusCode,
        typeSlug: 'sector-compliance-policy-error',
        title: 'Compliance Policy Violation',
        detail: evaluated.error,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    res.status(200).json({ ...evaluated.result, correlationId });
  });

  v1Router.post(
    '/sector/ot-passive-evaluate',
    requireVerifiedAuth,
    requireAnyRole(SOC_ANALYST_ROLES),
    requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }, { portalId: 'soc' }]),
    (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = ingestOtPassiveTelemetryRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'OT/SCADA passive telemetry payload failed schema validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    const evaluated = evaluateOtPassiveObservation(parsed.data, req.authIdentity!.uid);
    if (!evaluated.ok) {
      sendProblem(res, {
        status: evaluated.statusCode,
        typeSlug: 'ot-passive-safety-denied',
        title: 'OT/SCADA Passive Interlock Triggered',
        detail: evaluated.error,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    res.status(200).json({ ...evaluated.result, correlationId });
  });

  v1Router.post(
    '/sector/assess-pqc',
    requireVerifiedAuth,
    requireAnyRole(AUDIT_ROLES),
    requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]),
    (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = assessPqcReadinessRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'PQC cryptographic readiness assessment failed schema validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    const assessed = assessPqcCryptoPosture(parsed.data, req.authIdentity!.uid);
    res.status(200).json({ ...assessed, correlationId });
  });

  // ==========================================
  // 13. LIVE SECURITY INSPECTORS & ATTESTATION (/live/*)
  // ==========================================
  v1Router.post(
    '/live/inspect-surface',
    requireVerifiedAuth,
    requireAnyRole(SOC_ANALYST_ROLES),
    requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'command' }]),
    async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const uid = req.authIdentity!.uid;

    const rateCheck = await checkSiemRateLimit(
      uid,
      typeof req.body?.tenantId === 'string' ? req.body.tenantId : 'global',
      req.ip,
    );
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
      const isFailClosed = rateCheck.backend === 'FAIL_CLOSED_DENIED';
      sendProblem(res, {
        status: isFailClosed ? 503 : 429,
        typeSlug: isFailClosed ? 'rate-limiter-unavailable' : 'rate-limit-exceeded',
        title: isFailClosed ? 'Rate Limiter Unavailable' : 'Too Many Requests',
        detail: isFailClosed
          ? 'Distributed rate-limit store is unavailable in strict mode.'
          : 'Surface inspection rate limit exceeded. Wait before retrying.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const parsed = inspectSurfaceRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Surface inspection target failed schema validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    const probed = await inspectTargetSurface(parsed.data);
    if (!probed.ok) {
      sendProblem(res, {
        status: probed.statusCode,
        typeSlug: probed.statusCode === 403 ? 'ssrf-policy-blocked' : 'surface-inspection-failed',
        title: probed.statusCode === 403 ? 'Target Blocked by SSRF Guard' : 'Surface Inspection Failed',
        detail: probed.error,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    res.status(200).json({ ...probed.result, correlationId });
  });

  v1Router.post(
    '/live/inspect-asn',
    requireVerifiedAuth,
    requireAnyRole(SOC_ANALYST_ROLES),
    requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'command' }]),
    async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = inspectAsnRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Invalid ASN format supplied. Use AS<number> (e.g. AS58717).',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    const asnResult = await inspectAsnViaRipeStat(parsed.data.asn);
    if (!asnResult.ok) {
      sendProblem(res, {
        status: asnResult.statusCode,
        typeSlug: 'asn-lookup-failed',
        title: 'RIPEstat Lookup Failed',
        detail: asnResult.error,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    res.status(200).json({ ...asnResult.result, correlationId });
  });

  v1Router.post(
    '/live/scan-sbom',
    requireVerifiedAuth,
    expressJson({ limit: '256kb' }),
    requireAnyRole(SOC_ANALYST_ROLES),
    requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'command' }]),
    async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = scanSbomRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'SBOM scan request failed schema validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    const scanned = await scanSbomWithOsv(parsed.data);
    if (!scanned.ok) {
      sendProblem(res, {
        status: scanned.statusCode,
        typeSlug: 'sbom-scan-failed',
        title: 'SBOM Vulnerability Scan Failed',
        detail: scanned.error,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    res.status(200).json({ ...scanned.result, correlationId });
  });

  v1Router.post(
    '/live/check-hibp-pwned',
    requireVerifiedAuth,
    requireAnyRole(SOC_ANALYST_ROLES),
    requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'command' }]),
    async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = hibpCheckRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Credential candidate must be 4-128 characters.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    const checked = await checkPasswordExposureKAnon(parsed.data);
    if (!checked.ok) {
      sendProblem(res, {
        status: checked.statusCode,
        typeSlug: 'hibp-lookup-failed',
        title: 'HIBP Lookup Failed',
        detail: checked.error,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    res.status(200).json({ ...checked.result, correlationId });
  });

  v1Router.post(
    '/live/analyze-media',
    requireVerifiedAuth,
    expressJson({ limit: '6mb' }),
    requireAnyRole(SOC_ANALYST_ROLES),
    requireAnyPortalAccess([{ portalId: 'forensics' }, { portalId: 'soc' }, { portalId: 'command' }]),
    async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const uid = req.authIdentity!.uid;

    const rateCheck = await checkAiRateLimit(
      uid,
      typeof req.body?.tenantId === 'string' ? req.body.tenantId : 'global',
      req.ip,
    );
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
      const isFailClosed = rateCheck.backend === 'FAIL_CLOSED_DENIED';
      sendProblem(res, {
        status: isFailClosed ? 503 : 429,
        typeSlug: isFailClosed ? 'rate-limiter-unavailable' : 'rate-limit-exceeded',
        title: isFailClosed ? 'Rate Limiter Unavailable' : 'Too Many Requests',
        detail: isFailClosed
          ? 'Distributed rate-limit store is unavailable in strict mode.'
          : 'AI media forensic analysis rate limit exceeded. Wait before retrying.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const parsed = analyzeMediaRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Media forensic request failed schema validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    try {
      const analysis = await analyzeMediaAuthenticity(parsed.data, process.env.GEMINI_API_KEY);
      res.status(200).json({ ...analysis, correlationId });
    } catch (error: unknown) {
      if (error instanceof SovereignPolicyError) {
        sendProblem(res, {
          status: error.statusCode,
          typeSlug: error.typeSlug,
          title: error.statusCode === 403 ? 'Policy Egress Denied' : 'Sovereign AI Service Unavailable',
          detail: error.message,
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      const message = error instanceof Error ? error.message : 'Unexpected upstream AI media gateway error';
      console.error(JSON.stringify({ event: 'ai_media_forensic_error', correlationId, message }));

      sendProblem(res, {
        status: 502,
        typeSlug: 'ai-upstream-failure',
        title: 'Media Forensic Analysis Failed',
        detail: 'Sovereign AI Gateway could not safely complete media forensic analysis.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  });

  v1Router.post(
    '/live/compliance-attestation',
    requireVerifiedAuth,
    requireAnyRole(SOC_APPROVER_ROLES),
    requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }, { portalId: 'soc' }]),
    async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = liveAttestationRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Compliance attestation payload failed schema validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    const tenantId = parsed.data.tenantId;
    if (!authorizeTenantAccess(req, res, tenantId, Array.from(SOC_APPROVER_ROLES))) {
      return;
    }

    // Always compute attestation metrics authoritatively on the server — NEVER sign client-supplied metrics.
    const alerts = socStoreService.listAlerts({ tenantId });
    const rules = detectionStoreService.listRules(tenantId);
    const profiles = governanceStoreService.listComplianceProfiles(tenantId);
    const pqcAssets = governanceStoreService.listPqcAssets(tenantId);
    const otObs = governanceStoreService.listOtObservations(tenantId);
    const aiLogs = caseAsmService.listAiAuditLogs(tenantId);
    const auditChain = identityGovernance.verifyAuditChain();

    const verifiedPqcAssets = pqcAssets.filter(
      (a) => a.migrationPriority === 'VERIFIED_PQC' || a.migrationPriority === 'MAINTAIN_HYBRID',
    ).length;
    const verifiedProfiles = profiles.filter((p) => p.status === 'VERIFIED').length;

    const serverMetrics = {
      verifiedAssets: verifiedPqcAssets + verifiedProfiles,
      totalAssets: pqcAssets.length + profiles.length,
      triagedAlerts: alerts.filter((a) => a.status !== 'OPEN').length,
      totalAlerts: alerts.length,
      untriagedCriticalAlerts: alerts.filter((a) => a.status === 'OPEN' && a.severity === 'CRITICAL').length,
      deployedRules: rules.filter((r) => r.status === 'DEPLOYED').length,
      totalRules: rules.length,
      reviewedAiCount: aiLogs.filter((l) => Boolean(l.humanApproved)).length,
      totalAiCount: aiLogs.length,
      wormChainValid: auditChain.valid,
      wormEventCount: auditChain.totalEvents,
      verifiedComplianceProfiles: profiles.filter((p) => p.status === 'VERIFIED').length,
      totalComplianceProfiles: profiles.length,
      pqcReadyAssets: pqcAssets.filter(
        (a) => a.migrationPriority === 'VERIFIED_PQC' || a.migrationPriority === 'MAINTAIN_HYBRID',
      ).length,
      otPassiveObservations: otObs.length,
      executedPlaybooks: 0,
    };

    const attested = evaluateLiveAttestation(
      {
        tenantId,
        metrics: serverMetrics,
        metricsSource: 'SERVER_AUTHORITATIVE_STORES',
        clientMetricsIgnored: Boolean(parsed.data.metrics),
      },
      req.authIdentity!.uid,
    );
    res.status(200).json({ ...attested, correlationId });
  });

  v1Router.get(
    '/live/runtime-stack',
    requireVerifiedAuth,
    requireAnyRole(AUDIT_ROLES),
    requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }, { portalId: 'soc' }]),
    async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const stack = await inspectRuntimeArchitectureStack();
    res.status(200).json({ ...stack, correlationId });
  });

}
