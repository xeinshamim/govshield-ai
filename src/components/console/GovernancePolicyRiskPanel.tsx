import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  Laptop,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { ReauthenticationDialog } from '../ui/SecurityDialogs';

interface PolicyItem {
  code: string;
  name: string;
  purpose: string;
  version: string;
  status: string;
  owner: string;
  enforcementMechanism: string;
  relatedStandards: string[];
}

interface ClassificationLevel {
  level: string;
  code: string;
  labelEn: string;
  labelBn: string;
  handlingEn: string;
  minimumRetentionDays: number;
  externalAiAllowed: boolean;
  mfaRequiredForExport: boolean;
}

interface RiskItem {
  id: string;
  tenantId: string;
  title: string;
  description: string;
  affectedSystem: string;
  classification: string;
  inherentScore: number;
  residualScore: number;
  status: string;
  ownerUid: string;
  acceptedByUid?: string;
}

interface DeviceItem {
  id: string;
  deviceName: string;
  platform: string;
  osVersion: string;
  appVersion: string;
  oidcClientId: string;
  trustStatus: 'ACTIVE' | 'REVOKED';
  lastSeenAtIso: string;
}

export const GovernancePolicyRiskPanel: React.FC<{
  bn: boolean;
  tenantId: string;
  operatorEmail: string;
  operatorUid: string;
}> = ({ bn, tenantId, operatorEmail, operatorUid }) => {
  const [activeTab, setActiveTab] = useState<'policies' | 'risks' | 'devices'>('policies');
  const [policies, setPolicies] = useState<PolicyItem[]>([]);
  const [certNotice, setCertNotice] = useState('');
  const [levels, setLevels] = useState<ClassificationLevel[]>([]);
  const [risks, setRisks] = useState<RiskItem[]>([]);
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Risk creation form state
  const [riskTitle, setRiskTitle] = useState('');
  const [riskDesc, setRiskDesc] = useState('');
  const [riskSystem, setRiskSystem] = useState('SOC Telemetry Ingest');
  const [riskClass, setRiskClass] = useState('L4_RESTRICTED');

  // Step-up reauth modal
  const [reauth, setReauth] = useState<{
    open: boolean;
    label: string;
    scope: string;
    onVerified: (assertion: string) => void;
  }>({ open: false, label: '', scope: 'RISK_ACCEPT', onVerified: () => {} });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [polRes, clsRes, riskRes, devRes] = await Promise.all([
        authFetch('/api/v1/governance/policies'),
        authFetch('/api/v1/governance/data-classification'),
        tenantId
          ? authFetch(`/api/v1/governance/risks?tenantId=${encodeURIComponent(tenantId)}`)
          : Promise.resolve(null),
        tenantId
          ? authFetch(`/api/v1/devices?tenantId=${encodeURIComponent(tenantId)}`)
          : Promise.resolve(null),
      ]);
      if (!polRes.ok || !clsRes.ok || (riskRes && !riskRes.ok) || (devRes && !devRes.ok)) {
        setErrorMsg(
          bn
            ? 'গভর্নেন্স ডাটা লোড করা যায়নি। ব্যাকএন্ড অনুমতি বা সেশন যাচাই করুন।'
            : 'Unable to load live governance records. Verify session and tenant permissions.',
        );
        return;
      }
      const polJson = (await polRes.json()) as { policies?: PolicyItem[]; certificationNotice?: string };
      const clsJson = (await clsRes.json()) as { levels?: ClassificationLevel[] };
      const riskJson = riskRes ? ((await riskRes.json()) as { risks?: RiskItem[] }) : { risks: [] };
      const devJson = devRes ? ((await devRes.json()) as { devices?: DeviceItem[] }) : { devices: [] };
      setPolicies(polJson.policies ?? []);
      setCertNotice(polJson.certificationNotice ?? '');
      setLevels(clsJson.levels ?? []);
      setRisks(riskJson.risks ?? []);
      setDevices(devJson.devices ?? []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error loading governance register');
    } finally {
      setLoading(false);
    }
  }, [bn, tenantId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateRisk = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    const res = await authFetch('/api/v1/governance/risks', {
      method: 'POST',
      body: JSON.stringify({
        tenantId,
        title: riskTitle.trim(),
        description: riskDesc.trim(),
        affectedSystem: riskSystem.trim(),
        classification: riskClass,
        likelihood: 4,
        impact: 4,
        residualLikelihood: 2,
        residualImpact: 3,
        existingControls: 'PostgreSQL FORCE RLS, mTLS ingest, and AI Kill Switch',
        treatmentPlan: 'Continuous monitoring and scheduled remediation verification',
        ownerUid: operatorUid || 'soc-lead',
        targetDateIso: new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
      }),
    });
    if (res.ok) {
      setRiskTitle('');
      setRiskDesc('');
      setToast(bn ? 'সাইবার ঝুঁকি নিবন্ধন সম্পন্ন হয়েছে।' : 'Cybersecurity risk registered.');
      await loadAll();
    } else {
      const body = (await res.json().catch(() => ({}))) as { detail?: string };
      setErrorMsg(body.detail || 'Risk registration failed.');
    }
  };

  const handleAcceptRisk = (riskId: string) => {
    setReauth({
      open: true,
      label: `Formal Risk Acceptance (${riskId})`,
      scope: 'GOVERNANCE_RISK_ACCEPT',
      onVerified: async (assertion) => {
        const res = await authFetch(`/api/v1/governance/risks/${encodeURIComponent(riskId)}/accept`, {
          method: 'POST',
          headers: { 'X-GovShield-MFA-Assertion': assertion },
          body: JSON.stringify({
            tenantId,
            justification: 'Compensating sovereign controls reviewed and formally accepted for pilot window.',
          }),
        });
        if (res.ok) {
          setToast(bn ? 'ঝুঁকি গ্রহণযোগ্যতা অডিটসহ সংরক্ষিত হয়েছে।' : 'Formal risk acceptance recorded.');
          await loadAll();
        } else {
          const body = (await res.json().catch(() => ({}))) as { detail?: string };
          setErrorMsg(body.detail || 'Risk acceptance failed.');
        }
      },
    });
  };

  const handleRegisterCurrentDevice = async () => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'Browser';
    const platform = /android/i.test(ua)
      ? 'ANDROID'
      : /iphone|ipad/i.test(ua)
        ? 'IOS'
        : /win/i.test(ua)
          ? 'WINDOWS'
          : /mac/i.test(ua)
            ? 'MACOS'
            : 'WEB';
    const res = await authFetch('/api/v1/devices/register', {
      method: 'POST',
      body: JSON.stringify({
        tenantId,
        deviceName: `GovShield Operator Console (${platform})`,
        platform,
        osVersion: ua.slice(0, 60),
        appVersion: '2.0.0',
      }),
    });
    if (res.ok) {
      setToast(bn ? 'ডিভাইস নিবন্ধন সম্পন্ন হয়েছে।' : 'Current operator device registered.');
      await loadAll();
    }
  };

  const handleRevokeDevice = async (deviceId: string) => {
    const res = await authFetch(`/api/v1/devices/${encodeURIComponent(deviceId)}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ reason: 'Operator-initiated cross-platform session revocation' }),
    });
    if (res.ok) {
      setToast(bn ? 'ডিভাইসের প্রবেশাধিকার বাতিল করা হয়েছে।' : 'Client device revoked.');
      await loadAll();
    }
  };

  return (
    <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            <span>
              {bn
                ? 'সার্বভৌম পলিসি, L1–L5 ডাটা শ্রেণিবিন্যাস, ঝুঁকি রেজিস্টার ও ডিভাইস গভর্নেন্স'
                : 'Sovereign Policy Register, L1–L5 Classification, Risk Register & Client Devices'}
            </span>
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {bn
              ? 'সার্ভার-যাচাইকৃত ২৪টি নীতি, ঝুঁকি মূল্যায়ন এবং ক্রস-প্ল্যাটফর্ম (Web/Desktop/Mobile) ডিভাইস নিয়ন্ত্রণ।'
              : 'Server-verified 24-policy baseline, agency risk acceptance, and cross-platform device trust registry.'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'policies', en: `Policies (${policies.length})`, bn: `নীতি (${policies.length})` },
              { id: 'risks', en: `Risk Register (${risks.length})`, bn: `ঝুঁকি (${risks.length})` },
              { id: 'devices', en: `Devices (${devices.length})`, bn: `ডিভাইস (${devices.length})` },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-semibold border border-[var(--border-strong)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {bn ? tab.bn : tab.en}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-2.5 right-2.5 bottom-0 h-0.5 bg-[var(--accent-primary)] rounded-full"
                  />
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => void loadAll()}
            aria-label="Refresh governance records"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {toast && (
        <div role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {activeTab === 'policies' && (
        <div className="space-y-4">
          {certNotice && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-900 dark:text-amber-200">
              {certNotice}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
            {levels.map((lvl) => (
              <div
                key={lvl.level}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 space-y-1"
              >
                <div className="flex items-center justify-between text-xs font-mono font-semibold text-[var(--text-primary)]">
                  <span>{lvl.code}</span>
                  <span>{lvl.minimumRetentionDays}d</span>
                </div>
                <div className="text-xs font-medium text-[var(--text-primary)]">
                  {bn ? lvl.labelBn : lvl.labelEn}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-snug">{lvl.handlingEn}</p>
                <div className="text-[10px] font-mono text-[var(--text-secondary)] pt-1">
                  {lvl.externalAiAllowed ? 'EXT-AI: ALLOW' : 'EXT-AI: BLOCKED'} ·{' '}
                  {lvl.mfaRequiredForExport ? 'MFA EXPORT' : 'STD'}
                </div>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--surface-secondary)] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Code</th>
                  <th scope="col" className="px-3 py-2 font-medium">Policy Name</th>
                  <th scope="col" className="px-3 py-2 font-medium">Enforcement Mechanism</th>
                  <th scope="col" className="px-3 py-2 font-medium">Version</th>
                  <th scope="col" className="px-3 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {policies.map((pol) => (
                  <tr key={pol.code} className="hover:bg-[var(--surface-secondary)]/50">
                    <td className="px-3 py-2 font-mono font-medium text-[var(--text-primary)] whitespace-nowrap">{pol.code}</td>
                    <td className="px-3 py-2 font-medium text-[var(--text-primary)]">{pol.name}</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">{pol.enforcementMechanism}</td>
                    <td className="px-3 py-2 font-mono text-[var(--text-muted)]">{pol.version}</td>
                    <td className="px-3 py-2 font-mono text-emerald-600 dark:text-emerald-400">{pol.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'risks' && (
        <div className="space-y-4">
          <form onSubmit={(e) => void handleCreateRisk(e)} className="grid grid-cols-1 md:grid-cols-4 gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5">
            <input
              type="text"
              required
              minLength={5}
              value={riskTitle}
              onChange={(e) => setRiskTitle(e.target.value)}
              placeholder={bn ? 'ঝুঁকির শিরোনাম...' : 'Risk title...'}
              className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
            <input
              type="text"
              required
              minLength={10}
              value={riskDesc}
              onChange={(e) => setRiskDesc(e.target.value)}
              placeholder={bn ? 'বিস্তারিত বিবরণ ও প্রভাব...' : 'Risk description & impact...'}
              className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
            <select
              value={riskClass}
              onChange={(e) => setRiskClass(e.target.value)}
              className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="L2_INTERNAL">L2 Internal</option>
              <option value="L3_CONFIDENTIAL">L3 Confidential</option>
              <option value="L4_RESTRICTED">L4 Restricted</option>
              <option value="L5_HIGHLY_RESTRICTED">L5 Highly Restricted</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{bn ? 'ঝুঁকি নিবন্ধন করুন' : 'Register Risk'}</span>
            </button>
          </form>

          {risks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--text-muted)]">
              {bn
                ? 'এই সংস্থার জন্য এখনও কোনো ঝুঁকি নিবন্ধিত হয়নি।'
                : 'No agency cybersecurity risks registered yet. Use the form above to log one.'}
            </div>
          ) : (
            <div className="space-y-2">
              {risks.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3.5 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">{r.id}</span>
                      <span className="font-semibold text-[var(--text-primary)]">{r.title}</span>
                      <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400">
                        {r.classification}
                      </span>
                    </div>
                    <p className="text-[var(--text-secondary)]">{r.description}</p>
                    <div className="font-mono text-[11px] text-[var(--text-muted)]">
                      Inherent: {r.inherentScore}/25 · Residual: {r.residualScore}/25 · Status: {r.status}
                    </div>
                  </div>
                  {r.status !== 'ACCEPTED' && (
                    <button
                      type="button"
                      onClick={() => handleAcceptRisk(r.id)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>{bn ? 'MFA ঝুঁকি অনুমোদন' : 'Accept Risk (MFA)'}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'devices' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--text-secondary)]">
              {bn
                ? 'অনুমোদিত Web, PWA, Desktop (Windows/macOS/Linux) এবং Mobile (Android/iOS) সেশন ডিভাইস।'
                : 'Approved Web, PWA, Desktop (Windows/macOS/Linux), and Mobile (Android/iOS) PKCE client registrations.'}
            </p>
            <button
              type="button"
              onClick={() => void handleRegisterCurrentDevice()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Laptop className="h-3.5 w-3.5" />
              <span>{bn ? 'বর্তমান ডিভাইস নিবন্ধন করুন' : 'Register This Device'}</span>
            </button>
          </div>

          {devices.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--text-muted)]">
              {bn
                ? 'কোনো নিবন্ধিত ডিভাইস পাওয়া যায়নি।'
                : 'No cross-platform devices registered for this tenant yet.'}
            </div>
          ) : (
            <div className="space-y-2">
              {devices.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    {d.platform === 'ANDROID' || d.platform === 'IOS' || d.platform === 'TABLET' ? (
                      <Smartphone className="h-4 w-4 text-blue-500 shrink-0" />
                    ) : (
                      <Laptop className="h-4 w-4 text-emerald-500 shrink-0" />
                    )}
                    <div>
                      <div className="font-semibold text-[var(--text-primary)]">{d.deviceName}</div>
                      <div className="font-mono text-[11px] text-[var(--text-muted)]">
                        {d.platform} · Client: {d.oidcClientId} · v{d.appVersion} · {d.trustStatus}
                      </div>
                    </div>
                  </div>
                  {d.trustStatus === 'ACTIVE' && (
                    <button
                      type="button"
                      onClick={() => void handleRevokeDevice(d.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-500/20 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{bn ? 'বাতিল করুন' : 'Revoke'}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ReauthenticationDialog
        open={reauth.open}
        actionLabel={reauth.label}
        actionScope={reauth.scope}
        operatorEmail={operatorEmail}
        bn={bn}
        onClose={() => setReauth((prev) => ({ ...prev, open: false }))}
        onVerified={(assertion) => reauth.onVerified(assertion)}
      />
    </section>
  );
};
