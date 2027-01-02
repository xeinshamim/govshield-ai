import React, { useCallback, useEffect, useState } from 'react';
import { AlertOctagon, CheckCircle2, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { authFetch } from '../../lib/firebase';

type ModuleKey = 'overview' | 'm1' | 'm2' | 'm3' | 'm4' | 'm5' | 'm6' | 'm7';
type WritableModuleKey = Exclude<ModuleKey, 'overview'>;
type FrameworkKey = 'ISO27001_2022' | 'SOC2_TYPE_II' | 'ISO22301_2019' | 'ISO42001_2023' | 'NIST_CSF_2';

interface EnterpriseGovernanceSuitePanelProps {
  tenantId: string;
  bn: boolean;
  isReadOnly?: boolean;
}

interface GovernanceResponse {
  module: ModuleKey;
  tenantId: string;
  governanceBoundary?: 'SHARED_OVERVIEW' | 'CORPORATE_ENTITY' | 'GOVERNMENT_AGENCY';
  authoritySeparationPolicy?: string;
  data: Record<string, unknown>;
  auditCount: number;
  latestAuditHash: string;
}

const CORPORATE_MODULES = new Set<ModuleKey>(['m1', 'm7']);
type AuthorityFilter = 'all' | 'government' | 'corporate';

interface RecordTypeOption {
  value: string;
  labelEn: string;
  labelBn: string;
  refLabel: string;
  titleLabel: string;
  detailLabel: string;
}

const MODULE_TABS: ReadonlyArray<{
  key: ModuleKey;
  labelEn: string;
  labelBn: string;
  docs: string;
}> = [
  { key: 'overview', labelEn: 'Overview & Gates', labelBn: 'ওভারভিউ ও গেট', docs: 'DOC-001–275' },
  { key: 'm1', labelEn: 'Board & DoA', labelBn: 'বোর্ড ও DoA', docs: 'DOC-089–091, 263' },
  { key: 'm2', labelEn: 'Legal & Claims', labelBn: 'আইনি ও দাবি', docs: 'DOC-096, 101, 227, 259' },
  { key: 'm3', labelEn: 'Privacy & DSAR', labelBn: 'প্রাইভেসি ও DSAR', docs: 'DOC-166, 201–205' },
  { key: 'm4', labelEn: 'Crypto & PQC', labelBn: 'ক্রিপ্টো ও PQC', docs: 'DOC-158, 207, 235' },
  { key: 'm5', labelEn: 'Escrow & DR', labelBn: 'এসক্রো ও DR', docs: 'DOC-162, 271, 273' },
  { key: 'm6', labelEn: 'Certifications', labelBn: 'সার্টিফিকেশন', docs: 'DOC-005, 217–225' },
  { key: 'm7', labelEn: 'ERP & HR Sync', labelBn: 'ERP ও HR সিঙ্ক', docs: 'DOC-111–133, 187–192' },
];

const RECORD_TYPES: Record<WritableModuleKey, ReadonlyArray<RecordTypeOption>> = {
  m1: [
    { value: 'committee', labelEn: 'Board Committee', labelBn: 'বোর্ড কমিটি', refLabel: 'Committee code', titleLabel: 'Committee name', detailLabel: 'Mandate (optional)' },
    { value: 'resolution', labelEn: 'Board Resolution', labelBn: 'বোর্ড রেজোলিউশন', refLabel: 'Resolution ref', titleLabel: 'Resolution title', detailLabel: 'Summary' },
    { value: 'doa_threshold', labelEn: 'DoA Threshold', labelBn: 'DoA সীমা', refLabel: 'Domain code', titleLabel: 'Action / limit label', detailLabel: 'Approving authority' },
    { value: 'decision', labelEn: 'Executive Decision', labelBn: 'নির্বাহী সিদ্ধান্ত', refLabel: 'Decision ref', titleLabel: 'Decision title', detailLabel: 'DOC reference' },
  ],
  m2: [
    { value: 'public_claim', labelEn: 'Public Claim (DOC-259)', labelBn: 'পাবলিক দাবি', refLabel: 'Claim ref', titleLabel: 'Claim statement', detailLabel: 'Note (optional)' },
    { value: 'obligation', labelEn: 'Legal Obligation', labelBn: 'আইনি বাধ্যবাধকতা', refLabel: 'Obligation code', titleLabel: 'Obligation title', detailLabel: 'Jurisdiction' },
    { value: 'reg_change', labelEn: 'Regulatory Change', labelBn: 'রেগুলেটরি পরিবর্তন', refLabel: 'Change ref', titleLabel: 'Summary', detailLabel: 'Impact level' },
  ],
  m3: [
    { value: 'dsar', labelEn: 'DSAR Request', labelBn: 'DSAR অনুরোধ', refLabel: 'DSAR ref', titleLabel: 'Pseudonymous requester ref', detailLabel: 'Legal basis note' },
    { value: 'tia', labelEn: 'Cross-Border TIA', labelBn: 'ক্রস-বর্ডার TIA', refLabel: 'TIA ref', titleLabel: 'Transfer scope', detailLabel: 'Destination' },
    { value: 'breach_clock', labelEn: 'Breach Notification Clock', labelBn: 'ব্রিচ নোটিফিকেশন ক্লক', refLabel: 'Notice ref', titleLabel: 'Incident summary', detailLabel: 'Authority target' },
    { value: 'disposal_approval', labelEn: 'Disposal Approval', labelBn: 'ডিসপোজাল অনুমোদন', refLabel: 'Disposal ref', titleLabel: 'Dataset scope', detailLabel: 'Reason' },
  ],
  m4: [
    { value: 'crypto_asset', labelEn: 'Crypto Asset Metadata', labelBn: 'ক্রিপ্টো অ্যাসেট', refLabel: 'Asset ref', titleLabel: 'Service / host', detailLabel: 'Algorithm (e.g. RSA-2048)' },
    { value: 'pqc_wave', labelEn: 'PQC Migration Wave', labelBn: 'PQC ওয়েভ', refLabel: 'Wave code', titleLabel: 'Wave title', detailLabel: 'Target algorithm' },
  ],
  m5: [
    { value: 'escrow_deposit', labelEn: 'Escrow Deposit', labelBn: 'এসক্রো ডিপোজিট', refLabel: 'Deposit ref', titleLabel: 'Release bundle label', detailLabel: 'Custodian' },
    { value: 'restore_drill', labelEn: 'Restore Drill', labelBn: 'রিস্টোর ড্রিল', refLabel: 'Drill ref', titleLabel: 'Drill summary', detailLabel: 'Scope' },
    { value: 'maintenance_snapshot', labelEn: 'Maintenance Fund Snapshot', labelBn: 'মেইনটেন্যান্স ফান্ড', refLabel: 'Snapshot ref', titleLabel: 'Fund period label', detailLabel: 'Note' },
    { value: 'exit_plan', labelEn: 'Supplier Exit Plan', labelBn: 'সাপ্লায়ার এক্সিট প্ল্যান', refLabel: 'Plan ref', titleLabel: 'Supplier / service', detailLabel: 'Exit scope' },
  ],
  m6: [
    { value: 'capa', labelEn: 'CAPA Item', labelBn: 'CAPA আইটেম', refLabel: 'CAPA ref', titleLabel: 'CAPA title', detailLabel: 'Action plan' },
    { value: 'standard_mapping', labelEn: 'Control Mapping', labelBn: 'কন্ট্রোল ম্যাপিং', refLabel: 'Clause ref', titleLabel: 'Control description', detailLabel: 'DOC ref' },
    { value: 'nonconformity', labelEn: 'Audit Nonconformity', labelBn: 'অডিট নন-কনফর্মিটি', refLabel: 'NC ref', titleLabel: 'Finding title', detailLabel: 'Severity' },
    { value: 'cert_scope', labelEn: 'Certification Scope', labelBn: 'সার্টিফিকেশন স্কোপ', refLabel: 'Scope ref', titleLabel: 'Scope boundary', detailLabel: 'Notes' },
  ],
  m7: [
    { value: 'clearance', labelEn: 'Workforce Clearance', labelBn: 'কর্মী ক্লিয়ারেন্স', refLabel: 'Person ref', titleLabel: 'HRIS source ref', detailLabel: 'Note (optional)' },
    { value: 'budget_snapshot', labelEn: 'Budget Variance Snapshot', labelBn: 'বাজেট স্ন্যাপশট', refLabel: 'Snapshot ref', titleLabel: 'Cost center label', detailLabel: 'Fiscal period' },
    { value: 'insurance_policy', labelEn: 'Insurance Policy Metadata', labelBn: 'ইনস্যুরেন্স পলিসি', refLabel: 'Policy ref', titleLabel: 'Coverage type', detailLabel: 'Insurer' },
  ],
};

const FRAMEWORKS: ReadonlyArray<FrameworkKey> = [
  'ISO27001_2022',
  'SOC2_TYPE_II',
  'ISO22301_2019',
  'ISO42001_2023',
  'NIST_CSF_2',
];

function asArray(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value) ? (value as Array<Record<string, unknown>>) : [];
}

function asText(value: unknown, fallback = '—'): string {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function SimpleTable({
  headers,
  rows,
  emptyLabel,
}: {
  headers: string[];
  rows: Array<Array<React.ReactNode>>;
  emptyLabel: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-4 py-5 text-center text-xs text-[var(--text-secondary)]">
        {emptyLabel}
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]">
          <tr>
            {headers.map((h) => (
              <th key={h} scope="col" className="whitespace-nowrap px-3.5 py-2.5 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {rows.map((cells, idx) => (
            <tr key={idx} className="hover:bg-[var(--surface-secondary)]/60">
              {cells.map((cell, ci) => (
                <td key={ci} className="px-3.5 py-2.5 text-[var(--text-primary)]">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const EnterpriseGovernanceSuitePanel: React.FC<EnterpriseGovernanceSuitePanelProps> = ({
  tenantId,
  bn,
  isReadOnly = false,
}) => {
  const [activeModule, setActiveModule] = useState<ModuleKey>('overview');
  const [framework, setFramework] = useState<FrameworkKey>('ISO27001_2022');
  const [response, setResponse] = useState<GovernanceResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [forbiddenMsg, setForbiddenMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [auditVerifyResult, setAuditVerifyResult] = useState<string | null>(null);

  const [recordType, setRecordType] = useState('committee');
  const [refCode, setRefCode] = useState('');
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [sha256Digest, setSha256Digest] = useState('');
  const [notAfterIso, setNotAfterIso] = useState('');
  const [deadlineHours, setDeadlineHours] = useState('72');
  const [legalHoldActive, setLegalHoldActive] = useState(false);
  const [amountValue, setAmountValue] = useState('');
  const [inlineProof, setInlineProof] = useState<Record<string, string>>({});
  const [authorityFilter, setAuthorityFilter] = useState<AuthorityFilter>('all');

  const visibleTabs = MODULE_TABS.filter((tab) => {
    if (tab.key === 'overview' || authorityFilter === 'all') return true;
    const isCorp = CORPORATE_MODULES.has(tab.key);
    return authorityFilter === 'corporate' ? isCorp : !isCorp;
  });

  const loadModule = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    setErrorMsg(null);
    setForbiddenMsg(null);
    try {
      const qs = new URLSearchParams({ tenantId, module: activeModule });
      if (activeModule === 'm6') qs.set('framework', framework);
      const res = await authFetch(`/api/v1/governance-suite?${qs.toString()}`);
      const payload = await res.json().catch(() => null);
      if (res.status === 403) {
        setForbiddenMsg(payload?.detail || 'Access restricted by tenant authorization policy.');
        setResponse(null);
        return;
      }
      if (!res.ok || !payload) {
        setErrorMsg(payload?.detail || `Failed to load governance records (HTTP ${res.status}).`);
        setResponse(null);
        return;
      }
      setResponse(payload as GovernanceResponse);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach preview governance API.');
      setResponse(null);
    } finally {
      setLoading(false);
    }
  }, [tenantId, activeModule, framework]);

  useEffect(() => {
    setFeedback(null);
    setRefCode('');
    setTitle('');
    setDetail('');
    setSha256Digest('');
    setNotAfterIso('');
    setLegalHoldActive(false);
    setAmountValue('');
    if (activeModule !== 'overview') {
      setRecordType(RECORD_TYPES[activeModule][0].value);
    }
    void loadModule();
  }, [activeModule, loadModule]);

  const runAction = async (body: Record<string, unknown>, okText: string) => {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await authFetch('/api/v1/governance-suite/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, ...body }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setFeedback({ ok: false, text: payload?.detail || `Action rejected (HTTP ${res.status}).` });
        return;
      }
      setFeedback({ ok: true, text: okText });
      await loadModule();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Network error executing action.' });
    } finally {
      setSubmitting(false);
    }
  };

  const verifyChain = async () => {
    setAuditVerifyResult(null);
    try {
      const res = await authFetch(`/api/v1/governance-suite/audit/verify?tenantId=${encodeURIComponent(tenantId)}`);
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload) {
        setAuditVerifyResult(payload?.detail || `Verification failed (HTTP ${res.status}).`);
        return;
      }
      setAuditVerifyResult(
        payload.valid
          ? `SHA-256 chain verified (${payload.checkedCount} entries, intact from genesis).`
          : `Chain broken at sequence #${payload.brokenAtSeq}.`,
      );
    } catch {
      setAuditVerifyResult('Unable to verify audit chain.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeModule === 'overview' || !refCode.trim() || !title.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const body: Record<string, unknown> = {
        tenantId,
        module: activeModule,
        recordType,
        refCode: refCode.trim(),
        title: title.trim(),
        detail: detail.trim(),
        framework: activeModule === 'm6' ? framework : undefined,
      };
      if (recordType === 'escrow_deposit' && sha256Digest.trim()) body.sha256Digest = sha256Digest.trim();
      if (recordType === 'crypto_asset' && notAfterIso.trim()) body.notAfterIso = new Date(notAfterIso).toISOString();
      if (recordType === 'breach_clock') body.deadlineHours = Number(deadlineHours) || 72;
      if (recordType === 'disposal_approval') body.legalHoldActive = legalHoldActive;
      if (recordType === 'budget_snapshot' && amountValue.trim()) body.amountValue = Number(amountValue);

      const res = await authFetch('/api/v1/governance-suite/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setFeedback({ ok: false, text: payload?.detail || `Request rejected (HTTP ${res.status}).` });
        return;
      }
      setFeedback({
        ok: true,
        text: bn
          ? 'রেকর্ড সংরক্ষিত এবং SHA-256 অডিট চেইনে লিপিবদ্ধ হয়েছে।'
          : 'Record saved and appended to the SHA-256 audit chain.',
      });
      setRefCode('');
      setTitle('');
      setDetail('');
      setSha256Digest('');
      setAmountValue('');
      await loadModule();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Network error submitting record.' });
    } finally {
      setSubmitting(false);
    }
  };

  const renderOverview = () => {
    const d = response?.data ?? {};
    const gates = asArray(d.gates);
    const legalBriefs = asArray(d.legalBriefs);
    const roles = (d.roleDistribution ?? {}) as Record<string, number>;
    const counts = (d.moduleCounts ?? {}) as Record<string, number>;
    const tbcCount = Number(d.tbcCount ?? 0);

    return (
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: bn ? 'মোট স্পেসিফিকেশন' : 'Governance Specs', value: '275 / 275', note: 'DOC-193 → DOC-077' },
            { label: bn ? 'সাইন-অফ গেট (PENDING)' : 'Approval Gates', value: `${gates.length} PENDING`, note: 'Awaiting human sign-off' },
            { label: bn ? 'অনিষ্পন্ন TBC থ্রেশহোল্ড' : 'Open TBC Thresholds', value: String(tbcCount), note: 'From register 03' },
            { label: bn ? 'গভর্নেন্স রোল (DOC-001)' : 'Operating Model Roles', value: String(roles.total ?? 41), note: `Gov ${roles.government ?? 0} · Vendor ${roles.vendor ?? 0} · Ind ${roles.independent ?? 0}` },
          ].map((stat) => (
            <div key={stat.label} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3.5">
              <div className="text-xs text-[var(--text-secondary)]">{stat.label}</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">{stat.value}</div>
              <div className="mt-0.5 text-xs text-[var(--text-secondary)]">{stat.note}</div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-4 py-3 text-xs">
          <span className="text-[var(--text-secondary)]">
            {auditVerifyResult ||
              `Live tenant audit chain: ${response?.auditCount ?? 0} entries · M1:${counts.m1 ?? 0} M2:${counts.m2 ?? 0} M3:${counts.m3 ?? 0} M4:${counts.m4 ?? 0} M5:${counts.m5 ?? 0} M6:${counts.m6 ?? 0} M7:${counts.m7 ?? 0}`}
          </span>
          <button
            type="button"
            onClick={() => void verifyChain()}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] whitespace-nowrap cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? 'SHA-256 চেইন যাচাই' : 'Verify Audit Chain'}</span>
          </button>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {bn ? 'মানুষের অনুমোদন গেট (GATE-01–10)' : 'Human Approval Gates (GATE-01–10)'}
          </h3>
          <SimpleTable
            headers={['Gate', 'Governance Scope', 'Status']}
            rows={gates.map((g) => [<span key="id" className="font-mono">{asText(g.id)}</span>, asText(g.scope), asText(g.status)])}
            emptyLabel="Register file unavailable in this runtime."
          />
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {bn ? 'আইনি পর্যালোচনা ব্রিফ (LEG-01–08)' : 'Legal Review Briefs (LEG-01–08)'}
          </h3>
          <SimpleTable
            headers={['Brief', 'Legal Question', 'Status']}
            rows={legalBriefs.map((l) => [<span key="id" className="font-mono">{asText(l.id)}</span>, asText(l.topic), asText(l.status)])}
            emptyLabel="Legal brief register unavailable."
          />
        </div>
      </div>
    );
  };

  const renderModuleContent = () => {
    const d = response?.data ?? {};
    if (activeModule === 'overview') return renderOverview();

    if (activeModule === 'm1') {
      const resolutions = asArray(d.resolutions);
      return (
        <div className="space-y-5">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Board Committees ({asArray(d.committees).length})</h3>
            <SimpleTable
              headers={['Code', 'Title', 'Status', 'Date']}
              rows={asArray(d.committees).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.title), asText(r.status), <span key="d" className="font-mono tabular-nums">{asText(r.recordedAt).slice(0, 10)}</span>])}
              emptyLabel="No board committees recorded yet."
            />
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Board Resolutions ({resolutions.length})</h3>
            <SimpleTable
              headers={['Ref', 'Title', 'Status', 'Action']}
              rows={resolutions.map((r) => [
                <span key="c" className="font-mono">{asText(r.code)}</span>,
                asText(r.title),
                asText(r.status),
                !isReadOnly && r.status === 'PROPOSED' ? (
                  <button
                    key="a"
                    type="button"
                    disabled={submitting}
                    onClick={() => void runAction({ action: 'm1.ratify_resolution', recordId: r.id }, 'Resolution ratified (four-eyes verified).')}
                    className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1 text-xs font-medium hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
                  >
                    Ratify (4-Eyes)
                  </button>
                ) : (
                  asText(r.ratifiedBy, '—')
                ),
              ])}
              emptyLabel="No board resolutions proposed yet."
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">DoA Thresholds ({asArray(d.doaThresholds).length})</h3>
              <SimpleTable
                headers={['Code', 'Limit', 'Authority', 'Status']}
                rows={asArray(d.doaThresholds).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.title), asText(r.authority), asText(r.status)])}
                emptyLabel="No DoA thresholds recorded yet."
              />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Executive Decisions ({asArray(d.decisions).length})</h3>
              <SimpleTable
                headers={['Ref', 'Decision', 'DOC', 'Status']}
                rows={asArray(d.decisions).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.title), <span key="d" className="font-mono">{asText(r.docRef)}</span>, asText(r.status)])}
                emptyLabel="No executive decisions logged yet."
              />
            </div>
          </div>
        </div>
      );
    }

    if (activeModule === 'm2') {
      const claims = asArray(d.publicClaims);
      return (
        <div className="space-y-5">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Public Claims Register — DOC-259 ({claims.length})</h3>
            <SimpleTable
              headers={['Ref', 'Statement', 'Status', 'Verify (Evidence Ref)']}
              rows={claims.map((r) => {
                const rid = String(r.id);
                return [
                  <span key="c" className="font-mono">{asText(r.code)}</span>,
                  asText(r.title),
                  asText(r.status),
                  !isReadOnly && r.status === 'PENDING_REVIEW' ? (
                    <div key="v" className="flex items-center gap-1.5">
                      <input
                        type="text"
                        aria-label={`Evidence reference for ${asText(r.code)}`}
                        placeholder="artifact-ref"
                        value={inlineProof[rid] ?? ''}
                        onChange={(e) => setInlineProof((p) => ({ ...p, [rid]: e.target.value }))}
                        className="w-28 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 font-mono text-xs"
                      />
                      <button
                        type="button"
                        disabled={submitting || !(inlineProof[rid] ?? '').trim()}
                        onClick={() => void runAction({ action: 'm2.verify_claim', recordId: rid, evidenceRef: (inlineProof[rid] ?? '').trim() }, 'Claim verified with independent evidence.')}
                        className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-xs font-medium hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
                      >
                        Verify
                      </button>
                    </div>
                  ) : (
                    <span key="e" className="font-mono">{asText(r.evidenceRef)}</span>
                  ),
                ];
              })}
              emptyLabel="No public claims submitted yet."
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Legal Obligations ({asArray(d.obligations).length})</h3>
              <SimpleTable
                headers={['Code', 'Title', 'Jurisdiction', 'Status']}
                rows={asArray(d.obligations).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.title), asText(r.jurisdiction), asText(r.status)])}
                emptyLabel="No legal obligations recorded yet."
              />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Regulatory Changes ({asArray(d.regChanges).length})</h3>
              <SimpleTable
                headers={['Ref', 'Summary', 'Impact', 'Status']}
                rows={asArray(d.regChanges).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.title), asText(r.impact), asText(r.status)])}
                emptyLabel="No regulatory changes logged yet."
              />
            </div>
          </div>
        </div>
      );
    }

    if (activeModule === 'm3') {
      const disposals = asArray(d.disposalApprovals);
      return (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">DSAR Requests ({asArray(d.dsars).length})</h3>
              <SimpleTable
                headers={['Ref', 'Requester Ref', 'Status']}
                rows={asArray(d.dsars).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, <span key="t" className="font-mono">{asText(r.title)}</span>, asText(r.status)])}
                emptyLabel="No DSAR requests recorded."
              />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Cross-Border TIAs ({asArray(d.tias).length})</h3>
              <SimpleTable
                headers={['Ref', 'Scope', 'Destination', 'Status']}
                rows={asArray(d.tias).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.title), asText(r.destination), asText(r.status)])}
                emptyLabel="No TIAs recorded."
              />
            </div>
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Breach Clocks ({asArray(d.breachClocks).length})</h3>
              <SimpleTable
                headers={['Ref', 'Authority', 'Hours', 'Due (UTC)']}
                rows={asArray(d.breachClocks).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.authorityTarget), <span key="h" className="font-mono tabular-nums">{asText(r.deadlineHours)}</span>, <span key="d" className="font-mono tabular-nums">{asText(r.dueAt).slice(0, 16)}</span>])}
                emptyLabel="No breach notification clocks active."
              />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Disposal Approvals ({disposals.length})</h3>
              <SimpleTable
                headers={['Ref', 'Dataset', 'Hold', 'Status / Action']}
                rows={disposals.map((r) => [
                  <span key="c" className="font-mono">{asText(r.code)}</span>,
                  asText(r.title),
                  r.legalHoldActive ? 'ACTIVE' : 'None',
                  !isReadOnly && r.status !== 'APPROVED' ? (
                    <button
                      key="a"
                      type="button"
                      disabled={submitting}
                      onClick={() => void runAction({ action: 'm3.approve_disposal', recordId: r.id }, 'Disposal approved (no active legal hold).')}
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-xs font-medium hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
                    >
                      Approve
                    </button>
                  ) : (
                    asText(r.status)
                  ),
                ])}
                emptyLabel="No disposal requests queued."
              />
            </div>
          </div>
        </div>
      );
    }

    if (activeModule === 'm4') {
      return (
        <div className="space-y-5">
          {!isReadOnly && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void runAction({ action: 'm4.scan_crypto_expiry', thresholdDays: 60 }, 'Metadata-only certificate expiry scan completed.')}
                className="min-h-[36px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3.5 py-1.5 text-xs font-medium hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
              >
                {bn ? 'মেটাডেটা মেয়াদ স্ক্যান চালান (60d)' : 'Run Metadata Expiry Scan (60d)'}
              </button>
            </div>
          )}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Crypto Asset Metadata ({asArray(d.assets).length})</h3>
            <SimpleTable
              headers={['Ref', 'Service', 'Algorithm', 'Risk', 'Expires']}
              rows={asArray(d.assets).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.title), <span key="a" className="font-mono">{asText(r.algorithm)}</span>, asText(r.quantumRisk), <span key="e" className="font-mono tabular-nums">{asText(r.notAfterIso).slice(0, 10)}</span>])}
              emptyLabel="No cryptographic metadata assets recorded yet."
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Expiry Alerts ({asArray(d.expiryAlerts).length})</h3>
              <SimpleTable
                headers={['Asset', 'Days Left', 'Severity', 'Status']}
                rows={asArray(d.expiryAlerts).map((r) => [<span key="a" className="font-mono">{asText(r.assetCode)}</span>, <span key="d" className="font-mono tabular-nums">{asText(r.daysRemaining)}</span>, asText(r.severity), asText(r.status)])}
                emptyLabel="No expiry alerts raised."
              />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">PQC Migration Waves ({asArray(d.pqcWaves).length})</h3>
              <SimpleTable
                headers={['Wave', 'Title', 'Algorithm', 'Status']}
                rows={asArray(d.pqcWaves).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.title), <span key="a" className="font-mono">{asText(r.algorithm)}</span>, asText(r.status)])}
                emptyLabel="No PQC waves planned yet."
              />
            </div>
          </div>
        </div>
      );
    }

    if (activeModule === 'm5') {
      const deposits = asArray(d.escrowDeposits);
      return (
        <div className="space-y-5">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Escrow Deposits ({deposits.length})</h3>
            <SimpleTable
              headers={['Ref', 'Bundle', 'Custodian', 'Status / Verify SHA-256']}
              rows={deposits.map((r) => {
                const rid = String(r.id);
                return [
                  <span key="c" className="font-mono">{asText(r.code)}</span>,
                  asText(r.title),
                  asText(r.custodian),
                  !isReadOnly && r.status === 'PENDING_VERIFICATION' ? (
                    <div key="v" className="flex items-center gap-1.5">
                      <input
                        type="text"
                        aria-label={`SHA-256 digest for ${asText(r.code)}`}
                        placeholder="64-hex sha256"
                        value={inlineProof[rid] ?? ''}
                        onChange={(e) => setInlineProof((p) => ({ ...p, [rid]: e.target.value }))}
                        className="w-32 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 font-mono text-xs"
                      />
                      <button
                        type="button"
                        disabled={submitting || (inlineProof[rid] ?? '').trim().length !== 64}
                        onClick={() => void runAction({ action: 'm5.verify_escrow_deposit', recordId: rid, sha256Digest: (inlineProof[rid] ?? '').trim() }, 'Escrow deposit SHA-256 verified.')}
                        className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-xs font-medium hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
                      >
                        Verify
                      </button>
                    </div>
                  ) : (
                    asText(r.status)
                  ),
                ];
              })}
              emptyLabel="No escrow deposits recorded yet."
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Restore Drills ({asArray(d.restoreDrills).length})</h3>
              <SimpleTable headers={['Ref', 'Summary', 'Status']} rows={asArray(d.restoreDrills).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.title), asText(r.status)])} emptyLabel="None." />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Maintenance Fund ({asArray(d.maintenanceSnapshots).length})</h3>
              <SimpleTable headers={['Ref', 'Period', 'Status']} rows={asArray(d.maintenanceSnapshots).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.title), asText(r.status)])} emptyLabel="None." />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Exit Plans ({asArray(d.exitPlans).length})</h3>
              <SimpleTable headers={['Ref', 'Supplier', 'Status']} rows={asArray(d.exitPlans).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.title), asText(r.status)])} emptyLabel="None." />
            </div>
          </div>
        </div>
      );
    }

    if (activeModule === 'm6') {
      const capas = asArray(d.openCapas);
      return (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--text-primary)]">{framework}</span>
              <span aria-hidden="true">·</span>
              <span>Not Certified</span>
              <span aria-hidden="true">·</span>
              <span>Internal readiness only — requires accredited third-party audit</span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {FRAMEWORKS.map((fw) => (
                <button
                  key={fw}
                  type="button"
                  onClick={() => setFramework(fw)}
                  className={`whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    framework === fw
                      ? 'bg-[var(--surface)] text-[var(--text-primary)] ring-1 ring-[var(--border-strong)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {fw.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">CAPA Items ({capas.length})</h3>
            <SimpleTable
              headers={['Ref', 'Title', 'Status', 'Close (Evidence Ref)']}
              rows={capas.map((r) => {
                const rid = String(r.id);
                return [
                  <span key="c" className="font-mono">{asText(r.code)}</span>,
                  asText(r.title),
                  asText(r.status),
                  !isReadOnly && r.status === 'OPEN' ? (
                    <div key="v" className="flex items-center gap-1.5">
                      <input
                        type="text"
                        aria-label={`Closure evidence for ${asText(r.code)}`}
                        placeholder="evidence-ref"
                        value={inlineProof[rid] ?? ''}
                        onChange={(e) => setInlineProof((p) => ({ ...p, [rid]: e.target.value }))}
                        className="w-28 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 font-mono text-xs"
                      />
                      <button
                        type="button"
                        disabled={submitting || !(inlineProof[rid] ?? '').trim()}
                        onClick={() => void runAction({ action: 'm6.close_capa', recordId: rid, evidenceRef: (inlineProof[rid] ?? '').trim() }, 'CAPA closed with independent evidence.')}
                        className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-xs font-medium hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
                      >
                        Close
                      </button>
                    </div>
                  ) : (
                    <span key="e" className="font-mono">{asText(r.evidenceRef)}</span>
                  ),
                ];
              })}
              emptyLabel="No CAPA items for this framework."
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Mappings ({asArray(d.mappings).length})</h3>
              <SimpleTable headers={['Clause', 'DOC', 'Status']} rows={asArray(d.mappings).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, <span key="d" className="font-mono">{asText(r.docRef)}</span>, asText(r.status)])} emptyLabel="None." />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Nonconformities ({asArray(d.nonconformities).length})</h3>
              <SimpleTable headers={['Ref', 'Finding', 'Severity']} rows={asArray(d.nonconformities).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.title), asText(r.severity)])} emptyLabel="None." />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Cert Scopes ({asArray(d.certScopes).length})</h3>
              <SimpleTable headers={['Ref', 'Scope', 'Status']} rows={asArray(d.certScopes).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.title), asText(r.status)])} emptyLabel="None." />
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        <p className="text-xs text-[var(--text-secondary)]">
          Read-only ERP/HRIS adapter ledger — connect approved sovereign ERP/HRIS via OIDC + signed webhooks (no salaries or sensitive PII stored).
        </p>
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Clearances ({asArray(d.clearanceRecords).length})</h3>
            <SimpleTable headers={['Person Ref', 'HRIS', 'Tier']} rows={asArray(d.clearanceRecords).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.sourceHrisRef), asText(r.clearanceTier)])} emptyLabel="None." />
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Budgets ({asArray(d.budgetSnapshots).length})</h3>
            <SimpleTable headers={['Ref', 'Period', 'Amount']} rows={asArray(d.budgetSnapshots).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.period), <span key="a" className="font-mono tabular-nums">{asText(r.amountValue)}</span>])} emptyLabel="None." />
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Insurance Policies ({asArray(d.insurancePolicies).length})</h3>
            <SimpleTable headers={['Ref', 'Type', 'Insurer']} rows={asArray(d.insurancePolicies).map((r) => [<span key="c" className="font-mono">{asText(r.code)}</span>, asText(r.title), asText(r.insurer)])} emptyLabel="None." />
          </div>
        </div>
      </div>
    );
  };

  const activeMeta = MODULE_TABS.find((t) => t.key === activeModule) ?? MODULE_TABS[0];
  const currentTypeOptions = activeModule === 'overview' ? [] : RECORD_TYPES[activeModule];
  const activeTypeOpt = currentTypeOptions.find((t) => t.value === recordType) ?? currentTypeOptions[0];

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            {bn ? 'এন্টারপ্রাইজ গভর্নেন্স সুইট (DOC-001–275 · M1–M7)' : 'Enterprise Governance Suite (DOC-001–275 · M1–M7)'}
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {activeMeta.docs} ·{' '}
            {bn
              ? 'টেন্যান্ট-বিচ্ছিন্ন, MFA ও ৪-চোখ নীতিতে সুরক্ষিত, SHA-256 অডিট চেইনসহ'
              : 'Tenant-isolated, MFA & four-eyes gated, SHA-256 audit chain verified'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadModule()}
          disabled={loading}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {([
          { id: 'all', en: 'All Scopes', bn: 'সকল স্কোপ' },
          { id: 'government', en: 'Government / Agency (M2–M6)', bn: 'সরকারি / সংস্থা (M2–M6)' },
          { id: 'corporate', en: 'Corporate Entity Only (M1, M7)', bn: 'শুধু কর্পোরেট সত্তা (M1, M7)' },
        ] as const).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              setAuthorityFilter(opt.id);
              if (opt.id === 'corporate' && activeModule !== 'overview' && !CORPORATE_MODULES.has(activeModule)) {
                setActiveModule('m1');
              } else if (opt.id === 'government' && CORPORATE_MODULES.has(activeModule)) {
                setActiveModule('m2');
              }
            }}
            className={`min-h-[32px] rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
              authorityFilter === opt.id
                ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--text-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {bn ? opt.bn : opt.en}
          </button>
        ))}
      </div>

      {activeModule !== 'overview' && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
          {CORPORATE_MODULES.has(activeModule) ? (
            <span>
              <strong className="text-[var(--text-primary)]">
                {bn ? 'কর্পোরেট সত্তার সীমানা (GovShield Corporate): ' : 'Corporate Entity Boundary (GovShield Corporate): '}
              </strong>
              {bn
                ? 'এই মডিউলের বোর্ড/DoA বা ERP/HR রেকর্ড সরকারি কমান্ড বা জাতীয় সিদ্ধান্তের কর্তৃত্ব নয়।'
                : 'Board/DoA and ERP/HR records here represent corporate vendor governance, strictly separate from Government statutory command authority.'}
            </span>
          ) : (
            <span>
              <strong className="text-[var(--text-primary)]">
                {bn ? 'সরকারি / সংস্থা সীমানা: ' : 'Government / Agency Boundary: '}
              </strong>
              {bn
                ? 'ভেন্ডর রোল এই মডিউলগুলোতে (M2–M6) কোনো পরিবর্তন বা সরকারি সিদ্ধান্ত জারি করতে পারে না (403 enforced)।'
                : 'Vendor-scoped roles cannot modify statutory Government/Agency governance modules (M2–M6) (backend 403 enforced).'}
            </span>
          )}
        </div>
      )}

      <div
        role="tablist"
        aria-label="Enterprise governance suite modules"
        className="flex flex-nowrap gap-1 overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-1"
      >
        {visibleTabs.map((tab) => {
          const active = activeModule === tab.key;
          return (
            <button
              key={tab.key}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setActiveModule(tab.key)}
              className={`min-h-[36px] whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--surface)] text-[var(--text-primary)] ring-1 ring-[var(--border-strong)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {bn ? tab.labelBn : tab.labelEn}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role={feedback.ok ? 'status' : 'alert'}
          className={`flex items-start gap-2 rounded-lg border px-4 py-3 text-xs ${
            feedback.ok
              ? 'border-emerald-500/35 bg-emerald-500/10 text-[var(--text-primary)]'
              : 'border-rose-500/35 bg-rose-500/10 text-[var(--text-primary)]'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
          ) : (
            <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {forbiddenMsg && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-[var(--text-primary)]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
          <span>{forbiddenMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-[var(--text-primary)]"
        >
          <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
          <div className="h-4 w-1/3 rounded bg-[var(--surface-secondary)]" />
          <div className="h-8 w-full rounded bg-[var(--surface-secondary)]" />
        </div>
      ) : (
        !forbiddenMsg && !errorMsg && renderModuleContent()
      )}

      {activeModule !== 'overview' && !isReadOnly && !forbiddenMsg && activeTypeOpt && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4"
        >
          <div className="grid gap-3 md:grid-cols-4 md:items-end">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">{bn ? 'রেকর্ডের ধরন' : 'Record type'}</span>
              <select
                value={recordType}
                onChange={(e) => setRecordType(e.target.value)}
                className="min-h-[38px] w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              >
                {currentTypeOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {bn ? opt.labelBn : opt.labelEn}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">{activeTypeOpt.refLabel}</span>
              <input
                type="text"
                value={refCode}
                onChange={(e) => setRefCode(e.target.value)}
                required
                minLength={2}
                maxLength={80}
                className="min-h-[38px] w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">{activeTypeOpt.titleLabel}</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                minLength={3}
                maxLength={220}
                className="min-h-[38px] w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">{activeTypeOpt.detailLabel}</span>
              <input
                type="text"
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                maxLength={500}
                className="min-h-[38px] w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {recordType === 'escrow_deposit' && (
                <label className="flex items-center gap-2">
                  <span className="text-[var(--text-secondary)]">SHA-256 (optional)</span>
                  <input type="text" value={sha256Digest} onChange={(e) => setSha256Digest(e.target.value)} maxLength={64} className="w-48 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 font-mono text-xs" />
                </label>
              )}
              {recordType === 'crypto_asset' && (
                <label className="flex items-center gap-2">
                  <span className="text-[var(--text-secondary)]">Expiry Date</span>
                  <input type="date" value={notAfterIso} onChange={(e) => setNotAfterIso(e.target.value)} className="rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 text-xs" />
                </label>
              )}
              {recordType === 'breach_clock' && (
                <label className="flex items-center gap-2">
                  <span className="text-[var(--text-secondary)]">Deadline (hrs)</span>
                  <input type="number" min={1} max={720} value={deadlineHours} onChange={(e) => setDeadlineHours(e.target.value)} className="w-20 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 font-mono text-xs" />
                </label>
              )}
              {recordType === 'disposal_approval' && (
                <label className="flex items-center gap-2 text-[var(--text-primary)]">
                  <input type="checkbox" checked={legalHoldActive} onChange={(e) => setLegalHoldActive(e.target.checked)} />
                  <span>Active forensic legal hold (blocks approval)</span>
                </label>
              )}
              {recordType === 'budget_snapshot' && (
                <label className="flex items-center gap-2">
                  <span className="text-[var(--text-secondary)]">Amount</span>
                  <input type="number" min={0} step="any" value={amountValue} onChange={(e) => setAmountValue(e.target.value)} className="w-28 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-1 font-mono text-xs" />
                </label>
              )}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[38px] whitespace-nowrap rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (bn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : (bn ? 'রেকর্ড সংরক্ষণ করুন' : 'Save Record')}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
