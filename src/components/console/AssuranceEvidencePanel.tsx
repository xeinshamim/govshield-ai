import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileArchive,
  FileUp,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  AssuranceControlClient,
  AssuranceEvidenceClient,
  AssuranceFramework,
  AssuranceOverviewResponse,
  AssuranceVaptFindingClient,
  ExportPackFormat,
  VaptFindingStatus,
  VaptSeverity,
  collectLiveAssuranceEvidenceApi,
  createAssessorGrantApi,
  createObservationWindowApi,
  createVaptFindingApi,
  downloadOriginalEvidenceApi,
  fetchAssuranceOverview,
  generateAssuranceExportApi,
  reviewAssuranceEvidenceApi,
  revokeAssessorGrantApi,
  updateVaptFindingApi,
  uploadAssuranceEvidenceApi,
} from '../../lib/assuranceClient';
import {
  DataTable,
  ErrorState,
  LoadingSkeleton,
  ModalDialog,
  StatusBadge,
} from '../ui/PlatformPrimitives';
import { ReauthenticationDialog } from '../ui/SecurityDialogs';

export interface AssuranceEvidencePanelProps {
  tenantId: string;
  tenantName?: string;
  bn: boolean;
  operatorEmail?: string;
  operatorUid?: string;
  isAdmin?: boolean;
}

type WorkspaceTab = 'controls' | 'evidence' | 'vapt' | 'assessors' | 'exports';

const FRAMEWORKS: { id: AssuranceFramework; labelEn: string; labelBn: string }[] = [
  { id: 'ISO27001_2022', labelEn: 'ISO/IEC 27001:2022', labelBn: 'ISO/IEC 27001:2022' },
  { id: 'SOC2_TYPE_II', labelEn: 'SOC 2 Type II', labelBn: 'SOC 2 Type II' },
  { id: 'VAPT', labelEn: 'Independent VAPT', labelBn: 'স্বাধীন VAPT' },
];

const EXPORT_FORMATS: { id: ExportPackFormat; label: string }[] = [
  { id: 'pdf', label: 'PDF' },
  { id: 'zip', label: 'ZIP' },
  { id: 'json', label: 'JSON' },
  { id: 'csv', label: 'CSV' },
];

function controlTone(status: AssuranceControlClient['status']): 'nominal' | 'warning' | 'critical' | 'neutral' {
  switch (status) {
    case 'EVIDENCE_READY':
      return 'nominal';
    case 'IN_PROGRESS':
      return 'warning';
    case 'EXCEPTION_LOGGED':
      return 'critical';
    default:
      return 'neutral';
  }
}

function reviewTone(status: AssuranceEvidenceClient['reviewStatus']): 'nominal' | 'warning' | 'critical' {
  switch (status) {
    case 'APPROVED':
      return 'nominal';
    case 'REJECTED':
      return 'critical';
    default:
      return 'warning';
  }
}

function vaptSeverityTone(sev: VaptSeverity): 'critical' | 'warning' | 'neutral' {
  if (sev === 'CRITICAL' || sev === 'HIGH') return 'critical';
  if (sev === 'MEDIUM') return 'warning';
  return 'neutral';
}

function vaptStatusTone(status: VaptFindingStatus): 'nominal' | 'warning' | 'critical' | 'neutral' {
  if (status === 'VERIFIED_CLOSED') return 'nominal';
  if (status === 'OPEN') return 'critical';
  if (status === 'IN_REMEDIATION' || status === 'READY_FOR_RETEST') return 'warning';
  return 'neutral';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const AssuranceEvidencePanel: React.FC<AssuranceEvidencePanelProps> = ({
  tenantId,
  tenantName,
  bn,
  operatorEmail = '',
  operatorUid = '',
  isAdmin = false,
}) => {
  const [framework, setFramework] = useState<AssuranceFramework>('ISO27001_2022');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('controls');
  const [overview, setOverview] = useState<AssuranceOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Upload Evidence Modal
  const [showUpload, setShowUpload] = useState(false);
  const [uploadControlCode, setUploadControlCode] = useState('');
  const [uploadProvenance, setUploadProvenance] = useState('');
  const [uploadSource, setUploadSource] = useState<'MANUAL_UPLOAD' | 'VAPT_REPORT_UPLOAD'>('MANUAL_UPLOAD');
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  // Observation Window Modal
  const [showWindowForm, setShowWindowForm] = useState(false);
  const [windowTitle, setWindowTitle] = useState('');
  const [windowScope, setWindowScope] = useState('');
  const [windowStart, setWindowStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [windowEnd, setWindowEnd] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 90);
    return d.toISOString().slice(0, 10);
  });
  const [windowAssessorOrg, setWindowAssessorOrg] = useState('');

  // Export Pack Modal
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormats, setExportFormats] = useState<ExportPackFormat[]>(['pdf', 'json', 'csv', 'zip']);
  const [includeOriginals, setIncludeOriginals] = useState(true);
  const [exportWindowId, setExportWindowId] = useState('');
  const [lastExportProof, setLastExportProof] = useState<{
    exportId: string;
    manifestSha256: string;
    hmacSignature: string;
    filename: string;
  } | null>(null);

  // Review Modal
  const [reviewTarget, setReviewTarget] = useState<{
    evidence: AssuranceEvidenceClient;
    decision: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  // VAPT Finding Create Form
  const [showVaptForm, setShowVaptForm] = useState(false);
  const [vaptRef, setVaptRef] = useState('');
  const [vaptTitle, setVaptTitle] = useState('');
  const [vaptSeverity, setVaptSeverity] = useState<VaptSeverity>('MEDIUM');
  const [vaptScope, setVaptScope] = useState('');
  const [vaptNotes, setVaptNotes] = useState('');
  const [vaptSla, setVaptSla] = useState('');

  // VAPT Update Form
  const [editingFinding, setEditingFinding] = useState<AssuranceVaptFindingClient | null>(null);
  const [editFindingStatus, setEditFindingStatus] = useState<VaptFindingStatus>('IN_REMEDIATION');
  const [editFindingNotes, setEditFindingNotes] = useState('');
  const [editFindingEvidenceId, setEditFindingEvidenceId] = useState('');

  // External Assessor Grant Form
  const [showGrantForm, setShowGrantForm] = useState(false);
  const [grantUid, setGrantUid] = useState('');
  const [grantEmail, setGrantEmail] = useState('');
  const [grantOrg, setGrantOrg] = useState('');
  const [grantTtlHours, setGrantTtlHours] = useState(72);
  const [grantFrameworks, setGrantFrameworks] = useState<AssuranceFramework[]>(['ISO27001_2022']);
  const [grantReason, setGrantReason] = useState('');

  // MFA Step-Up Dialog
  const [reauth, setReauth] = useState<{
    open: boolean;
    actionLabel: string;
    onVerified: (assertion: string) => void;
  }>({ open: false, actionLabel: '', onVerified: () => {} });

  const loadOverview = useCallback(async (tid: string, fw: AssuranceFramework) => {
    if (!tid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchAssuranceOverview(tid, fw);
      setOverview(data);
      if (data.controls.length > 0) {
        setUploadControlCode((prev) =>
          data.controls.some((c) => c.controlCode === prev) ? prev : data.controls[0].controlCode,
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load assurance workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview(tenantId, framework);
  }, [tenantId, framework, loadOverview]);

  const readOnlyMode = Boolean(overview?.readOnlyAssessorMode);
  const canManageGrants = isAdmin && !readOnlyMode;

  const handleCollectLive = async () => {
    if (!tenantId || readOnlyMode) return;
    setBusyAction('collect');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await collectLiveAssuranceEvidenceApi({
        tenantId,
        framework,
        windowId: exportWindowId || undefined,
      });
      setNoticeMsg(res.summary || `Collected ${res.collected.length} live evidence item(s).`);
      await loadOverview(tenantId, framework);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Live evidence collection failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile || !uploadControlCode || !uploadProvenance.trim()) return;
    setBusyAction('upload');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const contentBase64 = await fileToBase64(uploadFile);
      await uploadAssuranceEvidenceApi({
        tenantId,
        framework,
        controlCode: uploadControlCode,
        originalFilename: uploadFile.name,
        mimeType: uploadFile.type || 'application/octet-stream',
        contentBase64,
        provenanceDetail: uploadProvenance.trim(),
        sourceSystem: uploadSource,
      });
      setShowUpload(false);
      setUploadFile(null);
      setUploadProvenance('');
      setNoticeMsg(
        bn
          ? 'প্রমাণ ফাইল SHA-256 হ্যাশসহ WORM স্টোরেজে সংরক্ষিত হয়েছে (চার-চোখ পর্যালোচনার অপেক্ষায়)।'
          : 'Original evidence archived in WORM storage with SHA-256 digest (pending peer review).',
      );
      await loadOverview(tenantId, framework);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Evidence upload failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateWindow = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('window');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await createObservationWindowApi({
        tenantId,
        framework,
        title: windowTitle.trim(),
        scopeDescription: windowScope.trim(),
        periodStartIso: new Date(`${windowStart}T00:00:00.000Z`).toISOString(),
        periodEndIso: new Date(`${windowEnd}T23:59:59.000Z`).toISOString(),
        externalAssessorOrg: windowAssessorOrg.trim() || undefined,
      });
      setShowWindowForm(false);
      setWindowTitle('');
      setWindowScope('');
      setWindowAssessorOrg('');
      setNoticeMsg(bn ? 'নতুন পর্যবেক্ষণ সময়কাল তৈরি হয়েছে।' : 'Observation window created.');
      await loadOverview(tenantId, framework);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create observation window.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setBusyAction('review');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await reviewAssuranceEvidenceApi({
        tenantId,
        evidenceId: reviewTarget.evidence.id,
        decision: reviewTarget.decision,
        reviewNotes: reviewNotes.trim() || `${reviewTarget.decision} via Executive Assurance Workspace.`,
      });
      setReviewTarget(null);
      setReviewNotes('');
      setNoticeMsg(
        bn ? 'চার-চোখ পর্যালোচনার সিদ্ধান্ত সংরক্ষিত হয়েছে।' : 'Peer review decision recorded.',
      );
      await loadOverview(tenantId, framework);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Peer review failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadOriginal = async (evidenceId: string) => {
    setBusyAction(`dl-${evidenceId}`);
    setErrorMsg(null);
    try {
      await downloadOriginalEvidenceApi(tenantId, evidenceId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Original evidence download failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateVapt = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('vapt-create');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await createVaptFindingApi({
        tenantId,
        assessorReference: vaptRef.trim(),
        title: vaptTitle.trim(),
        severity: vaptSeverity,
        affectedScope: vaptScope.trim(),
        remediationNotes: vaptNotes.trim() || undefined,
        slaDueIso: vaptSla ? new Date(`${vaptSla}T23:59:59.000Z`).toISOString() : undefined,
      });
      setShowVaptForm(false);
      setVaptRef('');
      setVaptTitle('');
      setVaptScope('');
      setVaptNotes('');
      setVaptSla('');
      setNoticeMsg(bn ? 'VAPT ফাইন্ডিং নিবন্ধিত হয়েছে।' : 'VAPT finding recorded.');
      await loadOverview(tenantId, framework);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create VAPT finding.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateVapt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFinding) return;
    setBusyAction('vapt-update');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await updateVaptFindingApi({
        tenantId,
        findingId: editingFinding.id,
        status: editFindingStatus,
        remediationNotes: editFindingNotes.trim() || undefined,
        remediationEvidenceId: editFindingEvidenceId.trim() || undefined,
      });
      setEditingFinding(null);
      setNoticeMsg(bn ? 'VAPT ফাইন্ডিং আপডেট হয়েছে।' : 'VAPT finding updated.');
      await loadOverview(tenantId, framework);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update VAPT finding.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (exportFormats.length === 0) return;
    setBusyAction('export');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const { manifest, blob, filename } = await generateAssuranceExportApi({
        tenantId,
        framework,
        windowId: exportWindowId || undefined,
        formats: exportFormats,
        includeOriginalFiles: includeOriginals,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setLastExportProof({
        exportId: manifest.exportId,
        manifestSha256: manifest.manifestSha256,
        hmacSignature: manifest.hmacSignature,
        filename,
      });
      setShowExportModal(false);
      setNoticeMsg(
        bn
          ? `স্বাক্ষরিত অডিট প্যাক ডাউনলোড হয়েছে: ${filename}`
          : `Signed audit evidence pack exported: ${filename}`,
      );
      await loadOverview(tenantId, framework);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate export pack.');
    } finally {
      setBusyAction(null);
    }
  };

  const initiateGrantCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantUid.trim() || !grantEmail.trim() || !grantOrg.trim() || grantFrameworks.length === 0) return;
    setReauth({
      open: true,
      actionLabel: bn
        ? 'সময়সীমাবদ্ধ এক্সটার্নাল অ্যাসেসর অ্যাক্সেস প্রদান'
        : 'Grant Time-Limited External Assessor Access',
      onVerified: (assertion) => {
        void (async () => {
          setBusyAction('grant-create');
          setErrorMsg(null);
          setNoticeMsg(null);
          try {
            await createAssessorGrantApi({
              tenantId,
              assessorUid: grantUid.trim(),
              assessorEmail: grantEmail.trim(),
              assessorOrg: grantOrg.trim(),
              allowedFrameworks: grantFrameworks,
              ttlHours: grantTtlHours,
              reason: grantReason.trim() || 'Authorized independent audit review',
              mfaAssertion: assertion,
            });
            setShowGrantForm(false);
            setGrantUid('');
            setGrantEmail('');
            setGrantOrg('');
            setGrantReason('');
            setNoticeMsg(
              bn
                ? 'Read-only অ্যাসেসর গ্র্যান্ট MFA যাচাইসহ তৈরি হয়েছে।'
                : 'Read-only external assessor grant issued with MFA verification.',
            );
            await loadOverview(tenantId, framework);
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Failed to create assessor grant.');
          } finally {
            setBusyAction(null);
          }
        })();
      },
    });
  };

  const initiateGrantRevoke = (grantId: string, assessorEmail: string) => {
    setReauth({
      open: true,
      actionLabel: bn
        ? `অ্যাসেসর অ্যাক্সেস বাতিল (${assessorEmail})`
        : `Revoke Assessor Access (${assessorEmail})`,
      onVerified: (assertion) => {
        void (async () => {
          setBusyAction(`revoke-${grantId}`);
          setErrorMsg(null);
          setNoticeMsg(null);
          try {
            await revokeAssessorGrantApi({
              tenantId,
              grantId,
              reason: 'Revoked by administrator from Assurance workspace',
              mfaAssertion: assertion,
            });
            setNoticeMsg(bn ? 'অ্যাসেসর অ্যাক্সেস বাতিল করা হয়েছে।' : 'Assessor grant revoked.');
            await loadOverview(tenantId, framework);
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Failed to revoke assessor grant.');
          } finally {
            setBusyAction(null);
          }
        })();
      },
    });
  };

  const toggleExportFormat = (fmt: ExportPackFormat) => {
    setExportFormats((prev) =>
      prev.includes(fmt) ? prev.filter((f) => f !== fmt) : [...prev, fmt],
    );
  };

  const toggleGrantFramework = (fw: AssuranceFramework) => {
    setGrantFrameworks((prev) =>
      prev.includes(fw) ? prev.filter((f) => f !== fw) : [...prev, fw],
    );
  };

  const summary = overview?.summary;
  const approvedEvidenceOptions = (overview?.evidence || []).filter((e) => e.reviewStatus === 'APPROVED');

  return (
    <div className="space-y-5">
      {/* Honest Non-Certification Disclaimer Banner */}
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 flex items-start gap-3">
        <ShieldAlert className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
          <span className="font-semibold text-[var(--text-primary)]">
            {bn ? 'স্বাধীন সার্টিফিকেশন ডিসক্লেইমার: ' : 'Independent Examination Boundary: '}
          </span>
          {overview?.certificationDisclaimer ||
            'GovShield AI automates evidence preparation, SHA-256 provenance hashing, and read-only assessor packaging. It does NOT issue ISO/IEC 27001:2022 certificates, SOC 2 Type II CPA reports, or independent VAPT certifications.'}
        </div>
      </div>

      {/* Read-only Assessor Mode Notice */}
      {readOnlyMode && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/5 px-4 py-2.5 flex items-center gap-2.5 text-xs text-[var(--text-primary)]">
          <Lock className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
          <span>
            {bn
              ? 'আপনি সময়সীমাবদ্ধ Read-Only এক্সটার্নাল অ্যাসেসর মোডে দেখছেন। পরিবর্তনশীল অ্যাকশন সার্ভার দ্বারা ব্লক করা হয়েছে।'
              : 'Read-only external assessor session active. Original downloads and signed exports are audited; all mutations are blocked server-side.'}
          </span>
        </div>
      )}

      {/* Top Controls Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn ? 'এন্টারপ্রাইজ অ্যাসিউরেন্স ও অডিট এভিডেন্স সার্ভিস' : 'Enterprise Assurance & Evidence Service'}
            </h2>
            {tenantName && (
              <span className="text-xs font-mono text-[var(--text-muted)]">· {tenantName}</span>
            )}
          </div>
          {/* Framework Segmented Switcher */}
          <div
            role="tablist"
            aria-label={bn ? 'অ্যাসিউরেন্স ফ্রেমওয়ার্ক' : 'Assurance Frameworks'}
            className="flex flex-wrap items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-0.5 w-fit"
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault();
                const idx = FRAMEWORKS.findIndex((f) => f.id === framework);
                const next =
                  e.key === 'ArrowRight'
                    ? (idx + 1) % FRAMEWORKS.length
                    : (idx - 1 + FRAMEWORKS.length) % FRAMEWORKS.length;
                setFramework(FRAMEWORKS[next].id);
              }
            }}
          >
            {FRAMEWORKS.map((fw) => (
              <button
                key={fw.id}
                type="button"
                role="tab"
                aria-selected={framework === fw.id}
                onClick={() => setFramework(fw.id)}
                className={`min-h-[44px] sm:min-h-[30px] px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                  framework === fw.id
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {bn ? fw.labelBn : fw.labelEn}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!readOnlyMode && (
            <>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleCollectLive()}
                className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'collect' ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{bn ? 'লাইভ এভিডেন্স সংগ্রহ' : 'Collect Live Evidence'}</span>
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => setShowUpload(true)}
                className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50 cursor-pointer"
              >
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'এভিডেন্স আপলোড' : 'Upload Evidence'}</span>
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => setShowWindowForm(true)}
                className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50 cursor-pointer"
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'নতুন উইন্ডো' : 'New Window'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            disabled={busyAction !== null || !overview}
            onClick={() => setShowExportModal(true)}
            className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-md bg-[var(--status-success)] hover:opacity-90 px-3 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] disabled:opacity-50 cursor-pointer"
          >
            <FileArchive className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? 'স্বাক্ষরিত প্যাক এক্সপোর্ট' : 'Export Audit Pack'}</span>
          </button>
        </div>
      </div>

      {/* Inline Feedback */}
      {errorMsg && (
        <ErrorState
          title={bn ? 'অ্যাসিউরেন্স ত্রুটি' : 'Assurance Operation Error'}
          message={errorMsg}
          retryLabel={bn ? 'রিফ্রেশ' : 'Refresh'}
          onRetry={() => void loadOverview(tenantId, framework)}
        />
      )}
      {noticeMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-[var(--text-primary)]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-success)] shrink-0" aria-hidden="true" />
            <span>{noticeMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setNoticeMsg(null)}
            className="min-h-[32px] px-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer text-xs"
          >
            {bn ? 'বন্ধ' : 'Dismiss'}
          </button>
        </div>
      )}
      {lastExportProof && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-4 py-2.5 text-xs font-mono text-[var(--text-secondary)] space-y-0.5 break-all">
          <div className="text-[var(--text-primary)] font-semibold">{lastExportProof.filename}</div>
          <div>Manifest SHA-256: {lastExportProof.manifestSha256}</div>
          <div>HMAC Signature: {lastExportProof.hmacSignature}</div>
        </div>
      )}

      {/* KPI Strip */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {[
            { label: bn ? 'প্রস্তুত কন্ট্রোল' : 'Controls Ready', value: `${summary.evidenceReadyControls}/${summary.totalControls}` },
            { label: bn ? 'মোট এভিডেন্স' : 'Evidence Items', value: String(summary.totalEvidenceItems) },
            { label: bn ? 'পর্যালোচনা অপেক্ষায়' : 'Pending Review', value: String(summary.pendingReviewEvidence) },
            { label: bn ? 'ব্যতিক্রম' : 'Exceptions', value: String(summary.exceptionsLogged) },
            { label: bn ? 'খোলা VAPT' : 'Open VAPT', value: String(summary.openVaptFindings) },
            { label: bn ? 'সক্রিয় অ্যাসেসর' : 'Active Assessors', value: String(summary.activeAssessorGrants) },
            { label: bn ? 'এক্সপোর্ট প্যাক' : 'Export Packs', value: String(summary.totalExports) },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2.5"
            >
              <div className="text-xs text-[var(--text-muted)] truncate">{item.label}</div>
              <div className="mt-1 text-base font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                {item.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Audit Chain Integrity Meta Line */}
      {overview && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)] px-1 font-mono tabular-nums">
          <span>{overview.frameworkVersion}</span>
          <span>·</span>
          <span className={overview.auditChain.valid ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'}>
            {overview.auditChain.valid
              ? `Audit Chain Verified (${overview.auditChain.totalEvents} events)`
              : 'Audit Chain Tamper Alert'}
          </span>
          <span>·</span>
          <span>{overview.windows.length} observation window(s)</span>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label={bn ? 'অ্যাসিউরেন্স ওয়ার্কস্পেস ট্যাব' : 'Assurance Workspace Sections'}
        className="border-b border-[var(--border-subtle)] flex flex-wrap gap-1"
        onKeyDown={(e) => {
          const tabs: WorkspaceTab[] = ['controls', 'evidence', 'vapt', 'assessors', 'exports'];
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            const idx = tabs.indexOf(activeTab);
            const next = e.key === 'ArrowRight' ? (idx + 1) % tabs.length : (idx - 1 + tabs.length) % tabs.length;
            setActiveTab(tabs[next]);
          }
        }}
      >
        {(
          [
            { id: 'controls', label: bn ? 'কন্ট্রোলসমূহ' : 'Controls' },
            { id: 'evidence', label: bn ? 'এভিডেন্স রেজিস্ট্রি' : 'Evidence Inventory' },
            { id: 'vapt', label: bn ? 'VAPT ফাইন্ডিং' : 'VAPT Findings' },
            { id: 'assessors', label: bn ? 'এক্সটার্নাল অ্যাসেসর' : 'External Assessors' },
            { id: 'exports', label: bn ? 'স্বাক্ষরিত এক্সপোর্ট' : 'Signed Exports' },
          ] as { id: WorkspaceTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && !overview ? (
        <LoadingSkeleton rows={5} />
      ) : (
        overview && (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
            {/* Controls Tab — Canonical Responsive Executive DataTable */}
            {activeTab === 'controls' && (
              <DataTable<AssuranceControlClient>
                density="executive"
                pageSize={15}
                csvFilename={`govshield-assurance-${framework.toLowerCase()}-controls.csv`}
                exportLabel={bn ? 'CSV এক্সপোর্ট' : 'Export CSV'}
                emptyTitle={bn ? 'কোনো কন্ট্রোল পাওয়া যায়নি' : 'No Controls Initialized'}
                emptyDescription={
                  bn
                    ? 'এই ফ্রেমওয়ার্কের জন্য এখনো কোনো কমপ্লায়েন্স কন্ট্রোল কনফিগার করা হয়নি।'
                    : 'No controls have been initialized for this framework yet.'
                }
                rows={overview.controls}
                rowKey={(ctrl) => ctrl.id}
                columns={[
                  {
                    key: 'code',
                    header: bn ? 'কোড' : 'Code',
                    sortable: true,
                    sortValue: (ctrl) => ctrl.controlCode,
                    csvValue: (ctrl) => ctrl.controlCode,
                    render: (ctrl) => (
                      <span className="font-mono font-semibold text-[var(--accent-primary)] whitespace-nowrap">
                        {ctrl.controlCode}
                      </span>
                    ),
                  },
                  {
                    key: 'title',
                    header: bn ? 'কন্ট্রোল' : 'Control',
                    sortable: true,
                    sortValue: (ctrl) => ctrl.title,
                    csvValue: (ctrl) => ctrl.title,
                    render: (ctrl) => (
                      <div>
                        <div className="font-medium text-[var(--text-primary)]">{ctrl.title}</div>
                        {ctrl.exceptionNotes && (
                          <div className="text-xs text-[var(--status-danger)] mt-0.5">
                            {ctrl.exceptionNotes}
                          </div>
                        )}
                      </div>
                    ),
                  },
                  {
                    key: 'domain',
                    header: bn ? 'ডোমেইন' : 'Domain',
                    sortable: true,
                    sortValue: (ctrl) => ctrl.domainName,
                    csvValue: (ctrl) => ctrl.domainName,
                    render: (ctrl) => (
                      <span className="text-[var(--text-secondary)] whitespace-nowrap">
                        {ctrl.domainName}
                      </span>
                    ),
                  },
                  {
                    key: 'status',
                    header: bn ? 'অবস্থা' : 'Status',
                    sortable: true,
                    sortValue: (ctrl) => ctrl.status,
                    csvValue: (ctrl) => ctrl.status,
                    render: (ctrl) => (
                      <StatusBadge label={ctrl.status} tone={controlTone(ctrl.status)} />
                    ),
                  },
                  {
                    key: 'collected',
                    header: bn ? 'সর্বশেষ সংগ্রহ' : 'Last Collected',
                    align: 'right',
                    sortable: true,
                    sortValue: (ctrl) => ctrl.lastCollectedIso || '',
                    csvValue: (ctrl) => formatDateShort(ctrl.lastCollectedIso),
                    render: (ctrl) => (
                      <span className="font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                        {formatDateShort(ctrl.lastCollectedIso)}
                      </span>
                    ),
                  },
                ]}
              />
            )}

            {/* Evidence Tab */}
            {activeTab === 'evidence' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-muted)]">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'কন্ট্রোল' : 'Control'}</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'ফাইল ও উৎস' : 'File & Provenance'}</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">SHA-256</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'পর্যালোচনা' : 'Review'}</th>
                      <th scope="col" className="px-4 py-2.5 font-medium text-right">{bn ? 'অ্যাকশন' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {overview.evidence.map((ev) => {
                      const isSelf = Boolean(operatorUid && ev.collectedByUid === operatorUid);
                      return (
                        <tr key={ev.id} className="hover:bg-[var(--surface-secondary)]/50">
                          <td className="px-4 py-2.5 font-mono font-semibold text-[var(--accent-primary)] whitespace-nowrap">
                            {ev.controlCode}
                          </td>
                          <td className="px-4 py-2.5 text-[var(--text-primary)]">
                            <div className="font-medium">{ev.originalFilename}</div>
                            <div className="text-xs text-[var(--text-muted)] font-mono">
                              {ev.sourceSystem} · {formatBytes(ev.byteCount)} · {formatDateShort(ev.collectedAtIso)}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs text-[var(--text-secondary)] whitespace-nowrap">
                            {ev.sha256Digest.slice(0, 14)}…
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            <StatusBadge label={ev.reviewStatus} tone={reviewTone(ev.reviewStatus)} />
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyAction === `dl-${ev.id}`}
                                onClick={() => void handleDownloadOriginal(ev.id)}
                                className="inline-flex min-h-[44px] sm:min-h-[30px] items-center gap-1 rounded border border-[var(--border-strong)] px-2.5 py-1 text-xs text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
                              >
                                <Download className="h-3 w-3" aria-hidden="true" />
                                <span>{bn ? 'মূল' : 'Original'}</span>
                              </button>
                              {!readOnlyMode && ev.reviewStatus === 'PENDING_REVIEW' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isSelf}
                                    title={isSelf ? 'Four-eyes separation of duties: uploader cannot self-approve.' : 'Approve evidence'}
                                    onClick={() => {
                                      setReviewNotes('');
                                      setReviewTarget({ evidence: ev, decision: 'APPROVED' });
                                    }}
                                    className="inline-flex min-h-[44px] sm:min-h-[30px] items-center gap-1 rounded border border-[var(--status-success-border)] px-2.5 py-1 text-xs text-[var(--status-success)] hover:bg-[var(--status-success-bg)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                  >
                                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                    <span>{bn ? 'অনুমোদন' : 'Approve'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isSelf}
                                    onClick={() => {
                                      setReviewNotes('');
                                      setReviewTarget({ evidence: ev, decision: 'REJECTED' });
                                    }}
                                    className="inline-flex min-h-[44px] sm:min-h-[30px] items-center gap-1 rounded border border-[var(--status-danger-border)] px-2.5 py-1 text-xs text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                  >
                                    <XCircle className="h-3 w-3" aria-hidden="true" />
                                    <span>{bn ? 'প্রত্যাখ্যান' : 'Reject'}</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {overview.evidence.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-[var(--text-muted)]">
                          {bn
                            ? 'কোনো এভিডেন্স এখনো সংগৃহীত হয়নি। লাইভ সংগ্রহ করুন বা মূল ফাইল আপলোড করুন।'
                            : 'No evidence items archived yet. Run live collection or upload an original artifact.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* VAPT Findings Tab */}
            {activeTab === 'vapt' && (
              <div>
                <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                  <div className="text-xs text-[var(--text-secondary)]">
                    {bn
                      ? 'VERIFIED_CLOSED করার জন্য অনুমোদিত রিমেডিয়েশন এভিডেন্স বাধ্যতামূলক।'
                      : 'VERIFIED_CLOSED requires a linked approved remediation evidence artifact.'}
                  </div>
                  {!readOnlyMode && (
                    <button
                      type="button"
                      onClick={() => setShowVaptForm(true)}
                      className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{bn ? 'ফাইন্ডিং যোগ' : 'Record Finding'}</span>
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-muted)]">
                      <tr>
                        <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'রেফারেন্স' : 'Ref'}</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'শিরোনাম ও স্কোপ' : 'Title & Scope'}</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'তীব্রতা' : 'Severity'}</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'অবস্থা' : 'Status'}</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'SLA সময়সীমা' : 'SLA'}</th>
                        <th scope="col" className="px-4 py-2.5 font-medium text-right">{bn ? 'অ্যাকশন' : 'Action'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {overview.vaptFindings.map((f) => (
                        <tr key={f.id} className="hover:bg-[var(--surface-secondary)]/50">
                          <td className="px-4 py-2.5 font-mono text-[var(--accent-primary)] whitespace-nowrap">
                            {f.assessorReference}
                          </td>
                          <td className="px-4 py-2.5 text-[var(--text-primary)]">
                            <div className="font-medium">{f.title}</div>
                            <div className="text-xs text-[var(--text-muted)] font-mono">{f.affectedScope}</div>
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            <StatusBadge label={f.severity} tone={vaptSeverityTone(f.severity)} />
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            <StatusBadge label={f.status} tone={vaptStatusTone(f.status)} />
                          </td>
                          <td className="px-4 py-2.5 font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                            {formatDateShort(f.slaDueIso)}
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            {!readOnlyMode && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingFinding(f);
                                  setEditFindingStatus(f.status);
                                  setEditFindingNotes(f.remediationNotes || '');
                                  setEditFindingEvidenceId(f.remediationEvidenceId || '');
                                }}
                                className="inline-flex min-h-[44px] sm:min-h-[30px] items-center rounded border border-[var(--border-strong)] px-2.5 py-1 text-xs text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
                              >
                                {bn ? 'আপডেট' : 'Update'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {overview.vaptFindings.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-[var(--text-muted)]">
                            {bn ? 'কোনো VAPT ফাইন্ডিং নিবন্ধিত নেই।' : 'No external VAPT findings recorded for this tenant.'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* External Assessors Tab */}
            {activeTab === 'assessors' && (
              <div>
                <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                  <div className="text-xs text-[var(--text-secondary)]">
                    {bn
                      ? 'সকল এক্সটার্নাল অ্যাসেসর অ্যাক্সেস কঠোরভাবে Read-Only, সময়সীমাবদ্ধ এবং MFA দ্বারা নিয়ন্ত্রিত।'
                      : 'External assessor grants are strictly read-only, tenant-scoped, time-limited, and MFA-gated.'}
                  </div>
                  {canManageGrants && (
                    <button
                      type="button"
                      onClick={() => setShowGrantForm(true)}
                      className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
                    >
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{bn ? 'গ্র্যান্ট তৈরি' : 'Grant Assessor Access'}</span>
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-muted)]">
                      <tr>
                        <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'অ্যাসেসর ও সংস্থা' : 'Assessor & Firm'}</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'ফ্রেমওয়ার্ক' : 'Frameworks'}</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'মেয়াদ' : 'Expires'}</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'অবস্থা' : 'Status'}</th>
                        <th scope="col" className="px-4 py-2.5 font-medium text-right">{bn ? 'অ্যাকশন' : 'Action'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {overview.assessorGrants.map((g) => (
                        <tr key={g.id} className="hover:bg-[var(--surface-secondary)]/50">
                          <td className="px-4 py-2.5 text-[var(--text-primary)]">
                            <div className="font-medium">{g.assessorEmail}</div>
                            <div className="text-xs text-[var(--text-muted)] font-mono">
                              {g.assessorOrg} · read-only
                            </div>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs text-[var(--text-secondary)]">
                            {g.allowedFrameworks.join(', ')}
                          </td>
                          <td className="px-4 py-2.5 font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                            {formatDateShort(g.expiresAtIso)}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            <StatusBadge
                              label={g.status}
                              tone={g.status === 'ACTIVE' ? 'nominal' : g.status === 'REVOKED' ? 'critical' : 'neutral'}
                            />
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            {canManageGrants && g.status === 'ACTIVE' && (
                              <button
                                type="button"
                                disabled={busyAction === `revoke-${g.id}`}
                                onClick={() => initiateGrantRevoke(g.id, g.assessorEmail)}
                                className="inline-flex min-h-[44px] sm:min-h-[30px] items-center rounded border border-[var(--status-danger-border)] px-2.5 py-1 text-xs text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] cursor-pointer disabled:opacity-50"
                              >
                                {bn ? 'বাতিল' : 'Revoke'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {overview.assessorGrants.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-[var(--text-muted)]">
                            {bn ? 'কোনো এক্সটার্নাল অ্যাসেসর গ্র্যান্ট নেই।' : 'No external assessor grants configured.'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Signed Exports Tab */}
            {activeTab === 'exports' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-muted)]">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'এক্সপোর্ট আইডি' : 'Export ID'}</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'ফরম্যাট' : 'Formats'}</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'আইটেম' : 'Items'}</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'ম্যানিফেস্ট SHA-256' : 'Manifest SHA-256'}</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">{bn ? 'তৈরির তারিখ' : 'Generated'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {overview.exports.map((ex) => (
                      <tr key={ex.exportId} className="hover:bg-[var(--surface-secondary)]/50">
                        <td className="px-4 py-2.5 font-mono text-[var(--accent-primary)] whitespace-nowrap">
                          {ex.exportId}
                        </td>
                        <td className="px-4 py-2.5 font-mono uppercase text-[var(--text-secondary)]">
                          {ex.formats.join(', ')}
                        </td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                          {ex.counts.controls}c · {ex.counts.evidenceItems}e · {ex.counts.vaptFindings}v
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-[var(--text-muted)] whitespace-nowrap">
                          {ex.manifestSha256.slice(0, 18)}…
                        </td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                          {formatDateShort(ex.generatedAtIso)}
                        </td>
                      </tr>
                    ))}
                    {overview.exports.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-[var(--text-muted)]">
                          {bn ? 'এখনো কোনো স্বাক্ষরিত অডিট প্যাক এক্সপোর্ট করা হয়নি।' : 'No signed export packs generated yet.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )
      )}

      {/* Upload Evidence Modal */}
      <ModalDialog
        open={showUpload}
        title={bn ? 'মূল এভিডেন্স আপলোড (WORM + SHA-256)' : 'Upload Original Evidence (WORM + SHA-256)'}
        closeLabel={bn ? 'বন্ধ' : 'Close'}
        maxWidthClass="max-w-md"
        onClose={() => setShowUpload(false)}
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'কন্ট্রোল কোড' : 'Control Code'}</span>
              <select
                value={uploadControlCode}
                onChange={(e) => setUploadControlCode(e.target.value)}
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              >
                {(overview?.controls || []).map((c) => (
                  <option key={c.id} value={c.controlCode}>
                    {c.controlCode} — {c.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'উৎস' : 'Source'}</span>
              <select
                value={uploadSource}
                onChange={(e) => setUploadSource(e.target.value as 'MANUAL_UPLOAD' | 'VAPT_REPORT_UPLOAD')}
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              >
                <option value="MANUAL_UPLOAD">MANUAL_UPLOAD</option>
                <option value="VAPT_REPORT_UPLOAD">VAPT_REPORT_UPLOAD</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'ফাইল (সর্বোচ্চ ৫ MB)' : 'File (max 5 MB)'}</span>
              <input
                type="file"
                required
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                className="w-full text-[var(--text-secondary)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'প্রভেন্যান্স বিবরণ' : 'Provenance Detail'}</span>
              <textarea
                required
                rows={2}
                value={uploadProvenance}
                onChange={(e) => setUploadProvenance(e.target.value)}
                placeholder="Source system, extraction method, assessor reference..."
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--text-secondary)] cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={busyAction === 'upload' || !uploadFile}
              className="min-h-[44px] sm:min-h-[34px] rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50 cursor-pointer"
            >
              {busyAction === 'upload' ? (bn ? 'সংরক্ষিত হচ্ছে…' : 'Archiving…') : bn ? 'সংরক্ষণ' : 'Archive Evidence'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Observation Window Modal */}
      <ModalDialog
        open={showWindowForm}
        title={bn ? 'নতুন পর্যবেক্ষণ সময়কাল' : 'Open Observation Window'}
        closeLabel={bn ? 'বন্ধ' : 'Close'}
        maxWidthClass="max-w-md"
        onClose={() => setShowWindowForm(false)}
      >
        <form onSubmit={handleCreateWindow} className="space-y-4">
          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'শিরোনাম' : 'Title'}</span>
              <input
                required
                value={windowTitle}
                onChange={(e) => setWindowTitle(e.target.value)}
                placeholder="FY2027 SOC 2 Type II Observation"
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'অ্যাসেসমেন্ট স্কোপ' : 'Assessment Scope'}</span>
              <textarea
                required
                rows={2}
                value={windowScope}
                onChange={(e) => setWindowScope(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[var(--text-secondary)]">{bn ? 'শুরু' : 'Start'}</span>
                <input
                  type="date"
                  required
                  value={windowStart}
                  onChange={(e) => setWindowStart(e.target.value)}
                  className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--text-secondary)]">{bn ? 'শেষ' : 'End'}</span>
                <input
                  type="date"
                  required
                  value={windowEnd}
                  onChange={(e) => setWindowEnd(e.target.value)}
                  className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">
                {bn ? 'এক্সটার্নাল অ্যাসেসর সংস্থা (ঐচ্ছিক)' : 'External Assessor Organization (optional)'}
              </span>
              <input
                value={windowAssessorOrg}
                onChange={(e) => setWindowAssessorOrg(e.target.value)}
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowWindowForm(false)}
              className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--text-secondary)] cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={busyAction === 'window'}
              className="min-h-[44px] sm:min-h-[34px] rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50 cursor-pointer"
            >
              {bn ? 'তৈরি করুন' : 'Create Window'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Export Pack Modal */}
      <ModalDialog
        open={showExportModal}
        title={bn ? 'স্বাক্ষরিত অডিট এভিডেন্স প্যাক তৈরি' : 'Export Signed Audit Evidence Pack'}
        closeLabel={bn ? 'বন্ধ' : 'Close'}
        maxWidthClass="max-w-md"
        onClose={() => setShowExportModal(false)}
      >
        <form onSubmit={handleExportSubmit} className="space-y-4">
          <div className="space-y-3 text-xs">
            <div className="space-y-1.5">
              <span className="text-[var(--text-secondary)]">{bn ? 'ফরম্যাটসমূহ' : 'Formats'}</span>
              <div className="flex flex-wrap gap-2">
                {EXPORT_FORMATS.map((fmt) => (
                  <label
                    key={fmt.id}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={exportFormats.includes(fmt.id)}
                      onChange={() => toggleExportFormat(fmt.id)}
                    />
                    <span className="font-mono text-[var(--text-primary)]">{fmt.label}</span>
                  </label>
                ))}
              </div>
            </div>
            {overview && overview.windows.length > 0 && (
              <label className="block space-y-1">
                <span className="text-[var(--text-secondary)]">{bn ? 'পর্যবেক্ষণ সময়কাল' : 'Observation Window'}</span>
                <select
                  value={exportWindowId}
                  onChange={(e) => setExportWindowId(e.target.value)}
                  className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
                >
                  <option value="">{bn ? 'সকল টেন্যান্ট রেকর্ড' : 'All tenant records'}</option>
                  {overview.windows.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.title} ({formatDateShort(w.periodStartIso)} – {formatDateShort(w.periodEndIso)})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={includeOriginals}
                onChange={(e) => setIncludeOriginals(e.target.checked)}
              />
              <span>
                {bn
                  ? 'ZIP প্যাকে মূল প্রমাণ ফাইল ও SHA-256 ম্যানিফেস্ট যুক্ত করুন'
                  : 'Bundle original evidence files with SHA-256 manifest in ZIP'}
              </span>
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowExportModal(false)}
              className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--text-secondary)] cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={busyAction === 'export' || exportFormats.length === 0}
              className="min-h-[44px] sm:min-h-[34px] rounded bg-[var(--status-success)] hover:opacity-90 px-3.5 py-1.5 text-xs font-semibold text-[var(--status-success-fg)] disabled:opacity-50 cursor-pointer"
            >
              {busyAction === 'export' ? (bn ? 'স্বাক্ষর হচ্ছে…' : 'Signing…') : bn ? 'স্বাক্ষর ও ডাউনলোড' : 'Sign & Download'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Peer Review Modal */}
      <ModalDialog
        open={Boolean(reviewTarget)}
        title={
          reviewTarget?.decision === 'APPROVED'
            ? bn ? 'এভিডেন্স অনুমোদন (চার-চোখ)' : 'Approve Evidence (Four-Eyes Review)'
            : bn ? 'এভিডেন্স প্রত্যাখ্যান' : 'Reject Evidence'
        }
        subtitle={
          reviewTarget
            ? `${reviewTarget.evidence.controlCode} · ${reviewTarget.evidence.originalFilename}`
            : undefined
        }
        closeLabel={bn ? 'বন্ধ' : 'Close'}
        maxWidthClass="max-w-md"
        onClose={() => setReviewTarget(null)}
      >
        {reviewTarget && (
          <form onSubmit={handleConfirmReview} className="space-y-4">
            <div className="space-y-1 text-xs">
              <label htmlFor="assurance-review-notes" className="block text-[var(--text-secondary)]">
                {bn ? 'পর্যালোচনা নোট' : 'Verification Notes'}
              </label>
              <textarea
                id="assurance-review-notes"
                aria-label={bn ? 'পর্যালোচনা নোট' : 'Verification notes'}
                rows={3}
                required
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder={bn ? 'যাচাইকরণের ফলাফল লিখুন...' : 'Document verification findings...'}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--text-secondary)] cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={busyAction === 'review'}
                className={`min-h-[44px] sm:min-h-[34px] rounded px-3.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                  reviewTarget.decision === 'APPROVED'
                    ? 'bg-[var(--status-success)] text-[var(--status-success-fg)]'
                    : 'bg-[var(--status-danger)] text-[var(--status-danger-fg)]'
                }`}
              >
                {reviewTarget.decision}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      {/* Create VAPT Finding Modal */}
      <ModalDialog
        open={showVaptForm}
        title={bn ? 'নতুন VAPT ফাইন্ডিং নিবন্ধন' : 'Record External VAPT Finding'}
        closeLabel={bn ? 'বন্ধ' : 'Close'}
        maxWidthClass="max-w-md"
        onClose={() => setShowVaptForm(false)}
      >
        <form onSubmit={handleCreateVapt} className="space-y-4">
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[var(--text-secondary)]">{bn ? 'অ্যাসেসর রেফ' : 'Assessor Ref'}</span>
                <input
                  required
                  value={vaptRef}
                  onChange={(e) => setVaptRef(e.target.value)}
                  placeholder="VAPT-2026-01"
                  className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--text-secondary)]">{bn ? 'তীব্রতা' : 'Severity'}</span>
                <select
                  value={vaptSeverity}
                  onChange={(e) => setVaptSeverity(e.target.value as VaptSeverity)}
                  className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
                >
                  {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'] as VaptSeverity[]).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'শিরোনাম' : 'Title'}</span>
              <input
                required
                value={vaptTitle}
                onChange={(e) => setVaptTitle(e.target.value)}
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'প্রভাবিত স্কোপ' : 'Affected Scope'}</span>
              <input
                required
                value={vaptScope}
                onChange={(e) => setVaptScope(e.target.value)}
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'SLA সময়সীমা (ঐচ্ছিক)' : 'SLA Due (optional)'}</span>
              <input
                type="date"
                value={vaptSla}
                onChange={(e) => setVaptSla(e.target.value)}
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'রিমেডিয়েশন নোট' : 'Remediation Notes'}</span>
              <textarea
                rows={2}
                value={vaptNotes}
                onChange={(e) => setVaptNotes(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowVaptForm(false)}
              className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--text-secondary)] cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={busyAction === 'vapt-create'}
              className="min-h-[44px] sm:min-h-[34px] rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50 cursor-pointer"
            >
              {bn ? 'সংরক্ষণ' : 'Save Finding'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Update VAPT Finding Modal */}
      <ModalDialog
        open={Boolean(editingFinding)}
        title={
          editingFinding
            ? `${bn ? 'আপডেট' : 'Update'} ${editingFinding.assessorReference}`
            : ''
        }
        closeLabel={bn ? 'বন্ধ' : 'Close'}
        maxWidthClass="max-w-md"
        onClose={() => setEditingFinding(null)}
      >
        {editingFinding && (
          <form onSubmit={handleUpdateVapt} className="space-y-4">
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="text-[var(--text-secondary)]">{bn ? 'অবস্থা' : 'Status'}</span>
                <select
                  value={editFindingStatus}
                  onChange={(e) => setEditFindingStatus(e.target.value as VaptFindingStatus)}
                  className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
                >
                  {(['OPEN', 'IN_REMEDIATION', 'READY_FOR_RETEST', 'VERIFIED_CLOSED', 'RISK_ACCEPTED'] as VaptFindingStatus[]).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--text-secondary)]">
                  {bn ? 'রিমেডিয়েশন এভিডেন্স (VERIFIED_CLOSED-এর জন্য বাধ্যতামূলক)' : 'Remediation Evidence (required for VERIFIED_CLOSED)'}
                </span>
                <select
                  value={editFindingEvidenceId}
                  onChange={(e) => setEditFindingEvidenceId(e.target.value)}
                  className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
                >
                  <option value="">{bn ? 'কোনোটি সংযুক্ত নয়' : 'None linked'}</option>
                  {approvedEvidenceOptions.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.controlCode} — {ev.originalFilename}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--text-secondary)]">{bn ? 'রিমেডিয়েশন নোট' : 'Remediation Notes'}</span>
                <textarea
                  rows={2}
                  value={editFindingNotes}
                  onChange={(e) => setEditFindingNotes(e.target.value)}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingFinding(null)}
                className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--text-secondary)] cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={busyAction === 'vapt-update'}
                className="min-h-[44px] sm:min-h-[34px] rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50 cursor-pointer"
              >
                {bn ? 'আপডেট' : 'Update Finding'}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      {/* External Assessor Grant Modal */}
      <ModalDialog
        open={showGrantForm}
        title={bn ? 'Read-Only এক্সটার্নাল অ্যাসেসর গ্র্যান্ট (MFA)' : 'Grant Read-Only External Assessor Access (MFA)'}
        closeLabel={bn ? 'বন্ধ' : 'Close'}
        maxWidthClass="max-w-md"
        onClose={() => setShowGrantForm(false)}
      >
        <form onSubmit={initiateGrantCreate} className="space-y-4">
          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'অ্যাসেসর UID' : 'Assessor UID'}</span>
              <input
                required
                value={grantUid}
                onChange={(e) => setGrantUid(e.target.value)}
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'অ্যাসেসর ইমেইল' : 'Assessor Email'}</span>
              <input
                type="email"
                required
                value={grantEmail}
                onChange={(e) => setGrantEmail(e.target.value)}
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[var(--text-secondary)]">{bn ? 'অডিট সংস্থা' : 'Audit Firm'}</span>
                <input
                  required
                  value={grantOrg}
                  onChange={(e) => setGrantOrg(e.target.value)}
                  className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--text-secondary)]">{bn ? 'মেয়াদ (ঘণ্টা)' : 'TTL Hours'}</span>
                <input
                  type="number"
                  min={1}
                  max={720}
                  required
                  value={grantTtlHours}
                  onChange={(e) => setGrantTtlHours(Number(e.target.value) || 24)}
                  className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)] font-mono"
                />
              </label>
            </div>
            <div className="space-y-1.5">
              <span className="text-[var(--text-secondary)]">{bn ? 'অনুমোদিত ফ্রেমওয়ার্ক' : 'Allowed Frameworks'}</span>
              <div className="flex flex-wrap gap-2">
                {FRAMEWORKS.map((fw) => (
                  <label
                    key={fw.id}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={grantFrameworks.includes(fw.id)}
                      onChange={() => toggleGrantFramework(fw.id)}
                    />
                    <span className="font-mono text-xs">{bn ? fw.labelBn : fw.labelEn}</span>
                  </label>
                ))}
              </div>
            </div>
            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">{bn ? 'অনুমোদন রেফারেন্স' : 'Authorization Reference'}</span>
              <input
                required
                value={grantReason}
                onChange={(e) => setGrantReason(e.target.value)}
                placeholder="Engagement letter / SoW ref"
                className="w-full min-h-[38px] rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-2 text-[var(--text-primary)]"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowGrantForm(false)}
              className="min-h-[44px] sm:min-h-[34px] rounded border border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--text-secondary)] cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={busyAction === 'grant-create' || grantFrameworks.length === 0}
              className="min-h-[44px] sm:min-h-[34px] rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50 cursor-pointer"
            >
              {bn ? 'MFA যাচাই ও প্রদান' : 'Verify MFA & Grant'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ReauthenticationDialog
        open={reauth.open}
        actionLabel={reauth.actionLabel}
        actionScope="PRIVILEGED"
        operatorEmail={operatorEmail}
        bn={bn}
        onClose={() => setReauth((prev) => ({ ...prev, open: false }))}
        onVerified={(assertion) => {
          const fn = reauth.onVerified;
          setReauth((prev) => ({ ...prev, open: false }));
          fn(assertion);
        }}
      />
    </div>
  );
};
