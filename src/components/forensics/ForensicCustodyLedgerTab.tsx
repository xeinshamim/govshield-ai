import React from 'react';
import {
  CheckCircle2,
  Link2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  CustodyEventRecord,
  EvidenceManifestRecord,
  VerifyCustodyApiResponse,
} from '../../lib/forensicStore';
import {
  CUSTODY_ACTION_VALUES,
  CustodyActionType,
} from '../../shared/forensicSchema';

interface ForensicCustodyLedgerTabProps {
  bn: boolean;
  busy: boolean;
  evidenceManifests: EvidenceManifestRecord[];
  custodyEvents: CustodyEventRecord[];
  lastCustodyVerify: VerifyCustodyApiResponse | null;
  handleVerifyCustody: () => Promise<void>;
  custodyEvidenceId: string;
  setCustodyEvidenceId: (val: string) => void;
  custodyAction: CustodyActionType;
  setCustodyAction: (val: CustodyActionType) => void;
  custodyLocation: string;
  setCustodyLocation: (val: string) => void;
  custodyFrom: string;
  setCustodyFrom: (val: string) => void;
  custodyTo: string;
  setCustodyTo: (val: string) => void;
  custodyNotes: string;
  setCustodyNotes: (val: string) => void;
  handleAppendCustody: (e: React.FormEvent) => Promise<void>;
}

export const ForensicCustodyLedgerTab: React.FC<ForensicCustodyLedgerTabProps> = ({
  bn,
  busy,
  evidenceManifests,
  custodyEvents,
  lastCustodyVerify,
  handleVerifyCustody,
  custodyEvidenceId,
  setCustodyEvidenceId,
  custodyAction,
  setCustodyAction,
  custodyLocation,
  setCustodyLocation,
  custodyFrom,
  setCustodyFrom,
  custodyTo,
  setCustodyTo,
  custodyNotes,
  setCustodyNotes,
  handleAppendCustody,
}) => {
  return (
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
          <div className="font-mono text-xs break-all">
            custodyRootSha256: {lastCustodyVerify.custodyRootSha256}
          </div>
          {lastCustodyVerify.brokenSequences.length > 0 && (
            <ul className="list-disc pl-5 font-mono text-xs text-[var(--status-danger)]">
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
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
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
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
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
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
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
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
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
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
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
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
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
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] font-mono text-xs text-[var(--text-muted)]">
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
                    <span className="rounded border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-2 py-0.5 font-mono text-xs text-[var(--status-info)]">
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
                    <div className="text-xs font-mono text-[var(--text-muted)]">
                      Role: {ev.actorRole}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-[var(--text-secondary)] max-w-xs">
                    <div>{ev.notes}</div>
                    <div className="text-xs font-mono text-[var(--text-muted)]">
                      {ev.locationRef}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-xs text-[var(--text-muted)]">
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
  );
};
