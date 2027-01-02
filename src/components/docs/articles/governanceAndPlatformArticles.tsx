import React from 'react';
import {
  BulletList,
  NoteBox,
  Paragraph,
  SpecTable,
  StepList,
  SubHeading,
} from '../docArticlePrimitives';
import type { DocArticle } from '../helpCenterArticles';

export const GOVERNANCE_AND_PLATFORM_ARTICLES: DocArticle[] = [
  // =========================================================================
  // 11. NEXTGEN SOC: AI THREAT HUNTING, STIX 2.1 & BGP/ASN
  // =========================================================================
  {
    id: 'nextgen-soc-intel',
    category: 'nextgen_soc',
    titleBn: 'এআই-সহায়তাপ্রাপ্ত থ্রেট হান্টিং, STIX 2.1 ও BGP/ASN সেন্টিনেল',
    titleEn: 'AI-Assisted Threat Hunting, STIX 2.1 & BGP/ASN Sentinel',
    summaryBn:
      'STIX 2.1 ইনডিকেটর কোরিলেশন, অনুমোদিত এক্সটার্নাল সারফেস ও BGP/ASN মনিটরিং এবং প্রম্পট-ইনজেকশন সুরক্ষিত হিউম্যান-রিভিউড হান্টিং।',
    summaryEn:
      'Correlate STIX 2.1 threat indicators, monitor authorized sovereign ASN/BGP routing posture, and run prompt-injection-hardened AI hunt hypotheses with strict fact/hypothesis separation.',
    readTime: '8 min',
    badgeBn: 'থ্রেট ইন্টেল',
    badgeEn: 'Threat Intel',
    relatedDocIds: ['ai-guardrails', 'ai-output-contracts', 'ai-golden-eval', 'adr-006'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          থ্রেট ইন্টেলিজেন্স এবং হান্টিং মডিউলগুলো STIX 2.1 IOC ফিড, অনুমোদিত ASM (Attack Surface Management) স্কোপ এবং
          জাতীয় ASN/BGP রাউটিং অ্যানোমালি একত্রে কোরিলেট করে। প্রতিটি এআই-উৎপাদিত হান্টিং নোটে{' '}
          <strong>যাচাইকৃত তথ্য (Verified Facts)</strong>, <strong>প্রমাণ-সমর্থিত সিদ্ধান্ত</strong> এবং{' '}
          <strong>মডেল অনুমান (Hypotheses)</strong> স্পষ্টভাবে আলাদা থাকে।
        </Paragraph>

        <SubHeading>১. এআই থ্রেট হান্টিং গার্ডরেলস ও সার্বভৌমত্ব</SubHeading>
        <BulletList
          items={[
            'লোকাল-ফার্স্ট ইনফারেন্স: ডিফল্টরূপে অন-প্রিমিস vLLM বা Ollama-তে প্রসেস হয়; অনুমোদন ছাড়া কোনো টেলিমেট্রি বাহ্যিক ক্লাউডে যায় না।',
            'দ্বিভাষিক প্রম্পট-ইনজেকশন প্রতিরক্ষা: Unicode NFKC নরমালাইজেশন, জিরো-উইডথ ক্যারেক্টার অপসারণ এবং ইংরেজি + বাংলা ইনজেকশন ও ChatML ডিলিমিটার ব্লকিং।',
            'স্বয়ংক্রিয় PII ও সিক্রেট রিড্যাকশন: প্রম্পট পাঠানোর আগেই NID, TIN, পাসপোর্ট, JWT ও PEM কী রিড্যাক্ট করা হয়।',
            'সাইটেড ইভেন্ট গ্রাউন্ডিং: এআই-এর cited_event_ids কেবল আসল যাচাইকৃত source_event_ids-এর সাথে ইন্টারসেক্ট করে প্রদর্শিত হয়।',
          ]}
        />

        <NoteBox
          title="অনুমোদিত স্কোপের বাইরে স্ক্যানিং নিষিদ্ধ"
          body="ASM এবং BGP/ASN সেন্টিনেল কেবল সংস্থার অনুমোদিত ও নিবন্ধিত সম্পদ-তালিকা (asset_authorizations) এবং প্রাইভেট/পাবলিক রাউটিং ফিডের ওপর চলে; অননুমোদিত আক্রমণাত্মক স্ক্যানিং কঠোরভাবে নিষিদ্ধ।"
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          The Threat Intelligence &amp; Hunting workspace correlates STIX 2.1 indicators, authorized Attack Surface
          Management (ASM) inventories, and sovereign ASN/BGP route-hijack telemetry. Every AI-assisted hunting brief
          strictly distinguishes <strong>Verified Facts</strong>, <strong>Evidence-Supported Conclusions</strong>,{' '}
          <strong>Model Hypotheses</strong>, and explicit uncertainty bounds.
        </Paragraph>

        <SubHeading>1. Sovereign AI Guardrails for Adversarial Telemetry</SubHeading>
        <BulletList
          items={[
            'Local-First Inference: Defaults to sovereign on-premises vLLM or Ollama pools; zero external cloud egress without explicit tenant governance authorization.',
            'Bilingual Prompt-Injection Defense: Applies Unicode NFKC normalization, strips zero-width/bidi characters, wraps untrusted fields in <UNTRUSTED_TELEMETRY>, and detects English/Bengali + ChatML injection patterns.',
            'Pre-Inference PII & Secret Redaction: Strips national identifiers (NID/TIN), passports, bank PANs, JWTs, and PEM private keys before prompt assembly.',
            'Evidence Grounding: Output cited_event_ids are strictly intersected against verified source_event_ids to prevent fabricated references.',
          ]}
        />

        <NoteBox
          title="Authorized Asset Scope Enforcement"
          body="ASM discovery and BGP/ASN checks operate exclusively against tenant-authorized inventories (asset_authorizations) and passive routing feeds; unauthorized offensive scanning is prohibited."
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: '২০-কেস অ্যাডভারসারিয়াল এআই গোল্ডেন ইভ্যালুয়েশন স্যুইট',
        titleEn: 'Run the 20-Case Adversarial AI Golden Evaluation Gate',
        code: `PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 services/api/eval/run_eval.py`,
        description: 'বাংলা/ইংরেজি প্রম্পট-ইনজেকশন, PII রিড্যাকশন, SSRF ব্লকিং ও ফলব্যাক ১০০% পাস যাচাই করুন।',
        descriptionEn: 'Verify 100% deterministic pass rate across prompt-injection, PII redaction, SSRF, and fallback cases.',
      },
    ],
  },

  // =========================================================================
  // 12. PQC & PASSIVE-ONLY OT/SCADA CRITICAL INFRASTRUCTURE
  // =========================================================================
  {
    id: 'pqc-ot-passive-defense',
    category: 'pqc_critical_infra',
    titleBn: 'পোস্ট-কোয়ান্টাম প্রস্তুতি (FIPS 203/204/205) ও প্যাসিভ-অনলি OT/SCADA নিরাপত্তা',
    titleEn: 'Post-Quantum Readiness (FIPS 203/204/205) & Passive-Only OT/SCADA Defense',
    summaryBn:
      'Harvest-Now-Decrypt-Later (HNDL) ঝুঁকির বিরুদ্ধে ক্রিপ্টোগ্রাফিক ইনভেন্টরি ও মাইগ্রেশন রোডম্যাপ এবং বিদ্যুৎ/জ্বালানি/টেলিকম OT নেটওয়ার্কে HTTP 403 অ্যাক্টিভ-রাইট ইন্টারলক।',
    summaryEn:
      'Track agency cryptographic migration toward NIST FIPS 203/204/205 against HNDL risk while enforcing strict passive-only SPAN/data-diode OT/ICS monitoring with HTTP 403 write interlocks.',
    readTime: '9 min',
    badgeBn: 'জাতীয় অবকাঠামো',
    badgeEn: 'Critical Infra',
    relatedDocIds: ['guide-ot-pqc', 'ops-ir-playbooks', 'comp-bcp-legal'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          জাতীয় বিদ্যুৎ গ্রিড, পানি সরবরাহ, বন্দর ও টেলিযোগাযোগ অবকাঠামোতে (CII) শারীরিক ও জননিরাপত্তা সর্বোচ্চ
          অগ্রাধিকার। তাই GovShield AI-এ OT/ICS/SCADA মনিটরিং ডিফল্টরূপে <strong>সম্পূর্ণ প্যাসিভ (Passive-Only)</strong>
          — SPAN পোর্ট, অপটিক্যাল TAP বা একমুখী ডেটা-ডায়োডের মাধ্যমে কেবল পর্যবেক্ষণ চলে। পাশাপাশি দীর্ঘমেয়াদি সরকারি
          তথ্যের সুরক্ষায় NIST পোস্ট-কোয়ান্টাম ক্রিপ্টোগ্রাফি (PQC) প্রস্তুতি ট্র্যাক করা হয়।
        </Paragraph>

        <SubHeading>১. প্যাসিভ-অনলি OT নিরাপত্তা ও PQC স্ট্যান্ডার্ড ম্যাট্রিক্স</SubHeading>
        <SpecTable
          headers={['ডোমেইন', 'প্রযোজ্য মানদণ্ড / প্রটোকল', 'সিস্টেম-স্তরের নিরাপত্তা এনফোর্সমেন্ট']}
          rows={[
            ['OT/ICS প্যাসিভ মনিটরিং', 'Modbus TCP, DNP3, IEC 60870-5-104, OPC-UA', 'কেবল SPAN/TAP/ডাটা-ডায়োড অ্যানোমালি ডিটেকশন; কোনো অ্যাক্টিভ প্রোব নয়'],
            ['অ্যাক্টিভ কন্ট্রোল ইন্টারলক', 'Purdue Levels 0–2 (PLC / RTU / DCS)', 'যেকোনো অ্যাক্টিভ রাইট/রিসেট রিকোয়েস্ট ব্যাকএন্ড থেকে HTTP 403-এ প্রত্যাখ্যাত'],
            ['PQC Key Encapsulation', 'NIST FIPS 203 (ML-KEM)', 'হাইব্রিড TLS ও কী এক্সচেঞ্জ প্রস্তুতি ইনভেন্টরি (HNDL ঝুঁকি হ্রাস)'],
            ['PQC Digital Signatures', 'NIST FIPS 204 (ML-DSA) · FIPS 205 (SLH-DSA)', 'কোড সাইনিং, লাইসেন্স ও দীর্ঘমেয়াদি WORM অডিট অ্যাঙ্করিং রোডম্যাপ'],
          ]}
        />

        <NoteBox
          title="মানব জীবন ও ফিজিক্যাল সেফটি অগ্রাধিকার"
          body="ইন্ডাস্ট্রিয়াল কন্ট্রোল সিস্টেমে যেকোনো পরিবর্তন কেবল প্ল্যান্টের মনোনীত OT Safety Officer-এর লিখিত অনুমোদন ও ম্যানুয়াল আউট-অব-ব্যান্ড পদ্ধতিতে সম্পন্ন করতে হবে।"
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          In power grids, water utilities, ports, and telecommunications Critical Information Infrastructure (CII),
          human safety and physical process continuity supersede automated cyber response. GovShield AI therefore locks
          OT/ICS/SCADA telemetry to <strong>Passive-Only observation</strong> over SPAN ports, optical TAPs, or
          unidirectional data diodes, while tracking cryptographic inventory readiness for NIST Post-Quantum
          Cryptography (PQC) standards against Harvest-Now-Decrypt-Later (HNDL) threats.
        </Paragraph>

        <SubHeading>1. Passive OT Interlocks & PQC Migration Standards</SubHeading>
        <SpecTable
          headers={['Domain', 'Standards / Protocols', 'Platform Enforcement Posture']}
          rows={[
            ['Passive OT Visibility', 'Modbus TCP, DNP3, IEC 60870-5-104, OPC-UA', 'Passive SPAN/TAP/data-diode anomaly detection only; zero active polling'],
            ['Active Command Interlock', 'Purdue Levels 0–2 (PLC / RTU / DCS)', 'Any active write, reset, or probe request fails closed with HTTP 403'],
            ['PQC Key Encapsulation', 'NIST FIPS 203 (ML-KEM)', 'Cryptographic inventory & hybrid TLS migration tracking against HNDL'],
            ['PQC Digital Signatures', 'NIST FIPS 204 (ML-DSA) · FIPS 205 (SLH-DSA)', 'Roadmap readiness for code signing, offline licenses & long-term WORM'],
          ]}
        />

        <NoteBox
          title="Physical Safety Authority"
          body="No AI engine or automated SOAR playbook may modify industrial controllers. Containment of IT-side threats occurs strictly on the IT side of the Purdue Level 3.5 DMZ; OT actions require explicit written OT Safety Officer sign-off."
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'OT প্যাসিভ-অনলি ইন্টারলক ও PQC ইনভেন্টরি যাচাই',
        titleEn: 'Inspect Passive OT Telemetry & PQC Cryptographic Inventory',
        code: `# Read-only passive OT telemetry observations (authorized tenant)
curl -fsS -H "Authorization: Bearer \${ACCESS_TOKEN}" \\
  "https://console.soc.agency.gov.bd/api/v1/sector/ot-telemetry"

# Audit agency cryptographic inventory for FIPS 203/204/205 migration readiness
curl -fsS -H "Authorization: Bearer \${ACCESS_TOKEN}" \\
  "https://console.soc.agency.gov.bd/api/v1/governance/pqc-inventory"`,
        description: 'প্যাসিভ OT টেলিমেট্রি ও PQC মাইগ্রেশন প্রস্তুতি ইনভেন্টরি রিড-অনলি এন্ডপয়েন্ট থেকে পর্যবেক্ষণ করুন।',
        descriptionEn: 'Query passive OT observations and PQC cryptographic inventory via read-only endpoints.',
      },
    ],
  },

  // =========================================================================
  // 13A. 5-LEVEL AI KILL SWITCH & RUNTIME GOVERNANCE
  // =========================================================================
  {
    id: 'ai-kill-switch-command-guide',
    category: 'platform_governance',
    titleBn: '৫-স্তরের এআই কিল সুইচ ও রানটাইম গভর্নেন্স গাইড',
    titleEn: '5-Level AI Kill Switch & Sovereign Runtime Governance Guide',
    summaryBn:
      'GLOBAL, EXTERNAL_EGRESS, MODEL, FEATURE এবং AGENCY-স্তরের ফেইল-ক্লোজড এআই কিল সুইচ, ইন-ফ্লাইট অ্যাবর্ট, ব্রেক-গ্লাস রিভিউ ও ডুয়াল-কন্ট্রোল পুনঃচালু।',
    summaryEn:
      'Operate the 5-level fail-closed AI kill switch across Global, External Egress, Model, Feature, and Agency scopes with immediate abort, deterministic fallback, and dual-control reactivation.',
    readTime: '9 min',
    badgeBn: 'এআই গভর্নেন্স',
    badgeEn: 'AI Governance',
    relatedDocIds: ['runbook-ai-kill-switch', 'ops-ai-runbook', 'ai-backpressure', 'ops-ai-finops'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          এআই মডেলে হ্যালুসিনেশন, প্রম্পট-ইনজেকশন আক্রমণ বা অননুমোদিত ইগ্রেস সন্দেহ দেখা দিলে অপারেটররা{' '}
          <code className="font-mono">/api/v1/ai/kill-switch/*</code> ব্যবহার করে ১ সেকেন্ডের মধ্যে ৫টি স্বাধীন স্তরে এআই
          কার্যক্রম ফেইল-ক্লোজডভাবে স্থগিত করতে পারেন (Migration <code className="font-mono">015</code> ও{' '}
          <code className="font-mono">ADR-017</code>)।
        </Paragraph>

        <SubHeading>১. ৫-স্তরের কিল সুইচ অগ্রাধিকার ক্রম</SubHeading>
        <SpecTable
          headers={['স্তর', 'স্কোপ', 'প্রভাব ক্ষেত্র', 'কখন ব্যবহার করবেন']}
          rows={[
            ['১', 'GLOBAL', 'সব এজেন্সি, মডেল ও ফিচারে সকল এআই বন্ধ', 'SEV-1 সিস্টেমিক ঝুঁকি বা জাতীয় নির্দেশনা'],
            ['২', 'EXTERNAL_EGRESS', 'বাহ্যিক ক্লাউড এআই কল বন্ধ; লোকাল vLLM/Ollama চালু থাকে', 'সovereign ডেটা লিক সন্দেহ বা এয়ার-গ্যাপ লকডাউন'],
            ['৩', 'MODEL', 'নির্দিষ্ট একটি model_id / version স্থগিত', 'কোনো নির্দিষ্ট ক্যানারি মডেলে ত্রুটি বা স্কিমা ব্যর্থতা'],
            ['৪', 'FEATURE', 'নির্দিষ্ট একটি ফিচার (যেমন sigma_draft) স্থগিত', 'একটি প্রম্পট টেমপ্লেটে টার্গেটেড ইনজেকশন আক্রমণ'],
            ['৫', 'AGENCY', 'নির্দিষ্ট একটি tenant_id-এর এআই স্থগিত', 'কোনো একটি এজেন্সির হোস্টাইল টেলিমেট্রি ফ্লাড'],
          ]}
        />

        <NoteBox
          title="ব্রেক-গ্লাস ও পুনঃচালু নীতি"
          body="SEV-1 জরুরি অবস্থায় breakGlass: true দিয়ে তাৎক্ষণিক GLOBAL হাল্ট করা যায় (২৪ ঘণ্টার মধ্যে স্বাধীন CISO রিভিউ বাধ্যতামূলক)। কিন্তু GLOBAL AI পুনরায় চালু করতে সর্বদা নতুন ফোর-আইজ GLOBAL_AI_REACTIVATION অনুমোদন লাগে। API অচল থাকলে Kubernetes-এ GOVSHIELD_AI_KILL_SWITCH_HARD_OFF=true সেট করুন।"
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          When model hallucinations, hostile prompt-injection waves, or egress anomalies are detected, authorized
          administrators can halt AI inference across five independent scopes via{' '}
          <code className="font-mono">/api/v1/ai/kill-switch/*</code> (Migration <code className="font-mono">015</code>{' '}
          and <code className="font-mono">ADR-017</code>). Active jobs abort immediately and analysts transition
          seamlessly to deterministic Sigma playbooks.
        </Paragraph>

        <SubHeading>1. Five-Level Precedence Hierarchy</SubHeading>
        <SpecTable
          headers={['Level', 'Scope', 'Blast Radius', 'Primary Use Case']}
          rows={[
            ['1', 'GLOBAL', 'Halts all AI inference across every agency, model, and feature', 'SEV-1 systemic compromise or national directive'],
            ['2', 'EXTERNAL_EGRESS', 'Blocks any external AI provider calls; local vLLM/Ollama continues', 'Egress policy lockdown or external enclave anomaly'],
            ['3', 'MODEL', 'Halts one specific model_id / version globally', 'Canary regression or suspected model artifact defect'],
            ['4', 'FEATURE', 'Halts one advisory workflow (e.g., sigma_draft, alert_triage)', 'Targeted prompt injection against one template'],
            ['5', 'AGENCY', 'Halts AI inference for one specific tenant_id', 'Isolated hostile telemetry flood from one tenant'],
          ]}
        />

        <NoteBox
          title="Break-Glass & Dual-Control Reactivation"
          body="Emergency breakGlass: true permits immediate GLOBAL shutdown during active SEV-1 leakage and flags mandatory independent retrospective review. Re-enabling GLOBAL AI always requires a fresh four-eyes GLOBAL_AI_REACTIVATION approval. If the API is unreachable, set GOVSHIELD_AI_KILL_SWITCH_HARD_OFF=true in Kubernetes."
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'স্কোপড এআই কিল সুইচ সক্রিয়করণ ও স্ট্যাটাস যাচাই',
        titleEn: 'Activate Scoped AI Kill Switch & Inspect Status',
        code: `# Activate EXTERNAL_EGRESS lock with mandatory justification (>= 8 chars)
curl -fsS -X POST "https://console.soc.agency.gov.bd/api/v1/ai/kill-switch/activate" \\
  -H "Authorization: Bearer \${SUPERADMIN_MFA_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -d '{"scope":"EXTERNAL_EGRESS","reason":"INC-2026-091: Locking platform to local sovereign vLLM only"}'

# Verify current 5-level kill-switch posture
curl -fsS -H "Authorization: Bearer \${SUPERADMIN_MFA_TOKEN}" \\
  "https://console.soc.agency.gov.bd/api/v1/ai/kill-switch/status"`,
        description: 'মিনিমাম ব্লাস্ট-রেডিয়াসে EXTERNAL_EGRESS বা নির্দিষ্ট ফিচার বন্ধ করে স্ট্যাটাস যাচাই করুন।',
        descriptionEn: 'Halt external AI egress with audit justification and verify active kill-switch state.',
      },
    ],
  },

  // =========================================================================
  // 13B. MULTI-SIEM RULE TRANSPILER & APPROVAL PIPELINE
  // =========================================================================
  {
    id: 'multi-siem-transpiler-guide',
    category: 'platform_governance',
    titleBn: 'মাল্টি-এসআইইএম রুল ট্রান্সপাইলার ও পিয়ার-রিভিউ পাইপলাইন',
    titleEn: 'Multi-SIEM Sigma Rule Transpiler & Peer-Review Pipeline',
    summaryBn:
      'একক Sigma YAML রুলকে Splunk SPL, Elastic KQL/Lucene, Microsoft Sentinel KQL ও QRadar AQL-এ রূপান্তর, ভ্যালিডেশন, পিয়ার রিভিউ এবং সাইনড ডেপ্লয়মেন্ট গেট।',
    summaryEn:
      'Transpile canonical Sigma YAML detections into Splunk SPL, Elastic KQL, Sentinel KQL, and QRadar AQL with deterministic validation, peer review, and approval gating.',
    readTime: '8 min',
    badgeBn: 'ট্রান্সপাইলার',
    badgeEn: 'Transpiler',
    relatedDocIds: ['guide-detection-sigma', 'api-docs', 'db-schema'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          বিভিন্ন সরকারি সংস্থা ও ব্যাংকে ভিন্ন ভিন্ন SIEM প্ল্যাটফর্ম ব্যবহৃত হয়। GovShield AI-এর মাল্টি-এসআইইএম
          ট্রান্সপাইলার (Migration <code className="font-mono">021</code>) একটি প্রমিত Sigma YAML রুলকে লক্ষ্য SIEM
          কোয়েরি ভাষায় রূপান্তর করে এবং পিয়ার রিভিউ ছাড়া কোনো রুলকে প্রোডাকশন-রেডি হতে দেয় না।
        </Paragraph>

        <SubHeading>১. ৫-ধাপের ডিটেকশন প্রমোশন গেট</SubHeading>
        <StepList
          steps={[
            {
              title: 'Sigma খসড়া ও স্কিমা ভ্যালিডেশন',
              detail: 'OCSF 1.1 ফিল্ড ম্যাপিং, MITRE ATT&CK ট্যাগ এবং লগসোর্স যাচাই করে খসড়া তৈরি করুন।',
            },
            {
              title: 'লক্ষ্য SIEM ট্রান্সপাইলেশন (POST /api/v1/transpiler/transpile)',
              detail: 'Splunk SPL, Elastic KQL, Sentinel KQL বা QRadar AQL-এ রূপান্তর করে সিনট্যাক্স ও কোয়েরি-ইনজেকশন নিরাপত্তা যাচাই করুন।',
            },
            {
              title: 'পজিটিভ/নেগেটিভ ফিক্সচার টেস্ট',
              detail: 'নিশ্চিত করুন রুলটি প্রকৃত আক্রমণে অ্যালার্ট দেয় এবং স্বাভাবিক অ্যাডমিন ট্রাফিকে ফলস-পজিটিভ সৃষ্টি করে না।',
            },
            {
              title: 'স্বাধীন পিয়ার রিভিউ ও সাইনড রিলিজ',
              detail: 'ভিন্ন একজন সিনিয়র ডিটেকশন ইঞ্জিনিয়ারের অনুমোদনের পরেই আর্টিফ্যাক্টটি SHA-256 হ্যাশসহ ডেপ্লয়মেন্ট-রেডি হয়।',
            },
          ]}
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          Because government agencies and commercial banks operate heterogeneous SIEM estates, GovShield AI&apos;s
          Multi-SIEM Transpiler (Migration <code className="font-mono">021</code>) compiles canonical Sigma YAML rules
          into target SIEM query dialects while enforcing mandatory validation and peer-review gates before deployment.
        </Paragraph>

        <SubHeading>1. Five-Stage Detection Promotion Pipeline</SubHeading>
        <StepList
          steps={[
            {
              title: 'Canonical Sigma Drafting & Schema Check',
              detail: 'Validate YAML structure, OCSF 1.1 field aliases, MITRE ATT&CK technique tags, and required logsource selectors.',
            },
            {
              title: 'Target SIEM Transpilation (POST /api/v1/transpiler/transpile)',
              detail: 'Compile to Splunk SPL, Elastic KQL, Microsoft Sentinel KQL, or QRadar AQL with strict escaping to prevent query injection.',
            },
            {
              title: 'Positive & Negative Regression Fixtures',
              detail: 'Verify true-positive match on attack fixtures and zero false-positive triggers on benign baseline telemetry.',
            },
            {
              title: 'Independent Peer Review & Signed Artifact Release',
              detail: 'A second senior detection engineer signs off before the transpiled query artifact is hashed (SHA-256) and marked deployment-ready.',
            },
          ]}
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'Sigma রুল ট্রান্সপাইল ও পিয়ার রিভিউ সাবমিশন',
        titleEn: 'Transpile Sigma Rule to Target SIEM Dialects',
        code: `curl -fsS -X POST "https://console.soc.agency.gov.bd/api/v1/transpiler/transpile" \\
  -H "Authorization: Bearer \${ANALYST_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "targetSiem": "elastic_kql",
    "sigmaYaml": "title: Suspicious Encoded PowerShell\\nlogsource:\\n  product: windows\\n  category: process_creation\\ndetection:\\n  selection:\\n    Image|endswith: powershell.exe\\n    CommandLine|contains: -enc\\n  condition: selection"
  }'`,
        description: 'একটি Sigma YAML রুলকে লক্ষ্য SIEM ডায়ালেক্টে রূপান্তর করে ভ্যালিডেশন ফলাফল দেখুন।',
        descriptionEn: 'Transpile a canonical Sigma rule into Elastic KQL via the governed transpiler API.',
      },
    ],
  },

  // =========================================================================
  // 13C. COMMAND & AGENCY PORTAL ADMINISTRATION
  // =========================================================================
  {
    id: 'command-agency-portal-guide',
    category: 'platform_governance',
    titleBn: 'ন্যাশনাল কমান্ড ও এজেন্সি পোর্টাল ব্যবস্থাপনা গাইড',
    titleEn: 'National Command & Agency Portal Administration Guide',
    summaryBn:
      'মাল্টি-এজেন্সি ওভারভিউ, সময়-সীমাবদ্ধ পোর্টাল অ্যাসাইনমেন্ট (Migration 018), তাৎক্ষণিক রিভোকেশন এবং MFA-সুরক্ষিত রিনিউয়াল ওয়ার্কফ্লো।',
    summaryEn:
      'Administer multi-agency oversight, time-bound portal assignments (Migration 018), instant revocations, and step-up MFA renewals across Z2 and Z4 command surfaces.',
    readTime: '7 min',
    badgeBn: 'কমান্ড পোর্টাল',
    badgeEn: 'Command Portal',
    relatedDocIds: ['guide-ciso-command', 'adr-023', 'security', 'migrations'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          ন্যাশনাল কমান্ড পোর্টাল (Zone Z4) প্ল্যাটফর্ম সুপারঅ্যাডমিন ও CISO নেতৃত্বকে একাধিক মন্ত্রণালয় ও সংস্থার পোর্টাল
          অ্যাসাইনমেন্ট কেন্দ্রীয়ভাবে পরিচালনা করার ক্ষমতা দেয়—টেন্যান্ট ডেটা আইসোলেশন অক্ষুণ্ণ রেখেই। প্রতিটি অ্যাসাইনমেন্ট
          সময়-সীমাবদ্ধ (TTL) এবং সার্ভার-সাইডে যাচাইকৃত।
        </Paragraph>

        <SubHeading>১. পোর্টাল অ্যাসাইনমেন্ট লাইফসাইকেল অপারেশনস</SubHeading>
        <BulletList
          items={[
            'লিস্ট ও ফিল্টার: GET /api/v1/admin/portal-assignments ব্যবহার করে স্ট্যাটাস (active, expiring_soon, revoked), এজেন্সি ও পোর্টাল স্কোপ অনুযায়ী অ্যাসাইনমেন্ট পর্যালোচনা করুন।',
            'সময়-সীমাবদ্ধ গ্র্যান্ট: অনির্দিষ্টকালের (perpetual) প্রিভিলেজড অ্যাক্সেসের পরিবর্তে ৩০–৯০ দিনের মেয়াদসহ অ্যাসাইনমেন্ট প্রদান করুন।',
            'MFA-গেটেড রিনিউয়াল: POST /api/v1/admin/portal-assignments/:id/renew-এ ফ্রেশ স্টেপ-আপ MFA এবং নবায়নের কারণ বাধ্যতামূলক।',
            'তাৎক্ষণিক রিভোকেশন: কোনো অপারেটরের বদলি বা রোল পরিবর্তনে সাথে সাথে অ্যাসাইনমেন্ট বাতিল করলে পরবর্তী রিকোয়েস্টেই HTTP 403 কার্যকর হয়।',
          ]}
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          The National Command Portal (Zone Z4) enables platform superadmins and CISO leadership to govern cross-agency
          portal assignments (Migration <code className="font-mono">018</code>) without weakening PostgreSQL
          tenant isolation. Every operator portal grant is explicitly time-bound, server-enforced, and audit-chained.
        </Paragraph>

        <SubHeading>1. Portal Assignment Lifecycle Controls</SubHeading>
        <BulletList
          items={[
            'Filter & Audit Grants: Query GET /api/v1/admin/portal-assignments by status (active, expiring_soon, revoked), tenant scope, and assigned portal.',
            'Time-Bound Least Privilege: Issue 30–90 day bounded portal assignments instead of standing perpetual administrative grants.',
            'MFA-Gated Renewals: POST /api/v1/admin/portal-assignments/:id/renew verifies fresh step-up MFA claims and records operator rationale.',
            'Immediate Revocation: Revoking a transferred or departed operator enforces HTTP 403 on the very next API request.',
          ]}
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'পোর্টাল অ্যাসাইনমেন্ট ফিল্টার ও MFA রিনিউয়াল',
        titleEn: 'List & Renew Time-Bound Portal Assignments (Step-Up MFA)',
        code: `# List expiring portal assignments
curl -fsS -H "Authorization: Bearer \${SUPERADMIN_MFA_TOKEN}" \\
  "https://console.soc.agency.gov.bd/api/v1/admin/portal-assignments?status=expiring_soon"

# Renew an assignment with explicit duration and rationale
curl -fsS -X POST "https://console.soc.agency.gov.bd/api/v1/admin/portal-assignments/\${ASSIGNMENT_ID}/renew" \\
  -H "Authorization: Bearer \${SUPERADMIN_MFA_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -d '{"extendDays":60,"rationale":"Quarterly agency SOC lead roster re-certification"}'`,
        description: 'মেয়াদোত্তীর্ণ হতে যাওয়া পোর্টাল অ্যাসাইনমেন্ট পর্যালোচনা ও MFA-সহ নবায়ন করুন।',
        descriptionEn: 'Audit expiring portal grants and renew them with step-up MFA and recorded rationale.',
      },
    ],
  },

  // =========================================================================
  // 14A. ASSURANCE EVIDENCE VAULT & VAPT GOVERNANCE
  // =========================================================================
  {
    id: 'assurance-evidence-vapt-guide',
    category: 'assurance_resilience',
    titleBn: 'অ্যাশিওরেন্স এভিডেন্স ভল্ট, অ্যাসেসর গ্র্যান্ট ও VAPT ফাইন্ডিং গভর্নেন্স',
    titleEn: 'Assurance Evidence Vault, Assessor Grants & VAPT Finding Governance',
    summaryBn:
      'অ্যাসেসমেন্ট উইন্ডো, SHA-256 হ্যাশ-যাচাইকৃত প্রমাণ আপলোড, বাহ্যিক অ্যাসেসরদের সময়-সীমাবদ্ধ রিড-অনলি গ্র্যান্ট এবং VAPT রেমিডিয়েশন ও রি-টেস্ট ট্র্যাকিং।',
    summaryEn:
      'Manage audit assessment windows, SHA-256 verified evidence artifacts, time-bound read-only external assessor grants, and accredited VAPT remediation workflows.',
    readTime: '8 min',
    badgeBn: 'অ্যাশিওরেন্স ভল্ট',
    badgeEn: 'Assurance Vault',
    relatedDocIds: ['prod-readiness-gates', 'phase8-commercial-iso', 'comp-nist-iso', 'project-status'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          তৃতীয়-পক্ষ VAPT এবং ISO/IEC 27001 নিরীক্ষা পরিচালনায় নিরাপদ প্রমাণ আদান-প্রদান নিশ্চিত করতে{' '}
          <code className="font-mono">/api/v1/assurance/*</code> (Migration <code className="font-mono">019</code>)
          একটি সম্পূর্ণ অডিটেবল ভল্ট প্রদান করে। বাহ্যিক নিরীক্ষকদের কখনোই অ্যাডমিন অ্যাকাউন্ট বা বিস্তৃত নেটওয়ার্ক
          অ্যাক্সেস দেওয়ার প্রয়োজন হয় না।
        </Paragraph>

        <SubHeading>১. অ্যাসেসমেন্ট ও VAPT ক্লোজার ওয়ার্কফ্লো</SubHeading>
        <StepList
          steps={[
            {
              title: 'অ্যাসেসমেন্ট উইন্ডো ও হ্যাশড প্রমাণ সংযুক্তি',
              detail: 'নির্দিষ্ট অডিট সাইকেলের আওতায় কনফিগারেশন স্ন্যাপশট, টেস্ট লগ ও WORM ভেরিফিকেশন রিপোর্ট SHA-256 ডাইজেস্টসহ আপলোড করুন।',
            },
            {
              title: 'সময়-সীমাবদ্ধ রিড-অনলি অ্যাসেসর গ্র্যান্ট',
              detail: 'বাহ্যিক VAPT বা ISMS অ্যাসেসরকে কেবল অনুমোদিত উইন্ডোর জন্য রিড-অনলি স্কোপ দিন, যা মেয়াদ শেষে স্বয়ংক্রিয়ভাবে বাতিল হয়।',
            },
            {
              title: 'VAPT ফাইন্ডিং রেমিডিয়েশন ও রি-টেস্ট সাইন-অফ',
              detail: 'Gate G-09 পূরণের জন্য প্রতিটি Critical ও High ফাইন্ডিং-এর কোড ফিক্স, রিগ্রেশন টেস্ট এবং স্বীকৃত অ্যাসেসরের রি-টেস্ট সাইন-অফ সংরক্ষণ করুন।',
            },
          ]}
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          To streamline external VAPT engagements and Stage 1/Stage 2 ISMS audits without granting standing privileged
          accounts to external parties, <code className="font-mono">/api/v1/assurance/*</code> (Migration{' '}
          <code className="font-mono">019</code>) operates a tenant-isolated Assurance Evidence Vault with cryptographic
          artifact hashing and expiring read-only assessor grants.
        </Paragraph>

        <SubHeading>1. End-to-End Assurance & VAPT Closure Workflow</SubHeading>
        <StepList
          steps={[
            {
              title: 'Open Assessment Window & Upload Hashed Evidence',
              detail: 'Attach configuration snapshots, migration verification outputs, and WORM chain proofs with server-computed SHA-256 digests.',
            },
            {
              title: 'Issue Time-Bound Read-Only Assessor Grants',
              detail: 'Scope external assessors strictly to read-only inspection of the active window with automatic expiry and full access logging.',
            },
            {
              title: 'Track VAPT Remediation & Independent Re-Test Sign-Off',
              detail: 'Close Gate G-09 only after zero Critical and zero High findings remain open with signed assessor re-test attestation archived.',
            },
          ]}
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'অ্যাশিওরেন্স এভিডেন্স ও VAPT ফাইন্ডিং তালিকা যাচাই',
        titleEn: 'Inspect Assurance Evidence & Open VAPT Findings',
        code: `curl -fsS -H "Authorization: Bearer \${AUDITOR_MFA_TOKEN}" \\
  "https://console.soc.agency.gov.bd/api/v1/assurance/evidence"

curl -fsS -H "Authorization: Bearer \${AUDITOR_MFA_TOKEN}" \\
  "https://console.soc.agency.gov.bd/api/v1/assurance/vapt-findings"`,
        description: 'টেন্যান্ট-আবদ্ধ অ্যাশিওরেন্স এভিডেন্স ও VAPT রেমিডিয়েশন স্ট্যাটাস পর্যালোচনা করুন।',
        descriptionEn: 'Retrieve tenant-scoped assurance evidence artifacts and tracked VAPT remediation items.',
      },
    ],
  },

  // =========================================================================
  // 14B. FEDERATED BENCHMARKING & PRIVACY-PRESERVING AGGREGATES
  // =========================================================================
  {
    id: 'federated-benchmarking-guide',
    category: 'assurance_resilience',
    titleBn: 'ফেডারেটেড বেঞ্চমার্কিং ও গোপনীয়তা-সুরক্ষিত জাতীয় সমষ্টি',
    titleEn: 'Federated Benchmarking & Privacy-Preserving National Aggregates',
    summaryBn:
      'স্পষ্ট অপ্ট-ইন সম্মতি, k-অ্যানোনিমাস সেক্টর সমষ্টি (Migration 020) এবং শূন্য কাঁচা টেলিমেট্রি প্রকাশের মাধ্যমে জাতীয় সাইবার পস্চার তুলনামূলক বিশ্লেষণ।',
    summaryEn:
      'Compare sector cyber posture across ministries and banks using explicit opt-in consent, k-anonymous aggregates (Migration 020), and zero cross-tenant raw telemetry exposure.',
    readTime: '6 min',
    badgeBn: 'বেঞ্চমার্ক',
    badgeEn: 'Benchmarking',
    relatedDocIds: ['guide-ciso-command', 'db-schema', 'migrations'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          ফেডারেটেড বেঞ্চমার্কিং (Migration <code className="font-mono">020</code>) বিভিন্ন মন্ত্রণালয় ও ব্যাংকিং
          প্রতিষ্ঠানকে তাদের অ্যালার্ট ট্রায়াজ গতি, প্যাচ হাইজিন এবং কন্ট্রোল পরিপক্বতা সেক্টর গড়ের সাথে তুলনা করতে দেয়—কোনো
          সংস্থার ব্যক্তিগত ঘটনা, IP বা দুর্বলতার বিবরণ অন্য সংস্থার কাছে প্রকাশ না করেই।
        </Paragraph>

        <SubHeading>১. গোপনীয়তা ও সম্মতি গ্যারান্টি</SubHeading>
        <BulletList
          items={[
            'স্পষ্ট অপ্ট-ইন সম্মতি (Opt-In Only): /api/v1/benchmarks/tenant/consent-এ Agency Admin-এর সক্রিয় সম্মতি না থাকলে কোনো মেট্রিক সমষ্টিতে যুক্ত হয় না।',
            'k-অ্যানোনিমিটি থ্রেশহোল্ড: ন্যূনতম অংশগ্রহণকারী সংস্থার সংখ্যা পূর্ণ না হলে সেক্টর সমষ্টি প্রদর্শন করা হয় না যাতে একক সংস্থাকে শনাক্ত করা অসম্ভব থাকে।',
            'যেকোনো সময় অপ্ট-আউট: সংস্থা যেকোনো মুহূর্তে সম্মতি প্রত্যাহার করতে পারে এবং প্রতিটি সাবমিশন ও কুয়েরি অডিট লেজারে সংরক্ষিত হয়।',
          ]}
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          Federated Benchmarking (Migration <code className="font-mono">020</code>) allows ministries, central agencies,
          and scheduled banks to compare triage velocity, patch posture, and control maturity against anonymized sector
          medians without exposing raw alerts, IP addresses, or vulnerability details across tenant boundaries.
        </Paragraph>

        <SubHeading>1. Privacy & Consent Guarantees</SubHeading>
        <BulletList
          items={[
            'Explicit Opt-In Consent: Zero tenant metrics enter national aggregates unless an Agency Admin explicitly opts in via /api/v1/benchmarks/tenant/consent.',
            'k-Anonymity Floor: Sector cohorts suppress output whenever active participant counts fall below the minimum k-anonymity threshold.',
            'Revocable & Audited: Tenants can withdraw consent at any time; every opt-in, metric contribution, and aggregate read is recorded in the WORM audit trail.',
          ]}
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'বেঞ্চমার্ক অপ্ট-ইন সম্মতি ও k-অ্যানোনিমাস সমষ্টি পর্যালোচনা',
        titleEn: 'Manage Opt-In Benchmark Consent & Query Anonymized Aggregates',
        code: `# Update explicit opt-in consent for the authenticated agency tenant
curl -fsS -X PUT "https://console.soc.agency.gov.bd/api/v1/benchmarks/tenant/consent" \\
  -H "Authorization: Bearer \${AGENCY_ADMIN_MFA_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -d '{"optIn":true,"sector":"banking_cii"}'

# Fetch k-anonymous sector benchmark summary
curl -fsS -H "Authorization: Bearer \${AGENCY_ADMIN_MFA_TOKEN}" \\
  "https://console.soc.agency.gov.bd/api/v1/benchmarks/aggregates?sector=banking_cii"`,
        description: 'স্পষ্ট সম্মতি নির্ধারণ করে গোপনীয়তা-সুরক্ষিত সেক্টর বেঞ্চমার্ক দেখুন।',
        descriptionEn: 'Record tenant benchmark consent and inspect k-anonymous sector posture aggregates.',
      },
    ],
  },

  // =========================================================================
  // 14C. SOVEREIGN BACKUPS, DR DRILLS & DEVICE REGISTRY
  // =========================================================================
  {
    id: 'sovereign-backups-devices-guide',
    category: 'assurance_resilience',
    titleBn: 'সভরেন এনক্রিপ্টেড ব্যাকআপ, DR রিস্টোর ড্রিল ও ক্লায়েন্ট ডিভাইস রেজিস্ট্রি',
    titleEn: 'Sovereign Encrypted Backups, DR Restore Drills & Client Device Registry',
    summaryBn:
      'Encrypt-then-MAC (age) ব্যাকআপ, সার্ভার-যাচাইকৃত রিস্টোর ড্রিল (RESTORE_TESTED), WORM চেইন পুনঃযাচাই এবং নিবন্ধিত অপারেটর ডিভাইস রিভোকেশন।',
    summaryEn:
      'Operate age/Encrypt-then-MAC sovereign backups, server-verified isolated restore drills (RESTORE_TESTED), WORM chain verification, and operator device revocation.',
    readTime: '9 min',
    badgeBn: 'ব্যাকআপ ও DR',
    badgeEn: 'Backups & DR',
    relatedDocIds: ['ops-backup-dr', 'runbook-slo-observability', 'comp-bcp-legal', 'runbooks'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          ডাটাবেজ দুর্নীতি, ডাটা সেন্টার বিভ্রাট বা র‍্যানসমওয়্যার থেকে পুনরুদ্ধারের জন্য GovShield AI PostgreSQL 16 +
          TimescaleDB, Keycloak 26 রিয়েলম, NATS JetStream কনফিগ এবং MinIO WORM বাকেটের সম্পূর্ণ এনক্রিপ্টেড ব্যাকআপ ও
          ফেইল-ক্লোজড রিস্টোর স্ক্রিপ্ট সরবরাহ করে (লক্ষ্য: <strong>RPO &lt;= ৬ ঘণ্টা, RTO &lt;= ৩০ মিনিট</strong>)।
        </Paragraph>

        <SubHeading>১. ব্যাকআপ ভেরিফিকেশন ও ডিভাইস রেজিস্ট্রি নীতিমালা</SubHeading>
        <SpecTable
          headers={['কন্ট্রোল', 'এন্ডপয়েন্ট / স্ক্রিপ্ট', 'নিরাপত্তা ইনভেরিয়েন্ট']}
          rows={[
            ['এনক্রিপ্টেড ব্যাকআপ', 'infrastructure/dr/backup-sovereign-state.sh', 'age / Encrypt-then-MAC + SHA-256 ম্যানিফেস্ট; ডেক্রিপশন কী অফলাইনে সংরক্ষিত'],
            ['ফেইল-ক্লোজড রিস্টোর', 'infrastructure/dr/restore-sovereign-state.sh', 'MAC অমিল বা verify_audit_worm_chain() != 0 হলে তাৎক্ষণিক অ্যাবর্ট'],
            ['ড্রিল ভেরিফিকেশন', 'POST /api/v1/operations/backups/:id/drill', 'সার্ভার আইসোলেটেড ডিরেক্টরিতে টেস্ট করে RESTORE_TESTED নির্ধারণ করে (ক্লায়েন্ট দাবি HTTP 400)'],
            ['ডিভাইস রিভোকেশন', 'POST /api/v1/devices/:deviceId/revoke', 'হারানো বা কম্প্রোমাইজড অপারেটর ল্যাপটপ/ক্লায়েন্ট তাৎক্ষণিকভাবে বাতিল করে'],
          ]}
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          GovShield AI protects national SOC continuity against datacenter failure, storage corruption, and ransomware
          through authenticated encrypted backup and fail-closed restore scripts spanning PostgreSQL 16 + TimescaleDB,
          Keycloak 26 realms, NATS JetStream configs, and MinIO WORM buckets (targets:{' '}
          <strong>RPO &lt;= 6h, RTO &lt;= 30m</strong>), paired with an audited operator client device registry.
        </Paragraph>

        <SubHeading>1. Backup Verification & Client Device Controls</SubHeading>
        <SpecTable
          headers={['Control', 'Script / Endpoint', 'Security Invariant']}
          rows={[
            ['Encrypted Snapshot', 'infrastructure/dr/backup-sovereign-state.sh', 'age / Encrypt-then-MAC + SHA-256 manifest; private decryption key kept offline'],
            ['Fail-Closed Restore', 'infrastructure/dr/restore-sovereign-state.sh', 'Aborts immediately on MAC/checksum failure or verify_audit_worm_chain() != 0'],
            ['Server Drill Gate', 'POST /api/v1/operations/backups/:id/drill', 'Server validates SHA-256 readback & isolated restore (client-asserted VERIFIED -> HTTP 400)'],
            ['Device Revocation', 'POST /api/v1/devices/:deviceId/revoke', 'Immediately revokes lost or compromised operator workstation credentials'],
          ]}
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'এনক্রিপ্টেড DR ব্যাকআপ, রিস্টোর ড্রাই-রান ও ডিভাইস রিভোকেশন',
        titleEn: 'Run Sovereign DR Backup/Restore Dry-Run & Revoke Device',
        code: `# 1. Validate sovereign backup & restore scripts (dry-run)
DRY_RUN=1 bash infrastructure/dr/backup-sovereign-state.sh /var/backups/govshield
DRY_RUN=1 bash infrastructure/dr/restore-sovereign-state.sh /var/backups/govshield/latest.tar.gz.age

# 2. Revoke a compromised operator client device (MFA required)
curl -fsS -X POST "https://console.soc.agency.gov.bd/api/v1/devices/\${DEVICE_ID}/revoke" \\
  -H "Authorization: Bearer \${SUPERADMIN_MFA_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -d '{"reason":"Workstation reported lost during field deployment"}'`,
        description: 'ব্যাকআপ/রিস্টোর স্ক্রিপ্ট যাচাই এবং অপারেটর ডিভাইস রিভোকেশন কমান্ড।',
        descriptionEn: 'Validate DR scripts in dry-run mode and revoke a compromised registered client device.',
      },
    ],
  },

  // =========================================================================
  // 15. SYSTEM MASTER DOCS CATALOG (66 REPOSITORY MARKDOWN DOCS)
  // =========================================================================
  {
    id: 'system-docs-master-catalog',
    category: 'system_docs',
    titleBn: 'মাস্টার টেকনিক্যাল ডকুমেন্টেশন, অপারেটর ম্যানুয়াল, ADR ও রানবুক ক্যাটালগ',
    titleEn: 'Master Technical Documentation, Operator Manuals, ADRs & Runbooks Catalog',
    summaryBn:
      'রিপোজিটরি ডিস্ক থেকে সরাসরি লোড হওয়া ৭৩টি অনুমোদিত Markdown (.md) স্পেসিফিকেশন, অপারেটর গাইড, এআই গার্ডরেলস, ADR এবং সীমাবদ্ধ অপারেশনাল রানবুক।',
    summaryEn:
      'Browse and search all 73 repository-backed Markdown (.md) engineering specifications, operator manuals, AI safety standards, Architecture Decision Records, and server-gated runbooks.',
    readTime: 'Live',
    badgeBn: '৭৩টি মাস্টার ডক',
    badgeEn: '73 Master Docs',
    relatedDocIds: ['architecture', 'adr-015', 'adr-016', 'adr-017', 'adr-018-licensing', 'adr-019', 'adr-020', 'adr-021', 'adr-022', 'adr-023'],
    contentBn: (
      <div className="space-y-3">
        <Paragraph>
          নিচের লাইভ রিডার সরাসরি সার্ভার ডিস্ক থেকে অনুমোদিত <code className="font-mono">.md</code> ডকুমেন্ট পাঠ করে
          এবং কোনো অপ্রমাণিত HTML ইনজেকশন ছাড়া নিরাপদভাবে রেন্ডার করে। পাবলিক আর্কিটেকচার, অপারেটর ম্যানুয়াল, AI
          স্ট্যান্ডার্ড ও ADR সবার জন্য উন্মুক্ত; অভ্যন্তরীণ সিকিউরিটি, ডাটাবেজ স্কিমা ও জরুরি রানবুক সার্ভার-যাচাইকৃত
          অপারেটর সাইন-ইনের মাধ্যমে সুরক্ষিত থাকে।
        </Paragraph>
        <NoteBox
          title="দ্রুত অনুসন্ধান ও লাইভ সিঙ্ক"
          body="ক্যাটালগ ফিল্টার বক্সে ডকুমেন্টের নাম, docId (যেমন adr-006, guide-soc-analyst, ops-backup-dr) অথবা ট্রাস্ট জোন (Z1–Z4) লিখে তাৎক্ষণিকভাবে যেকোনো মাস্টার স্পেসিফিকেশন খুলুন।"
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-3">
        <Paragraph>
          The embedded Master Docs Reader streams all 73 allowlisted <code className="font-mono">.md</code> files
          directly from the repository disk with safe React rendering (zero raw HTML injection). Public architecture
          specifications, operator manuals, AI standards, and ADRs are open to all visitors; internal security
          policies, database schemas, and incident runbooks remain strictly gated behind verified operator
          authentication.
        </Paragraph>
        <NoteBox
          title="Live Filtering & Disk Refresh"
          body="Use the inline filter box below to search by title, docId (for example adr-006, guide-soc-analyst, ops-backup-dr), category, or trust zone (Z1–Z4), and toggle Live Sync inside the modal viewer to pull real-time updates."
        />
      </div>
    ),
  },
];
