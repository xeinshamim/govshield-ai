import React from 'react';
import { FileCheck2 } from 'lucide-react';
import {
  MitreCoverageResponse,
  SocAuditTrailResponse,
} from '../../lib/siemStore';
import { SiemSeverity } from '../../shared/siemSchema';

export interface SocMitreAuditTabProps {
  bn: boolean;
  severityBadge: Record<SiemSeverity, string>;
  mitreCoverage: MitreCoverageResponse | null;
  auditTrail: SocAuditTrailResponse | null;
}

export const SocMitreAuditTab: React.FC<SocMitreAuditTabProps> = ({
  bn,
  severityBadge,
  mitreCoverage,
  auditTrail,
}) => (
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
          <div className="flex items-center gap-2 text-xs font-mono">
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
                  className={`rounded border px-1.5 py-0.5 text-xs font-mono font-semibold ${
                    tech.coverageStatus === 'DETECTED'
                      ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]'
                      : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                  }`}
                >
                  {tech.coverageStatus}
                </span>
              </div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">{tech.tactic}</div>
              <div className="text-xs text-[var(--text-secondary)] line-clamp-2">
                {tech.ruleTitles.join(' · ') || 'Observed in telemetry'}
              </div>
              <div className="flex items-center justify-between text-xs font-mono pt-1 border-t border-[var(--border-subtle)] text-[var(--text-secondary)]">
                <span>Active Alerts: <strong className="text-[var(--status-danger)]">{tech.activeAlertCount}</strong></span>
                <span>Events: <strong className="text-[var(--accent-primary)]">{tech.matchedEventCount}</strong></span>
                <span className={`rounded border px-1 ${severityBadge[tech.maxSeverity]}`}>{tech.maxSeverity}</span>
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
            className={`rounded border px-2.5 py-1 text-xs font-mono font-semibold ${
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
            <thead className="border-b border-[var(--border-subtle)] text-xs font-mono uppercase text-[var(--text-secondary)]">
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
                    <div className="text-xs text-[var(--text-muted)]">{entry.targetType}:{entry.targetId}</div>
                  </td>
                  <td className="py-2 pr-3 font-mono text-xs text-[var(--text-secondary)]">
                    <div>{entry.actorUid}</div>
                    <div className="text-xs text-[var(--text-muted)]">{entry.actorRole}</div>
                  </td>
                  <td className="py-2 pr-3 text-[var(--text-primary)] max-w-md">{entry.summary}</td>
                  <td className="py-2 font-mono text-xs text-[var(--text-secondary)] whitespace-nowrap">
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
);
