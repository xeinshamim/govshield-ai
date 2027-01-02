import { json as expressJson, type Router, type Response } from 'express';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyPortalAccess,
  requirePortalAccess,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import {
  ALLOWED_ALERT_TRANSITIONS,
  ALLOWED_INCIDENT_TRANSITIONS,
  BASELINE_CORRELATION_RULES,
  CONNECTOR_TYPE_LABELS,
  correlateAlertsRequestSchema,
  createIncidentRequestSchema,
  OCSF_SCHEMA_VERSION,
  promoteAlertRequestSchema,
  registerConnectorRequestSchema,
  siemIngestRequestSchema,
  transitionIncidentRequestSchema,
  triageAlertRequestSchema,
  updateConnectorStatusRequestSchema,
} from '../../shared/siemSchema.ts';
import { processSiemIngestionBatch } from '../siemService.ts';
import { SocDomainError, socStoreService } from '../socStoreService.ts';
import { checkSiemRateLimit, formatZodErrors, resolveSocActorRole } from './routerHelpers.ts';

export function registerSiemSocRoutes(v1Router: Router): void {
  // ==========================================
  // 7. PHASE 3: SOC CORE & OCSF-1.1 EVENT PIPELINE
  // ==========================================

  function handleSocDomainError(res: Response, req: AuthenticatedRequest, err: unknown): void {
    const correlationId = req.correlationId!;
    if (err instanceof SocDomainError) {
      sendProblem(res, {
        status: err.statusCode,
        typeSlug: err.typeSlug,
        title: err.statusCode === 404 ? 'Not Found' : err.statusCode === 409 ? 'State Conflict' : 'Unprocessable Entity',
        detail: err.message,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    sendProblem(res, {
      status: 500,
      typeSlug: 'soc-store-error',
      title: 'SOC Repository Error',
      detail: err instanceof Error ? err.message : 'Unexpected SOC persistence failure.',
      instance: req.originalUrl,
      correlationId,
    });
  }

  v1Router.get('/siem/pipeline-spec', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
    res.status(200).json({
      provenance: 'REAL',
      phase: 'PHASE_3_SIEM_ACTIVE',
      correlationId: req.correlationId,
      schemaVersion: OCSF_SCHEMA_VERSION,
      connectorTypes: CONNECTOR_TYPE_LABELS,
      baselineRules: BASELINE_CORRELATION_RULES,
      alertTransitions: ALLOWED_ALERT_TRANSITIONS,
      incidentTransitions: ALLOWED_INCIDENT_TRANSITIONS,
    });
  });

  v1Router.get('/siem/connectors', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const tenantId =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : 'tenant-bd-sovereign-pilot';
    if (!authorizeTenantAccess(req, res, tenantId)) return;

    try {
      const connectors = socStoreService.listConnectors(tenantId);
      res.status(200).json({
        provenance: 'REAL',
        tenantId,
        correlationId,
        connectors,
      });
    } catch (err) {
      handleSocDomainError(res, req, err);
    }
  });

  v1Router.post('/siem/connectors', requireVerifiedAuth, requirePortalAccess('soc'), async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = registerConnectorRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Telemetry connector registration payload failed schema validation.',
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
      const connector = await socStoreService.registerConnector({
        tenantId: parsed.data.tenantId,
        name: parsed.data.name,
        connectorType: parsed.data.connectorType,
        authMode: parsed.data.authMode,
        retryPolicy: parsed.data.retryPolicy,
        rateLimitPerMin: parsed.data.rateLimitPerMin,
        otPassiveEnforced: parsed.data.otPassiveEnforced,
        provenance: parsed.data.provenance,
        actorUid: req.authIdentity!.uid,
        actorRole: resolveSocActorRole(req),
        correlationId,
      });
      res.status(201).json({
        provenance: 'REAL',
        correlationId,
        connector,
      });
    } catch (err) {
      handleSocDomainError(res, req, err);
    }
  });

  v1Router.patch('/siem/connectors/:connectorId/status', requireVerifiedAuth, requirePortalAccess('soc'), async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = updateConnectorStatusRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Connector status update payload failed schema validation.',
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
      ])
    ) {
      return;
    }

    try {
      const connector = await socStoreService.updateConnectorStatus({
        tenantId: parsed.data.tenantId,
        connectorId: String(req.params.connectorId),
        nextStatus: parsed.data.nextStatus,
        actorUid: req.authIdentity!.uid,
        actorRole: resolveSocActorRole(req),
        correlationId,
      });
      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        connector,
      });
    } catch (err) {
      handleSocDomainError(res, req, err);
    }
  });

  v1Router.get('/siem/events', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const tenantId =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : 'tenant-bd-sovereign-pilot';
    if (!authorizeTenantAccess(req, res, tenantId)) return;

    try {
      const events = socStoreService.listEvents({
        tenantId,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        severity: typeof req.query.severity === 'string' ? req.query.severity : undefined,
        quarantineStatus:
          typeof req.query.quarantineStatus === 'string' ? req.query.quarantineStatus : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined,
      });
      res.status(200).json({
        provenance: 'REAL',
        tenantId,
        correlationId,
        events,
      });
    } catch (err) {
      handleSocDomainError(res, req, err);
    }
  });

  v1Router.post('/siem/ingest', requireVerifiedAuth, requirePortalAccess('soc'), async (req: AuthenticatedRequest, res: Response) => {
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
          ? 'Distributed rate-limit store is unavailable in strict mode. Fail-closed protection active.'
          : 'SIEM ingestion burst rate limit exceeded for this session. Please wait before retrying.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const parsed = siemIngestRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'SIEM ingestion batch payload failed schema validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    if (!authorizeTenantAccess(req, res, parsed.data.tenantId)) {
      return;
    }

    const processed = processSiemIngestionBatch(parsed.data, uid, correlationId);
    if (!processed.ok) {
      sendProblem(res, {
        status: processed.statusCode,
        typeSlug: processed.statusCode === 403 ? 'ot-passive-policy-violation' : 'siem-rate-limit-exceeded',
        title: processed.statusCode === 403 ? 'OT Passive Policy Violation' : 'Connector Rate Limit Exceeded',
        detail: processed.error,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    try {
      const persisted = await socStoreService.commitIngestedBatch({
        batch: processed.result,
        actorUid: uid,
        actorRole: resolveSocActorRole(req),
      });
      res.status(200).json({
        ...processed.result,
        persisted,
      });
    } catch (err) {
      handleSocDomainError(res, req, err);
    }
  });

  v1Router.get('/siem/alerts', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const tenantId =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : 'tenant-bd-sovereign-pilot';
    if (!authorizeTenantAccess(req, res, tenantId)) return;

    try {
      const alerts = socStoreService.listAlerts({
        tenantId,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        severity: typeof req.query.severity === 'string' ? req.query.severity : undefined,
      });
      res.status(200).json({
        provenance: 'REAL',
        tenantId,
        correlationId,
        alerts,
      });
    } catch (err) {
      handleSocDomainError(res, req, err);
    }
  });

  v1Router.post('/siem/correlate', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = correlateAlertsRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Alert correlation request failed schema validation.',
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
      const correlationResult = socStoreService.runCrossBatchCorrelation({
        tenantId: parsed.data.tenantId,
        windowHours: parsed.data.windowHours,
        actorUid: req.authIdentity!.uid,
        actorRole: resolveSocActorRole(req),
        correlationId,
        provenanceOverride: parsed.data.provenance,
      });
      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        tenantId: parsed.data.tenantId,
        ...correlationResult,
      });
    } catch (err) {
      handleSocDomainError(res, req, err);
    }
  });

  v1Router.post('/siem/alerts/:alertId/triage', requireVerifiedAuth, requirePortalAccess('soc'), async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = triageAlertRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Alert triage payload failed schema validation.',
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
      ])
    ) {
      return;
    }

    try {
      const alert = await socStoreService.triageAlert({
        tenantId: parsed.data.tenantId,
        alertId: String(req.params.alertId),
        nextStatus: parsed.data.nextStatus,
        triageNotes: parsed.data.triageNotes,
        assignToSelf: parsed.data.assignToSelf,
        actorUid: req.authIdentity!.uid,
        actorRole: resolveSocActorRole(req),
        correlationId,
      });
      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        alert,
      });
    } catch (err) {
      handleSocDomainError(res, req, err);
    }
  });

  v1Router.post('/siem/alerts/:alertId/promote', requireVerifiedAuth, requirePortalAccess('soc'), async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = promoteAlertRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Alert promotion payload failed schema validation.',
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
      ])
    ) {
      return;
    }

    try {
      const promoted = await socStoreService.promoteAlertToIncident({
        tenantId: parsed.data.tenantId,
        alertId: String(req.params.alertId),
        priority: parsed.data.priority,
        analystNotes: parsed.data.analystNotes,
        actorUid: req.authIdentity!.uid,
        actorRole: resolveSocActorRole(req),
        correlationId,
      });
      res.status(201).json({
        provenance: 'REAL',
        correlationId,
        ...promoted,
      });
    } catch (err) {
      handleSocDomainError(res, req, err);
    }
  });

  v1Router.get('/siem/incidents', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const tenantId =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : 'tenant-bd-sovereign-pilot';
    if (!authorizeTenantAccess(req, res, tenantId)) return;

    try {
      const incidents = socStoreService.listIncidents(tenantId);
      res.status(200).json({
        provenance: 'REAL',
        tenantId,
        correlationId,
        incidents,
      });
    } catch (err) {
      handleSocDomainError(res, req, err);
    }
  });

  v1Router.post('/siem/incidents', requireVerifiedAuth, requirePortalAccess('soc'), async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = createIncidentRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Incident creation payload failed schema validation.',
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
      ])
    ) {
      return;
    }

    try {
      const incident = await socStoreService.createIncident({
        tenantId: parsed.data.tenantId,
        titleEn: parsed.data.titleEn,
        titleBn: parsed.data.titleBn,
        severity: parsed.data.severity,
        priority: parsed.data.priority,
        relatedAssets: parsed.data.relatedAssets,
        evidenceRefs: parsed.data.evidenceRefs,
        analystNotes: parsed.data.analystNotes,
        provenance: parsed.data.provenance,
        actorUid: req.authIdentity!.uid,
        actorRole: resolveSocActorRole(req),
        correlationId,
      });
      res.status(201).json({
        provenance: 'REAL',
        correlationId,
        incident,
      });
    } catch (err) {
      handleSocDomainError(res, req, err);
    }
  });

  v1Router.post('/siem/incidents/:incidentId/transition', requireVerifiedAuth, requirePortalAccess('soc'), async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = transitionIncidentRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Incident transition payload failed schema validation.',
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
      ])
    ) {
      return;
    }

    try {
      const incident = await socStoreService.transitionIncident({
        tenantId: parsed.data.tenantId,
        incidentId: String(req.params.incidentId),
        nextStatus: parsed.data.nextStatus,
        priority: parsed.data.priority,
        analystNotes: parsed.data.analystNotes,
        postIncidentSummary: parsed.data.postIncidentSummary,
        newEvidenceRef: parsed.data.newEvidenceRef,
        actorUid: req.authIdentity!.uid,
        actorRole: resolveSocActorRole(req),
        correlationId,
      });
      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        incident,
      });
    } catch (err) {
      handleSocDomainError(res, req, err);
    }
  });

  v1Router.get('/siem/mitre-coverage', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const tenantId =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : 'tenant-bd-sovereign-pilot';
    if (!authorizeTenantAccess(req, res, tenantId)) return;

    try {
      const coverage = socStoreService.getMitreCoverage(tenantId);
      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        ...coverage,
      });
    } catch (err) {
      handleSocDomainError(res, req, err);
    }
  });

  v1Router.get('/siem/audit-logs', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'command' }, { portalId: 'executive' }]), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const tenantId =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : 'tenant-bd-sovereign-pilot';
    if (!authorizeTenantAccess(req, res, tenantId)) return;

    try {
      const limitParam = typeof req.query.limit === 'string' ? Number(req.query.limit) : 100;
      const audit = socStoreService.getAuditTrailAndVerify(
        tenantId,
        Number.isFinite(limitParam) ? limitParam : 100,
      );
      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        ...audit,
      });
    } catch (err) {
      handleSocDomainError(res, req, err);
    }
  });

  const shiftHandoverBodySchema = {
    parse(input: unknown): {
      tenantId: string;
      shiftCode: string;
      incomingAnalyst: string;
      openCriticalCount: number;
      openHighCount: number;
      handoverNotes: string;
    } | null {
      if (!input || typeof input !== 'object') return null;
      const obj = input as Record<string, unknown>;
      const tenantId = typeof obj.tenantId === 'string' ? obj.tenantId.trim() : '';
      const shiftCode = typeof obj.shiftCode === 'string' ? obj.shiftCode.trim().toUpperCase() : '';
      const incomingAnalyst = typeof obj.incomingAnalyst === 'string' ? obj.incomingAnalyst.trim() : '';
      const handoverNotes = typeof obj.handoverNotes === 'string' ? obj.handoverNotes.trim() : '';
      const openCriticalCount = Number(obj.openCriticalCount ?? 0);
      const openHighCount = Number(obj.openHighCount ?? 0);
      if (
        !tenantId ||
        shiftCode.length < 2 ||
        shiftCode.length > 32 ||
        incomingAnalyst.length < 2 ||
        incomingAnalyst.length > 120 ||
        handoverNotes.length < 5 ||
        handoverNotes.length > 1000 ||
        !Number.isInteger(openCriticalCount) ||
        openCriticalCount < 0 ||
        !Number.isInteger(openHighCount) ||
        openHighCount < 0
      ) {
        return null;
      }
      return { tenantId, shiftCode, incomingAnalyst, openCriticalCount, openHighCount, handoverNotes };
    },
  };

  const socShiftHandoversByTenant = new Map<
    string,
    Array<{
      id: string;
      tenantId: string;
      shiftCode: string;
      outgoingOperator: string;
      incomingAnalyst: string;
      openCriticalCount: number;
      openHighCount: number;
      handoverNotes: string;
      recordedAt: string;
    }>
  >();

  v1Router.get(
    '/siem/shifts',
    requireVerifiedAuth,
    requirePortalAccess('soc'),
    (req: AuthenticatedRequest, res: Response) => {
      const tenantId =
        typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
          ? req.query.tenantId.trim()
          : 'tenant-bd-sovereign-pilot';
      if (!authorizeTenantAccess(req, res, tenantId)) return;
      const handovers = socShiftHandoversByTenant.get(tenantId) ?? [];
      res.status(200).json({
        provenance: 'REAL',
        tenantId,
        correlationId: req.correlationId,
        storageScope: 'PREVIEW_IN_MEMORY',
        handovers,
      });
    },
  );

  v1Router.post(
    '/siem/shifts/handover',
    requireVerifiedAuth,
    requirePortalAccess('soc'),
    expressJson({ limit: '16kb' }),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = shiftHandoverBodySchema.parse(req.body);
      if (!parsed) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'Shift handover requires tenantId, shiftCode, incomingAnalyst, non-negative integer counts, and handoverNotes (5–1000 chars).',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      if (
        !authorizeTenantAccess(req, res, parsed.tenantId, [
          'PLATFORM_SUPER_ADMIN',
          'ORG_ADMIN',
          'SOC_MANAGER',
          'SOC_ANALYST',
        ])
      ) {
        return;
      }
      const identity = req.authIdentity!;
      const entry = {
        id: `sh-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        tenantId: parsed.tenantId,
        shiftCode: parsed.shiftCode,
        outgoingOperator: identity.uid,
        incomingAnalyst: parsed.incomingAnalyst,
        openCriticalCount: parsed.openCriticalCount,
        openHighCount: parsed.openHighCount,
        handoverNotes: parsed.handoverNotes,
        recordedAt: new Date().toISOString(),
      };
      const existing = socShiftHandoversByTenant.get(parsed.tenantId) ?? [];
      existing.unshift(entry);
      socShiftHandoversByTenant.set(parsed.tenantId, existing.slice(0, 100));
      res.status(201).json({
        provenance: 'REAL',
        correlationId,
        handover: entry,
      });
    },
  );

}
