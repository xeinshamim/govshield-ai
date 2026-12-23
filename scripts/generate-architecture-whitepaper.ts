/**
 * GovShield AI Technologies — Reproducible Architecture Whitepaper PDF Generator
 *
 * Produces a standards-compliant, multi-page A4 PDF (PDF 1.4) with vector graphics,
 * clean typographic hierarchy, structured tables, and 100% codebase-grounded claims.
 * Zero external runtime or CDN dependencies (air-gap & zero-vulnerability safe).
 *
 * Usage: npx tsx scripts/generate-architecture-whitepaper.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUTPUT_PATHS = [
  path.join(ROOT, 'public/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf'),
  path.join(ROOT, 'apps/corporate-web/public/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf'),
];

// A4 dimensions in PDF points (1 pt = 1/72 in)
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_L = 48;
const MARGIN_R = 48;
const CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R;

type FontKey = 'F1' | 'F2' | 'F3' | 'F4'; // F1=Helvetica, F2=Helvetica-Bold, F3=Courier, F4=Courier-Bold
type RGB = [number, number, number];

const COLORS = {
  obsidian: [0.031, 0.047, 0.078] as RGB, // #080C14
  slate900: [0.059, 0.09, 0.165] as RGB, // #0F172A
  slate700: [0.2, 0.255, 0.333] as RGB, // #334155
  slate600: [0.278, 0.333, 0.412] as RGB, // #475569
  slate500: [0.392, 0.455, 0.545] as RGB, // #64748B
  slate300: [0.796, 0.835, 0.882] as RGB, // #CBD5E1
  slate200: [0.886, 0.91, 0.941] as RGB, // #E2E8F0
  slate100: [0.945, 0.961, 0.976] as RGB, // #F1F5F9
  surface: [0.973, 0.98, 0.988] as RGB, // #F8FAFC
  white: [1, 1, 1] as RGB,
  emerald: [0.02, 0.588, 0.412] as RGB, // #059669
  emeraldBright: [0.063, 0.725, 0.506] as RGB, // #10B981
  emeraldSoft: [0.925, 0.992, 0.961] as RGB, // #ECFDF5
  amber: [0.706, 0.325, 0.035] as RGB, // #B45309
  amberSoft: [1, 0.984, 0.922] as RGB, // #FFFBEB
  amberBorder: [0.988, 0.827, 0.302] as RGB, // #FCD34D
};

function sanitizePdfAscii(text: string): string {
  return text
    .replace(/—/g, ' - ')
    .replace(/–/g, '-')
    .replace(/’|‘/g, "'")
    .replace(/“|”/g, '"')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/·/g, '|')
    .replace(/→/g, '->')
    .replace(/×/g, 'x')
    .replace(/[^\x20-\x7E]/g, '');
}

function escapePdfString(text: string): string {
  return sanitizePdfAscii(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function rgbStr(c: RGB): string {
  return `${c[0].toFixed(3)} ${c[1].toFixed(3)} ${c[2].toFixed(3)}`;
}

// Average character width factor for Helvetica / Courier approximation
function estimateTextWidth(text: string, size: number, font: FontKey): number {
  const clean = sanitizePdfAscii(text);
  if (font === 'F3' || font === 'F4') {
    return clean.length * size * 0.6;
  }
  const boldBoost = font === 'F2' ? 1.04 : 1.0;
  let units = 0;
  for (const ch of clean) {
    if ('ilI.,;:|!1 '.includes(ch)) units += 0.28;
    else if ('fjrt()-/'.includes(ch)) units += 0.36;
    else if ('mwMW@%'.includes(ch)) units += 0.84;
    else if (ch >= 'A' && ch <= 'Z') units += 0.66;
    else units += 0.53;
  }
  return units * size * boldBoost;
}

function wrapText(text: string, maxWidth: number, size: number, font: FontKey): string[] {
  const words = sanitizePdfAscii(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (estimateTextWidth(candidate, size, font) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

class PageCanvas {
  private ops: string[] = [];

  fillRect(x: number, yTop: number, w: number, h: number, color: RGB): void {
    const y = PAGE_H - yTop - h;
    this.ops.push(`${rgbStr(color)} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  }

  strokeRect(x: number, yTop: number, w: number, h: number, color: RGB, lineWidth = 0.75): void {
    const y = PAGE_H - yTop - h;
    this.ops.push(
      `${lineWidth.toFixed(2)} w ${rgbStr(color)} RG ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`,
    );
  }

  line(x1: number, y1Top: number, x2: number, y2Top: number, color: RGB, lineWidth = 0.75): void {
    const y1 = PAGE_H - y1Top;
    const y2 = PAGE_H - y2Top;
    this.ops.push(
      `${lineWidth.toFixed(2)} w ${rgbStr(color)} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`,
    );
  }

  polygon(pointsTop: Array<[number, number]>, fillColor: RGB | null, strokeColor?: RGB, lineWidth = 0.8): void {
    if (pointsTop.length < 3) return;
    const parts: string[] = [];
    if (fillColor) parts.push(`${rgbStr(fillColor)} rg`);
    if (strokeColor) parts.push(`${lineWidth.toFixed(2)} w ${rgbStr(strokeColor)} RG`);
    const [sx, sy] = pointsTop[0];
    parts.push(`${sx.toFixed(2)} ${(PAGE_H - sy).toFixed(2)} m`);
    for (let i = 1; i < pointsTop.length; i++) {
      const [px, py] = pointsTop[i];
      parts.push(`${px.toFixed(2)} ${(PAGE_H - py).toFixed(2)} l`);
    }
    parts.push('h');
    parts.push(fillColor && strokeColor ? 'B' : fillColor ? 'f' : 'S');
    this.ops.push(parts.join(' '));
  }

  text(
    str: string,
    x: number,
    yBaselineTop: number,
    size: number,
    font: FontKey = 'F1',
    color: RGB = COLORS.slate900,
  ): void {
    const y = PAGE_H - yBaselineTop;
    this.ops.push(
      `BT /${font} ${size.toFixed(2)} Tf ${rgbStr(color)} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapePdfString(str)}) Tj ET`,
    );
  }

  textRight(
    str: string,
    xRight: number,
    yBaselineTop: number,
    size: number,
    font: FontKey = 'F1',
    color: RGB = COLORS.slate900,
  ): void {
    const w = estimateTextWidth(str, size, font);
    this.text(str, xRight - w, yBaselineTop, size, font, color);
  }

  paragraph(
    str: string,
    x: number,
    yTop: number,
    maxWidth: number,
    size: number,
    lineHeight: number,
    font: FontKey = 'F1',
    color: RGB = COLORS.slate700,
  ): number {
    const lines = wrapText(str, maxWidth, size, font);
    let y = yTop + size;
    for (const ln of lines) {
      this.text(ln, x, y, size, font, color);
      y += lineHeight;
    }
    return yTop + lines.length * lineHeight;
  }

  drawFacetedShield(x: number, yTop: number, scale: number, darkBg = true): void {
    // Geometric Faceted Shield scaled from 32x32 design grid
    const pt = (gx: number, gy: number): [number, number] => [x + gx * scale, yTop + gy * scale];
    const outerStroke = darkBg ? COLORS.emeraldBright : COLORS.emerald;
    const leftFacet = darkBg ? ([0.055, 0.36, 0.27] as RGB) : ([0.02, 0.588, 0.412] as RGB);
    const rightFacet = darkBg ? ([0.082, 0.52, 0.38] as RGB) : ([0.063, 0.725, 0.506] as RGB);

    // Outer shield silhouette
    this.polygon(
      [pt(16, 2), pt(28, 7), pt(28, 17), pt(16, 30), pt(4, 17), pt(4, 7)],
      darkBg ? COLORS.slate900 : COLORS.emeraldSoft,
      outerStroke,
      Math.max(1.0, scale * 1.1),
    );
    // Left inner facet
    this.polygon([pt(16, 5), pt(7, 8.8), pt(7, 16.5), pt(16, 26.5)], leftFacet);
    // Right inner facet
    this.polygon([pt(16, 5), pt(25, 8.8), pt(25, 16.5), pt(16, 26.5)], rightFacet);
    // Center geometric core diamond
    this.polygon(
      [pt(16, 10), pt(20.5, 14.5), pt(16, 19), pt(11.5, 14.5)],
      darkBg ? COLORS.obsidian : COLORS.white,
    );
  }

  drawRunningChrome(pageNum: number, totalPages: number, sectionLabel: string): void {
    // Top subtle bar
    this.line(MARGIN_L, 38, PAGE_W - MARGIN_R, 38, COLORS.slate200, 0.75);
    this.drawFacetedShield(MARGIN_L, 17, 0.5, false);
    this.text('GOVSHIELD AI TECHNOLOGIES', MARGIN_L + 22, 28, 8, 'F2', COLORS.slate900);
    this.textRight(sectionLabel.toUpperCase(), PAGE_W - MARGIN_R, 28, 7.5, 'F3', COLORS.emerald);

    // Bottom subtle bar
    const footerY = PAGE_H - 34;
    this.line(MARGIN_L, footerY - 12, PAGE_W - MARGIN_R, footerY - 12, COLORS.slate200, 0.75);
    this.text(
      'Architecture Whitepaper v2.0  |  Public Technical Reference  |  info@govshield.ai',
      MARGIN_L,
      footerY,
      7.5,
      'F1',
      COLORS.slate500,
    );
    this.textRight(
      `Page ${pageNum} of ${totalPages}`,
      PAGE_W - MARGIN_R,
      footerY,
      7.5,
      'F4',
      COLORS.slate700,
    );
  }

  drawSectionKicker(kicker: string, title: string, yTop: number): number {
    this.text(kicker.toUpperCase(), MARGIN_L, yTop + 8, 8, 'F4', COLORS.emerald);
    this.text(title, MARGIN_L, yTop + 26, 16, 'F2', COLORS.slate900);
    this.line(MARGIN_L, yTop + 34, MARGIN_L + 44, yTop + 34, COLORS.emerald, 2.0);
    return yTop + 46;
  }

  toStreamBuffer(): Buffer {
    return Buffer.from(this.ops.join('\n') + '\n', 'ascii');
  }
}

function buildWhitepaperPages(): PageCanvas[] {
  const TOTAL_PAGES = 6;
  const pages: PageCanvas[] = [];

  // =========================================================================
  // PAGE 1 — EXECUTIVE COVER PAGE
  // =========================================================================
  {
    const p = new PageCanvas();
    // Top obsidian hero banner
    p.fillRect(0, 0, PAGE_W, 385, COLORS.obsidian);
    // Crisp sovereign emerald top accent stripe
    p.fillRect(0, 0, PAGE_W, 5, COLORS.emeraldBright);

    // Vector logo + brand mark
    p.drawFacetedShield(MARGIN_L, 48, 1.55, true);
    p.text('GOVSHIELD AI', MARGIN_L + 64, 72, 16, 'F2', COLORS.white);
    p.text('TECHNOLOGIES  |  SOVEREIGN CYBER DEFENSE', MARGIN_L + 64, 88, 8, 'F3', COLORS.emeraldBright);

    // Document control metadata pill-free header line
    p.text('DOCUMENT ID: GS-WP-ARCH-2026-V2.0', MARGIN_L, 140, 8.5, 'F4', COLORS.emeraldBright);
    p.text('EDITION: DECEMBER 2026  |  CLASSIFICATION: PUBLIC TECHNICAL REFERENCE', MARGIN_L, 155, 8, 'F3', COLORS.slate300);

    // Main title
    p.text('Sovereign Cyber Defense', MARGIN_L, 212, 31, 'F2', COLORS.white);
    p.text('Architecture Whitepaper', MARGIN_L, 248, 31, 'F2', COLORS.white);

    // Emerald underline rule
    p.fillRect(MARGIN_L, 266, 72, 3, COLORS.emeraldBright);

    // Subtitle
    p.paragraph(
      'On-Premises and Air-Gapped Human-Authorized Security Operations, Kernel Telemetry, Multi-Tenant Row-Level Isolation, Passive OT/SCADA Interlocks, and Cryptographic Evidence Custody for National and Critical Infrastructure.',
      MARGIN_L,
      284,
      CONTENT_W - 24,
      11.5,
      17,
      'F1',
      COLORS.slate300,
    );

    // Metadata strip below hero
    const metaY = 415;
    p.fillRect(MARGIN_L, metaY, CONTENT_W, 88, COLORS.surface);
    p.strokeRect(MARGIN_L, metaY, CONTENT_W, 88, COLORS.slate200, 0.8);

    const colW = CONTENT_W / 3;
    const metaCols = [
      { label: 'DEPLOYMENT PROFILES', v1: 'Connected On-Premises', v2: 'Air-Gapped Sovereign Vault' },
      { label: 'GOVERNANCE POSTURE', v1: 'Human-Authorized AI & SOAR', v2: 'Passive-Only OT (HTTP 403)' },
      { label: 'INSTITUTIONAL CONTACTS', v1: 'Briefings: info@govshield.ai', v2: 'Security: security@govshield.ai' },
    ];
    metaCols.forEach((mc, i) => {
      const cx = MARGIN_L + i * colW + 14;
      if (i > 0) p.line(MARGIN_L + i * colW, metaY + 14, MARGIN_L + i * colW, metaY + 74, COLORS.slate200, 0.75);
      p.text(mc.label, cx, metaY + 26, 7.5, 'F4', COLORS.emerald);
      p.text(mc.v1, cx, metaY + 46, 9.5, 'F2', COLORS.slate900);
      p.text(mc.v2, cx, metaY + 64, 9, 'F1', COLORS.slate600);
    });

    // Scope & Table of Contents box
    let y = 530;
    p.text('WHITEPAPER CONTENTS', MARGIN_L, y, 8.5, 'F4', COLORS.emerald);
    y += 14;
    const toc = [
      ['01', 'Executive Summary & Z1-Z4 Trust Zone Demarcation', 'Page 2'],
      ['02', 'Core Defensive Modules & Approved Engineering Stack', 'Page 3'],
      ['03', 'Dual Deployment Profiles, Multi-Tenant RLS & WORM Custody', 'Page 4'],
      ['04', 'Human-Authorized AI, Passive OT Interlock, PQC & ADRs', 'Page 5'],
      ['05', 'Engineering Acceptance Targets, Verification & Compliance Roadmap', 'Page 6'],
    ];
    for (const [num, title, pg] of toc) {
      p.text(num, MARGIN_L, y + 12, 9, 'F4', COLORS.emerald);
      p.text(title, MARGIN_L + 26, y + 12, 10, 'F2', COLORS.slate900);
      p.textRight(pg, PAGE_W - MARGIN_R, y + 12, 9, 'F3', COLORS.slate500);
      p.line(MARGIN_L, y + 19, PAGE_W - MARGIN_R, y + 19, COLORS.slate200, 0.5);
      y += 24;
    }

    // Engineering Honesty & Evidence Notice at bottom of cover
    const noticeY = 690;
    p.fillRect(MARGIN_L, noticeY, CONTENT_W, 92, COLORS.amberSoft);
    p.strokeRect(MARGIN_L, noticeY, CONTENT_W, 92, COLORS.amberBorder, 0.9);
    p.fillRect(MARGIN_L, noticeY, 4, 92, COLORS.amber);
    p.text('ENGINEERING TRANSPARENCY & VERIFICATION DISCLOSURE', MARGIN_L + 16, noticeY + 20, 8, 'F4', COLORS.amber);
    p.paragraph(
      'This whitepaper strictly reflects verified architecture and implemented codebase controls in the GovShield AI repository. Engineering acceptance targets (CPU/RAM budgets, EPS throughput, RPO/RTO) are explicitly distinguished from live production benchmarks. External ISO/IEC 27001 certification, third-party VAPT clearance, and multi-node staging soak drills remain formal Gate 3 prerequisites prior to production launch.',
      MARGIN_L + 16,
      noticeY + 30,
      CONTENT_W - 28,
      8.8,
      13.2,
      'F1',
      COLORS.slate700,
    );

    p.text(
      'GovShield AI Technologies  |  Dhaka, Bangladesh  |  South Asia & Gulf Sovereign Standards',
      MARGIN_L,
      PAGE_H - 28,
      7.5,
      'F1',
      COLORS.slate500,
    );
    p.textRight('Page 1 of 6', PAGE_W - MARGIN_R, PAGE_H - 28, 7.5, 'F4', COLORS.slate700);

    pages.push(p);
  }

  // =========================================================================
  // PAGE 2 — EXECUTIVE SUMMARY & Z1-Z4 TRUST ZONES
  // =========================================================================
  {
    const p = new PageCanvas();
    p.drawRunningChrome(2, TOTAL_PAGES, '01 / Trust Zoning & Executive Summary');

    let y = p.drawSectionKicker('Section 01  |  Sovereign Design Thesis', 'Executive Summary & Security Boundaries', 56);

    y = p.paragraph(
      'Critical national infrastructure, central and commercial banks, and government ministries cannot entrust raw endpoint telemetry, forensic artifacts, or operational security decisions to external multi-tenant cloud SIEMs. GovShield AI is engineered from the ground up as a sovereign, on-premises and air-gapped cybersecurity platform where 100% of telemetry, detection logic, forensic custody vaults, and local AI inference remain strictly inside customer-controlled boundaries.',
      MARGIN_L,
      y,
      CONTENT_W,
      9.8,
      14.8,
      'F1',
      COLORS.slate700,
    );
    y += 10;

    // Three key architectural pillars strip
    const pillars = [
      { k: 'ZERO CLOUD EGRESS', t: '100% On-Premises & Air-Gap', d: 'Identical codebase for Connected and Air-Gapped profiles; zero hidden phone-home traffic or mandatory external APIs.' },
      { k: 'HUMAN ACCOUNTABILITY', t: 'Four-Eyes Governed AI & SOAR', d: 'Local LLM assists triage with prompt-injection guards; AI never autonomously executes disruptive response commands.' },
      { k: 'SAFETY INTERLOCKS', t: 'Passive-Only OT & WORM Custody', d: 'Industrial telemetry stays passive (HTTP 403 blocks active PLC writes); evidence anchors in RFC 6962 Merkle WORM logs.' },
    ];
    const pW = (CONTENT_W - 20) / 3;
    pillars.forEach((pl, i) => {
      const px = MARGIN_L + i * (pW + 10);
      p.fillRect(px, y, pW, 88, COLORS.surface);
      p.strokeRect(px, y, pW, 88, COLORS.slate200, 0.75);
      p.fillRect(px, y, pW, 3, COLORS.emerald);
      p.text(pl.k, px + 10, y + 18, 7, 'F4', COLORS.emerald);
      p.text(pl.t, px + 10, y + 32, 9, 'F2', COLORS.slate900);
      p.paragraph(pl.d, px + 10, y + 40, pW - 20, 8, 11.5, 'F1', COLORS.slate600);
    });
    y += 108;

    // Z1-Z4 Trust Zone Diagram
    p.text('SYSTEM TRUST ZONING (Z1 - Z4 NETWORK & PRIVILEGE DEMARCATION)', MARGIN_L, y, 8.5, 'F4', COLORS.emerald);
    y += 12;

    const zones = [
      {
        code: 'Z1',
        name: 'Public Trust Zone',
        surface: 'Corporate Web (/bn, /en), Public Docs, Hardened Contact API',
        controls: 'Zero privileged credentials, zero CDN fonts, nonce CSP, Zod + honeypot + distributed rate limit.',
        accent: COLORS.slate600,
      },
      {
        code: 'Z2',
        name: 'SOC Operations Zone',
        surface: 'Enterprise Security Console (Port 3001), FastAPI Control Plane (Port 8000)',
        controls: 'OIDC PKCE S256 BFF cookies, verified JWT/JTI revocation, RBAC/ABAC, PostgreSQL RLS, WORM audit.',
        accent: COLORS.emerald,
      },
      {
        code: 'Z3',
        name: 'Internal Ingest Fabric',
        surface: 'Go Ingest Gateway (Port 8080 / Admin 9091), Linux eBPF & Windows Collectors',
        controls: 'Per-agent mTLS 1.3 cert-to-tenant binding, O(1) bounded LRU dedup, OCSF 1.1 validation, NATS JetStream.',
        accent: COLORS.emerald,
      },
      {
        code: 'Z4',
        name: 'Privileged Strategic Command',
        surface: 'National Command Portal, Identity Governance, Operations & DR Vault',
        controls: 'Server-resolved Platform Admin, MFA step-up assertions, TTL break-glass with 4-Eyes review, verified backups.',
        accent: COLORS.amber,
      },
    ];

    for (const z of zones) {
      p.fillRect(MARGIN_L, y, CONTENT_W, 56, COLORS.white);
      p.strokeRect(MARGIN_L, y, CONTENT_W, 56, COLORS.slate200, 0.8);
      p.fillRect(MARGIN_L, y, 42, 56, z.accent);
      p.text(z.code, MARGIN_L + 13, y + 33, 13, 'F4', COLORS.white);

      p.text(z.name, MARGIN_L + 54, y + 17, 10, 'F2', COLORS.slate900);
      p.text(z.surface, MARGIN_L + 54, y + 30, 8.2, 'F3', COLORS.slate600);
      p.text(z.controls, MARGIN_L + 54, y + 44, 8.4, 'F1', COLORS.slate700);
      y += 64;
    }

    // Strict Isolation Summary Table
    y += 10;
    p.text('ARCHITECTURAL ISOLATION GUARANTEES', MARGIN_L, y, 8.5, 'F4', COLORS.emerald);
    y += 12;

    const guarantees = [
      ['Public vs. Privileged Surface', 'Z1 corporate web never imports SOC stores, tenant databases, or operational admin credentials.'],
      ['Ingest vs. Metrics Separation', 'Go Ingest binds mTLS telemetry intake on :8080 and isolates health/Prometheus metrics on internal :9091.'],
      ['Tenant Isolation Enforcement', 'Server-side authorization paired with PostgreSQL FORCE RLS + explicit WITH CHECK predicates (Migrations 013-016).'],
      ['Fail-Closed Defaults', 'Missing DB URL, unconfigured production SMTP, or Redis rate-limiter outage fails closed (HTTP 503) rather than bypassing.'],
    ];

    // Table header
    p.fillRect(MARGIN_L, y, CONTENT_W, 20, COLORS.slate100);
    p.strokeRect(MARGIN_L, y, CONTENT_W, 20, COLORS.slate200, 0.6);
    p.text('Boundary Control', MARGIN_L + 8, y + 13, 8, 'F2', COLORS.slate900);
    p.text('Enforced Architecture Rule', MARGIN_L + 160, y + 13, 8, 'F2', COLORS.slate900);
    y += 20;

    for (const [ctrl, rule] of guarantees) {
      p.strokeRect(MARGIN_L, y, CONTENT_W, 28, COLORS.slate200, 0.5);
      p.text(ctrl, MARGIN_L + 8, y + 17, 8.3, 'F2', COLORS.slate900);
      p.paragraph(rule, MARGIN_L + 160, y + 6, CONTENT_W - 168, 8, 10.5, 'F1', COLORS.slate700);
      y += 28;
    }

    pages.push(p);
  }

  // =========================================================================
  // PAGE 3 — CORE MODULES & APPROVED ENGINEERING STACK
  // =========================================================================
  {
    const p = new PageCanvas();
    p.drawRunningChrome(3, TOTAL_PAGES, '02 / Core Modules & Engineering Stack');

    let y = p.drawSectionKicker('Section 02  |  Modular Defensive Architecture', 'Core Platform Modules & Technology Stack', 56);

    const modules = [
      {
        name: 'GOVSHIELD ENDPOINT',
        tech: 'Go | CO-RE eBPF (Linux) | Passive Windows Collector | mTLS',
        desc: 'Low-overhead Linux (Ubuntu/RHEL) eBPF FIM/process/socket sensor paired with a passive Go Windows Event Collector (WiX v4 MSI, GPO PowerShell, Sysmon XML). Bounded local ring buffer and disk spool preserve telemetry during disconnects.',
      },
      {
        name: 'GOVSHIELD INGEST & OCSF 1.1',
        tech: 'Go Ingest Gateway | NATS JetStream | Schema Contract v0',
        desc: 'Enforces mTLS SPIFFE/OU/CN cert-to-tenant binding (HTTP 403 on mismatch), gzip batching, bounded O(1) LRU deduplication post-broker-ack, and per-tenant NATS JetStream subject isolation with backpressure.',
      },
      {
        name: 'GOVSHIELD DETECT & SIEM',
        tech: 'Python FastAPI | Decoupled Correlator (:9092) | Sigma YAML',
        desc: 'Versioned Sigma YAML rule authoring, automated positive/negative fixture validation, MITRE ATT&CK tactic/technique mapping, peer review separation-of-duties publishing, and structured alert-to-incident correlation.',
      },
      {
        name: 'GOVSHIELD INTELLIGENCE',
        tech: 'Local vLLM / Ollama | Guardrails | Deterministic Fallback',
        desc: 'On-premises bilingual (Bengali/English) analyst triage summaries and dossier drafting with zero external cloud egress, prompt-injection input sanitization, deterministic template fallback, and immutable AI audit logs.',
      },
      {
        name: 'DUAL-CONTROL SOAR & FORENSICS',
        tech: 'Four-Eyes Approval | RFC 6962 Merkle WORM | MinIO Object Lock',
        desc: 'Blast-radius dry-run simulation, mandatory dual-operator approval for high-impact containment, reversible rollback manifests, and SHA-256 hash-chained forensic evidence custody vaults.',
      },
    ];

    for (const m of modules) {
      p.fillRect(MARGIN_L, y, CONTENT_W, 66, COLORS.surface);
      p.strokeRect(MARGIN_L, y, CONTENT_W, 66, COLORS.slate200, 0.75);
      p.fillRect(MARGIN_L, y, 3.5, 66, COLORS.emerald);
      p.text(m.name, MARGIN_L + 12, y + 16, 9.5, 'F2', COLORS.slate900);
      p.textRight(m.tech, PAGE_W - MARGIN_R - 10, y + 16, 7.3, 'F3', COLORS.emerald);
      p.paragraph(m.desc, MARGIN_L + 12, y + 23, CONTENT_W - 24, 8.4, 12, 'F1', COLORS.slate700);
      y += 74;
    }

    // Approved Enterprise Technology Stack Table
    y += 10;
    p.text('APPROVED ENTERPRISE TECHNOLOGY STACK (GOVERNED BY ADR-001 THROUGH ADR-017)', MARGIN_L, y, 8.2, 'F4', COLORS.emerald);
    y += 12;

    const stackRows = [
      ['Frontend & Console UI', 'Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4', 'Self-hosted .woff2 fonts, dual Light/Dark parity, OIDC PKCE BFF'],
      ['Control Plane & Detection', 'Python 3.11+, FastAPI, Pydantic v2, Sigma YAML, psycopg_pool', 'Strict schema validation, decoupled correlator, OpenAPI 3.1.0'],
      ['Endpoint & Ingest Fabric', 'Go 1.23+, Linux CO-RE eBPF, Passive Windows Collector, NATS', 'Minimal footprint, mTLS cert binding, at-least-once JetStream'],
      ['Sovereign Storage & Audit', 'PostgreSQL 16 + TimescaleDB, PgBouncer, ClickHouse, MinIO', 'FORCE RLS tenant isolation, RFC 6962 Merkle WORM, cold-tier archival'],
      ['Identity & Access Control', 'Keycloak OIDC (MFA + Refresh Rotation), RBAC + ABAC, JTI', 'Back-Channel Logout 1.0, MFA step-up, TTL break-glass governance'],
      ['Local AI & Orchestration', 'vLLM / Ollama, Redis (Lua Rate Limiter), Helm/K8s, Terraform', 'Zero external egress, 5-level AI kill-switch, 7 Helm env overlays'],
      ['Supply Chain Security', 'Pinned @sha256: Dockerfiles, Cosign, Syft SBOM, Trivy, SOPS', 'Harbor on-prem offline bundles, zero pre-compiled repo binaries'],
    ];

    p.fillRect(MARGIN_L, y, CONTENT_W, 20, COLORS.obsidian);
    p.text('Architectural Layer', MARGIN_L + 8, y + 13, 7.8, 'F2', COLORS.white);
    p.text('Approved Technologies', MARGIN_L + 132, y + 13, 7.8, 'F2', COLORS.white);
    p.text('Engineering Role', MARGIN_L + 324, y + 13, 7.8, 'F2', COLORS.white);
    y += 20;

    stackRows.forEach(([layer, tech, role], idx) => {
      const rowH = 32;
      if (idx % 2 === 1) p.fillRect(MARGIN_L, y, CONTENT_W, rowH, COLORS.surface);
      p.strokeRect(MARGIN_L, y, CONTENT_W, rowH, COLORS.slate200, 0.5);
      p.text(layer, MARGIN_L + 8, y + 15, 8, 'F2', COLORS.slate900);
      p.paragraph(tech, MARGIN_L + 132, y + 6, 184, 7.4, 10, 'F3', COLORS.emerald);
      p.paragraph(role, MARGIN_L + 324, y + 6, CONTENT_W - 332, 7.6, 10, 'F1', COLORS.slate700);
      y += rowH;
    });

    pages.push(p);
  }

  // =========================================================================
  // PAGE 4 — DUAL DEPLOYMENT PROFILES, MULTI-TENANT RLS & WORM CUSTODY
  // =========================================================================
  {
    const p = new PageCanvas();
    p.drawRunningChrome(4, TOTAL_PAGES, '03 / Deployment Profiles & Data Sovereignty');

    let y = p.drawSectionKicker('Section 03  |  Single-Codebase Dual Profiles', 'Deployment Topologies, Tenant Isolation & Custody', 56);

    // Side-by-side Deployment Profile Cards
    const cardW = (CONTENT_W - 14) / 2;
    const cardH = 212;

    // Profile A
    p.fillRect(MARGIN_L, y, cardW, cardH, COLORS.surface);
    p.strokeRect(MARGIN_L, y, cardW, cardH, COLORS.slate200, 0.8);
    p.fillRect(MARGIN_L, y, cardW, 4, COLORS.slate700);
    p.text('PROFILE A  |  CONNECTED ON-PREMISES', MARGIN_L + 12, y + 20, 7.5, 'F4', COLORS.slate600);
    p.text('Connected On-Premises', MARGIN_L + 12, y + 36, 12, 'F2', COLORS.slate900);
    let cy = p.paragraph(
      'Customer-hosted infrastructure keeping all telemetry, databases, and local AI strictly on-premises while allowing policy-approved outbound software updates and optional threat feeds.',
      MARGIN_L + 12,
      y + 44,
      cardW - 24,
      8.3,
      12,
      'F1',
      COLORS.slate700,
    );
    const profAPoints = [
      'Customer-owned PostgreSQL/TimescaleDB & local vLLM/Ollama',
      'Controlled updates over audited outbound firewall proxy',
      'Optional external STIX/TAXII 2.1 threat intelligence feeds',
      'Single-VM Docker Compose scaling to 3-node HA Helm/K8s',
      'Zero plaintext http:// URLs across all production overlays',
    ];
    cy += 6;
    for (const pt of profAPoints) {
      p.text('-', MARGIN_L + 12, cy + 9, 8.5, 'F4', COLORS.emerald);
      cy = p.paragraph(pt, MARGIN_L + 22, cy, cardW - 34, 8, 11.2, 'F1', COLORS.slate700) + 2;
    }

    // Profile B
    const bx = MARGIN_L + cardW + 14;
    p.fillRect(bx, y, cardW, cardH, COLORS.emeraldSoft);
    p.strokeRect(bx, y, cardW, cardH, COLORS.emerald, 0.8);
    p.fillRect(bx, y, cardW, 4, COLORS.emerald);
    p.text('PROFILE B  |  AIR-GAPPED VAULT', bx + 12, y + 20, 7.5, 'F4', COLORS.emerald);
    p.text('Air-Gapped On-Premises', bx + 12, y + 36, 12, 'F2', COLORS.slate900);
    let by = p.paragraph(
      'Identical product codebase packaged into cryptographically signed offline bundles for physically isolated national security, classified, and core banking networks.',
      bx + 12,
      y + 44,
      cardW - 24,
      8.3,
      12,
      'F1',
      COLORS.slate700,
    );
    const profBPoints = [
      'Zero mandatory internet dependency or hidden phone-home',
      'Cosign-signed images, Syft SBOM & Harbor offline mirrors',
      'Cryptographic offline HMAC/Ed25519 license verification',
      'Local air-gapped AI inference + self-hosted UI fonts/docs',
      'Automated zero-egress Helm NetworkPolicy verification',
    ];
    by += 6;
    for (const pt of profBPoints) {
      p.text('-', bx + 12, by + 9, 8.5, 'F4', COLORS.emerald);
      by = p.paragraph(pt, bx + 22, by, cardW - 34, 8, 11.2, 'F1', COLORS.slate700) + 2;
    }

    y += cardH + 22;

    // Multi-Tenant Database Architecture
    p.text('MULTI-TENANT ISOLATION & DATABASE GOVERNANCE (MIGRATIONS 001 - 016)', MARGIN_L, y, 8.5, 'F4', COLORS.emerald);
    y += 12;
    y = p.paragraph(
      'GovShield AI enforces defense-in-depth multi-tenancy across both the API tier and the database engine. Client-supplied tenant identifiers are never trusted blindly; every query executes inside a transaction bound to the verified caller context.',
      MARGIN_L,
      y,
      CONTENT_W,
      9,
      13.5,
      'F1',
      COLORS.slate700,
    );
    y += 8;

    const dbControls = [
      ['PostgreSQL FORCE RLS + WITH CHECK', 'Migrations 013-016 enforce explicit USING and WITH CHECK predicates under non-superuser NOBYPASSRLS runtime roles via govshield_active_tenant_uuid(), preventing cross-tenant reads or forged inserts.'],
      ['TimescaleDB & ClickHouse Tiering', 'Hot operational telemetry uses TimescaleDB hypertables with automated compression/retention policies (Migration 012) backed by PgBouncer connection pooling; long-horizon cold telemetry streams to ClickHouse via SSRF-guarded sinks.'],
      ['RFC 6962 Batch Merkle WORM Ledger', 'Every security audit log and forensic custody transfer is chained with SHA-256 digests and anchored into append-only Merkle trees, backed by PostgreSQL immutability triggers and MinIO S3 Object Lock COMPLIANCE buckets.'],
      ['Encrypt-then-MAC Offline DR Vault', 'Backup lifecycle (REQUESTED -> CHECKSUM_VERIFIED -> RESTORE_TESTED) executes exclusively server-side with isolated restore drills verifying byte counts, SHA-256 digests, and tenant integrity.'],
    ];

    for (const [heading, body] of dbControls) {
      p.fillRect(MARGIN_L, y, CONTENT_W, 48, COLORS.white);
      p.strokeRect(MARGIN_L, y, CONTENT_W, 48, COLORS.slate200, 0.7);
      p.text(heading, MARGIN_L + 10, y + 15, 8.8, 'F2', COLORS.slate900);
      p.paragraph(body, MARGIN_L + 10, y + 21, CONTENT_W - 20, 8, 11, 'F1', COLORS.slate700);
      y += 55;
    }

    // Multi-DC note
    y += 6;
    p.fillRect(MARGIN_L, y, CONTENT_W, 52, COLORS.obsidian);
    p.text('NATIONAL-SCALE MULTI-DC TOPOLOGY (ADR-009)', MARGIN_L + 12, y + 17, 8, 'F4', COLORS.emeraldBright);
    p.paragraph(
      'For national SOC deployments spanning primary and disaster-recovery data centers, values-multidc.yaml pairs TLS-authenticated NATS JetStream Superclusters with decoupled govshield-correlator workers (:9092), PgBouncer pools, and cold-tier ClickHouse replication.',
      MARGIN_L + 12,
      y + 24,
      CONTENT_W - 24,
      8.2,
      11.5,
      'F1',
      COLORS.slate300,
    );

    pages.push(p);
  }

  // =========================================================================
  // PAGE 5 — AI GOVERNANCE, PASSIVE OT, PQC READINESS & ADRS
  // =========================================================================
  {
    const p = new PageCanvas();
    p.drawRunningChrome(5, TOTAL_PAGES, '04 / AI Safety, OT Interlocks, PQC & ADRs');

    let y = p.drawSectionKicker('Section 04  |  Operational Safety Guardrails', 'Governed AI, Passive OT, PQC Posture & Core ADRs', 56);

    const guardrails = [
      {
        tag: 'AI GOVERNANCE  |  ADR-006 & ADR-017',
        title: 'Human-Authorized Local AI & 5-Level Emergency Kill-Switch',
        body: 'All telemetry and log payloads are treated as untrusted input and sanitized against prompt-injection delimiters before local vLLM/Ollama inference. AI-assisted briefs explicitly separate verified facts from model hypotheses, fall back deterministically when offline, and are governed by a 5-level Emergency Kill-Switch (Global -> Tenant -> Module -> Playbook -> Active Job Abort) with hard environment overrides. AI never independently executes containment or infrastructure changes.',
      },
      {
        tag: 'INDUSTRIAL SAFETY  |  PASSIVE-BY-DEFAULT',
        title: 'Passive-Only OT/SCADA Monitoring & Server-Enforced HTTP 403 Interlock',
        body: 'Industrial control telemetry (Modbus, DNP3, IEC-104) operates strictly over passive SPAN mirror ports or unidirectional hardware data diodes so critical power, water, and transport PLCs are never disrupted by active probing. Any API request attempting active PLC writes or automated substation isolation is fail-closed blocked server-side with HTTP 403 and recorded in the tamper-evident audit ledger.',
      },
      {
        tag: 'CRYPTOGRAPHIC TRANSITION  |  HONEST SCOPE',
        title: 'Post-Quantum Cryptography (PQC) Readiness & HNDL Inventory Posture',
        body: 'Implemented Today: Live TLS cipher-suite/certificate inspection and Harvest-Now-Decrypt-Later (HNDL) quantum exposure readiness scoring aligned with NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), and FIPS 205 (SLH-DSA). Planned Roadmap: Automated hybrid ML-KEM/ML-DSA transport migration across endpoint agents and inter-service mTLS meshes once upstream TLS libraries reach sovereign FIPS validation.',
      },
    ];

    for (const g of guardrails) {
      p.fillRect(MARGIN_L, y, CONTENT_W, 92, COLORS.surface);
      p.strokeRect(MARGIN_L, y, CONTENT_W, 92, COLORS.slate200, 0.75);
      p.fillRect(MARGIN_L, y, 4, 92, COLORS.emerald);
      p.text(g.tag, MARGIN_L + 14, y + 16, 7.4, 'F4', COLORS.emerald);
      p.text(g.title, MARGIN_L + 14, y + 31, 10, 'F2', COLORS.slate900);
      p.paragraph(g.body, MARGIN_L + 14, y + 38, CONTENT_W - 26, 8.2, 11.8, 'F1', COLORS.slate700);
      y += 100;
    }

    // Core ADRs Table
    y += 8;
    p.text('KEY ARCHITECTURE DECISION RECORDS (docs/adr/)', MARGIN_L, y, 8.5, 'F4', COLORS.emerald);
    y += 12;

    const adrs = [
      ['ADR-001', 'Dual Runtime Split', 'Go for eBPF agents & high-EPS ingest; Python FastAPI for Sigma & local AI.'],
      ['ADR-002', 'NATS JetStream Event Bus', 'Low-footprint per-tenant streams replacing heavy Kafka clusters in air-gap VMs.'],
      ['ADR-003', 'Sovereign Storage Triad', 'PostgreSQL + TimescaleDB (WORM/RLS) + MinIO S3 Object Lock forensic store.'],
      ['ADR-004', 'Zero-Trust IAM & MFA', 'Keycloak OIDC (PKCE S256, refresh rotation, Back-Channel Logout) + RBAC/ABAC.'],
      ['ADR-005', 'Dual Deployment Profiles', 'VM/Docker Compose pilots scaling cleanly to 3-node HA Helm/K8s clusters.'],
      ['ADR-006', 'Local AI Governance', 'Zero-egress vLLM/Ollama inference, prompt sanitization & deterministic fallback.'],
      ['ADR-008/014', 'Canonical Control Plane', 'Unified sovereign on-prem production stack, PgBouncer & TLS-only overlays.'],
      ['ADR-009', 'National-Scale Multi-DC', 'Decoupled correlator (:9092), passive Windows collector, Merkle WORM & ClickHouse.'],
      ['ADR-015/016', 'Cross-Platform & RBAC', 'Track convergence, unified RBAC taxonomy & native PKCE desktop/mobile clients.'],
      ['ADR-017', 'AI Emergency Kill-Switch', '5-level hierarchical AI abort controls & cryptographically bound dual-control auth.'],
    ];

    p.fillRect(MARGIN_L, y, CONTENT_W, 19, COLORS.obsidian);
    p.text('ADR ID', MARGIN_L + 8, y + 12.5, 7.6, 'F4', COLORS.white);
    p.text('Decision', MARGIN_L + 74, y + 12.5, 7.6, 'F2', COLORS.white);
    p.text('Architectural Rationale', MARGIN_L + 196, y + 12.5, 7.6, 'F2', COLORS.white);
    y += 19;

    adrs.forEach(([id, dec, rat], idx) => {
      const rh = 24;
      if (idx % 2 === 1) p.fillRect(MARGIN_L, y, CONTENT_W, rh, COLORS.surface);
      p.strokeRect(MARGIN_L, y, CONTENT_W, rh, COLORS.slate200, 0.5);
      p.text(id, MARGIN_L + 8, y + 15, 7.6, 'F4', COLORS.emerald);
      p.text(dec, MARGIN_L + 74, y + 15, 7.8, 'F2', COLORS.slate900);
      p.paragraph(rat, MARGIN_L + 196, y + 5, CONTENT_W - 204, 7.5, 9.5, 'F1', COLORS.slate700);
      y += rh;
    });

    pages.push(p);
  }

  // =========================================================================
  // PAGE 6 — ENGINEERING TARGETS, VERIFICATION & COMPLIANCE ROADMAP
  // =========================================================================
  {
    const p = new PageCanvas();
    p.drawRunningChrome(6, TOTAL_PAGES, '05 / Targets, Verification & Compliance Roadmap');

    let y = p.drawSectionKicker('Section 05  |  Measurable Acceptance Gates', 'Engineering Targets, Compliance & Engagement', 56);

    p.paragraph(
      'GovShield AI distinguishes formal engineering acceptance targets from live production measurements. The design targets below govern Gate 3 staging endurance benchmarks on documented on-premises hardware during agency-hosted sandbox and pilot deployments using real endpoint telemetry.',
      MARGIN_L,
      y,
      CONTENT_W,
      9,
      13.5,
      'F1',
      COLORS.slate700,
    );
    y += 42;

    // 6 Target Cards (3x2 grid)
    const targets = [
      { m: 'Endpoint Agent CPU Budget', v: '< 2%', s: 'Design Target | Gate 3 Soak' },
      { m: 'Endpoint Agent RAM Budget', v: '< 100 MB', s: 'Design Target | Gate 3 Soak' },
      { m: 'Sustained Ingestion Target', v: '5,000 EPS', s: 'Design Target | Gate 3 Soak' },
      { m: 'Burst Ingestion Target', v: '10,000 EPS', s: 'Design Target | Gate 3 Soak' },
      { m: 'Recovery Point Objective (RPO)', v: '<= 15 min', s: 'DR Target | Timed Drill Pending' },
      { m: 'Recovery Time Objective (RTO)', v: '<= 1 hour', s: 'DR Target | Timed Drill Pending' },
    ];
    const tW = (CONTENT_W - 16) / 3;
    targets.forEach((t, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const tx = MARGIN_L + col * (tW + 8);
      const ty = y + row * 62;
      p.fillRect(tx, ty, tW, 54, COLORS.surface);
      p.strokeRect(tx, ty, tW, 54, COLORS.slate200, 0.75);
      p.text(t.m, tx + 10, ty + 15, 7.6, 'F1', COLORS.slate600);
      p.text(t.v, tx + 10, ty + 34, 15, 'F4', COLORS.slate900);
      p.text(t.s, tx + 10, ty + 47, 6.8, 'F3', COLORS.amber);
    });
    y += 136;

    // Honest Compliance & Audit Schedule
    p.text('TRANSPARENT COMPLIANCE & CERTIFICATION ROADMAP (ZERO UNVERIFIED CLAIMS)', MARGIN_L, y, 8.2, 'F4', COLORS.amber);
    y += 12;

    const compRows = [
      [
        'ISO/IEC 27001 ISMS',
        'Readiness Pack Implemented | External Audit Pending',
        'Internal Annex A control mapping and evidence exporters are implemented; formal certification will only be claimed after accredited Stage 1 & Stage 2 external audits complete.',
      ],
      [
        'Independent Third-Party VAPT',
        'Pre-Launch Gate 3 | External Testing Pending',
        'Independent penetration testing, remediation, and retest clearance against deployed staging topology is mandatory prior to commercial production launch.',
      ],
      [
        'SOC 2 Type II Readiness',
        'Post-Launch Roadmap | Independent Audit Planned',
        'Scheduled alongside regional South Asia and Gulf commercial expansion following core operational maturity and formal ISO/IEC 27001 Stage 2 completion.',
      ],
    ];

    for (const [name, status, note] of compRows) {
      p.fillRect(MARGIN_L, y, CONTENT_W, 56, COLORS.white);
      p.strokeRect(MARGIN_L, y, CONTENT_W, 56, COLORS.slate200, 0.75);
      p.fillRect(MARGIN_L, y, 3.5, 56, COLORS.amber);
      p.text(name, MARGIN_L + 12, y + 16, 9.5, 'F2', COLORS.slate900);
      p.textRight(status, PAGE_W - MARGIN_R - 10, y + 16, 7.3, 'F4', COLORS.amber);
      p.paragraph(note, MARGIN_L + 12, y + 23, CONTENT_W - 24, 8.1, 11.4, 'F1', COLORS.slate700);
      y += 63;
    }

    // Automated Verification Summary
    y += 8;
    p.text('AUTOMATED VERIFICATION & PRE-FLIGHT GATES', MARGIN_L, y, 8.2, 'F4', COLORS.emerald);
    y += 12;
    p.fillRect(MARGIN_L, y, CONTENT_W, 84, COLORS.surface);
    p.strokeRect(MARGIN_L, y, CONTENT_W, 84, COLORS.slate200, 0.75);
    const verBullets = [
      'Root Express, Portal, RBAC, WORM, AI Kill-Switch & Content Honesty Suite: 106+ automated contract tests.',
      'Python FastAPI Control Plane, Sigma, NATS JetStream, Merkle WORM & Licensing Suite: 78 automated unit tests.',
      'Standalone Corporate Web (Next.js 15): TypeScript strict check, nonce CSP verification, and static build.',
      'Release Pre-Flight Gate: 36 automated checks verifying zero plaintext URLs, 16 RLS migrations & @sha256: image pins.',
      'Pending External Gate 3: CI Go/eBPF runner, live PostgreSQL 16 replay, 3-node K8s DR drill, external ISO/VAPT.',
    ];
    let vy = y + 12;
    for (const vb of verBullets) {
      p.text('+', MARGIN_L + 10, vy + 3, 8.5, 'F4', COLORS.emerald);
      p.text(vb, MARGIN_L + 22, vy + 3, 7.9, 'F1', COLORS.slate700);
      vy += 14.2;
    }

    // Enterprise Engagement Footer Box
    y += 100;
    p.fillRect(MARGIN_L, y, CONTENT_W, 76, COLORS.obsidian);
    p.fillRect(MARGIN_L, y, CONTENT_W, 3, COLORS.emeraldBright);
    p.text('ENTERPRISE ENGAGEMENT, CONTROLLED PoC & RESPONSIBLE DISCLOSURE', MARGIN_L + 14, y + 20, 7.8, 'F4', COLORS.emeraldBright);
    p.paragraph(
      'GovShield AI Technologies supports authorized 30-60 day lab-to-non-critical production PoC pilots under NDA/DPA for commercial banks, government ministries, CIRTs, and critical infrastructure operators.',
      MARGIN_L + 14,
      y + 27,
      CONTENT_W - 28,
      8.3,
      11.8,
      'F1',
      COLORS.slate300,
    );
    p.text(
      'Architecture Briefings & Pilots: info@govshield.ai    |    Vulnerability Reports: security@govshield.ai',
      MARGIN_L + 14,
      y + 62,
      8.4,
      'F4',
      COLORS.white,
    );

    pages.push(p);
  }

  return pages;
}

function compilePdf(pages: PageCanvas[]): Buffer {
  // Object allocation:
  // 1: Catalog
  // 2: Pages
  // 3..6: Fonts (F1..F4)
  // 7: Info dictionary
  // Then for each page i: (8 + i*2) = Page dict, (9 + i*2) = Content stream (FlateDecode)
  const objects: Map<number, Buffer> = new Map();

  const fontDefs: Array<[number, string]> = [
    [3, 'Helvetica'],
    [4, 'Helvetica-Bold'],
    [5, 'Courier'],
    [6, 'Courier-Bold'],
  ];

  for (const [id, baseFont] of fontDefs) {
    objects.set(
      id,
      Buffer.from(`<< /Type /Font /Subtype /Type1 /BaseFont /${baseFont} /Encoding /WinAnsiEncoding >>`, 'ascii'),
    );
  }

  const pageIds: number[] = [];
  pages.forEach((canvas, idx) => {
    const pageObjId = 8 + idx * 2;
    const contentObjId = pageObjId + 1;
    pageIds.push(pageObjId);

    const rawStream = canvas.toStreamBuffer();
    const compressed = zlib.deflateSync(rawStream);
    const streamHeader = Buffer.from(
      `<< /Length ${compressed.length} /Filter /FlateDecode >>\nstream\n`,
      'ascii',
    );
    const streamFooter = Buffer.from('\nendstream', 'ascii');
    objects.set(contentObjId, Buffer.concat([streamHeader, compressed, streamFooter]));

    objects.set(
      pageObjId,
      Buffer.from(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> >> /Contents ${contentObjId} 0 R >>`,
        'ascii',
      ),
    );
  });

  objects.set(
    1,
    Buffer.from('<< /Type /Catalog /Pages 2 0 R /PageMode /UseNone >>', 'ascii'),
  );
  objects.set(
    2,
    Buffer.from(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`, 'ascii'),
  );
  objects.set(
    7,
    Buffer.from(
      `<< /Title (GovShield AI - Sovereign Architecture Whitepaper v2.0) /Author (GovShield AI Technologies) /Subject (On-Premises & Air-Gapped Human-Authorized Cyber Defense Architecture) /Creator (GovShield AI Deterministic PDF Builder) /CreationDate (D:20261220000000Z) >>`,
      'ascii',
    ),
  );

  const maxId = 7 + pages.length * 2;
  const chunks: Buffer[] = [];
  // Binary comment marker per PDF 1.4 spec
  chunks.push(Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'binary'));

  const offsets: number[] = new Array(maxId + 1).fill(0);
  let byteOffset = chunks[0].length;

  for (let id = 1; id <= maxId; id++) {
    offsets[id] = byteOffset;
    const body = objects.get(id);
    if (!body) throw new Error(`Missing PDF object ${id}`);
    const objHead = Buffer.from(`${id} 0 obj\n`, 'ascii');
    const objTail = Buffer.from('\nendobj\n', 'ascii');
    chunks.push(objHead, body, objTail);
    byteOffset += objHead.length + body.length + objTail.length;
  }

  const xrefStart = byteOffset;
  const xrefLines: string[] = [`xref\n0 ${maxId + 1}\n`, '0000000000 65535 f \n'];
  for (let id = 1; id <= maxId; id++) {
    xrefLines.push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  const trailer = `trailer\n<< /Size ${maxId + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  chunks.push(Buffer.from(xrefLines.join('') + trailer, 'ascii'));

  return Buffer.concat(chunks);
}

function main(): void {
  const pages = buildWhitepaperPages();
  const pdfBuffer = compilePdf(pages);

  for (const outPath of OUTPUT_PATHS) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, pdfBuffer);
    console.log(`Generated ${path.relative(ROOT, outPath)} (${pdfBuffer.length} bytes, ${pages.length} pages)`);
  }
}

main();
