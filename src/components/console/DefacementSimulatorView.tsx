import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { appendAuditEvent } from '../../lib/foundationStore';
import { DigitalAssetRecord, listDigitalAssets } from '../../lib/registryStore';
import {
  ingestTelemetryBatch,
  listTelemetryConnectors,
  registerTelemetryConnector,
} from '../../lib/siemStore';
import {
  inspectTargetSurfaceLive,
  LiveConsoleModuleProps,
  SurfaceInspectionResult,
} from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import { EmptyState, ErrorState, StatusBadge } from '../ui/PlatformPrimitives';

interface PinnedBaseline {
  hostname: string;
  sha256: string;
  pinnedAt: string;
  statusCode: number | null;
}

function extractHostname(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .split('/')[0]
    .split(':')[0]
    .toLowerCase();
}

export const DefacementSimulatorView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [assets, setAssets] = useState<DigitalAssetRecord[]>([]);
  const [targetUrl, setTargetUrl] = useState('');
  const [externalTargetAuthorized, setExternalTargetAuthorized] = useState(false);
  const [baselines, setBaselines] = useState<Record<string, PinnedBaseline>>({});
  const [latestCheck, setLatestCheck] = useState<SurfaceInspectionResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!tenantId) return;
    void listDigitalAssets(tenantId)
      .then((list) => {
        setAssets(list);
        const preferred =
          list.find((a) => a.verificationStatus === 'VERIFIED' && a.canonicalIdentifier.includes('.')) ||
          list.find((a) => a.canonicalIdentifier.includes('.'));
        if (preferred) {
          setTargetUrl(`https://${preferred.canonicalIdentifier.replace(/^https?:\/\//, '')}`);
        } else {
          setTargetUrl('');
        }
      })
      .catch(() => {});
  }, [tenantId]);

  const cleanHost = extractHostname(targetUrl);
  const matchedAsset = assets.find((a) => extractHostname(a.canonicalIdentifier) === cleanHost);
  const isVerifiedTenantAsset = matchedAsset?.verificationStatus === 'VERIFIED';
  const isUnregisteredTarget = Boolean(cleanHost) && !matchedAsset;

  const handleRunIntegrityProbe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cleanHost) {
      setErrorMsg(
        bn
          ? 'যাচাই করার জন্য একটি নিবন্ধিত টেন্যান্ট পোর্টাল নির্বাচন করুন।'
          : 'Select a registered tenant portal from the Asset Registry before running an integrity check.',
      );
      return;
    }
    if (isUnregisteredTarget && !externalTargetAuthorized) {
      setErrorMsg(
        bn
          ? 'অনিবন্ধিত বাহ্যিক ডোমেইন যাচাই ব্লক করা হয়েছে। নিবন্ধিত টেন্যান্ট অ্যাসেট নির্বাচন করুন অথবা লিখিত অনুমোদন নিশ্চিত করুন।'
          : 'Unregistered third-party host blocked: select a registered tenant asset or confirm written passive authorization.',
      );
      return;
    }

    setChecking(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const existingBaseline = baselines[cleanHost];
      const result = await inspectTargetSurfaceLive({
        target: targetUrl.trim(),
        checkType: 'WEB_INTEGRITY',
        expectedSha256: existingBaseline?.sha256,
      });
      setLatestCheck(result);

      if (tenantId && result.http?.bodySha256) {
        const drifted = existingBaseline && existingBaseline.sha256 !== result.http.bodySha256;
        await appendAuditEvent({
          tenantId,
          actorRole,
          action: drifted ? 'fim.web_defacement_drift_detected' : 'fim.web_integrity_verified',
          targetType: 'web_portal',
          targetId: result.hostname,
          decision: drifted ? 'DENY' : 'ALLOW',
          summary: `HTTP SHA-256 integrity probe on ${result.hostname} (registered=${Boolean(matchedAsset)}): status=${result.http.statusCode}, digest=${result.http.bodySha256.slice(0, 16)}, drift=${Boolean(drifted)}`,
          correlationId: result.correlationId,
        });

        // UI-SEC-04: Never auto-trigger SIEM alerts or auto-register connectors for unregistered third-party domains.
        if (drifted && matchedAsset) {
          const conns = await listTelemetryConnectors(tenantId);
          let activeConn = conns.find((c) => c.status === 'ACTIVE');
          if (!activeConn) {
            const newId = await registerTelemetryConnector({
              tenantId,
              name: 'FIM Web Integrity Watcher',
              connectorType: 'web_application',
              authMode: 'SIGNED_BEARER',
              retryPolicy: 'EXPONENTIAL_BACKOFF',
              rateLimitPerMin: 60,
              otPassiveEnforced: false,
              provenance: 'REAL',
              actorRole,
            });
            const refreshed = await listTelemetryConnectors(tenantId);
            activeConn = refreshed.find((c) => c.id === newId);
          }
          if (activeConn) {
            await ingestTelemetryBatch({
              tenantId,
              connector: activeConn,
              provenance: 'REAL',
              actorRole,
              rawEvents: [
                {
                  sourceHost: result.hostname,
                  sourceIp: result.dns.ipv4[0] || '0.0.0.0',
                  targetAsset: result.hostname,
                  actorLabel: 'fim-web-monitor',
                  action: 'webroot_index_hash_mismatch',
                  outcome: 'FAILURE',
                  category: 'FILE_INTEGRITY',
                  severity: 'CRITICAL',
                  summary: `Web integrity SHA-256 drift detected on authorized tenant asset ${result.hostname} (expected ${existingBaseline.sha256.slice(0, 12)}, got ${result.http.bodySha256.slice(0, 12)})`,
                  mitreTechniques: ['T1491.002'],
                  occurredAtMs: Date.now(),
                },
              ],
            });
          }
        } else if (drifted && !matchedAsset) {
          setActionMsg(
            'Hash drift observed during passive check. Automated SIEM alert escalation was suppressed because this domain is not a registered tenant asset.',
          );
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Web integrity check failed.');
    } finally {
      setChecking(false);
    }
  };

  const handlePinBaseline = () => {
    if (!latestCheck?.http?.bodySha256) return;
    if (!matchedAsset) {
      setErrorMsg(
        bn
          ? 'শুধুমাত্র নিবন্ধিত টেন্যান্ট অ্যাসেটের জন্য SHA-256 বেজলাইন পিন করা যাবে।'
          : 'Baselines can only be pinned for assets registered in the tenant National Asset Registry.',
      );
      return;
    }
    setBaselines((prev) => ({
      ...prev,
      [latestCheck.hostname]: {
        hostname: latestCheck.hostname,
        sha256: latestCheck.http!.bodySha256!,
        pinnedAt: latestCheck.checkedAt,
        statusCode: latestCheck.http!.statusCode,
      },
    }));
    setActionMsg(
      `Pinned SHA-256 baseline (${latestCheck.http.bodySha256.slice(0, 16)}...) for authorized asset ${latestCheck.hostname}. Future probes will verify exact hash match.`,
    );
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for Web Integrity & Defacement Sentinel (FIM)"
        titleBn="ওয়েব ইন্টিগ্রিটি ও ডিফেসমেন্ট সেন্টিনেলের জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Eye className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {bn ? 'ওয়েব ইন্টিগ্রিটি ও ডিফেসমেন্ট সেন্টিনেল (FIM · SHA-256)' : 'Web Integrity & Defacement Sentinel (FIM · SHA-256)'}
            </h2>
            <StatusBadge label="ASSET-BOUND PASSIVE FIM" tone="info" />
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'নিবন্ধিত সরকারি ও প্রাতিষ্ঠানিক ওয়েব পোর্টালের SSRF-সুরক্ষিত HTTPS বডি SHA-256 হ্যাশ যাচাই, বেজলাইন পিন এবং WORM অডিট লগিং।'
              : 'SSRF-guarded passive HTTPS SHA-256 integrity monitoring scoped to registered tenant assets, with baseline pinning and automated SIEM alerts restricted exclusively to authorized tenant portals.'}
          </p>
        </div>
      </div>

      {errorMsg && (
        <ErrorState
          title={bn ? 'ওয়েব ইন্টিগ্রিটি ত্রুটি' : 'Web Integrity Probe Error'}
          message={errorMsg}
        />
      )}
      {actionMsg && (
        <div
          role="status"
          className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success)] font-medium"
        >
          {actionMsg}
        </div>
      )}

      <form
        onSubmit={(e) => void handleRunIntegrityProbe(e)}
        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            aria-label={bn ? 'টার্গেট HTTPS URL' : 'Target HTTPS URL'}
            type="text"
            value={targetUrl}
            onChange={(e) => {
              setTargetUrl(e.target.value);
              setExternalTargetAuthorized(false);
            }}
            placeholder={bn ? 'নিবন্ধিত পোর্টাল নির্বাচন করুন (https://portal.gov.bd)' : 'Select a registered portal (e.g. https://portal.gov.bd)'}
            className="flex-1 min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          {assets.length > 0 && (
            <select
              aria-label={bn ? 'নিবন্ধিত পোর্টাল নির্বাচন' : 'Select registered portal'}
              onChange={(e) => {
                if (e.target.value) {
                  setTargetUrl(`https://${e.target.value.replace(/^https?:\/\//, '')}`);
                  setExternalTargetAuthorized(false);
                }
              }}
              value={matchedAsset ? matchedAsset.canonicalIdentifier : ''}
              className="min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              <option value="">{bn ? 'নিবন্ধিত পোর্টাল নির্বাচন...' : 'Select Registered Portal...'}</option>
              {assets.map((a) => (
                <option key={a.id} value={a.canonicalIdentifier}>
                  {a.canonicalIdentifier} ({a.verificationStatus})
                </option>
              ))}
            </select>
          )}
          <button
            type="submit"
            disabled={checking || !cleanHost || (isUnregisteredTarget && !externalTargetAuthorized)}
            className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{checking ? 'Checking HTTPS SHA-256...' : bn ? 'প্যাসিভ ইন্টিগ্রিটি যাচাই' : 'Verify Passive Integrity'}</span>
          </button>
        </div>

        {matchedAsset && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            <StatusBadge
              label={isVerifiedTenantAsset ? 'VERIFIED TENANT ASSET' : `REGISTERED (${matchedAsset.verificationStatus})`}
              tone={isVerifiedTenantAsset ? 'nominal' : 'info'}
            />
            <span>
              {matchedAsset.organizationName} · Criticality: <strong className="font-mono">{matchedAsset.criticality}</strong>
            </span>
          </div>
        )}

        {isUnregisteredTarget && (
          <div className="rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs space-y-2">
            <div className="flex items-start gap-2 text-[var(--status-warning)] font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {bn
                  ? `"${cleanHost}" নিবন্ধিত টেন্যান্ট অ্যাসেট নয়। অনিবন্ধিত ডোমেইনের জন্য স্বয়ংক্রিয় SIEM অ্যালার্ট ও বেজলাইন পিনিং বন্ধ থাকবে।`
                  : `"${cleanHost}" is not registered in this tenant's Asset Registry. Baseline pinning and automated SIEM alerting are disabled for unregistered third-party domains.`}
              </span>
            </div>
            <label className="flex items-start gap-2 text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={externalTargetAuthorized}
                onChange={(e) => setExternalTargetAuthorized(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--accent-primary)]"
              />
              <span>
                {bn
                  ? 'আমি নিশ্চিত করছি যে এই বাহ্যিক পোর্টালে শুধুমাত্র প্যাসিভ SHA-256 পরিদর্শনের লিখিত অনুমোদন আছে।'
                  : 'I confirm explicit written authorization to execute a single passive, read-only HTTPS hash check on this unlisted domain.'}
              </span>
            </label>
          </div>
        )}

        {latestCheck && latestCheck.http && (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
              <div className="font-mono font-bold text-[var(--accent-primary)]">
                {latestCheck.httpsUrl} · HTTP {latestCheck.http.statusCode ?? 'ERR'} ({latestCheck.http.latencyMs}ms)
              </div>
              {latestCheck.http.baselineMatched === true && (
                <span className="inline-flex items-center gap-1 text-[var(--status-success)] font-semibold">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> SHA-256 BASELINE MATCHED
                </span>
              )}
              {latestCheck.http.baselineMatched === false && (
                <span className="inline-flex items-center gap-1 text-[var(--status-danger)] font-semibold">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" /> HASH DRIFT DETECTED
                </span>
              )}
              {latestCheck.http.baselineMatched === null && latestCheck.http.bodySha256 && matchedAsset && (
                <button
                  type="button"
                  onClick={handlePinBaseline}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-primary-fg)] cursor-pointer transition-colors"
                >
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>Pin Current SHA-256 Baseline</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-[11px]">
              <div>
                <span className="text-[var(--text-muted)] block">Computed Body SHA-256:</span>
                <span className="text-[var(--status-success)] break-all">{latestCheck.http.bodySha256 || 'N/A'}</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block">TLS Cert Fingerprint SHA-256:</span>
                <span className="text-[var(--accent-primary)] break-all">{latestCheck.tls.fingerprint256 || 'N/A'}</span>
              </div>
            </div>
            {latestCheck.http.titleSnippet && (
              <div className="text-[var(--text-secondary)]">
                Observed HTML Title: <span className="italic text-[var(--text-primary)]">{latestCheck.http.titleSnippet}</span> ({latestCheck.http.bodyBytes.toLocaleString()} bytes inspected)
              </div>
            )}
          </div>
        )}
      </form>

      {/* Pinned Baselines */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          <ShieldCheck className="w-4 h-4 text-[var(--status-success)]" aria-hidden="true" />
          <span>{bn ? 'পিনকৃত SHA-256 বেজলাইন তালিকা' : 'Active Pinned Web Integrity Baselines'}</span>
        </div>
        {Object.keys(baselines).length === 0 ? (
          <EmptyState
            title={bn ? 'কোনো বেজলাইন পিন করা হয়নি' : 'No Pinned Baselines Yet'}
            description={
              bn
                ? 'একটি নিবন্ধিত পোর্টাল যাচাই করুন এবং "Pin Current SHA-256 Baseline" বোতামে ক্লিক করুন।'
                : 'Verify a registered tenant portal above and click "Pin Current SHA-256 Baseline".'
            }
          />
        ) : (
          <div className="space-y-2">
            {Object.values(baselines).map((b) => (
              <div
                key={b.hostname}
                className="p-3 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
              >
                <span className="text-[var(--accent-primary)] font-bold">{b.hostname}</span>
                <span className="text-[var(--status-success)]">{b.sha256.slice(0, 32)}...</span>
                <span className="text-[var(--text-muted)]">HTTP {b.statusCode} · {b.pinnedAt}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
