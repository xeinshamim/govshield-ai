import React, { useState } from 'react';
import { Globe, RefreshCw, Server } from 'lucide-react';
import { appendAuditEvent } from '../../lib/foundationStore';
import {
  AsnInspectionResult,
  inspectAsnLive,
  inspectTargetSurfaceLive,
  LiveConsoleModuleProps,
  SurfaceInspectionResult,
} from '../../lib/liveOpsClient';
import { LiveTenantEmptyState } from './LiveTenantEmptyState';
import {
  EmptyState,
  ErrorState,
  MetricTile,
  StatusBadge,
  WorkflowGuidanceBanner,
} from '../ui/PlatformPrimitives';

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
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-5 space-y-1">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            {bn ? 'লাইভ BGP রাউটিং ও DNS/SPF/DMARC সেন্টিনেল' : 'Live BGP Routing & DNS/Email Authentication Sentinel'}
          </h2>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          {bn
            ? 'আসল DNS (A/AAAA/NS/MX/SPF/DMARC) রেজোলিউশন এবং RIPEstat পাবলিক রাউটিং রেজিস্ট্রি থেকে ASN ও প্রিফিক্স যাচাই।'
            : 'Real authoritative DNS inspection (A, AAAA, NS, MX, SPF, DMARC) and live RIPEstat BGP routing prefix verification.'}
        </p>
      </div>

      <WorkflowGuidanceBanner
        title={bn ? 'রাউটিং ও ডোমেইন প্রমাণীকরণ যাচাই' : 'Authoritative DNS & BGP Prefix Telemetry'}
        description={
          bn
            ? 'যেকোনো পাবলিক ডোমেইনের SPF/DMARC এবং RIPEstat-এ ঘোষিত IPv4/IPv6 প্রিফিক্স সরাসরি যাচাই করুন; প্রতিটি অনুসন্ধান WORM অডিট লেজারে সংরক্ষিত হয়।'
            : 'Verify authoritative nameservers, email anti-spoofing records, and live BGP route announcements from RIPEstat; every probe records a WORM audit event.'
        }
        steps={
          bn
            ? ['ডোমেইন বা ASN লিখুন', 'লাইভ রেজোলিউশন চালান', 'SPF/DMARC ও প্রিফিক্স যাচাই']
            : ['Enter Domain or ASN', 'Run Live Probe', 'Verify Email Auth & Prefixes']
        }
      />

      {errorMsg && (
        <ErrorState
          title={bn ? 'নেটওয়ার্ক সেন্টিনেল ত্রুটি' : 'BGP / DNS Inspection Error'}
          message={errorMsg}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live DNS Inspector */}
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
          <form onSubmit={(e) => void handleInspectDns(e)} className="space-y-2">
            <label htmlFor="sentinel-domain-input" className="block text-xs font-semibold text-[var(--text-secondary)]">
              {bn ? 'টার্গেট ডোমেইন (DNS, SPF, DMARC)' : 'Target Domain (DNS, SPF, DMARC)'}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="sentinel-domain-input"
                type="text"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="e.g. bb.org.bd or google.com"
                className="flex-1 min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={dnsLoading}
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${dnsLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{bn ? 'DNS যাচাই' : 'Query DNS'}</span>
              </button>
            </div>
          </form>

          {dnsResult ? (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                <span className="font-mono font-bold text-[var(--accent-primary)]">{dnsResult.hostname}</span>
                <StatusBadge
                  label={dnsResult.dns.emailAuthPosture}
                  tone={dnsResult.dns.emailAuthPosture === 'SPF+DMARC_PRESENT' ? 'nominal' : 'warning'}
                />
              </div>

              <div className="grid grid-cols-1 gap-2 font-mono text-[11px]">
                <div className="p-3 rounded-md bg-[var(--surface-secondary)] border border-[var(--border-subtle)]">
                  <span className="text-[var(--text-muted)] block text-[10px] uppercase">A (IPv4)</span>
                  <span className="text-[var(--text-primary)]">{dnsResult.dns.ipv4.join(', ') || 'None'}</span>
                </div>
                <div className="p-3 rounded-md bg-[var(--surface-secondary)] border border-[var(--border-subtle)]">
                  <span className="text-[var(--text-muted)] block text-[10px] uppercase">Authoritative NS</span>
                  <span className="text-[var(--accent-primary)] font-semibold">
                    {dnsResult.dns.nameservers.join(', ') || 'None'}
                  </span>
                </div>
                <div className="p-3 rounded-md bg-[var(--surface-secondary)] border border-[var(--border-subtle)] space-y-1.5">
                  <span className="text-[var(--text-muted)] block text-[10px] uppercase">SPF / DMARC</span>
                  <div className="text-[var(--status-success)] break-all">
                    {dnsResult.dns.spfRecord || 'No SPF TXT'}
                  </div>
                  <div className="text-[var(--status-warning)] break-all">
                    {dnsResult.dns.dmarcRecord || 'No _dmarc TXT'}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              title={bn ? 'কোনো DNS ফলাফল এখনো লোড হয়নি' : 'No DNS Query Run Yet'}
              description={
                bn
                  ? 'অথরিটেটিভ NS, IPv4/IPv6 রেকর্ড, MX, SPF এবং DMARC দেখতে যেকোনো পাবলিক ডোমেইন যাচাই করুন।'
                  : 'Query any public domain to inspect authoritative NS, IPv4/IPv6 A records, MX, SPF, and DMARC.'
              }
            />
          )}
        </div>

        {/* Live RIPEstat ASN / BGP Inspector */}
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
          <form onSubmit={(e) => void handleInspectAsn(e)} className="space-y-2">
            <label htmlFor="sentinel-asn-input" className="block text-xs font-semibold text-[var(--text-secondary)]">
              {bn ? 'টার্গেট ASN (RIPEstat BGP টেলিমেট্রি)' : 'Target ASN (RIPEstat BGP Telemetry)'}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="sentinel-asn-input"
                type="text"
                value={asnInput}
                onChange={(e) => setAsnInput(e.target.value.toUpperCase())}
                placeholder="e.g. AS23956 or AS58717"
                className="flex-1 min-h-[38px] rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={asnLoading}
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer disabled:opacity-50 transition-colors"
              >
                <Server className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{bn ? 'RIPEstat BGP' : 'Inspect ASN'}</span>
              </button>
            </div>
          </form>

          {asnResult ? (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                <span className="font-mono font-bold text-[var(--accent-primary)]">
                  {asnResult.asn} · {asnResult.holder}
                </span>
                <StatusBadge
                  label={asnResult.announced ? 'ANNOUNCED' : 'NOT ANNOUNCED'}
                  tone={asnResult.announced ? 'nominal' : 'warning'}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <MetricTile
                  label={bn ? 'ঘোষিত IPv4 প্রিফিক্স' : 'Announced IPv4 Prefixes'}
                  value={asnResult.ipv4PrefixCount}
                  sourceLabel={asnResult.source}
                  tone="info"
                />
                <MetricTile
                  label={bn ? 'ঘোষিত IPv6 প্রিফিক্স' : 'Announced IPv6 Prefixes'}
                  value={asnResult.ipv6PrefixCount}
                  sourceLabel={asnResult.source}
                  tone="nominal"
                />
              </div>
              <div className="p-3 rounded-md bg-[var(--surface-secondary)] border border-[var(--border-subtle)] max-h-40 overflow-y-auto">
                <div className="text-[10px] font-semibold text-[var(--text-muted)] uppercase mb-1.5">
                  Sample Announced Prefixes ({asnResult.source})
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                  {asnResult.samplePrefixes.map((px) => (
                    <span
                      key={px}
                      className="px-2 py-0.5 rounded bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                    >
                      {px}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              title={bn ? 'কোনো ASN প্রিফিক্স অনুসন্ধান করা হয়নি' : 'No ASN Inspected Yet'}
              description={
                bn
                  ? 'RIPEstat পাবলিক BGP টেলিমেট্রি থেকে লাইভ রাউট ঘোষণা দেখতে যেকোনো বৈধ ASN (যেমন AS58717, AS23956) যাচাই করুন।'
                  : 'Query any valid ASN (e.g., AS58717 BTCL, AS23956, AS174) directly against RIPEstat public BGP telemetry.'
              }
            />
          )}
        </div>
      </div>
    </div>
  );
};

