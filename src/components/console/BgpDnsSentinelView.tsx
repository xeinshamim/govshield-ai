import React, { useState } from 'react';
import {
  CheckCircle2,
  Globe,
  RefreshCw,
  Server,
  ShieldAlert,
} from 'lucide-react';
import { appendAuditEvent } from '../../lib/foundationStore';
import {
  AsnInspectionResult,
  inspectAsnLive,
  inspectTargetSurfaceLive,
  LiveConsoleModuleProps,
  SurfaceInspectionResult,
} from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';

export const BgpDnsSentinelView: React.FC<LiveConsoleModuleProps> = ({
  tenantId,
  actorRole,
  bn,
  onNavigateTab,
}) => {
  const [domainInput, setDomainInput] = useState('bb.org.bd');
  const [asnInput, setAsnInput] = useState('AS23956');
  const [dnsLoading, setDnsLoading] = useState(false);
  const [asnLoading, setAsnLoading] = useState(false);
  const [dnsResult, setDnsResult] = useState<SurfaceInspectionResult | null>(null);
  const [asnResult, setAsnResult] = useState<AsnInspectionResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleInspectDns = async (e: React.FormEvent) => {
    e.preventDefault();
    setDnsLoading(true);
    setErrorMsg(null);
    try {
      const res = await inspectTargetSurfaceLive({
        target: domainInput,
        checkType: 'DNS_BGP',
      });
      setDnsResult(res);
      if (tenantId) {
        await appendAuditEvent({
          tenantId,
          actorRole,
          action: 'network.dns_sentinel_checked',
          targetType: 'dns_zone',
          targetId: res.hostname,
          decision: 'ALLOW',
          summary: `Live DNS audit on ${res.hostname}: A=[${res.dns.ipv4.join(',')}], NS=[${res.dns.nameservers.join(',')}], EmailAuth=${res.dns.emailAuthPosture}`,
          correlationId: res.correlationId,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'DNS lookup failed.');
    } finally {
      setDnsLoading(false);
    }
  };

  const handleInspectAsn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAsnLoading(true);
    setErrorMsg(null);
    try {
      const res = await inspectAsnLive(asnInput);
      setAsnResult(res);
      if (tenantId) {
        await appendAuditEvent({
          tenantId,
          actorRole,
          action: 'network.bgp_asn_checked',
          targetType: 'bgp_asn',
          targetId: res.asn,
          decision: 'ALLOW',
          summary: `RIPEstat BGP lookup ${res.asn} (${res.holder}): announced=${res.announced}, IPv4=${res.ipv4PrefixCount}, IPv6=${res.ipv6PrefixCount}`,
          correlationId: res.correlationId,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'RIPEstat ASN lookup failed.');
    } finally {
      setAsnLoading(false);
    }
  };

  if (!tenantId) {
    return (
      <LiveTenantEmptyState
        bn={bn}
        onOpenFoundation={() => onNavigateTab('foundation')}
        titleEn="Select a Tenant for BGP & DNS Sentinel"
        titleBn="BGP ও DNS সেন্টিনেলের জন্য টেন্যান্ট নির্বাচন করুন"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-4 sm:p-5 space-y-1">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-cyan-400" />
          <h2 className="text-base font-bold text-slate-100">
            {bn ? 'লাইভ BGP রাউটিং ও DNS/SPF/DMARC সেন্টিনেল' : 'Live BGP Routing & DNS/Email Authentication Sentinel'}
          </h2>
        </div>
        <p className="text-xs text-slate-400">
          {bn
            ? 'আসল DNS (A/AAAA/NS/MX/SPF/DMARC) রেজোলিউশন এবং RIPEstat পাবলিক রাউটিং রেজিস্ট্রি থেকে ASN ও প্রিফিক্স যাচাই।'
            : 'Real authoritative DNS inspection (A, AAAA, NS, MX, SPF, DMARC) and live RIPEstat BGP routing prefix verification.'}
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">{errorMsg}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live DNS Inspector */}
        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
          <form onSubmit={(e) => void handleInspectDns(e)} className="flex gap-2">
            <input
              type="text"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="e.g. bb.org.bd or google.com"
              className="flex-1 rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-xs font-mono text-slate-100"
            />
            <button
              type="submit"
              disabled={dnsLoading}
              className="inline-flex items-center gap-1.5 rounded bg-cyan-500 hover:bg-cyan-400 px-3.5 py-2 text-xs font-bold text-slate-950 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${dnsLoading ? 'animate-spin' : ''}`} />
              <span>{bn ? 'DNS যাচাই' : 'Query DNS'}</span>
            </button>
          </form>

          {dnsResult ? (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="font-mono font-bold text-cyan-300">{dnsResult.hostname}</span>
                <span
                  className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                    dnsResult.dns.emailAuthPosture === 'SPF+DMARC_PRESENT'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {dnsResult.dns.emailAuthPosture}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 font-mono text-[11px]">
                <div className="p-2.5 rounded bg-[#0A0F1E] border border-slate-800">
                  <span className="text-slate-500 block">A (IPv4):</span>
                  <span className="text-slate-200">{dnsResult.dns.ipv4.join(', ') || 'None'}</span>
                </div>
                <div className="p-2.5 rounded bg-[#0A0F1E] border border-slate-800">
                  <span className="text-slate-500 block">Authoritative NS:</span>
                  <span className="text-cyan-300">{dnsResult.dns.nameservers.join(', ') || 'None'}</span>
                </div>
                <div className="p-2.5 rounded bg-[#0A0F1E] border border-slate-800">
                  <span className="text-slate-500 block">SPF / DMARC:</span>
                  <div className="text-emerald-300 break-all">{dnsResult.dns.spfRecord || 'No SPF TXT'}</div>
                  <div className="text-amber-300 break-all mt-1">{dnsResult.dns.dmarcRecord || 'No _dmarc TXT'}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded">
              Query any public domain to inspect authoritative NS, IPv4/IPv6 A records, MX, SPF, and DMARC.
            </div>
          )}
        </div>

        {/* Live RIPEstat ASN / BGP Inspector */}
        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
          <form onSubmit={(e) => void handleInspectAsn(e)} className="flex gap-2">
            <input
              type="text"
              value={asnInput}
              onChange={(e) => setAsnInput(e.target.value.toUpperCase())}
              placeholder="e.g. AS23956 or AS58717"
              className="flex-1 rounded border border-slate-700 bg-[#0A0F1E] px-3 py-2 text-xs font-mono text-slate-100"
            />
            <button
              type="submit"
              disabled={asnLoading}
              className="inline-flex items-center gap-1.5 rounded bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
            >
              <Server className="w-3.5 h-3.5" />
              <span>{bn ? 'RIPEstat BGP' : 'Inspect ASN'}</span>
            </button>
          </form>

          {asnResult ? (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="font-mono font-bold text-indigo-300">{asnResult.asn} · {asnResult.holder}</span>
                {asnResult.announced ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-mono text-[11px]">
                    <CheckCircle2 className="w-3.5 h-3.5" /> ANNOUNCED
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-400 font-mono text-[11px]">
                    <ShieldAlert className="w-3.5 h-3.5" /> NOT ANNOUNCED
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="p-2.5 rounded bg-[#0A0F1E] border border-slate-800">
                  <span className="text-slate-500 block">Announced IPv4 Prefixes</span>
                  <span className="text-lg font-bold text-cyan-300">{asnResult.ipv4PrefixCount}</span>
                </div>
                <div className="p-2.5 rounded bg-[#0A0F1E] border border-slate-800">
                  <span className="text-slate-500 block">Announced IPv6 Prefixes</span>
                  <span className="text-lg font-bold text-emerald-300">{asnResult.ipv6PrefixCount}</span>
                </div>
              </div>
              <div className="p-2.5 rounded bg-[#0A0F1E] border border-slate-800 max-h-40 overflow-y-auto">
                <div className="text-[10px] text-slate-500 uppercase mb-1">Sample Announced Prefixes ({asnResult.source})</div>
                <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                  {asnResult.samplePrefixes.map((px) => (
                    <span key={px} className="px-2 py-0.5 rounded bg-slate-800 text-slate-200">
                      {px}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded">
              Query any valid ASN (e.g., AS58717 BTCL, AS23956, AS174) directly against RIPEstat public BGP telemetry.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
