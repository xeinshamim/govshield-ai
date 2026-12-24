import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, GitCompare, Layers, RefreshCw } from 'lucide-react';
import { fetchSocSiemCoverage, SocSiemCoverageResponse } from '../../lib/transpilationClient';
import { LoadingSkeleton, StatusBadge } from '../ui/PlatformPrimitives';

interface SocHybridSiemCoveragePanelProps {
  tenantId: string;
  bn: boolean;
}

export const SocHybridSiemCoveragePanel: React.FC<SocHybridSiemCoveragePanelProps> = ({
  tenantId,
  bn,
}) => {
  const [coverage, setCoverage] = useState<SocSiemCoverageResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCoverage = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchSocSiemCoverage(tenantId);
      setCoverage(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load hybrid SIEM detection coverage.');
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    void loadCoverage();
  }, [loadCoverage]);

  if (loading && !coverage) {
    return <LoadingSkeleton rows={4} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent-primary)]">
            <Layers className="h-4 w-4" />
            <span>{bn ? 'রিড-অনলি হাইব্রিড SIEM কভারেজ ভিউ' : 'READ-ONLY HYBRID SIEM DETECTION COVERAGE'}</span>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {bn
              ? 'সক্রিয় সিগমা রুলগুলোর Splunk SPL, Sentinel KQL, Elastic ES|QL/Lucene/EQL, QRadar AQL এবং Google SecOps YARA-L ডিপ্লয়মেন্ট ও ভার্সন ড্রিফট অবস্থা।'
              : 'Live operational visibility of deployed multi-SIEM queries, parent Sigma SHA-256 provenance, flagged semantic gaps, and upstream rule version drift.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadCoverage()}
          disabled={loading}
          className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)]">
          {errorMsg}
        </div>
      )}

      {coverage && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] p-3">
              <div className="text-[11px] font-mono text-[var(--text-muted)]">
                {bn ? 'ট্র্যাককৃত সিগমা রুল' : 'SIGMA RULES TRACKED'}
              </div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">{coverage.totalRules}</div>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] p-3">
              <div className="text-[11px] font-mono text-[var(--text-muted)]">
                {bn ? 'ডিপ্লয়কৃত টার্গেট কোয়েরি' : 'DEPLOYED TARGET QUERIES'}
              </div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[var(--status-success)]">{coverage.deployedArtifactsCount}</div>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] p-3">
              <div className="text-[11px] font-mono text-[var(--text-muted)]">
                {bn ? 'ভার্সন ড্রিফট অ্যালার্ট' : 'VERSION DRIFT ALERTS'}
              </div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[var(--status-danger)]">{coverage.driftedArtifactsCount}</div>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] p-3">
              <div className="text-[11px] font-mono text-[var(--text-muted)]">
                {bn ? 'সিম্যান্টিক পার্থক্য' : 'EXPLICIT SEMANTIC GAPS'}
              </div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[var(--status-warning)]">{coverage.artifactsWithSemanticGapsCount}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {coverage.targetCoverageSummary.map((item) => (
              <div key={item.targetKey} className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[var(--accent-primary)]">{item.queryLanguage}</span>
                  <StatusBadge label={item.priorityTier} tone={item.priorityTier === 'P1' ? 'info' : 'neutral'} />
                </div>
                <div className="text-xs font-medium text-[var(--text-primary)]">{item.siemVendor}</div>
                <div className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
                  {bn ? 'ডিপ্লয়:' : 'Deployed:'} {item.deployedCount}/{item.totalArtifacts}
                  {item.driftedCount > 0 ? ` · ${bn ? 'ড্রিফট:' : 'Drift:'} ${item.driftedCount}` : ''}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
            <div className="border-b border-[var(--border-subtle)] px-4 py-3 text-sm font-semibold text-[var(--text-primary)]">
              {bn
                ? 'রুল-টু-SIEM ট্রান্সপিলেশন প্রভেন্যান্স ম্যাট্রিক্স (Read-Only)'
                : 'Rule-to-SIEM Transpilation Provenance Matrix (Read-Only)'}
            </div>
            {coverage.coverageRows.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                {bn
                  ? 'এই টেন্যান্টে এখনো কোনো সিগমা রুল বা মাল্টি-SIEM ট্রান্সপিলেশন আর্টিফ্যাক্ট নেই।'
                  : 'No Sigma rules or multi-SIEM transpilation artifacts present for this tenant yet.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--surface-secondary)] font-mono text-[10px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th scope="col" className="px-3 py-2">Sigma Rule</th>
                      <th scope="col" className="px-3 py-2">Splunk SPL</th>
                      <th scope="col" className="px-3 py-2">Sentinel KQL</th>
                      <th scope="col" className="px-3 py-2">Elastic (ES|QL/Lucene/EQL)</th>
                      <th scope="col" className="px-3 py-2">QRadar AQL</th>
                      <th scope="col" className="px-3 py-2">SecOps YARA-L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {coverage.coverageRows.map((row) => {
                      const renderCell = (key: keyof typeof row.targets) => {
                        const cell = row.targets[key];
                        if (!cell) return <span className="text-[var(--text-muted)]">—</span>;
                        if (cell.versionDriftDetected) {
                          return (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--status-danger)]">
                              <GitCompare className="h-3 w-3" /> DRIFT
                            </span>
                          );
                        }
                        return (
                          <div className="space-y-0.5">
                            <StatusBadge
                              label={cell.deploymentStatus === 'DEPLOYED' ? 'DEPLOYED' : cell.approvalStatus}
                              tone={cell.deploymentStatus === 'DEPLOYED' ? 'nominal' : 'info'}
                            />
                            {cell.semanticGapCount > 0 && (
                              <div className="flex items-center gap-1 text-[10px] font-mono text-[var(--status-warning)]">
                                <AlertTriangle className="h-2.5 w-2.5" /> {cell.semanticGapCount} gap(s)
                              </div>
                            )}
                          </div>
                        );
                      };
                      const elasticCell =
                        row.targets.elastic_esql || row.targets.elastic_lucene || row.targets.elastic_eql;
                      return (
                        <tr key={row.ruleId}>
                          <td className="px-3 py-2.5">
                            <div className="font-mono text-xs font-semibold text-[var(--accent-primary)]">
                              {row.ruleCode} v{row.version}
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)]">{row.titleEn}</div>
                          </td>
                          <td className="px-3 py-2.5">{renderCell('splunk_spl')}</td>
                          <td className="px-3 py-2.5">{renderCell('kusto_kql')}</td>
                          <td className="px-3 py-2.5">
                            {elasticCell ? (
                              elasticCell.versionDriftDetected ? (
                                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--status-danger)]">
                                  <GitCompare className="h-3 w-3" /> DRIFT
                                </span>
                              ) : (
                                <StatusBadge
                                  label={elasticCell.deploymentStatus === 'DEPLOYED' ? 'DEPLOYED' : elasticCell.approvalStatus}
                                  tone={elasticCell.deploymentStatus === 'DEPLOYED' ? 'nominal' : 'info'}
                                />
                              )
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">{renderCell('qradar_aql')}</td>
                          <td className="px-3 py-2.5">{renderCell('secops_yaral')}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
