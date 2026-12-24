import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileSearch,
  Fingerprint,
  FolderPlus,
  HardDrive,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  createSovereignTenant,
  fetchVerifiedSession,
  listAccessibleTenants,
  TenantRecord,
  VerifiedSessionResponse,
} from '../../lib/foundationStore';
import {
  addTimelineAnnotation,
  appendCustodyEvent,
  createForensicCase,
  CustodyEventRecord,
  EvidenceManifestRecord,
  ForensicCaseRecord,
  ForensicExportApiResponse,
  ForensicExportDossierRecord,
  ForensicSynthesisRecord,
  ForensicTimelineEntryRecord,
  generateAndPersistForensicSynthesis,
  listCaseDossiers,
  listCaseTimeline,
  listCustodyEvents,
  listEvidenceManifests,
  listForensicCases,
  listForensicSyntheses,
  registerEvidenceManifest,
  reviewForensicSynthesis,
  sealAndExportForensicCase,
  signOffForensicCase,
  submitCaseForSignOff,
  verifyCaseCustodyLive,
  verifyExportDossierWorm,
  VerifyCustodyApiResponse,
  WormVerificationSummary,
} from '../../lib/forensicStore';
import {
  CUSTODY_ACTION_VALUES,
  CustodyActionType,
  EVIDENCE_ARTIFACT_TYPES,
  EvidenceArtifactType,
  FORENSIC_CLASSIFICATION_VALUES,
  ForensicCaseStatus,
  ForensicClassificationTier,
  SAMPLE_FORENSIC_EXCERPT,
} from '../../shared/forensicSchema';
import { SIEM_SEVERITY_VALUES, SiemSeverity } from '../../shared/siemSchema';
import {
  CodeViewer,
  LoadingSkeleton,
  ModalDialog,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

export type ForensicSubTab = 'evidence' | 'custody' | 'timeline' | 'ai_studio' | 'export';

interface ForensicCustodyPanelProps {
  locale: 'bn' | 'en';
  initialSubTab?: ForensicSubTab;
}

const CASE_STATUS_BADGE: Record<ForensicCaseStatus, string> = {
  OPEN: 'border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]',
  COLLECTING: 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]',
  ANALYZING: 'border-[var(--accent-primary)]/40 bg-[var(--accent-subtle)] text-[var(--accent-primary)]',
  PENDING_SIGNOFF: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  SIGNED_OFF: 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]',
  SEALED: 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]',
  ARCHIVED: 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-muted)]',
};

const SEVERITY_BADGE: Record<SiemSeverity, string> = {
  CRITICAL: 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]',
  HIGH: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  MEDIUM: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  LOW: 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]',
  INFO: 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]',
};

const CLASSIFICATION_BADGE: Record<ForensicClassificationTier, string> = {
  PUBLIC: 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]',
  OFFICIAL: 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]',
  CONFIDENTIAL: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  RESTRICTED: 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]',
  SECRET: 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function triggerJsonDownload(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export const ForensicCustodyPanel: React.FC<ForensicCustodyPanelProps> = ({
  locale,
  initialSubTab = 'evidence',
}) => {
  const bn = locale === 'bn';

  const [subTab, setSubTab] = useState<ForensicSubTab>(initialSubTab);
  const [session, setSession] = useState<VerifiedSessionResponse | null>(null);
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [activeTenantId, setActiveTenantId] = useState<string>('');
  const activeTenantIdRef = useRef<string>('');

  const [cases, setCases] = useState<ForensicCaseRecord[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string>('');
  const selectedCaseIdRef = useRef<string>('');

  const [evidenceManifests, setEvidenceManifests] = useState<EvidenceManifestRecord[]>([]);
  const [custodyEvents, setCustodyEvents] = useState<CustodyEventRecord[]>([]);
  const [syntheses, setSyntheses] = useState<ForensicSynthesisRecord[]>([]);
  const [timelineEntries, setTimelineEntries] = useState<ForensicTimelineEntryRecord[]>([]);
  const [archivedDossiers, setArchivedDossiers] = useState<ForensicExportDossierRecord[]>([]);
  const [dossierVerifyMap, setDossierVerifyMap] = useState<
    Record<string, { wormVerification: WormVerificationSummary; canonicalDigestMatch: boolean }>
  >({});

  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create Forensic Case Form
  const [showNewCaseForm, setShowNewCaseForm] = useState<boolean>(false);
  const [newCaseCode, setNewCaseCode] = useState<string>('GS-FOR-2026-001');
  const [newCaseTitleEn, setNewCaseTitleEn] = useState<string>(
    'Core Banking Gateway Reverse Shell & Persistence Investigation',
  );
  const [newCaseTitleBn, setNewCaseTitleBn] = useState<string>(
    'কোর ব্যাংকিং গেটওয়ে রিভার্স শেল ও পারসিস্টেন্স ফরেনসিক তদন্ত',
  );
  const [newCaseClass, setNewCaseClass] = useState<ForensicClassificationTier>('OFFICIAL');
  const [newCaseSeverity, setNewCaseSeverity] = useState<SiemSeverity>('CRITICAL');
  const [newCaseLinkedIncident, setNewCaseLinkedIncident] = useState<string>('');
  const [newCaseSummary, setNewCaseSummary] = useState<string>(
    'Forensic acquisition and court-admissible chain-of-custody investigation following suspected interactive reverse shell activity.',
  );

  // Register Evidence Manifest Form
  const [showNewEvidenceForm, setShowNewEvidenceForm] = useState<boolean>(false);
  const [evCode, setEvCode] = useState<string>('EV-MEM-001');
  const [evLabel, setEvLabel] = useState<string>('Gateway Live Memory & Process Socket Snapshot');
  const [evArtifactType, setEvArtifactType] = useState<EvidenceArtifactType>('PROCESS_TIMELINE');
  const [evStorageRef, setEvStorageRef] = useState<string>(
    'sovereign-minio://bd-forensic-vault/2026/GS-FOR-2026-001/ev-mem-001.tar.zst',
  );
  const [evSizeBytes, setEvSizeBytes] = useState<number>(48219648);
  const [evAcquisitionMethod, setEvAcquisitionMethod] = useState<string>(
    'Read-only LiME/eBPF volatile capture over isolated forensic jump host',
  );
  const [evSourceHost, setEvSourceHost] = useState<string>('gw-cbs-prd-01.bank.internal');
  const [evExcerpt, setEvExcerpt] = useState<string>(SAMPLE_FORENSIC_EXCERPT);
  const [evProvidedSha256, setEvProvidedSha256] = useState<string>('');
  const [evClassification, setEvClassification] = useState<ForensicClassificationTier>('OFFICIAL');

  // Append Custody Event Form
  const [custodyEvidenceId, setCustodyEvidenceId] = useState<string>('');
  const [custodyAction, setCustodyAction] = useState<CustodyActionType>('HASH_VERIFIED');
  const [custodyFrom, setCustodyFrom] = useState<string>('DFIR Collection Officer');
  const [custodyTo, setCustodyTo] = useState<string>('National Forensic Evidence Vault');
  const [custodyLocation, setCustodyLocation] = useState<string>(
    'Sovereign Tier-IV Vault · Rack B-04 (WORM)',
  );
  const [custodyNotes, setCustodyNotes] = useState<string>(
    'Verified dual SHA-256 manifest digest against air-gapped write-blocker transfer.',
  );
  const [lastCustodyVerify, setLastCustodyVerify] = useState<VerifyCustodyApiResponse | null>(null);

  // AI Synthesis Form
  const [selectedEvidenceIds, setSelectedEvidenceIds] = useState<string[]>([]);
  const [aiClassTier, setAiClassTier] = useState<ForensicClassificationTier>('OFFICIAL');
  const [aiAnalystFocus, setAiAnalystFocus] = useState<string>(
    'Establish verified timeline of initial shell execution, separate concrete evidence facts from hypotheses, and list forensic gaps needed for prosecution.',
  );
  const [reviewNotesMap, setReviewNotesMap] = useState<Record<string, string>>({});

  // Timeline Annotation Form
  const [timelineOccurredAt, setTimelineOccurredAt] = useState<string>(() =>
    new Date().toISOString().slice(0, 19) + 'Z',
  );
  const [timelineSummaryInput, setTimelineSummaryInput] = useState<string>('');
  const [timelineLinkedEvId, setTimelineLinkedEvId] = useState<string>('');

  // Sign-Off & Export State
  const [signOffNotesInput, setSignOffNotesInput] = useState<string>('');
  const [lastExportPkg, setLastExportPkg] = useState<ForensicExportApiResponse | null>(null);

  const actorRole = session?.identity.roles?.[0] || 'FORENSIC_INVESTIGATOR';
  const isPlatformAdmin = Boolean(session?.identity.isPlatformAdmin);
  const currentUid = session?.identity.uid || '';

  const loadCaseArtifacts = useCallback(async (tenantId: string, caseId: string) => {
    if (!tenantId || !caseId) {
      setEvidenceManifests([]);
      setCustodyEvents([]);
      setSyntheses([]);
      setTimelineEntries([]);
      setArchivedDossiers([]);
      return;
    }
    const [manifests, custody, synthList, timeline, dossiers] = await Promise.all([
      listEvidenceManifests(tenantId, caseId),
      listCustodyEvents(tenantId, caseId),
      listForensicSyntheses(tenantId, caseId),
      listCaseTimeline(tenantId, caseId),
      listCaseDossiers(tenantId, caseId),
    ]);
    setEvidenceManifests(manifests);
    setCustodyEvents(custody);
    setSyntheses(synthList);
    setTimelineEntries(timeline);
    setArchivedDossiers(dossiers);
    setCustodyEvidenceId((prev) =>
      prev && manifests.some((m) => m.id === prev) ? prev : (manifests[0]?.id ?? ''),
    );
    setSelectedEvidenceIds((prev) => {
      const kept = prev.filter((id) => manifests.some((m) => m.id === id));
      return kept.length > 0 ? kept : manifests.map((m) => m.id);
    });
  }, []);

  const loadTenantCases = useCallback(
    async (tenantId: string) => {
      const caseList = await listForensicCases(tenantId);
      setCases(caseList);
      const currentCase = selectedCaseIdRef.current;
      const chosenCase =
        currentCase && caseList.some((c) => c.id === currentCase)
          ? currentCase
          : (caseList[0]?.id ?? '');
      selectedCaseIdRef.current = chosenCase;
      setSelectedCaseId(chosenCase);
      setLastCustodyVerify(null);
      setLastExportPkg(null);
      setDossierVerifyMap({});
      if (chosenCase) {
        await loadCaseArtifacts(tenantId, chosenCase);
      } else {
        setEvidenceManifests([]);
        setCustodyEvents([]);
        setSyntheses([]);
        setTimelineEntries([]);
        setArchivedDossiers([]);
      }
    },
    [loadCaseArtifacts],
  );

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const sess = await fetchVerifiedSession();
      setSession(sess);
      const accessible = await listAccessibleTenants(sess.identity.isPlatformAdmin);
      setTenants(accessible);

      const currentTenant = activeTenantIdRef.current;
      const chosenTenant =
        currentTenant && accessible.some((t) => t.tenantId === currentTenant)
          ? currentTenant
          : (accessible[0]?.tenantId ?? '');

      activeTenantIdRef.current = chosenTenant;
      setActiveTenantId(chosenTenant);

      if (chosenTenant) {
        await loadTenantCases(chosenTenant);
      } else {
        setCases([]);
        setSelectedCaseId('');
        selectedCaseIdRef.current = '';
        setEvidenceManifests([]);
        setCustodyEvents([]);
        setSyntheses([]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load forensic workspace.');
    } finally {
      setLoading(false);
    }
  }, [loadTenantCases]);

  useEffect(() => {
    void refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) ?? null,
    [cases, selectedCaseId],
  );

  const approvedSynthesis = useMemo(
    () => syntheses.find((s) => s.reviewStatus === 'APPROVED'),
    [syntheses],
  );

  const isCaseFrozen =
    selectedCase?.status === 'SEALED' || selectedCase?.status === 'ARCHIVED';

  const handleSwitchTenant = async (tenantId: string) => {
    activeTenantIdRef.current = tenantId;
    setActiveTenantId(tenantId);
    selectedCaseIdRef.current = '';
    setSelectedCaseId('');
    setNotice(null);
    setErrorMsg(null);
    setLoading(true);
    try {
      await loadTenantCases(tenantId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to switch tenant.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCase = async (caseId: string) => {
    selectedCaseIdRef.current = caseId;
    setSelectedCaseId(caseId);
    setLastCustodyVerify(null);
    setLastExportPkg(null);
    setNotice(null);
    setErrorMsg(null);
    if (!activeTenantId) return;
    setBusy(true);
    try {
      await loadCaseArtifacts(activeTenantId, caseId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load case artifacts.');
    } finally {
      setBusy(false);
    }
  };

  const handleBootstrapDefaultTenant = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const tenantId = 'national-soc-bd';
      await createSovereignTenant({
        tenantId,
        slug: 'national-soc-bd',
        nameEn: 'Bangladesh National SOC Command',
        nameBn: 'বাংলাদেশ ন্যাশনাল এসওসি কমান্ড',
        classificationBoundary: 'OFFICIAL',
        actorDisplayLabel: session?.identity.email || 'Platform Admin',
      });
      await refreshAll();
      setNotice(
        bn
          ? 'ডিফল্ট ন্যাশনাল SOC টেন্যান্ট তৈরি করা হয়েছে।'
          : 'Provisioned default National SOC tenant workspace.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to provision default tenant.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantId) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const createdId = await createForensicCase({
        tenantId: activeTenantId,
        caseCode: newCaseCode,
        titleEn: newCaseTitleEn,
        titleBn: newCaseTitleBn,
        classificationTier: newCaseClass,
        severity: newCaseSeverity,
        linkedIncidentId: newCaseLinkedIncident,
        summary: newCaseSummary,
        actorRole,
      });
      selectedCaseIdRef.current = createdId;
      setSelectedCaseId(createdId);
      setShowNewCaseForm(false);
      await loadTenantCases(activeTenantId);
      setNotice(
        bn
          ? `নতুন ফরেনসিক কেস ${newCaseCode} সফলভাবে খোলা হয়েছে এবং WORM অডিটে সংরক্ষিত হয়েছে।`
          : `Opened forensic case ${newCaseCode} and recorded WORM audit event.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create forensic case.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantId || !selectedCase) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await registerEvidenceManifest({
        tenantId: activeTenantId,
        forensicCase: selectedCase,
        existingCustodyEvents: custodyEvents,
        evidenceCode: evCode,
        label: evLabel,
        artifactType: evArtifactType,
        storageRef: evStorageRef,
        sizeBytes: evSizeBytes,
        acquisitionMethod: evAcquisitionMethod,
        sourceHost: evSourceHost,
        excerpt: evExcerpt,
        providedContentSha256: evProvidedSha256 || undefined,
        classificationTier: evClassification,
        actorRole,
        custodianLabel: session?.identity.email || 'GovShield Forensic Custodian',
      });
      setShowNewEvidenceForm(false);
      setEvProvidedSha256('');
      await loadTenantCases(activeTenantId);
      setNotice(
        bn
          ? `ইমিউটেবল এভিডেন্স ম্যানিফেস্ট সিল করা হয়েছে (SHA-256: ${res.manifestSha256.slice(0, 14)}…) এবং প্রাথমিক COLLECTED কাস্টডি এন্ট্রি যুক্ত হয়েছে।`
          : `Sealed immutable evidence manifest (SHA-256: ${res.manifestSha256.slice(0, 14)}...) and appended initial COLLECTED chain-of-custody entry.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to seal evidence manifest.');
    } finally {
      setBusy(false);
    }
  };

  const handleAppendCustody = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantId || !selectedCase || !custodyEvidenceId) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const hash = await appendCustodyEvent({
        tenantId: activeTenantId,
        forensicCase: selectedCase,
        existingCustodyEvents: custodyEvents,
        evidenceId: custodyEvidenceId,
        action: custodyAction,
        fromCustodian: custodyFrom,
        toCustodian: custodyTo,
        locationRef: custodyLocation,
        notes: custodyNotes,
        actorRole,
      });
      await loadTenantCases(activeTenantId);
      setNotice(
        bn
          ? `নতুন কাস্টডি চেইন এন্ট্রি যুক্ত হয়েছে (Hash: ${hash.slice(0, 14)}…)`
          : `Appended hash-linked chain-of-custody entry (Hash: ${hash.slice(0, 14)}...).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to append custody event.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCustody = async () => {
    if (!activeTenantId || !selectedCase) return;
    if (custodyEvents.length === 0) {
      setErrorMsg(
        bn
          ? 'যাচাই করার জন্য কোনো কাস্টডি এন্ট্রি নেই। প্রথমে অন্তত ১টি এভিডেন্স ম্যানিফেস্ট যুক্ত করুন।'
          : 'No custody entries to verify yet. Register at least one evidence manifest first.',
      );
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const result = await verifyCaseCustodyLive(activeTenantId, selectedCase.id, custodyEvents);
      setLastCustodyVerify(result);
      setNotice(
        result.status === 'VERIFIED'
          ? bn
            ? `কাস্টডি চেইন ক্রিপ্টোগ্রাফিকভাবে যাচাইকৃত (${result.checkedCount} এন্ট্রি · Root: ${result.custodyRootSha256.slice(0, 14)}…)`
            : `Chain of custody cryptographically VERIFIED (${result.checkedCount} entries · Root: ${result.custodyRootSha256.slice(0, 14)}...).`
          : bn
            ? `সতর্কতা: কাস্টডি চেইনে টেম্পারিং শনাক্ত হয়েছে (${result.brokenSequences.length} ত্রুটি)!`
            : `ALERT: Tampering detected in chain of custody (${result.brokenSequences.length} broken links)!`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Custody verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateSynthesis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantId || !selectedCase) return;
    const chosenManifests = evidenceManifests.filter((m) => selectedEvidenceIds.includes(m.id));
    if (chosenManifests.length === 0) {
      setErrorMsg(
        bn
          ? 'AI সিন্থেসিসের জন্য অন্তত ১টি সিলকৃত এভিডেন্স ম্যানিফেস্ট নির্বাচন করুন।'
          : 'Select at least 1 sealed evidence manifest for cited AI synthesis.',
      );
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await generateAndPersistForensicSynthesis({
        tenantId: activeTenantId,
        forensicCase: selectedCase,
        evidenceManifests: chosenManifests,
        declaredClassification: aiClassTier,
        analystFocus: aiAnalystFocus,
        actorRole,
      });
      await loadTenantCases(activeTenantId);
      setNotice(
        bn
          ? 'এভিডেন্স-সাইটেড AI ফরেনসিক সিন্থেসিস তৈরি ও সংরক্ষিত হয়েছে (PENDING_REVIEW)। স্বাধীন মানব পর্যালোচনা আবশ্যক।'
          : 'Generated and persisted evidence-cited AI forensic synthesis (PENDING_REVIEW). Independent human verification required.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI synthesis failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleReviewSynthesis = async (
    synthesis: ForensicSynthesisRecord,
    decision: 'APPROVED' | 'REJECTED',
  ) => {
    if (!activeTenantId) return;
    const notes = reviewNotesMap[synthesis.id] || '';
    if (notes.trim().length < 4) {
      setErrorMsg(
        bn
          ? 'অনুমোদন বা বাতিলের আগে অন্তত ৪ অক্ষরের পর্যালোচনা নোট লিখুন।'
          : 'Enter reviewer verification notes (at least 4 characters) before deciding.',
      );
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await reviewForensicSynthesis({
        tenantId: activeTenantId,
        synthesis,
        decision,
        reviewNotes: notes,
        actorRole,
      });
      await loadTenantCases(activeTenantId);
      setNotice(
        bn
          ? `AI সিন্থেসিস মানব পর্যালোচনায় ${decision} হিসেবে চিহ্নিত হয়েছে।`
          : `Marked AI forensic synthesis as ${decision} after human review.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record synthesis review.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitForSignOff = async () => {
    if (!activeTenantId || !selectedCase) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await submitCaseForSignOff({
        tenantId: activeTenantId,
        forensicCase: selectedCase,
        actorRole,
      });
      await loadTenantCases(activeTenantId);
      setNotice(
        bn
          ? 'কেসটি স্বাধীন মানব সাইন-অফের জন্য জমা দেওয়া হয়েছে (PENDING_SIGNOFF)।'
          : 'Submitted forensic case for independent human sign-off (PENDING_SIGNOFF).',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit case for sign-off.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOffDecision = async (decision: 'APPROVED' | 'REJECTED') => {
    if (!activeTenantId || !selectedCase) return;
    if (signOffNotesInput.trim().length < 6) {
      setErrorMsg(
        bn
          ? 'সাইন-অফ সিদ্ধান্তের জন্য অন্তত ৬ অক্ষরের বিস্তারিত নোট দিন।'
          : 'Provide detailed sign-off notes (minimum 6 characters).',
      );
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await signOffForensicCase({
        tenantId: activeTenantId,
        forensicCase: selectedCase,
        decision,
        signOffNotes: signOffNotesInput,
        actorRole,
      });
      setSignOffNotesInput('');
      await loadTenantCases(activeTenantId);
      setNotice(
        decision === 'APPROVED'
          ? bn
            ? 'মানব সাইন-অফ APPROVED সম্পন্ন হয়েছে। এখন কোর্ট ডজিয়ার সিল ও এক্সপোর্ট করা যাবে।'
            : 'Independent human sign-off APPROVED. Case is ready to seal and export court dossier.'
          : bn
            ? 'সাইন-অফ REJECTED হয়েছে এবং কেসটি পুনরায় ANALYZING ধাপে পাঠানো হয়েছে।'
            : 'Sign-off REJECTED; case returned to ANALYZING for remediation.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record case sign-off.');
    } finally {
      setBusy(false);
    }
  };

  const handleSealAndExport = async () => {
    if (!activeTenantId || !selectedCase) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const pkg = await sealAndExportForensicCase({
        tenantId: activeTenantId,
        forensicCase: selectedCase,
        evidenceManifests,
        custodyEvents,
        approvedSynthesis,
        actorRole,
      });
      setLastExportPkg(pkg);
      await loadTenantCases(activeTenantId);
      triggerJsonDownload(`govshield-court-dossier-${selectedCase.caseCode}.json`, pkg);
      setNotice(
        bn
          ? `কেস সিল করা হয়েছে এবং যাচাইযোগ্য কোর্ট ডজিয়ার এক্সপোর্ট সম্পন্ন হয়েছে (Digest: ${pkg.packageDigestSha256.slice(0, 16)}…)`
          : `Case SEALED and verifiable court dossier exported (Package SHA-256: ${pkg.packageDigestSha256.slice(0, 16)}...).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to seal & export court dossier.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddTimelineNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantId || !selectedCase) return;
    if (timelineSummaryInput.trim().length < 4) {
      setErrorMsg(
        bn
          ? 'টাইমলাইন এন্ট্রির জন্য ন্যূনতম ৪ অক্ষরের বিবরণ লিখুন।'
          : 'Enter at least 4 characters for the forensic timeline entry.',
      );
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await addTimelineAnnotation({
        tenantId: activeTenantId,
        caseId: selectedCase.id,
        occurredAtIso: timelineOccurredAt.trim(),
        sourceType: 'INVESTIGATOR_NOTE',
        summary: timelineSummaryInput.trim(),
        linkedEvidenceId: timelineLinkedEvId || undefined,
      });
      setTimelineSummaryInput('');
      await loadCaseArtifacts(activeTenantId, selectedCase.id);
      setNotice(
        bn
          ? 'টাইমলাইন পুনর্গঠনে তদন্তকারীর নতুন এন্ট্রি যুক্ত হয়েছে।'
          : 'Appended investigator reconstruction note to case timeline.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to append timeline entry.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyDossierWorm = async (dossierId: string) => {
    if (!activeTenantId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const check = await verifyExportDossierWorm(activeTenantId, dossierId);
      setDossierVerifyMap((prev) => ({
        ...prev,
        [dossierId]: {
          wormVerification: check.wormVerification,
          canonicalDigestMatch: check.canonicalDigestMatch,
        },
      }));
      setNotice(
        check.wormVerification.verified && check.canonicalDigestMatch
          ? bn
            ? `WORM কোর্ট ডজিয়ার অখণ্ডতা যাচাইকৃত (${check.dossier.dossierId})`
            : `WORM Court Dossier integrity VERIFIED (${check.dossier.dossierId}).`
          : bn
            ? `সতর্কতা: WORM কোর্ট ডজিয়ার ডাইজেস্ট অমিল (${check.dossier.dossierId})!`
            : `ALERT: WORM Court Dossier digest mismatch detected (${check.dossier.dossierId})!`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to verify WORM dossier integrity.');
    } finally {
      setBusy(false);
    }
  };

  const toggleEvidenceSelection = (id: string) => {
    setSelectedEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const kpiSealedCases = cases.filter((c) => c.status === 'SEALED').length;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className="rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2 py-0.5 font-semibold text-[var(--status-success)]">
                PHASE 5 · REAL PERSISTED
              </span>
              <span className="rounded border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-2 py-0.5 text-[var(--status-info)]">
                SHA-256 WORM CUSTODY
              </span>
              <span className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2 py-0.5 text-[var(--status-warning)]">
                CITED AI · HUMAN SIGN-OFF
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Scale className="h-5 w-5 text-[var(--accent-primary)] shrink-0" />
              <span>
                {bn
                  ? 'AI ফরেনসিক স্টুডিও ও ইমিউটেবল এভিডেন্স কাস্টডি'
                  : 'AI Forensic Studio & Immutable Evidence Custody'}
              </span>
            </h2>
            <p className="text-xs text-[var(--text-secondary)] max-w-3xl">
              {bn
                ? 'কোর্টে গ্রহণযোগ্য SHA-256 এভিডেন্স ম্যানিফেস্ট, হ্যাশ-লিঙ্কড চেইন-অফ-কাস্টডি, প্রমাণ-নির্ভর AI সিন্থেসিস (তথ্য বনাম অনুমান বিভাজন) এবং স্বাধীন মানব সাইন-অফ গেট।'
                : 'Court-admissible SHA-256 evidence manifests, tamper-evident hash-linked chain of custody, evidence-cited AI synthesis (facts vs. hypotheses), and fail-closed human sign-off export.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {tenants.length > 0 ? (
              <select
                aria-label="Select Tenant Workspace"
                value={activeTenantId}
                onChange={(e) => void handleSwitchTenant(e.target.value)}
                className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                {tenants.map((t) => (
                  <option key={t.tenantId} value={t.tenantId}>
                    {t.tenantId} · {bn ? t.nameBn : t.nameEn}
                  </option>
                ))}
              </select>
            ) : isPlatformAdmin ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleBootstrapDefaultTenant()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {bn ? 'ডিফল্ট SOC টেন্যান্ট তৈরি করুন' : 'Provision Default SOC Tenant'}
              </button>
            ) : null}

            <button
              type="button"
              disabled={loading || busy}
              onClick={() => void refreshAll()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {bn ? 'রিফ্রেশ' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
            <div className="text-[11px] font-mono text-[var(--text-muted)]">
              {bn ? 'ফরেনসিক কেস' : 'FORENSIC CASES'}
            </div>
            <div className="mt-1 text-xl font-bold text-[var(--text-primary)]">{cases.length}</div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
            <div className="text-[11px] font-mono text-[var(--text-muted)]">
              {bn ? 'সিলকৃত এভিডেন্স ম্যানিফেস্ট' : 'SEALED MANIFESTS (CASE)'}
            </div>
            <div className="mt-1 text-xl font-bold text-[var(--accent-primary)]">{evidenceManifests.length}</div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
            <div className="text-[11px] font-mono text-[var(--text-muted)]">
              {bn ? 'কাস্টডি চেইন এন্ট্রি' : 'CUSTODY ENTRIES (CASE)'}
            </div>
            <div className="mt-1 text-xl font-bold text-[var(--status-info)]">{custodyEvents.length}</div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3">
            <div className="text-[11px] font-mono text-[var(--text-muted)]">
              {bn ? 'কোর্ট-সিলকৃত ডজিয়ার' : 'COURT-SEALED DOSSIERS'}
            </div>
            <div className="mt-1 text-xl font-bold text-[var(--status-success)]">{kpiSealedCases}</div>
          </div>
        </div>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? 'ফরেনসিক কাস্টডি ও কোর্ট-ডজিয়ার ওয়ার্কফ্লো' : 'Forensic Custody & Court-Dossier Workflow'}
        description={
          bn
            ? 'প্রতিটি ডিজিটাল প্রমাণ সিল, হ্যাশ-লিঙ্কড কাস্টডি চেইন, মানব-যাচাইকৃত AI সিন্থেসিস এবং স্বাধীন সাইন-অফ অনুসরণ করে।'
            : 'Every forensic investigation progresses sequentially from immutable evidence sealing to verifiable custody tracking and independent sign-off.'
        }
        steps={
          bn
            ? ['এভিডেন্স সিল', 'কাস্টডি চেইন', 'টাইমলাইন', 'সাইটেড AI সিন্থেসিস', 'সাইন-অফ ও ডজিয়ার']
            : ['Seal Evidence', 'Chain of Custody', 'Timeline', 'Cited AI Synthesis', 'Sign-Off & Export']
        }
      />

      {/* Feedback Banners */}
      {errorMsg && (
        <div className="rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-xs text-[var(--status-danger)] flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="flex-1">{errorMsg}</div>
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-xs text-[var(--status-success)] flex items-start gap-2.5">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="flex-1">{notice}</div>
        </div>
      )}

      {loading && cases.length === 0 ? (
        <LoadingSkeleton rows={5} />
      ) : !activeTenantId ? (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-6 text-center text-xs text-[var(--text-secondary)]">
          {bn
            ? 'কোনো সক্রিয় টেন্যান্ট পাওয়া যায়নি। প্রথমে Phase 1 ফাউন্ডেশনে একটি টেন্যান্ট তৈরি বা যুক্ত করুন।'
            : 'No accessible sovereign tenant found. Provision or join a tenant in Phase 1 Foundation first.'}
        </div>
      ) : (
        <>
          {/* Case Selector & Open Case Controls */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-mono font-semibold text-[var(--text-secondary)]">
                  {bn ? 'সক্রিয় ফরেনসিক কেস:' : 'ACTIVE CASE:'}
                </span>
                {cases.length > 0 ? (
                  <select
                    aria-label="Select Forensic Case"
                    value={selectedCaseId}
                    onChange={(e) => void handleSelectCase(e.target.value)}
                    className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none max-w-md"
                  >
                    {cases.map((c) => (
                      <option key={c.id} value={c.id}>
                        [{c.status}] {c.caseCode} — {bn && c.titleBn ? c.titleBn : c.titleEn}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-xs text-[var(--text-muted)]">
                    {bn ? 'এখনও কোনো ফরেনসিক কেস খোলা হয়নি' : 'No forensic cases opened yet'}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowNewCaseForm(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                {bn ? 'নতুন ফরেনসিক কেস খুলুন' : 'Open New Forensic Case'}
              </button>
            </div>

            <ModalDialog
              open={showNewCaseForm}
              onClose={() => setShowNewCaseForm(false)}
              title={bn ? 'নতুন ফরেনসিক কেস নিবন্ধন' : 'Open New Forensic Investigation Case'}
              subtitle={
                bn
                  ? 'নতুন কেস খোলার সাথে সাথে WORM অডিট এন্ট্রি রেকর্ড হবে।'
                  : 'Creates an isolated investigation workspace with an immutable WORM audit entry.'
              }
              maxWidthClass="max-w-2xl"
            >
              <form onSubmit={(e) => void handleCreateCase(e)} className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                      {bn ? 'কেস কোড' : 'Case Code'}
                    </label>
                    <input
                      required
                      value={newCaseCode}
                      onChange={(e) => setNewCaseCode(e.target.value)}
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                      {bn ? 'ক্লাসিফিকেশন স্তর' : 'Classification Tier'}
                    </label>
                    <select
                      value={newCaseClass}
                      onChange={(e) => setNewCaseClass(e.target.value as ForensicClassificationTier)}
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                    >
                      {FORENSIC_CLASSIFICATION_VALUES.map((tier) => (
                        <option key={tier} value={tier}>
                          {tier}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                      {bn ? 'তীব্রতা' : 'Severity'}
                    </label>
                    <select
                      value={newCaseSeverity}
                      onChange={(e) => setNewCaseSeverity(e.target.value as SiemSeverity)}
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                    >
                      {SIEM_SEVERITY_VALUES.map((sev) => (
                        <option key={sev} value={sev}>
                          {sev}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                      {bn ? 'শিরোনাম (ইংরেজি)' : 'Case Title (English)'}
                    </label>
                    <input
                      required
                      value={newCaseTitleEn}
                      onChange={(e) => setNewCaseTitleEn(e.target.value)}
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                      {bn ? 'শিরোনাম (বাংলা)' : 'Case Title (Bangla)'}
                    </label>
                    <input
                      value={newCaseTitleBn}
                      onChange={(e) => setNewCaseTitleBn(e.target.value)}
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                      {bn ? 'লিংকড ইনসিডেন্ট আইডি (ঐচ্ছিক)' : 'Linked Incident ID (Optional)'}
                    </label>
                    <input
                      value={newCaseLinkedIncident}
                      onChange={(e) => setNewCaseLinkedIncident(e.target.value)}
                      placeholder="inc_..."
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                      {bn ? 'তদন্তের সারসংক্ষেপ' : 'Investigation Scope Summary'}
                    </label>
                    <input
                      required
                      value={newCaseSummary}
                      onChange={(e) => setNewCaseSummary(e.target.value)}
                      className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setShowNewCaseForm(false)}
                    className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {bn ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded border border-[var(--status-success-border)] bg-[var(--status-success)] px-4 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {bn ? 'কেস তৈরি করুন' : 'Create Forensic Case'}
                  </button>
                </div>
              </form>
            </ModalDialog>

            {/* Selected Case Metadata Strip */}
            {selectedCase && (
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                      {selectedCase.caseCode}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-mono font-semibold ${CASE_STATUS_BADGE[selectedCase.status]}`}
                    >
                      {selectedCase.status}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-mono font-semibold ${CLASSIFICATION_BADGE[selectedCase.classificationTier]}`}
                    >
                      {selectedCase.classificationTier}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-mono font-semibold ${SEVERITY_BADGE[selectedCase.severity]}`}
                    >
                      {selectedCase.severity}
                    </span>
                    <span className="rounded border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-mono text-[var(--text-secondary)]">
                      SIGN-OFF: {selectedCase.humanSignOffStatus}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    {bn ? 'এভিডেন্স:' : 'Evidence:'} {selectedCase.evidenceCount} ·{' '}
                    {bn ? 'কাস্টডি:' : 'Custody:'} {selectedCase.custodyEventCount}
                  </div>
                </div>
                <div className="text-xs text-[var(--text-secondary)]">{selectedCase.summary}</div>
                {selectedCase.exportPackageSha256 && (
                  <div className="text-[11px] font-mono text-[var(--status-success)] flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    <span>Sealed Court Package SHA-256: {selectedCase.exportPackageSha256}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 5 Sub-Tabs Navigation */}
          {selectedCase && (
            <>
              <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-2">
                {[
                  {
                    id: 'evidence' as const,
                    labelBn: `১. এভিডেন্স ম্যানিফেস্ট (${evidenceManifests.length})`,
                    labelEn: `1. Evidence Manifests (${evidenceManifests.length})`,
                    icon: HardDrive,
                  },
                  {
                    id: 'custody' as const,
                    labelBn: `২. চেইন অব কাস্টডি (${custodyEvents.length})`,
                    labelEn: `2. Chain of Custody (${custodyEvents.length})`,
                    icon: Link2,
                  },
                  {
                    id: 'timeline' as const,
                    labelBn: `৩. টাইমলাইন (${timelineEntries.length})`,
                    labelEn: `3. Timeline (${timelineEntries.length})`,
                    icon: Clock,
                  },
                  {
                    id: 'ai_studio' as const,
                    labelBn: `৪. সাইটেড AI সিন্থেসিস (${syntheses.length})`,
                    labelEn: `4. Cited AI Synthesis (${syntheses.length})`,
                    icon: Sparkles,
                  },
                  {
                    id: 'export' as const,
                    labelBn: `৫. সাইন-অফ ও ডজিয়ার (${archivedDossiers.length})`,
                    labelEn: `5. Sign-Off & Dossiers (${archivedDossiers.length})`,
                    icon: FileCheck2,
                  },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = subTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSubTab(tab.id)}
                      className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{bn ? tab.labelBn : tab.labelEn}</span>
                    </button>
                  );
                })}
              </div>

              {/* SUB-TAB 1: EVIDENCE MANIFESTS (WORM SHA-256) */}
              {subTab === 'evidence' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[var(--text-primary)]">
                        {bn
                          ? 'ইমিউটেবল SHA-256 এভিডেন্স ম্যানিফেস্ট (WORM)'
                          : 'Immutable SHA-256 Evidence Manifests (WORM)'}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {bn
                          ? 'বড় ফরেনসিক বাইনারি কেবল সভরেইন অবজেক্ট স্টোরেজে থাকে; এখানে সার্ভার-সিলকৃত SHA-256 ডাইজেস্ট ও প্রমাণ সারাংশ সংরক্ষিত হয়।'
                          : 'Large forensic binaries stay in sovereign object storage; transactional manifests store immutable server-sealed SHA-256 digests and provenance references.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isCaseFrozen}
                      onClick={() => setShowNewEvidenceForm(true)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {bn ? 'এভিডেন্স ম্যানিফেস্ট সিল করুন' : 'Seal New Evidence Manifest'}
                    </button>
                  </div>

                  {isCaseFrozen && (
                    <div className="rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3.5 py-2.5 text-xs text-[var(--status-success)] flex items-center gap-2">
                      <Lock className="h-4 w-4 shrink-0" />
                      <span>
                        {bn
                          ? `কেসটি ${selectedCase.status} অবস্থায় ফ্রিজ করা আছে। নতুন এভিডেন্স নিবন্ধন স্থায়ীভাবে বন্ধ।`
                          : `Case is frozen in ${selectedCase.status} state. New evidence manifest registration is blocked by server policy.`}
                      </span>
                    </div>
                  )}

                  <ModalDialog
                    open={showNewEvidenceForm && !isCaseFrozen}
                    onClose={() => setShowNewEvidenceForm(false)}
                    title={
                      bn
                        ? 'সার্ভার SHA-256 সিলিং ও প্রাথমিক COLLECTED কাস্টডি এন্ট্রি'
                        : 'Seal Immutable Evidence Manifest (SHA-256 WORM)'
                    }
                    subtitle={
                      bn
                        ? 'অবজেক্ট স্টোরেজ রেফারেন্স এবং প্রমাণ এক্সার্পট সার্ভার-সিলকৃত SHA-256 ডাইজেস্টসহ সংরক্ষণ করা হবে।'
                        : 'Generates a server-sealed SHA-256 digest and automatically records the initial COLLECTED custody entry.'
                    }
                    maxWidthClass="max-w-3xl"
                  >
                    <form onSubmit={(e) => void handleRegisterEvidence(e)} className="space-y-3">
                      <div className="flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() => setEvExcerpt(SAMPLE_FORENSIC_EXCERPT)}
                          className="text-[11px] font-mono text-[var(--accent-primary)] hover:underline cursor-pointer"
                        >
                          {bn ? 'নমুনা লগ এক্সার্পট ভরুন' : 'Load Sample Forensic Excerpt'}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'এভিডেন্স কোড' : 'Evidence Code'}
                          </label>
                          <input
                            required
                            value={evCode}
                            onChange={(e) => setEvCode(e.target.value)}
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'আর্টিফ্যাক্টের ধরন' : 'Artifact Type'}
                          </label>
                          <select
                            value={evArtifactType}
                            onChange={(e) =>
                              setEvArtifactType(e.target.value as EvidenceArtifactType)
                            }
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                          >
                            {EVIDENCE_ARTIFACT_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'ক্লাসিফিকেশন স্তর' : 'Classification'}
                          </label>
                          <select
                            value={evClassification}
                            onChange={(e) =>
                              setEvClassification(e.target.value as ForensicClassificationTier)
                            }
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                          >
                            {FORENSIC_CLASSIFICATION_VALUES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'লেবেল / বিবরণ' : 'Evidence Label'}
                          </label>
                          <input
                            required
                            value={evLabel}
                            onChange={(e) => setEvLabel(e.target.value)}
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'সভরেইন অবজেক্ট স্টোরেজ URI' : 'Sovereign Object Storage Reference'}
                          </label>
                          <input
                            required
                            value={evStorageRef}
                            onChange={(e) => setEvStorageRef(e.target.value)}
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'সোর্স হোস্ট' : 'Source Host'}
                          </label>
                          <input
                            required
                            value={evSourceHost}
                            onChange={(e) => setEvSourceHost(e.target.value)}
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'অ্যাকুইজিশন পদ্ধতি' : 'Acquisition Method'}
                          </label>
                          <input
                            required
                            value={evAcquisitionMethod}
                            onChange={(e) => setEvAcquisitionMethod(e.target.value)}
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'আকার (বাইট)' : 'Artifact Size (Bytes)'}
                          </label>
                          <input
                            type="number"
                            min={1}
                            required
                            value={evSizeBytes}
                            onChange={(e) => setEvSizeBytes(Number(e.target.value))}
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                          {bn
                            ? 'ঐচ্ছিক পূর্ব-গণনাকৃত বাইনারি SHA-256 (খালি রাখলে সার্ভার গণনা করবে)'
                            : 'Optional Pre-Computed Binary SHA-256 (leave blank for server-computed digest)'}
                        </label>
                        <input
                          value={evProvidedSha256}
                          onChange={(e) => setEvProvidedSha256(e.target.value)}
                          placeholder="64 lowercase hex characters (optional)"
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                          {bn
                            ? 'ফরেনসিক এক্সার্পট / হ্যাশড সারাংশ'
                            : 'Forensic Excerpt / Artifact Summary'}
                        </label>
                        <textarea
                          rows={4}
                          required
                          value={evExcerpt}
                          onChange={(e) => setEvExcerpt(e.target.value)}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--code-bg)] px-2.5 py-1.5 text-xs font-mono text-[var(--code-text)]"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                        <button
                          type="button"
                          onClick={() => setShowNewEvidenceForm(false)}
                          className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          {bn ? 'বাতিল' : 'Cancel'}
                        </button>
                        <button
                          type="submit"
                          disabled={busy}
                          className="inline-flex items-center gap-1.5 rounded border border-[var(--status-success-border)] bg-[var(--status-success)] px-4 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                        >
                          <Fingerprint className="h-3.5 w-3.5" />
                          {bn ? 'SHA-256 সিল ও সংরক্ষণ করুন' : 'Seal SHA-256 Manifest (WORM)'}
                        </button>
                      </div>
                    </form>
                  </ModalDialog>

                  {evidenceManifests.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--text-muted)]">
                      {bn
                        ? 'এই কেসে এখনও কোনো এভিডেন্স ম্যানিফেস্ট সিল করা হয়নি।'
                        : 'No immutable evidence manifests sealed in this case yet.'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {evidenceManifests.map((ev) => (
                        <div
                          key={ev.id}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-2 py-0.5 text-[11px] font-mono font-bold text-[var(--status-info)]">
                                {ev.evidenceCode}
                              </span>
                              <span className="text-sm font-semibold text-[var(--text-primary)]">{ev.label}</span>
                              <span className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-2 py-0.5 text-[10px] font-mono text-[var(--text-secondary)]">
                                {ev.artifactType}
                              </span>
                              <span
                                className={`rounded border px-2 py-0.5 text-[10px] font-mono ${CLASSIFICATION_BADGE[ev.classificationTier]}`}
                              >
                                {ev.classificationTier}
                              </span>
                            </div>
                            <span className="text-[11px] font-mono text-[var(--text-muted)]">
                              {formatBytes(ev.sizeBytes)} · {ev.sourceHost}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 text-[11px] font-mono">
                            <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--text-secondary)] break-all">
                              <span className="text-[var(--text-muted)]">contentSha256: </span>
                              {ev.contentSha256}
                            </div>
                            <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[var(--status-success)] break-all">
                              <span className="text-[var(--text-muted)]">manifestSha256: </span>
                              {ev.manifestSha256}
                            </div>
                          </div>

                          <div className="text-[11px] font-mono text-[var(--text-secondary)] break-all">
                            <span className="text-[var(--text-muted)]">Object URI: </span>
                            {ev.storageRef} · <span className="text-[var(--text-muted)]">Method: </span>
                            {ev.acquisitionMethod}
                          </div>

                          <CodeViewer
                            code={ev.excerpt}
                            title={ev.evidenceCode}
                            language={ev.artifactType}
                            maxHeightClass="max-h-56"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SUB-TAB 2: CHAIN OF CUSTODY (HASH-LINKED WORM) */}
              {subTab === 'custody' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-[var(--text-primary)]">
                        {bn
                          ? 'হ্যাশ-লিঙ্কড চেইন অব কাস্টডি লেজার'
                          : 'Cryptographic Hash-Linked Chain of Custody'}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {bn
                          ? 'প্রতিটি স্থানান্তর, বিশ্লেষণ ও যাচাইকরণ পূর্ববর্তী SHA-256 হ্যাশের সাথে স্থায়ীভাবে যুক্ত থাকে।'
                          : 'Every transfer, verification, and access links to the previous SHA-256 digest in an immutable WORM sequence.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy || custodyEvents.length === 0}
                      onClick={() => void handleVerifyCustody()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--status-success-border)] bg-[var(--status-success)] px-3.5 py-2 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-45 cursor-pointer"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      {bn ? 'কাস্টডি চেইন যাচাই করুন (SHA-256)' : 'Verify Custody Chain (SHA-256)'}
                    </button>
                  </div>

                  {lastCustodyVerify && (
                    <div
                      className={`rounded-lg border p-4 text-xs space-y-2 ${
                        lastCustodyVerify.status === 'VERIFIED'
                          ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                          : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono font-bold">
                        <span className="flex items-center gap-2">
                          {lastCustodyVerify.status === 'VERIFIED' ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                          ) : (
                            <ShieldAlert className="h-4 w-4 shrink-0" />
                          )}
                          STATUS: {lastCustodyVerify.status} ({lastCustodyVerify.checkedCount}{' '}
                          {bn ? 'এন্ট্রি যাচাইকৃত' : 'entries verified'})
                        </span>
                        <span>Verified At: {lastCustodyVerify.verifiedAt}</span>
                      </div>
                      <div className="font-mono text-[11px] break-all">
                        custodyRootSha256: {lastCustodyVerify.custodyRootSha256}
                      </div>
                      {lastCustodyVerify.brokenSequences.length > 0 && (
                        <ul className="list-disc pl-5 font-mono text-[11px] text-[var(--status-danger)]">
                          {lastCustodyVerify.brokenSequences.map((b, idx) => (
                            <li key={idx}>
                              Seq #{b.sequence}: {b.reason}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Append Custody Entry Form */}
                  {evidenceManifests.length > 0 && (
                    <form
                      onSubmit={(e) => void handleAppendCustody(e)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3"
                    >
                      <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                        {bn ? 'নতুন কাস্টডি হ্যান্ডঅফ / অ্যাক্সেস রেকর্ড করুন' : 'LOG NEW CUSTODY TRANSFER OR VERIFICATION'}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'লক্ষ্য এভিডেন্স' : 'Target Evidence Manifest'}
                          </label>
                          <select
                            required
                            value={custodyEvidenceId}
                            onChange={(e) => setCustodyEvidenceId(e.target.value)}
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                          >
                            {evidenceManifests.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.evidenceCode} · {m.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'কাস্টডি অ্যাকশন' : 'Custody Action'}
                          </label>
                          <select
                            value={custodyAction}
                            onChange={(e) => setCustodyAction(e.target.value as CustodyActionType)}
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                          >
                            {CUSTODY_ACTION_VALUES.map((act) => (
                              <option key={act} value={act}>
                                {act}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'লোকেশন / ভল্ট রেফারেন্স' : 'Vault / Location Ref'}
                          </label>
                          <input
                            required
                            value={custodyLocation}
                            onChange={(e) => setCustodyLocation(e.target.value)}
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'প্রেরক কাস্টোডিয়ান' : 'From Custodian'}
                          </label>
                          <input
                            required
                            value={custodyFrom}
                            onChange={(e) => setCustodyFrom(e.target.value)}
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'গ্রাহক কাস্টোডিয়ান' : 'To Custodian'}
                          </label>
                          <input
                            required
                            value={custodyTo}
                            onChange={(e) => setCustodyTo(e.target.value)}
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                          {bn ? 'হ্যান্ডঅফ নোট' : 'Custody Notes'}
                        </label>
                        <input
                          required
                          value={custodyNotes}
                          onChange={(e) => setCustodyNotes(e.target.value)}
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                        />
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={busy}
                          className="inline-flex items-center gap-1.5 rounded border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          {bn ? 'হ্যাশ-লিঙ্কড এন্ট্রি যোগ করুন' : 'Append Hash-Linked Custody Entry'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Custody Ledger Table */}
                  {custodyEvents.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--text-muted)]">
                      {bn
                        ? 'এখনও কোনো কাস্টডি এন্ট্রি রেকর্ড করা হয়নি।'
                        : 'No chain-of-custody entries recorded yet.'}
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] font-mono text-[11px] text-[var(--text-muted)]">
                          <tr>
                            <th scope="col" className="px-3 py-2.5">#</th>
                            <th scope="col" className="px-3 py-2.5">{bn ? 'অ্যাকশন' : 'Action'}</th>
                            <th scope="col" className="px-3 py-2.5">{bn ? 'হ্যান্ডঅফ' : 'Custody Transfer'}</th>
                            <th scope="col" className="px-3 py-2.5">{bn ? 'নোট ও লোকেশন' : 'Notes & Location'}</th>
                            <th scope="col" className="px-3 py-2.5">SHA-256 Chain</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)]">
                          {custodyEvents.map((ev) => (
                            <tr key={ev.id} className="hover:bg-[var(--surface-secondary)]/60">
                              <td className="px-3 py-2.5 font-mono font-bold text-[var(--accent-primary)]">
                                #{ev.sequence}
                              </td>
                              <td className="px-3 py-2.5">
                                <span className="rounded border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-2 py-0.5 font-mono text-[10px] text-[var(--status-info)]">
                                  {ev.action}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-[var(--text-primary)]">
                                <div>
                                  {ev.fromCustodian} →{' '}
                                  <span className="font-semibold text-[var(--accent-primary)]">
                                    {ev.toCustodian}
                                  </span>
                                </div>
                                <div className="text-[10px] font-mono text-[var(--text-muted)]">
                                  Role: {ev.actorRole}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-[var(--text-secondary)] max-w-xs">
                                <div>{ev.notes}</div>
                                <div className="text-[10px] font-mono text-[var(--text-muted)]">
                                  {ev.locationRef}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 font-mono text-[10px] text-[var(--text-muted)]">
                                <div>prev: {ev.prevCustodyHash.slice(0, 14)}…</div>
                                <div className="text-[var(--status-success)]">
                                  hash: {ev.custodyHash.slice(0, 14)}…
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* SUB-TAB 3: EVIDENCE-CITED AI FORENSIC SYNTHESIS */}
              {subTab === 'ai_studio' && (
                <div className="space-y-4">
                  <form
                    onSubmit={(e) => void handleGenerateSynthesis(e)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
                          <span>
                            {bn
                              ? 'সভরেইন এভিডেন্স-সাইটেড AI ফরেনসিক সিন্থেসিস'
                              : 'Sovereign Evidence-Cited AI Forensic Synthesis'}
                          </span>
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {bn
                            ? 'প্রতিটি যাচাইকৃত তথ্য অবশ্যই নিবন্ধিত এভিডেন্স আইডি উল্লেখ করবে। RESTRICTED/SECRET ডেটা সার্ভারে স্বয়ংক্রিয়ভাবে ব্লক হয়।'
                            : 'Verified facts must cite registered evidence IDs; unverified hypotheses are strictly separated; RESTRICTED/SECRET data is fail-closed blocked on server.'}
                        </p>
                      </div>
                    </div>

                    {evidenceManifests.length === 0 ? (
                      <div className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning)]">
                        {bn
                          ? 'AI সিন্থেসিস চালানোর আগে ট্যাব ১-এ অন্তত ১টি সিলকৃত এভিডেন্স ম্যানিফেস্ট যুক্ত করুন।'
                          : 'Seal at least 1 evidence manifest in Tab 1 before invoking cited AI synthesis.'}
                      </div>
                    ) : (
                      <>
                        <div>
                          <div className="text-[11px] font-mono text-[var(--text-muted)] mb-2">
                            {bn
                              ? 'সিন্থেসিসে অন্তর্ভুক্ত এভিডেন্স ম্যানিফেস্ট নির্বাচন করুন:'
                              : 'SELECT EVIDENCE MANIFESTS TO GROUND AI SYNTHESIS:'}
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {evidenceManifests.map((ev) => {
                              const checked = selectedEvidenceIds.includes(ev.id);
                              return (
                                <label
                                  key={ev.id}
                                  className={`flex items-start gap-2.5 rounded border p-2.5 text-xs cursor-pointer transition-colors ${
                                    checked
                                      ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--text-primary)]'
                                      : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleEvidenceSelection(ev.id)}
                                    className="mt-0.5"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-mono font-semibold text-[var(--accent-primary)]">
                                      {ev.evidenceCode} · {ev.artifactType}
                                    </div>
                                    <div className="truncate">{ev.label}</div>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                              {bn ? 'ঘোষিত ক্লাসিফিকেশন স্তর' : 'Declared Classification Tier'}
                            </label>
                            <select
                              value={aiClassTier}
                              onChange={(e) =>
                                setAiClassTier(e.target.value as ForensicClassificationTier)
                              }
                              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                            >
                              {FORENSIC_CLASSIFICATION_VALUES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            {(aiClassTier === 'RESTRICTED' || aiClassTier === 'SECRET') && (
                              <p className="mt-1 text-[11px] text-[var(--status-danger)]">
                                {bn
                                  ? 'সতর্কতা: সভরেইন AI গেটওয়ে RESTRICTED/SECRET ডেটা HTTP 403 দিয়ে ব্লক করবে।'
                                  : 'Notice: Sovereign AI Gateway blocks RESTRICTED/SECRET data fail-closed (HTTP 403).'}
                              </p>
                            )}
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                              {bn ? 'তদন্তকারীর প্রশ্ন / ফোকাস' : 'Investigator Analysis Focus'}
                            </label>
                            <textarea
                              rows={2}
                              required
                              value={aiAnalystFocus}
                              onChange={(e) => setAiAnalystFocus(e.target.value)}
                              className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={busy}
                            className="inline-flex items-center gap-2 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
                          >
                            <FileSearch className="h-4 w-4" />
                            {bn ? 'সাইটেড AI সিন্থেসিস তৈরি করুন' : 'Generate Cited AI Synthesis'}
                          </button>
                        </div>
                      </>
                    )}
                  </form>

                  {/* Persisted AI Syntheses */}
                  {syntheses.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                          <span
                            className={`rounded border px-2 py-0.5 font-semibold ${
                              s.reviewStatus === 'APPROVED'
                                ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                                : s.reviewStatus === 'REJECTED'
                                  ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                                  : 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                            }`}
                          >
                            {s.reviewStatus}
                          </span>
                          <span className="text-[var(--text-secondary)]">Model: {s.modelId}</span>
                          <span className="text-[var(--text-muted)]">·</span>
                          <span className="text-[var(--accent-primary)]">PII Redacted: {s.redactedCount}</span>
                          <span className="text-[var(--text-muted)]">·</span>
                          <span className="text-[var(--status-warning)]">
                            Hallucinated Citations Stripped: {s.hallucinatedCitationsStripped}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)]">
                          outputSha256: {s.outputSha256.slice(0, 14)}…
                        </div>
                      </div>

                      {/* Bilingual Executive Summary */}
                      <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-primary)] leading-relaxed">
                        <div className="font-mono text-[10px] text-[var(--accent-primary)] mb-1">
                          {bn ? 'নির্বাহী সারসংক্ষেপ (বাংলা / EN)' : 'EXECUTIVE SUMMARY'}
                        </div>
                        {bn && s.executiveSummaryBn ? s.executiveSummaryBn : s.executiveSummaryEn}
                      </div>

                      {/* Strict Epistemic Separation: Verified Facts vs Hypotheses */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        <div className="rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 space-y-1.5">
                          <div className="text-xs font-mono font-bold text-[var(--status-success)]">
                            {bn
                              ? 'যাচাইকৃত তথ্য (এভিডেন্স-সাইটেড)'
                              : 'VERIFIED FACTS (EVIDENCE-CITED)'}
                          </div>
                          <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-primary)]">
                            {s.verifiedFacts.map((fact, idx) => (
                              <li key={idx}>{fact}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 space-y-1.5">
                          <div className="text-xs font-mono font-bold text-[var(--status-warning)]">
                            {bn
                              ? 'AI অনুমান (মানব যাচাই সাপেক্ষ)'
                              : 'AI HYPOTHESES (UNVERIFIED — REQUIRES HUMAN CHECK)'}
                          </div>
                          <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-primary)]">
                            {s.aiHypotheses.map((hyp, idx) => (
                              <li key={idx}>{hyp}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-1.5">
                          <div className="text-xs font-mono font-semibold text-[var(--text-secondary)]">
                            {bn ? 'অজানা তথ্য ও প্রমাণের ঘাটতি' : 'UNKNOWNS & EVIDENCE GAPS'}
                          </div>
                          <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
                            {s.unknownsAndGaps.map((gap, idx) => (
                              <li key={idx}>{gap}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-1.5">
                          <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                            {bn ? 'প্রস্তাবিত পরবর্তী পদক্ষেপ' : 'RECOMMENDED NEXT STEPS'}
                          </div>
                          <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-primary)]">
                            {s.recommendedNextSteps.map((step, idx) => (
                              <li key={idx}>{step}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Human Review Controls */}
                      {s.reviewStatus === 'PENDING_REVIEW' ? (
                        <div className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-3 space-y-2.5">
                          <div className="text-[11px] font-mono text-[var(--status-warning)]">
                            {bn
                              ? 'স্বাধীন মানব পর্যালোচনা (তৈরিকারী নিজে অনুমোদন করতে পারবেন না, প্ল্যাটফর্ম অ্যাডমিন ব্যতীত)'
                              : 'INDEPENDENT HUMAN REVIEW (Creator cannot self-approve unless Platform Admin)'}
                          </div>
                          <input
                            value={reviewNotesMap[s.id] || ''}
                            onChange={(e) =>
                              setReviewNotesMap((prev) => ({ ...prev, [s.id]: e.target.value }))
                            }
                            placeholder={
                              bn
                                ? 'পর্যালোচনাকারীর যাচাইকৃত নোট লিখুন (ন্যূনতম ৪ অক্ষর)...'
                                : 'Enter independent reviewer verification notes (min 4 chars)...'
                            }
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                          />
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={busy || (s.createdBy === currentUid && !isPlatformAdmin)}
                              onClick={() => void handleReviewSynthesis(s, 'REJECTED')}
                              className="inline-flex items-center gap-1.5 rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--status-danger)] hover:opacity-90 disabled:opacity-40 cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              {bn ? 'বাতিল করুন (REJECT)' : 'Reject Synthesis'}
                            </button>
                            <button
                              type="button"
                              disabled={busy || (s.createdBy === currentUid && !isPlatformAdmin)}
                              onClick={() => void handleReviewSynthesis(s, 'APPROVED')}
                              className="inline-flex items-center gap-1.5 rounded border border-[var(--status-success-border)] bg-[var(--status-success)] px-3 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-40 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {bn ? 'অনুমোদন করুন (APPROVE)' : 'Approve Synthesis'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] font-mono text-[var(--text-muted)]">
                          Reviewed by <span className="text-[var(--text-primary)]">{s.reviewedBy}</span>:{' '}
                          {s.reviewNotes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* SUB-TAB 3: CHRONOLOGICAL TIMELINE RECONSTRUCTION */}
              {subTab === 'timeline' && (
                <div className="space-y-4">
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                          <Clock className="h-4 w-4 text-[var(--accent-primary)]" />
                          <span>
                            {bn
                              ? 'কালানুক্রমিক ফরেনসিক টাইমলাইন পুনর্গঠন'
                              : 'Chronological Forensic Timeline Reconstruction'}
                          </span>
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                          {bn
                            ? 'এভিডেন্স সংগ্রহ, কাস্টডি হ্যান্ডঅফ, সংযুক্ত SIEM ইভেন্ট, AI সিন্থেসিস এবং তদন্তকারীর নোট একত্রে সময়ানুক্রমে প্রদর্শিত হয়।'
                            : 'Merges evidence acquisition, custody transfers, linked SIEM incident telemetry, AI syntheses, human reviews, and investigator notes.'}
                        </p>
                      </div>
                      <span className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-2.5 py-1 text-[11px] font-mono text-[var(--accent-primary)]">
                        {timelineEntries.length} {bn ? 'ইভেন্ট' : 'EVENTS'}
                      </span>
                    </div>

                    {!isCaseFrozen && (
                      <form
                        onSubmit={(e) => void handleAddTimelineNote(e)}
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
                      >
                        <div className="md:col-span-3">
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'ঘটনার সময় (ISO UTC)' : 'Event Timestamp (ISO)'}
                          </label>
                          <input
                            required
                            value={timelineOccurredAt}
                            onChange={(e) => setTimelineOccurredAt(e.target.value)}
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                          />
                        </div>
                        <div className="md:col-span-3">
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'সংযুক্ত এভিডেন্স (ঐচ্ছিক)' : 'Linked Evidence (Optional)'}
                          </label>
                          <select
                            value={timelineLinkedEvId}
                            onChange={(e) => setTimelineLinkedEvId(e.target.value)}
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                          >
                            <option value="">{bn ? '-- কোনোটি নয় --' : '-- None --'}</option>
                            {evidenceManifests.map((ev) => (
                              <option key={ev.id} value={ev.id}>
                                {ev.evidenceCode} · {ev.artifactType}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="md:col-span-4">
                          <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                            {bn ? 'তদন্তকারীর পর্যবেক্ষণ' : 'Investigator Reconstruction Note'}
                          </label>
                          <input
                            required
                            value={timelineSummaryInput}
                            onChange={(e) => setTimelineSummaryInput(e.target.value)}
                            placeholder={
                              bn
                                ? 'ল্যাটারাল মুভমেন্ট বা কমান্ড এক্সিকিউশন নোট...'
                                : 'Observed lateral movement or process lineage note...'
                            }
                            className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <button
                            type="submit"
                            disabled={busy}
                            className="w-full rounded border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
                          >
                            {bn ? 'টাইমলাইনে যোগ করুন' : 'Add Note'}
                          </button>
                        </div>
                      </form>
                    )}

                    {timelineEntries.length === 0 ? (
                      <div className="rounded border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--text-muted)]">
                        {bn
                          ? 'এখনো কোনো টাইমলাইন ইভেন্ট রেকর্ড করা হয়নি।'
                          : 'No timeline reconstruction events recorded yet.'}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {timelineEntries.map((entry) => (
                          <div
                            key={entry.id}
                            className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 text-xs space-y-1"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                              <div className="flex items-center gap-2">
                                <span className="text-[var(--accent-primary)] font-semibold">
                                  {entry.occurredAtIso}
                                </span>
                                <span className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2 py-0.5 text-[10px] text-[var(--status-warning)]">
                                  {entry.sourceType}
                                </span>
                              </div>
                              <span className="text-[var(--text-muted)]">
                                {entry.recordedByUid} · {entry.evidenceSha256.slice(0, 12)}…
                              </span>
                            </div>
                            <div className="text-[var(--text-primary)] leading-relaxed">{entry.summary}</div>
                            {entry.artifactRef && (
                              <div className="font-mono text-[10px] text-[var(--text-muted)] truncate">
                                Ref: {entry.artifactRef}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SUB-TAB 5: HUMAN SIGN-OFF & COURT EXPORT PACKAGE */}
              {subTab === 'export' && (
                <div className="space-y-4">
                  {/* Fail-Closed Readiness Checklist */}
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
                    <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                      <FileCheck2 className="h-4 w-4 text-[var(--accent-primary)]" />
                      <span>
                        {bn
                          ? 'কোর্ট ডজিয়ার এক্সপোর্ট প্রি-ফ্লাইট গেট চেকলিস্ট'
                          : 'Fail-Closed Court Dossier Pre-Flight Checklist'}
                      </span>
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                      {[
                        {
                          ok: evidenceManifests.length >= 1,
                          labelEn: 'Gate 1: ≥1 Immutable SHA-256 Evidence Manifest',
                          labelBn: 'গেট ১: ন্যূনতম ১টি সিলকৃত SHA-256 এভিডেন্স ম্যানিফেস্ট',
                        },
                        {
                          ok: custodyEvents.length >= 1,
                          labelEn: 'Gate 2: Hash-Linked Chain of Custody Recorded',
                          labelBn: 'গেট ২: হ্যাশ-লিঙ্কড চেইন অব কাস্টডি রেকর্ডকৃত',
                        },
                        {
                          ok:
                            selectedCase.humanSignOffStatus === 'APPROVED' &&
                            (selectedCase.status === 'SIGNED_OFF' ||
                              selectedCase.status === 'SEALED'),
                          labelEn: 'Gate 3: Independent Human Sign-Off APPROVED',
                          labelBn: 'গেট ৩: স্বাধীন মানব সাইন-অফ APPROVED সম্পন্ন',
                        },
                        {
                          ok: Boolean(approvedSynthesis),
                          labelEn: 'Optional Gate 4: Human-Approved Cited AI Synthesis',
                          labelBn: 'ঐচ্ছিক গেট ৪: মানব-অনুমোদিত সাইটেড AI সিন্থেসিস',
                        },
                      ].map((g, idx) => (
                        <div
                          key={idx}
                          className={`rounded border px-3 py-2 flex items-center gap-2 ${
                            g.ok
                              ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-muted)]'
                          }`}
                        >
                          {g.ok ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                          ) : (
                            <Lock className="h-4 w-4 shrink-0" />
                          )}
                          <span>{bn ? g.labelBn : g.labelEn}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Lifecycle Action Card */}
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-4">
                    {['OPEN', 'COLLECTING', 'ANALYZING'].includes(selectedCase.status) && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs text-[var(--text-secondary)]">
                          {bn
                            ? 'সব প্রমাণ সংগ্রহ সম্পন্ন হলে স্বাধীন মানব সাইন-অফের জন্য কেসটি জমা দিন।'
                            : 'Once evidence collection and verification are complete, submit this case for independent human sign-off.'}
                        </div>
                        <button
                          type="button"
                          disabled={
                            busy ||
                            selectedCase.evidenceCount < 1 ||
                            selectedCase.custodyEventCount < 1
                          }
                          onClick={() => void handleSubmitForSignOff()}
                          className="inline-flex items-center gap-2 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-2 text-xs font-semibold text-[var(--status-warning)] hover:opacity-90 disabled:opacity-40 cursor-pointer shrink-0"
                        >
                          <UserCheck className="h-4 w-4" />
                          {bn ? 'সাইন-অফের জন্য জমা দিন' : 'Submit for Human Sign-Off'}
                        </button>
                      </div>
                    )}

                    {selectedCase.status === 'PENDING_SIGNOFF' && (
                      <div className="space-y-3">
                        <div className="text-xs font-mono font-semibold text-[var(--status-warning)]">
                          {bn
                            ? 'স্বাধীন মানব সাইন-অফ সিদ্ধান্ত (Tenant Admin / Platform Admin)'
                            : 'INDEPENDENT HUMAN SIGN-OFF DECISION (Tenant Admin / Platform Admin)'}
                        </div>
                        <textarea
                          rows={2}
                          value={signOffNotesInput}
                          onChange={(e) => setSignOffNotesInput(e.target.value)}
                          placeholder={
                            bn
                              ? 'সাইন-অফ যাচাইকরণ নোট লিখুন (ন্যূনতম ৬ অক্ষর)...'
                              : 'Enter independent forensic sign-off verification statement (min 6 chars)...'
                          }
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)]"
                        />
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={
                              busy || (selectedCase.createdBy === currentUid && !isPlatformAdmin)
                            }
                            onClick={() => void handleSignOffDecision('REJECTED')}
                            className="inline-flex items-center gap-1.5 rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--status-danger)] hover:opacity-90 disabled:opacity-40 cursor-pointer"
                          >
                            <XCircle className="h-4 w-4" />
                            {bn ? 'বাতিল করুন (REJECT)' : 'Reject Sign-Off'}
                          </button>
                          <button
                            type="button"
                            disabled={
                              busy || (selectedCase.createdBy === currentUid && !isPlatformAdmin)
                            }
                            onClick={() => void handleSignOffDecision('APPROVED')}
                            className="inline-flex items-center gap-1.5 rounded border border-[var(--status-success-border)] bg-[var(--status-success)] px-4 py-2 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-40 cursor-pointer"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            {bn ? 'স্বাধীন সাইন-অফ অনুমোদন (APPROVE)' : 'Approve Human Sign-Off'}
                          </button>
                        </div>
                      </div>
                    )}

                    {(selectedCase.status === 'SIGNED_OFF' || selectedCase.status === 'SEALED') && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 text-xs">
                          <div className="font-semibold text-[var(--status-success)]">
                            {bn
                              ? 'স্বাধীন মানব সাইন-অফ অনুমোদিত — কোর্ট ডজিয়ার এক্সপোর্ট প্রস্তুত'
                              : 'Independent Human Sign-Off Approved — Ready for Verifiable Court Dossier Export'}
                          </div>
                          <div className="font-mono text-[11px] text-[var(--text-muted)]">
                            Signed Off By: {selectedCase.signedOffBy} · Notes:{' '}
                            {selectedCase.signOffNotes}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSealAndExport()}
                          className="inline-flex items-center gap-2 rounded-md border border-[var(--status-success-border)] bg-[var(--status-success)] px-4 py-2 text-xs font-semibold text-[var(--status-success-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer shrink-0"
                        >
                          <Download className="h-4 w-4" />
                          {selectedCase.status === 'SEALED'
                            ? bn
                              ? 'নতুন সিলকৃত কোর্ট ডজিয়ার এক্সপোর্ট করুন'
                              : 'Archive & Export New WORM Dossier (.json)'
                            : bn
                              ? 'কেস সিল ও কোর্ট ডজিয়ার এক্সপোর্ট করুন'
                              : 'Seal Case & Archive WORM Dossier (.json)'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Archived WORM Dossiers & Live Disk Verification */}
                  {archivedDossiers.length > 0 && (
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 space-y-3">
                      <h4 className="text-xs font-mono font-bold text-[var(--accent-primary)]">
                        {bn
                          ? `WORM-সংরক্ষিত কোর্ট ডজিয়ারসমূহ (${archivedDossiers.length})`
                          : `WORM-ARCHIVED COURT DOSSIERS (${archivedDossiers.length})`}
                      </h4>
                      <div className="space-y-2">
                        {archivedDossiers.map((dos) => {
                          const vState = dossierVerifyMap[dos.dossierId];
                          return (
                            <div
                              key={dos.dossierId}
                              className="rounded border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 text-xs space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="font-mono font-semibold text-[var(--text-primary)]">
                                  {dos.dossierId} · {dos.createdAtIso}
                                </div>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleVerifyDossierWorm(dos.dossierId)}
                                  className="inline-flex items-center gap-1 rounded border border-[var(--accent-primary)] bg-[var(--accent-subtle)] px-2.5 py-1 text-[11px] font-mono text-[var(--accent-primary)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                                >
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  {bn ? 'WORM অখণ্ডতা যাচাই' : 'Verify WORM Integrity'}
                                </button>
                              </div>
                              <div className="font-mono text-[11px] text-[var(--text-secondary)] break-all">
                                WORM URI: {dos.wormObjectUri}
                              </div>
                              <div className="font-mono text-[11px] text-[var(--text-secondary)] break-all">
                                Package SHA-256: {dos.dossierSha256}
                              </div>
                              {vState && (
                                <div
                                  className={`rounded border px-2.5 py-1.5 text-[11px] font-mono ${
                                    vState.wormVerification.verified && vState.canonicalDigestMatch
                                      ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                                      : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                                  }`}
                                >
                                  {vState.wormVerification.verified && vState.canonicalDigestMatch
                                    ? `VERIFIED (${vState.wormVerification.byteCount} B) · ${vState.wormVerification.detail}`
                                    : `TAMPER ALERT: ${vState.wormVerification.detail}`}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Export Package Preview */}
                  {lastExportPkg && (
                    <div className="rounded-lg border border-[var(--status-success-border)] bg-[var(--surface)] p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                        <span className="font-bold text-[var(--status-success)]">
                          SEALED COURT DOSSIER PACKAGE ({lastExportPkg.packageVersion})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            triggerJsonDownload(
                              `govshield-court-dossier-${selectedCase.caseCode}.json`,
                              lastExportPkg,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded border border-[var(--accent-primary)] bg-[var(--accent-subtle)] px-2.5 py-1 text-[11px] text-[var(--accent-primary)] hover:opacity-90 cursor-pointer"
                        >
                          <Download className="h-3 w-3" />
                          Download JSON
                        </button>
                      </div>
                      <div className="text-[11px] font-mono text-[var(--status-success)] break-all">
                        packageDigestSha256: {lastExportPkg.packageDigestSha256}
                      </div>
                      {lastExportPkg.dossierRecord && (
                        <div className="text-[11px] font-mono text-[var(--accent-primary)] break-all">
                          WORM Vault URI: {lastExportPkg.dossierRecord.wormObjectUri}
                        </div>
                      )}
                      <CodeViewer
                        code={JSON.stringify(lastExportPkg.dossier, null, 2)}
                        title={`govshield-court-dossier-${selectedCase.caseCode}.json`}
                        language="json"
                        maxHeightClass="max-h-72"
                      />
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
};
