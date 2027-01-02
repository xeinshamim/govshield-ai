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

export const SOC_FORENSICS_OPERATIONS_ARTICLES: DocArticle[] = [
  // =========================================================================
  // 4. SOC ANALYST MANUAL
  // =========================================================================
  {
    id: 'soc-analyst-manual',
    category: 'soc_manual',
    titleBn: 'SOC অ্যানালিস্ট ইউজার ম্যানুয়াল ও ইনসিডেন্ট ট্রায়াজ ওয়ার্কফ্লো',
    titleEn: 'SOC Analyst Operations Manual & Incident Triage Workflow',
    summaryBn:
      'অ্যালার্ট কিউ ট্রায়াজ, OCSF 1.1 ইভেন্ট ও traceparent যাচাই, লোকাল এআই ফরেনসিক ব্রিফিং, কেস প্রমোশন এবং হিউম্যান-ইন-দ্য-লুপ কনটেইনমেন্টের সম্পূর্ণ এসওপি।',
    summaryEn:
      'Complete SOC analyst SOP covering alert queue triage, OCSF 1.1 & W3C traceparent verification, advisory sovereign AI briefs, case promotion, and human-approved containment.',
    readTime: '11 min',
    badgeBn: 'SOC ম্যানুয়াল',
    badgeEn: 'SOC Manual',
    relatedDocIds: ['guide-soc-analyst', 'runbooks', 'ops-ir-playbooks', 'ai-output-contracts'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          প্রতিটি SOC অ্যানালিস্টকে Keycloak 26 OIDC PKCE + MFA সেশনের মাধ্যমে Enterprise Security Console-এ প্রবেশ
          করতে হয়। কনসোলে প্রদর্শিত প্রতিটি অ্যালার্ট PostgreSQL Row-Level Security দ্বারা সার্ভার-সাইডে টেন্যান্ট-আবদ্ধ
          থাকে এবং প্রতিটি ট্রায়াজ সিদ্ধান্ত SHA-256 WORM অডিট লেজারে স্থায়ীভাবে সংরক্ষিত হয়।
        </Paragraph>

        <SubHeading>১. সিভিয়ারিটি ও এসকালেশন SLA ম্যাট্রিক্স</SubHeading>
        <SpecTable
          headers={['সিভিয়ারিটি', 'দৃষ্টান্ত', 'অ্যাকনলেজ লক্ষ্য', 'অনুমোদনকারী কর্তৃপক্ষ']}
          rows={[
            ['SEV-1 (জাতীয় জরুরি)', 'CII র‍্যানসমওয়্যার, ক্রস-টেন্যান্ট ব্রিচ, WORM চেইন অসামঞ্জস্য', '<= ৫ মিনিট', 'National CISO + Platform Superadmin'],
            ['SEV-2 (উচ্চ)', 'নিশ্চিত C2 বিকনিং, প্রিভিলেজড অ্যাকাউন্ট কম্প্রোমাইজ', '<= ১৫ মিনিট', 'SOC Lead + Agency Admin'],
            ['SEV-3 (মাঝারি)', 'ল্যাটারাল স্ক্যান, কালেক্টর ডিগ্রেডেশন, এজেন্ট হার্টবিট বিঘ্ন', '<= ৬০ মিনিট', 'L2 SOC Analyst'],
            ['SEV-4 (নিম্ন)', 'পলিসি হাইজিন সতর্কতা, ফলস-পজিটিভ টিউনিং', '<= ২৪ ঘণ্টা', 'L1 SOC Analyst'],
          ]}
        />

        <SubHeading>২. ৫-ধাপের প্রমাণ-ভিত্তিক ট্রায়াজ প্রক্রিয়া</SubHeading>
        <StepList
          steps={[
            {
              title: 'প্রভেন্যান্স ও OCSF ফিল্ড যাচাই করুন',
              detail:
                'অ্যালার্টের tenant_id, agent_id, MITRE ATT&CK টেকনিক এবং payload.traceparent যাচাই করে উৎস হোস্ট নিশ্চিত করুন।',
            },
            {
              title: 'সovereign AI অ্যাডভাইজরি ব্রিফ তৈরি করুন (ঐচ্ছিক)',
              detail:
                'POST /api/v1/alerts/{id}/ai-brief ব্যবহার করে দ্বিভাষিক (BN/EN) সারাংশ নিন। আউটপুটে Verified Facts, Model Hypotheses এবং prompt_injection_detected ফ্ল্যাগ আলাদাভাবে প্রদর্শিত হয়।',
            },
            {
              title: 'ট্রায়াজ স্ট্যাটাস হালনাগাদ ও কেস প্রমোশন',
              detail:
                'PATCH /api/v1/alerts/{id}/triage দিয়ে in_progress বা escalated চিহ্নিত করুন এবং সত্যিকারের হুমকি হলে কেস খুলে ফরেনসিক এভিডেন্স সংযুক্ত করুন।',
            },
            {
              title: 'ডুয়াল-কন্ট্রোল কনটেইনমেন্ট প্রস্তাবনা জমা দিন',
              detail:
                'উচ্চ-ঝুঁকিপূর্ণ অ্যাকশনের জন্য POST /api/v1/approvals/requests জমা দিন। স্বাধীন দ্বিতীয় অনুমোদনকারীর MFA স্বাক্ষরের আগে কোনো কনটেইনমেন্ট কার্যকর হবে না।',
            },
            {
              title: 'ক্লোজার ও রিগ্রেশন Sigma রুল নথিভুক্তি',
              detail:
                'মূল কারণ, প্রমাণ হ্যাশ এবং পুনরাবৃত্তি রোধে নতুন Sigma রুল প্রস্তাবনা কেস ক্লোজারের সাথে সংরক্ষণ করুন।',
            },
          ]}
        />

        <NoteBox
          title="এআই কেবল পরামর্শদাতা (Advisory Only)"
          body="GPU ওভারলোড বা কিল সুইচ সক্রিয় থাকলে AI এন্ডপয়েন্ট স্বয়ংক্রিয়ভাবে ডিটারমিনিস্টিক Sigma প্লেবুকে (govshield-rule-playbook-v1) ফলব্যাক করে, ফলে SOC অপারেশন কখনো ব্যাহত হয় না।"
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          SOC analysts authenticate via Keycloak 26 OIDC PKCE with MFA into the Enterprise Security Console. Every alert
          row is strictly tenant-bound via PostgreSQL Row-Level Security, and every triage mutation appends an immutable
          entry to the SHA-256 WORM audit ledger.
        </Paragraph>

        <SubHeading>1. Severity Triage & Escalation Targets</SubHeading>
        <SpecTable
          headers={['Severity', 'Representative Triggers', 'Acknowledge Target', 'Escalation Authority']}
          rows={[
            ['SEV-1 (National Critical)', 'Active CII ransomware, WORM chain break, AI leakage indicator', '<= 5 min', 'National CISO + Platform Superadmin'],
            ['SEV-2 (High)', 'Confirmed C2 beaconing, compromised privileged account, FIM tamper', '<= 15 min', 'SOC Lead + Agency Admin'],
            ['SEV-3 (Medium)', 'Lateral port scan, degraded collector, stale agent heartbeat', '<= 60 min', 'L2 SOC Analyst'],
            ['SEV-4 (Low)', 'Policy hygiene advisory, benign signature tuning', '<= 24 hours', 'L1 SOC Analyst'],
          ]}
        />

        <SubHeading>2. Five-Step Evidence-Backed Triage SOP</SubHeading>
        <StepList
          steps={[
            {
              title: 'Verify Event Provenance & Trace Context',
              detail:
                'Inspect tenant_id, agent_id, normalized OCSF 1.1 fields, and W3C traceparent to correlate host telemetry across Go Ingest and FastAPI logs.',
            },
            {
              title: 'Generate Advisory Sovereign AI Brief',
              detail:
                'Call POST /api/v1/alerts/{id}/ai-brief for a structured bilingual brief separating Verified Facts, Cited Event IDs, Model Hypotheses, and any prompt_injection_detected warnings.',
            },
            {
              title: 'Update Triage State & Promote to Case',
              detail:
                'Transition alert status via PATCH /api/v1/alerts/{id}/triage and bind confirmed incidents to a formal Case ID with preserved WORM evidence hashes.',
            },
            {
              title: 'Submit Four-Eyes Containment Proposal',
              detail:
                'High-impact containment requests go through POST /api/v1/approvals/requests and require an independent MFA-verified approver before execution.',
            },
            {
              title: 'Document Root Cause & Detection Regression',
              detail:
                'Record remediation verification, export the signed incident dossier, and file any new Sigma detection rules for peer review.',
            },
          ]}
        />

        <NoteBox
          title="Advisory-Only AI & Guaranteed Continuity"
          body="AI briefs always return advisory_only=true and human_approval_required=true. Under GPU saturation or an active kill switch, GovShield degrades transparently to deterministic Sigma playbooks (govshield-rule-playbook-v1)."
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'টেন্যান্ট-স্কোপড অ্যালার্ট লিস্ট, ট্রায়াজ ও এআই ব্রিফ (API)',
        titleEn: 'List Tenant Alerts, Triage & Request Sovereign AI Brief',
        code: `# 1. List open high-severity alerts (bounded pagination)
curl -fsS -H "Authorization: Bearer \${ACCESS_TOKEN}" \\
  "https://console.soc.agency.gov.bd/api/v1/alerts?limit=50&offset=0"

# 2. Request grounded sovereign AI brief (advisory only)
curl -fsS -X POST -H "Authorization: Bearer \${ACCESS_TOKEN}" \\
  "https://console.soc.agency.gov.bd/api/v1/alerts/\${ALERT_ID}/ai-brief"

# 3. Record analyst triage decision
curl -fsS -X PATCH -H "Authorization: Bearer \${ACCESS_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -d '{"status":"in_progress","analyst_note":"Correlated Sysmon EID 1 + FIM hash drift; promoted to Case."}' \\
  "https://console.soc.agency.gov.bd/api/v1/alerts/\${ALERT_ID}/triage"`,
        description: 'বৈধ OIDC Bearer টোকেন দিয়ে অ্যালার্ট যাচাই, AI ব্রিফ ও ট্রায়াজ আপডেট করুন।',
        descriptionEn: 'Query bounded alerts, request a grounded advisory brief, and submit a triage update.',
      },
    ],
  },

  // =========================================================================
  // 5. THREAT RADAR & FIM SANDBOX (LAB)
  // =========================================================================
  {
    id: 'threat-radar-fim-sandbox',
    category: 'radar_sim',
    titleBn: 'থ্রেট রাডার, Sigma ডিটেকশন টেস্ট ও FIM স্যান্ডবক্স (ল্যাব পরিবেশ)',
    titleEn: 'Threat Radar, Sigma Validation & FIM Sandbox (Isolated Lab Mode)',
    summaryBn:
      'প্রোডাকশন ডেটা থেকে সম্পূর্ণ বিচ্ছিন্ন ল্যাব নেমস্পেসে পজিটিভ/নেগেটিভ Sigma রুল পরীক্ষা, FIM হ্যাশ-ড্রিফট যাচাই এবং ড্রাই-রান সিমুলেশন পরিচালনার পদ্ধতি।',
    summaryEn:
      'Run positive and negative Sigma rule validations, file-integrity hash drift exercises, and dry-run radar scenarios inside isolated non-production lab namespaces.',
    readTime: '7 min',
    badgeBn: 'ল্যাব স্যান্ডবক্স',
    badgeEn: 'Lab Sandbox',
    relatedDocIds: ['guide-detection-sigma', 'testing', 'ai-golden-eval'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          ডিটেকশন ইঞ্জিনিয়ার ও নতুন SOC অ্যানালিস্টদের প্রশিক্ষণ এবং Sigma রুলের ফলস-পজিটিভ যাচাইকরণের জন্য GovShield
          AI-এ বিচ্ছিন্ন ল্যাব ও ড্রাই-রান ওয়ার্কফ্লো নির্ধারিত রয়েছে। ল্যাব ইভেন্ট কখনোই প্রোডাকশন এজেন্সির WORM
          ইনসিডেন্ট বা কমপ্লায়েন্স রিপোর্টে মিশ্রিত হয় না।
        </Paragraph>

        <SubHeading>১. ল্যাব আইসোলেশন ও ভ্যালিডেশন নিয়মাবলি</SubHeading>
        <BulletList
          items={[
            'পৃথক ল্যাব টেন্যান্ট আইডি: সব স্যান্ডবক্স মহড়া নির্ধারিত নন-প্রোডাকশন টেন্যান্ট স্কোপে PostgreSQL RLS-সহ পরিচালিত হয়।',
            'পজিটিভ ও নেগেটিভ ফিক্সচার: প্রতিটি Sigma রুল প্রমোশনের আগে অন্তত ১টি পজিটিভ (ম্যাচ হওয়া উচিত) ও ১টি নেগেটিভ (ম্যাচ হওয়া অনুচিত) OCSF ফিক্সচারে উত্তীর্ণ হতে হবে।',
            'নিরাপদ FIM টেস্ট: ক্রিটিক্যাল সিস্টেম ফাইলের বদলে /tmp/govshield-fim-lab/ ডিরেক্টরিতে পরীক্ষামূলক ফাইল পরিবর্তন করে SHA-256 ড্রিফট যাচাই করুন।',
            'ড্রাই-রান অডিট ট্রেইল: প্রতিটি ল্যাব এক্সিকিউশন ফলাফল নির্ণায়ক (deterministic) আউটপুটসহ রেকর্ড হয় এবং কোনো বাহ্যিক নেটওয়ার্ক অ্যাকশন চালায় না।',
          ]}
        />

        <NoteBox
          title="প্রোডাকশন সেপারেশন নীতি"
          body="কখনোই প্রোডাকশন এজেন্সি টেন্যান্টে সিন্থেটিক আক্রমণ ফিক্সচার ইনজেক্ট করবেন না। অনুমোদিত পার্পল-টিম মহড়ার জন্য আলাদা ল্যাব টেন্যান্ট ও প্রি-অ্যাপ্রুভড চেঞ্জ টিকিট ব্যবহার করুন।"
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          GovShield AI provides isolated lab and dry-run verification workflows so detection engineers and new SOC
          analysts can validate Sigma rules, File Integrity Monitoring (FIM) alerts, and threat radar triage flows
          without polluting production incident queues or compliance metrics.
        </Paragraph>

        <SubHeading>1. Lab Isolation & Deterministic Validation Rules</SubHeading>
        <BulletList
          items={[
            'Dedicated Lab Tenant Boundary: All training and rule-validation fixtures execute inside a dedicated non-production tenant isolated by PostgreSQL RLS.',
            'Positive & Negative Fixtures Required: Every Sigma rule candidate must pass deterministic positive (must match) and negative (must not alert) OCSF test cases before peer review.',
            'Safe FIM Drift Testing: Verify SHA-256 FIM alerting against a dedicated test watch directory (/tmp/govshield-fim-lab/) rather than modifying production system binaries.',
            'Zero External Side Effects: Lab runs execute strictly in dry-run mode and never invoke external SOAR connectors or production alerting channels.',
          ]}
        />

        <NoteBox
          title="Strict Production Separation"
          body="Never inject synthetic attack telemetry into an active agency production tenant. Always target a provisioned lab tenant backed by an authorized exercise ticket."
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'Python ডিটেকশন ইঞ্জিন ও Sigma রুল টেস্ট স্যুইট',
        titleEn: 'Run Sigma Detection & Correlation Verification Suite',
        code: `PYTHONPATH=services/api GOVSHIELD_TESTING=1 \\
  python3 -m unittest discover -s services/api/tests -p "test_*sigma*.py" -v

# Verify FIM SHA-256 drift inside an isolated test watch directory
mkdir -p /tmp/govshield-fim-lab
sha256sum /etc/hosts > /tmp/govshield-fim-lab/canary.conf
echo "# lab-fim-drift-check" >> /tmp/govshield-fim-lab/canary.conf`,
        description: 'প্রোডাকশন প্রভাব ছাড়াই Sigma ম্যাচিং এবং FIM হ্যাশ-ড্রিফট যাচাই করুন।',
        descriptionEn: 'Verify Sigma correlation rules and FIM hash-drift detection safely in lab mode.',
      },
    ],
  },

  // =========================================================================
  // 6. FOUR-EYES DUAL-CONTROL APPROVALS & CLI
  // =========================================================================
  {
    id: 'four-eyes-approvals-cli',
    category: 'approvals_cli',
    titleBn: 'ফোর-আইজ ডুয়াল-কন্ট্রোল অনুমোদন ও অপারেটর CLI ওয়ার্কফ্লো',
    titleEn: 'Four-Eyes Dual-Control Approvals & Privileged Operator CLI',
    summaryBn:
      'উচ্চ-প্রভাব অপারেশন, গ্লোবাল AI কিল সুইচ ও কনটেইনমেন্টে আলাদা প্রস্তাবক ও অনুমোদনকারী (Separation of Duties), স্টেপ-আপ MFA এবং সিঙ্গল-ইউজ এক্সিকিউশন টোকেন।',
    summaryEn:
      'Server-enforced separation of duties, step-up MFA validation, SHA-256 payload hashing, and single-use execution for all high-impact SOC and platform actions.',
    readTime: '8 min',
    badgeBn: 'ডুয়াল-কন্ট্রোল',
    badgeEn: 'Dual Control',
    relatedDocIds: ['guide-ciso-command', 'runbooks', 'release-rollback', 'api-docs'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          একক অপারেটর অ্যাকাউন্ট কম্প্রোমাইজড হলেও যাতে জাতীয় নিরাপত্তা অবকাঠামো ক্ষতিগ্রস্ত না হয়, সেজন্য GovShield
          AI সকল উচ্চ-ঝুঁকিপূর্ণ অ্যাকশনে সার্ভার-এনফোর্সড <strong>ফোর-আইজ ডুয়াল-কন্ট্রোল</strong> (Migration{' '}
          <code className="font-mono">002</code>: <code className="font-mono">human_approval_requests</code>) বাধ্যতামূলক
          করে। প্রস্তাবক নিজে কখনো নিজের প্রস্তাব অনুমোদন করতে পারেন না।
        </Paragraph>

        <SubHeading>১. ডুয়াল-কন্ট্রোল আবশ্যক অ্যাকশনসমূহ</SubHeading>
        <SpecTable
          headers={['অ্যাকশন ধরন', 'প্রস্তাবক', 'স্বাধীন অনুমোদনকারী', 'MFA ও TTL']}
          rows={[
            ['GLOBAL_AI_SHUTDOWN / REACTIVATION', 'SOC Manager / Admin', 'ভিন্ন Platform Superadmin / CISO', 'AAL2 MFA বাধ্যতামূলক · TTL ৩০ মি.'],
            ['HOST_CONTAINMENT_PROPOSAL', 'SOC Analyst / Lead', 'ভিন্ন SOC Manager / Agency Admin', 'AAL2 MFA · SHA-256 পেলোড লক'],
            ['PRODUCTION_HELM_DEPLOY / ROLLBACK', 'Release Engineer', 'ভিন্ন Authorized Reviewer', 'GitHub/GitLab Protected Env + API'],
            ['BREAK_GLASS_RETROSPECTIVE_REVIEW', 'Platform Superadmin', 'স্বাধীন Auditor / CISO', '২৪ ঘণ্টার মধ্যে পর্যালোচনা বাধ্যতামূলক'],
          ]}
        />

        <SubHeading>২. ৩-ধাপের অপরিবর্তনীয় লাইফসাইকেল</SubHeading>
        <StepList
          steps={[
            {
              title: 'ধাপ ১ — প্রস্তাবনা তৈরি (POST /api/v1/approvals/requests)',
              detail:
                'প্রস্তাবিত পেলোডের SHA-256 ডাইজেস্ট, কারণ এবং মেয়াদোত্তীর্ণ সময় (TTL) সংরক্ষিত হয়। পেলোড পরে পরিবর্তন করলে হ্যাশ অমিল হয়ে রিজেক্ট হয়।',
            },
            {
              title: 'ধাপ ২ — স্বাধীন অনুমোদন (POST /api/v1/approvals/{id}/decide)',
              detail:
                'সার্ভার যাচাই করে approver_sub !== requester_sub, রোল উপযুক্ত কি না এবং ফ্রেশ MFA ক্লেইম আছে কি না।',
            },
            {
              title: 'ধাপ ৩ — সিঙ্গল-ইউজ কার্যকর (POST /api/v1/approvals/{id}/execute)',
              detail:
                'অনুমোদিত টোকেন কেবল একবার ব্যবহারযোগ্য (replay-proof) এবং কার্যকর হওয়ার সাথে সাথে WORM অডিট চেইনে নথিভুক্ত হয়।',
            },
          ]}
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          To eliminate single-operator insider and account-takeover risk across national infrastructure, GovShield AI
          enforces server-side <strong>Four-Eyes Dual-Control</strong> (backed by Migration{' '}
          <code className="font-mono">002</code> <code className="font-mono">human_approval_requests</code>) on all
          high-impact security and platform operations. Self-approval is strictly blocked at the backend API and
          database constraint layers.
        </Paragraph>

        <SubHeading>1. Actions Requiring Dual-Control Sign-Off</SubHeading>
        <SpecTable
          headers={['Action Type', 'Requester Role', 'Independent Approver', 'MFA & TTL Policy']}
          rows={[
            ['GLOBAL_AI_SHUTDOWN / REACTIVATION', 'SOC Manager / Admin', 'Distinct Platform Superadmin / CISO', 'AAL2 MFA required · 30m TTL'],
            ['HOST_CONTAINMENT_PROPOSAL', 'SOC Analyst / Lead', 'Distinct SOC Manager / Agency Admin', 'AAL2 MFA · SHA-256 payload digest'],
            ['PRODUCTION_HELM_DEPLOY / ROLLBACK', 'Release Engineer', 'Distinct Release Approver', 'Protected Env + Audit Trail'],
            ['BREAK_GLASS_RETROSPECTIVE_REVIEW', 'Platform Superadmin', 'Independent Auditor / CISO', 'Mandatory review within 24 hours'],
          ]}
        />

        <SubHeading>2. Three-Stage Tamper-Evident Lifecycle</SubHeading>
        <StepList
          steps={[
            {
              title: 'Stage 1 — Propose (POST /api/v1/approvals/requests)',
              detail:
                'Locks the exact action parameters under a SHA-256 payload hash with a bounded expiration TTL and operator justification.',
            },
            {
              title: 'Stage 2 — Independent Decide (POST /api/v1/approvals/{id}/decide)',
              detail:
                'Backend verifies approver_sub !== requester_sub, checks RBAC authority, and validates fresh step-up MFA authentication claims.',
            },
            {
              title: 'Stage 3 — Single-Use Execute (POST /api/v1/approvals/{id}/execute)',
              detail:
                'Consumes the approval atomically (preventing replay attacks) and commits every state transition into the SHA-256 WORM audit chain.',
            },
          ]}
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'ডুয়াল-কন্ট্রোল প্রপোজাল, অনুমোদন ও এক্সিকিউশন (CLI / curl)',
        titleEn: 'Create, Independently Approve & Execute a Four-Eyes Request',
        code: `# Step 1: Operator A submits containment proposal
curl -fsS -X POST "https://console.soc.agency.gov.bd/api/v1/approvals/requests" \\
  -H "Authorization: Bearer \${OPERATOR_A_MFA_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -d '{"action_type":"HOST_CONTAINMENT_PROPOSAL","target_id":"host-fin-042","reason":"Confirmed C2 beaconing on Case #441","ttl_minutes":30}'

# Step 2: Independent Operator B approves (self-approval returns HTTP 403)
curl -fsS -X POST "https://console.soc.agency.gov.bd/api/v1/approvals/\${APPROVAL_ID}/decide" \\
  -H "Authorization: Bearer \${OPERATOR_B_MFA_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -d '{"decision":"approved","rationale":"Verified PCAP & WORM hash; containment authorized."}'

# Step 3: Single-use execution
curl -fsS -X POST "https://console.soc.agency.gov.bd/api/v1/approvals/\${APPROVAL_ID}/execute" \\
  -H "Authorization: Bearer \${OPERATOR_A_MFA_TOKEN}"`,
        description: 'দুইজন পৃথক MFA-যাচাইকৃত অপারেটরের মাধ্যমে নিরাপদ অনুমোদন প্রবাহ।',
        descriptionEn: 'End-to-end two-person approval workflow with independent MFA tokens.',
      },
    ],
  },

  // =========================================================================
  // 7. SOAR PLAYBOOKS & CONNECTOR POSTURE
  // =========================================================================
  {
    id: 'soar-playbooks-connector-posture',
    category: 'soar_range',
    titleBn: 'SOAR প্লেবুক ড্রাই-রান ও কানেক্টর অবস্থা (PLAN_APPROVED_NO_CONNECTOR)',
    titleEn: 'SOAR Playbook Dry-Run & Honest Connector Posture (PLAN_APPROVED_NO_CONNECTOR)',
    summaryBn:
      'বাহ্যিক ফায়ারওয়াল, EDR বা টিকেটিং কানেক্টর যুক্ত না থাকা অবস্থায় অনুমোদিত প্লেবুকের স্পষ্ট সীমা, রোলব্যাক চেকলিস্ট এবং হিউম্যান-অনলি এনফোর্সমেন্ট নীতি।',
    summaryEn:
      'Transparent SOAR execution governance: dry-run validation, pre-built rollback plans, and explicit PLAN_APPROVED_NO_CONNECTOR reporting whenever no live external enforcement connector is bound.',
    readTime: '7 min',
    badgeBn: 'SOAR নীতি',
    badgeEn: 'SOAR Policy',
    relatedDocIds: ['ops-ir-playbooks', 'runbooks', 'gov-ai-security'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          GovShield AI-এর SOAR ইঞ্জিন কখনোই অনুমানমূলক বা মিথ্যা কনটেইনমেন্ট সাফল্য প্রদর্শন করে না। কোনো লাইভ
          এক্সটার্নাল ফায়ারওয়াল, EDR বা SIEM এনফোর্সমেন্ট কানেক্টর কনফিগার করা না থাকলে প্লেবুক অনুমোদনের পরেও সার্ভার
          স্পষ্টভাবে <strong className="font-mono text-[var(--text-primary)]">PLAN_APPROVED_NO_CONNECTOR</strong>{' '}
          স্ট্যাটাস প্রদান করে এবং অপারেটরের হাতে ম্যানুয়াল আউট-অব-ব্যান্ড এক্সিকিউশন নির্দেশিকা তুলে দেয়।
        </Paragraph>

        <SubHeading>১. SOAR এক্সিকিউশন স্ট্যাটাস ট্যাক্সোনমি</SubHeading>
        <SpecTable
          headers={['স্ট্যাটাস কোড', 'প্রকৃত অর্থ', 'অপারেটরের করণীয়']}
          rows={[
            ['DRY_RUN_VALIDATED', 'প্লেবুক স্কিমা, টার্গেট স্কোপ ও রোলব্যাক ধাপ যাচাইকৃত', 'ফোর-আইজ অনুমোদনের জন্য জমা দিন'],
            ['PLAN_APPROVED_NO_CONNECTOR', 'ডুয়াল-কন্ট্রোল অনুমোদিত, কিন্তু লাইভ এক্সটার্নাল কানেক্টর যুক্ত নেই', 'প্রদত্ত ফায়ারওয়াল/হোস্ট কমান্ড আউট-অব-ব্যান্ড কার্যকর করুন'],
            ['EXECUTED_VIA_CONNECTOR', 'যাচাইকৃত কানেক্টরের মাধ্যমে অ্যাকশন সম্পন্ন ও রিসিপ্ট প্রাপ্ত', 'কানেক্টর রিসিপ্ট হ্যাশ কেস ডোজিয়ারে সংরক্ষণ করুন'],
            ['BLOCKED_OT_SAFETY_INTERLOCK', 'টার্গেট অ্যাসেট OT/SCADA জোনভুক্ত হওয়ায় HTTP 403-এ ব্লক', 'OT সেফটি অফিসারের সাথে ম্যানুয়াল সমন্বয় করুন'],
          ]}
        />

        <NoteBox
          title="মানুষের অনুমোদন ও রোলব্যাক বাধ্যতামূলক"
          body="এআই বা অটোমেশন কখনো এককভাবে প্রোডাকশন এনফোর্সমেন্ট বা ইন্ডাস্ট্রিয়াল কন্ট্রোল অ্যাকশন কার্যকর করে না। প্রতিটি প্লেবুকে অনুমোদনের আগেই পরীক্ষিত রোলব্যাক চেকলিস্ট সংযুক্ত থাকতে হবে।"
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          GovShield AI&apos;s SOAR orchestration engine enforces strict operational honesty. When no live external
          firewall, EDR, or ticketing connector is provisioned for a tenant, an approved containment playbook explicitly
          reports <strong className="font-mono text-[var(--text-primary)]">PLAN_APPROVED_NO_CONNECTOR</strong> instead
          of implying an external side effect occurred, while outputting exact verified commands for manual out-of-band
          execution.
        </Paragraph>

        <SubHeading>1. Authoritative SOAR Execution Status Taxonomy</SubHeading>
        <SpecTable
          headers={['Status Code', 'Exact Operational Meaning', 'Required Operator Action']}
          rows={[
            ['DRY_RUN_VALIDATED', 'Playbook syntax, tenant target scope, and rollback plan passed validation', 'Submit for four-eyes approval'],
            ['PLAN_APPROVED_NO_CONNECTOR', 'Dual-control approved, but no live external enforcement connector is bound', 'Execute generated operator steps out-of-band and log evidence'],
            ['EXECUTED_VIA_CONNECTOR', 'Dispatched through a configured connector with verified remote receipt', 'Attach connector receipt digest to the Case dossier'],
            ['BLOCKED_OT_SAFETY_INTERLOCK', 'Target classified as OT/ICS/SCADA; active action blocked (HTTP 403)', 'Engage facility OT Safety Officer for manual procedure'],
          ]}
        />

        <NoteBox
          title="Human Accountability & Mandatory Rollback"
          body="Every containment plan includes a pre-validated rollback checklist and requires explicit MFA-verified human authorization. AI never executes autonomous response actions."
        />
      </div>
    ),
    snippets: [
      {
        language: 'json',
        title: 'PLAN_APPROVED_NO_CONNECTOR রেসপন্স কন্ট্র্যাক্ট উদাহরণ',
        titleEn: 'Sample PLAN_APPROVED_NO_CONNECTOR Response Contract',
        code: `{
  "executionId": "soar-exec-9f41c2",
  "playbookId": "pb-isolate-egress-c2",
  "tenantId": "ministry-finance-bd",
  "status": "PLAN_APPROVED_NO_CONNECTOR",
  "approvalId": "appr-2026-0842",
  "rollbackChecklistVerified": true,
  "operatorInstructions": [
    "Apply egress block for IOC 198.51.100.44/32 on perimeter NGFW policy group SOC-BLOCK",
    "Record firewall commit hash into Case #441 custody log"
  ]
}`,
        description: 'কানেক্টর না থাকলে সিস্টেম স্পষ্টভাবে PLAN_APPROVED_NO_CONNECTOR এবং ম্যানুয়াল হ্যান্ডঅফ ধাপ প্রদান করে।',
        descriptionEn: 'Explicit truthful response payload when a containment plan is approved without a bound live connector.',
      },
    ],
  },

  // =========================================================================
  // 8. CISO GOVERNANCE & DIGITAL FORENSICS CHAIN OF CUSTODY
  // =========================================================================
  {
    id: 'ciso-forensics-custody',
    category: 'ciso_forensics',
    titleBn: 'CISO গভর্নেন্স, WORM অবজেক্ট লক ও ডিজিটাল ফরেনসিক চেইন-অব-কাস্টডি',
    titleEn: 'CISO Governance, MinIO WORM Object Lock & Digital Forensics Chain of Custody',
    summaryBn:
      'MinIO S3 Object Lock (COMPLIANCE), SHA-256 হ্যাশ-চেইন, RFC 6962 মার্কেল প্রুফ, লিগ্যাল হোল্ড এবং আদালতে উপস্থাপনযোগ্য সিলড ডোজিয়ার এক্সপোর্ট পদ্ধতি।',
    summaryEn:
      'Preserve court-admissible forensic evidence with MinIO S3 Object Lock (COMPLIANCE), SHA-256 WORM hash chains, RFC 6962 Merkle proofs, legal holds, and signed dossier exports.',
    readTime: '10 min',
    badgeBn: 'ফরেনসিকস ও WORM',
    badgeEn: 'Forensics & WORM',
    relatedDocIds: ['guide-forensics', 'runbook-worm-drill', 'adr-003', 'db-schema'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          ডিজিটাল প্রমাণ আদালতে বা নিয়ন্ত্রক তদন্তে গ্রহণযোগ্য রাখতে GovShield AI বাইনারি এভিডেন্স এবং রিলেশনাল
          মেটাডেটাকে কঠোরভাবে পৃথক করে। মেমোরি ডাম্প, ডিস্ক ইমেজ, PCAP বা EVTX ফাইল কখনোই PostgreSQL ট্রানজ্যাকশনাল
          কলামে রাখা হয় না; এগুলো সরাসরি MinIO S3 Object Lock (<code className="font-mono">COMPLIANCE</code> মোড)-এ
          সংরক্ষিত হয় এবং ডাটাবেসে কেবল SHA-256 ডাইজেস্ট, URI ও কাস্টডি চেইন থাকে।
        </Paragraph>

        <SubHeading>১. প্রমাণ অখণ্ডতার ৪টি অপরিবর্তনীয় স্তর</SubHeading>
        <SpecTable
          headers={['সুরক্ষা স্তর', 'প্রযুক্তিগত বাস্তবায়ন', 'যাচাইকরণ পদ্ধতি']}
          rows={[
            ['বাইনারি WORM স্টোরেজ', 'MinIO S3 Object Lock (wormObjectStore.ts)', 'COMPLIANCE রিটেনশন + Legal Hold; নন-প্রিভিলেজড ডিলিট AccessDenied'],
            ['ডাটাবেজ ইমিউটেবিলিটি', 'trg_audit_logs_immutable + NOBYPASSRLS রোল', 'govshield_runtime দ্বারা UPDATE/DELETE করলে SQLSTATE 42501'],
            ['ক্রিপ্টোগ্রাফিক হ্যাশ চেইন', 'SHA-256 previous_hash -> entry_hash লিংকিং', 'SELECT * FROM verify_audit_worm_chain(); (০ ত্রুটি আবশ্যক)'],
            ['মার্কেল ইনক্লুশন প্রুফ', 'RFC 6962 ডোমেইন-সেপারেটেড SHA-256 মার্কেল ট্রি', 'POST /api/v1/audit/merkle/verify (কনসোল BFF প্রক্সি সহ)'],
          ]}
        />

        <SubHeading>২. মাসিক ফরেনসিক ইন্টিগ্রিটি ড্রিল</SubHeading>
        <StepList
          steps={[
            {
              title: 'নমুনা কেস ও লিগ্যাল-হোল্ড আর্টিফ্যাক্ট নির্বাচন',
              detail: '১টি সক্রিয় L4/L5 কেস এবং ১টি আর্কাইভড লিগ্যাল-হোল্ড কেস নির্বাচন করুন।',
            },
            {
              title: 'বিট-লেভেল SHA-256 পুনঃগণনা',
              detail: 'MinIO থেকে অবজেক্ট স্ট্রিম করে sha256sum পুনরায় গণনা করুন এবং ডাটাবেসের recorded_sha256_hash-এর সাথে মিলিয়ে নিন।',
            },
            {
              title: 'সিলড ফরেনসিক ডোজিয়ার এক্সপোর্ট ও স্বাক্ষর',
              detail: 'ডোজিয়ার এক্সপোর্ট করে manifest.sha256 যাচাই করুন এবং EXPORTED_COURT_DOSSIER কাস্টডি এন্ট্রি যুক্ত হয়েছে কি না নিশ্চিত করুন।',
            },
          ]}
        />

        <NoteBox
          title="ট্যাম্পার শনাক্ত হলে তাৎক্ষণিক SEV-1 এসকালেশন"
          body="যেকোনো SHA-256 অমিল বা verify_audit_worm_chain() বিচ্যুতি ধরা পড়লে অবিলম্বে Playbook IR-04 চালু করে এভিডেন্স এক্সপোর্ট স্থগিত করুন এবং ১৫ মিনিটের মধ্যে National CISO ও আইনি তদারকি কর্তৃপক্ষকে অবহিত করুন।"
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          To preserve evidentiary provenance for regulatory inquiries and criminal proceedings, GovShield AI strictly
          separates large forensic binaries from relational metadata. Raw memory dumps, disk images, PCAP captures, and
          EVTX archives are never stored in transactional PostgreSQL columns; they reside in MinIO S3 Object Lock (
          <code className="font-mono">COMPLIANCE</code> retention) while PostgreSQL stores only the immutable URI,
          SHA-256 digest, legal-hold metadata, and hash-chained custody transitions.
        </Paragraph>

        <SubHeading>1. Four Layers of Cryptographic Evidence Integrity</SubHeading>
        <SpecTable
          headers={['Integrity Layer', 'Implementation', 'Verification Check']}
          rows={[
            ['Binary WORM Storage', 'MinIO S3 Object Lock (wormObjectStore.ts)', 'COMPLIANCE retention + Legal Hold; overwrite/delete returns AccessDenied'],
            ['DB Immutability Trigger', 'trg_audit_logs_immutable + NOBYPASSRLS role', 'UPDATE/DELETE by govshield_runtime fails closed with SQLSTATE 42501'],
            ['Hash-Chained Ledger', 'SHA-256 previous_hash -> entry_hash chain', 'SELECT * FROM verify_audit_worm_chain(); must return 0 invalid rows'],
            ['Merkle Inclusion Proofs', 'RFC 6962 domain-separated SHA-256 Merkle tree', 'POST /api/v1/audit/merkle/verify via Console BFF proxy'],
          ]}
        />

        <SubHeading>2. Monthly Chain-of-Custody Verification Drill</SubHeading>
        <StepList
          steps={[
            {
              title: 'Select Active & Legal-Hold Sample Cases',
              detail: 'Pick one active L4/L5 case and one archived legal-hold case with a Compliance Witness countersigning.',
            },
            {
              title: 'Re-Stream & Verify Bit-Level SHA-256',
              detail: 'Stream object bytes directly from MinIO WORM storage, compute sha256sum, and confirm exact equality with evidence_vault_records.',
            },
            {
              title: 'Export & Verify Sealed Court Dossier',
              detail: 'Export the signed forensic bundle, validate manifest.sha256 offline, and confirm EXPORTED_COURT_DOSSIER was appended to the custody chain.',
            },
          ]}
        />

        <NoteBox
          title="Zero-Tolerance Tamper Escalation"
          body="Any digest mismatch or hash-chain discontinuity triggers an immediate SEV-1 Integrity Incident (Playbook IR-04): freeze exports, snapshot MinIO/WAL state offline, and notify the National CISO within 15 minutes."
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'MinIO WORM রি-হ্যাশ ও PostgreSQL চেইন ইন্টিগ্রিটি যাচাই',
        titleEn: 'Verify MinIO WORM Artifact Hash & PostgreSQL Audit Chain',
        code: `# 1. Re-compute bit-level SHA-256 from sovereign MinIO Object Lock bucket
mc stat sovereign-minio/govshield-evidence/\${TENANT_ID}/\${OBJECT_KEY}
mc cat sovereign-minio/govshield-evidence/\${TENANT_ID}/\${OBJECT_KEY} | sha256sum

# 2. Verify PostgreSQL WORM hash chain (must return 0 invalid rows)
psql "\$DATABASE_URL" -v ON_ERROR_STOP=1 -c "SELECT * FROM verify_audit_worm_chain() WHERE NOT is_valid;"`,
        description: 'মাসিক ফরেনসিক ইন্টিগ্রিটি ড্রিলে বাইনারি হ্যাশ এবং ডাটাবেজ চেইন উভয়ই যাচাই করুন।',
        descriptionEn: 'Validate both MinIO Object Lock artifact digests and PostgreSQL WORM hash-chain continuity.',
      },
    ],
  },

  // =========================================================================
  // 9. IAM, RBAC & ASSIGNED PORTAL MATRIX
  // =========================================================================
  {
    id: 'rbac-portal-matrix',
    category: 'rbac_matrix',
    titleBn: 'জিরো-ট্রাস্ট IAM, RBAC/ABAC ও পোর্টাল-ভিত্তিক অ্যাক্সেস ম্যাট্রিক্স',
    titleEn: 'Zero-Trust IAM, RBAC/ABAC & Default-Deny Portal Access Matrix',
    summaryBn:
      'Keycloak 26 OIDC PKCE, সার্ভার-এনফোর্সড ডিফল্ট-ডিনাই পোর্টাল ম্যাপিং, সময়-সীমাবদ্ধ অ্যাসাইনমেন্ট, MFA স্টেপ-আপ এবং ব্যাক-চ্যানেল গ্লোবাল লগআউট।',
    summaryEn:
      'Server-enforced default-deny portal access, Keycloak 26 OIDC PKCE S256, ABAC tenant isolation, step-up MFA, and distributed Redis back-channel session revocation.',
    readTime: '9 min',
    badgeBn: 'জিরো ট্রাস্ট',
    badgeEn: 'Zero Trust',
    relatedDocIds: ['security', 'adr-004', 'adr-015', 'adr-023', 'sec-control-matrix'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          GovShield AI-এ কোনো অনুমোদন সিদ্ধান্ত ক্লায়েন্ট ব্রাউজার বা ইমেইল লিটারেলের ওপর নির্ভর করে না। প্রতিটি API রুট
          ক্যাশড JWKS দিয়ে JWT স্বাক্ষর যাচাই করে, Redis-এ JTI/SID রিভোকেশন পরীক্ষা করে (ফেইল-ক্লোজড HTTP 503), এবং{' '}
          <code className="font-mono">portalAccess.ts</code> ও <code className="font-mono">services/api</code>-এ
          ডিফল্ট-ডিনাই RBAC + ABAC (<code className="font-mono">tenant_id</code>, <code className="font-mono">role</code>,{' '}
          <code className="font-mono">assigned_portals</code>) প্রয়োগ করে।
        </Paragraph>

        <SubHeading>১. ভূমিকা ও পোর্টাল অ্যাক্সেস ম্যাট্রিক্স</SubHeading>
        <SpecTable
          headers={['ভূমিকা (Role)', 'অনুমোদিত পোর্টাল জোন', 'MFA আবশ্যকতা', 'মূল সীমা (Least Privilege)']}
          rows={[
            ['PLATFORM_SUPER_ADMIN', 'Z2 Console + Z4 Command + Admin', 'AAL2 (TOTP/WebAuthn) বাধ্যতামূলক', 'কিল সুইচ, পোর্টাল অ্যাসাইনমেন্ট, ব্রেক-গ্লাস (স্বাধীন রিভিউ সাপেক্ষে)'],
            ['ORG_ADMIN / TENANT_ADMIN', 'Z2 Agency Console (নিজ টেন্যান্ট)', 'AAL2 MFA বাধ্যতামূলক', 'কেবল নিজ সংস্থার ইউজার, লাইসেন্স ও পস্চার ব্যবস্থাপনা'],
            ['SOC_MANAGER / SOC_LEAD', 'Z2 SOC + Forensics + Approvals', 'AAL2 MFA বাধ্যতামূলক', 'দ্বিতীয়-ব্যক্তি ফোর-আইজ অনুমোদন ও কেস এসকালেশন'],
            ['SOC_ANALYST', 'Z2 SOC Queue + AI Brief (Advisory)', 'সুপারিশকৃত / সংবেদনশীল রুটে AAL2', 'অ্যালার্ট ট্রায়াজ ও কেস তদন্ত; নিজ অনুমোদন বা গ্লোবাল কিল সুইচ নিষিদ্ধ'],
            ['AUDITOR', 'রিড-অনলি WORM Audit + Assurance', 'AAL2 MFA বাধ্যতামূলক', 'কেবল যাচাইকৃত রিড অ্যাক্সেস; কোনো অপারেশনাল মিউটেশন অনুমোদিত নয়'],
          ]}
        />

        <SubHeading>২. তাৎক্ষণিক গ্লোবাল সেশন রিভোকেশন (Back-Channel Logout)</SubHeading>
        <BulletList
          items={[
            'Keycloak Admin বা অপারেটর লগআউট করলে সাইনড OIDC logout_token /api/v1/auth/backchannel-logout ও /api/auth/backchannel-logout-এ পৌঁছায়।',
            'Redis ক্লাস্টারে sid ও jti সাথে সাথে রিভোকড হিসেবে চিহ্নিত হয় এবং ২ সেকেন্ডের মধ্যে সকল API রেপ্লিকায় HTTP 401 (token_revoked) ফেরত দেয়।',
            'মেয়াদোত্তীর্ণ পোর্টাল অ্যাসাইনমেন্ট স্বয়ংক্রিয়ভাবে বাতিল হয় এবং নবায়নে MFA স্টেপ-আপ আবশ্যক।',
          ]}
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          GovShield AI never trusts browser state, client-provided tenant headers, or hardcoded email literals. Every
          protected endpoint verifies JWT signatures against cached Keycloak JWKS, enforces fail-closed Redis JTI/SID
          revocation, and evaluates default-deny RBAC + ABAC (<code className="font-mono">tenant_id</code>,{' '}
          <code className="font-mono">role</code>, <code className="font-mono">assigned_portals</code>) server-side.
        </Paragraph>

        <SubHeading>1. Role & Default-Deny Portal Access Matrix</SubHeading>
        <SpecTable
          headers={['Role', 'Permitted Portal Zones', 'MFA Requirement', 'Least-Privilege Scope']}
          rows={[
            ['PLATFORM_SUPER_ADMIN', 'Z2 Console + Z4 Command + Admin', 'Mandatory AAL2 (TOTP/WebAuthn)', 'AI kill switch, portal assignments, audited break-glass'],
            ['ORG_ADMIN / TENANT_ADMIN', 'Z2 Agency Console (Own Tenant)', 'Mandatory AAL2 MFA', 'Own agency operators, licenses, and posture only'],
            ['SOC_MANAGER / SOC_LEAD', 'Z2 SOC + Forensics + Approvals', 'Mandatory AAL2 MFA', 'Independent second-person four-eyes approver & escalation'],
            ['SOC_ANALYST', 'Z2 SOC Queue + Advisory AI Brief', 'Recommended / AAL2 on step-up', 'Alert triage & cases; no self-approval or global kill switch'],
            ['AUDITOR', 'Read-Only WORM Audit + Assurance', 'Mandatory AAL2 MFA', 'Strict read-only evidence & Merkle verification; zero mutations'],
          ]}
        />

        <SubHeading>2. Distributed Back-Channel Session Revocation</SubHeading>
        <BulletList
          items={[
            'Signed OIDC Back-Channel Logout tokens from Keycloak post to /api/v1/auth/backchannel-logout and /api/auth/backchannel-logout while rejecting nonce replay.',
            'Revoked SIDs and JTIs propagate via Redis across all API replicas in under 2 seconds, forcing immediate HTTP 401 (token_revoked).',
            'Fail-Closed Security Policy: If Redis revocation becomes unreachable, authenticated routes return HTTP 503 rather than accepting potentially revoked tokens.',
          ]}
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'কম্প্রোমাইজড অপারেটর সেশন ও টোকেন তাৎক্ষণিক বাতিল',
        titleEn: 'Revoke a Compromised Operator Token Across All Replicas',
        code: `# Revoke JWT jti across all FastAPI replicas (MFA platform_superadmin required)
curl -fsS -X POST "https://console.soc.agency.gov.bd/api/v1/auth/revoke" \\
  -H "Authorization: Bearer \${SUPERADMIN_MFA_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -d '{"jti":"9f21a8e4-3c10-4b88-9a21-51e9821f0c22","reason":"Suspected workstation compromise"}'`,
        description: 'সকল API রেপ্লিকায় মুহূর্তেই অপারেটর টোকেন বাতিল করে WORM অডিট লগ তৈরি করুন।',
        descriptionEn: 'Invalidate an operator JWT across every API replica immediately via Redis revocation.',
      },
    ],
  },

  // =========================================================================
  // 10. PILOT ONBOARDING & ISO 27001 READINESS
  // =========================================================================
  {
    id: 'pilot-onboarding-readiness',
    category: 'pilot_iso',
    titleBn: 'সরকারি ও ব্যাংকিং পাইলট অনবোর্ডিং এবং ISO/IEC 27001 প্রস্তুতি ম্যাপিং',
    titleEn: 'Government & Banking Pilot Onboarding & ISO/IEC 27001 Readiness Mapping',
    summaryBn:
      '৩০–৬০ দিনের অনুমোদিত পাইলট অনবোর্ডিং চেকলিস্ট, অফলাইন ক্রিপ্টোগ্রাফিক লাইসেন্স (GS1.*) এবং ৭টি Annex A কন্ট্রোলের প্রমাণ-ভিত্তিক প্রস্তুতি এক্সপোর্ট।',
    summaryEn:
      '30–60 day authorized agency pilot onboarding plan, offline cryptographic entitlement verification (GS1.*), and live ISO/IEC 27001:2022 Annex A operational evidence export.',
    readTime: '9 min',
    badgeBn: 'পাইলট ও ISO প্রস্তুতি',
    badgeEn: 'Pilot & ISO Readiness',
    relatedDocIds: ['phase8-commercial-iso', 'gov-pilot-package', 'comp-nist-iso', 'prod-readiness-gates'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          GovShield AI মন্ত্রণালয়, কেন্দ্রীয়/তফসিলি ব্যাংক এবং CII সংস্থাসমূহের জন্য কাঠামোবদ্ধ ৩০–৬০ দিনের পাইলট
          অনবোর্ডিং প্রক্রিয়া সমর্থন করে। পাইলট চলাকালীন <code className="font-mono">GET /api/v1/compliance/iso27001</code>{' '}
          এন্ডপয়েন্ট লাইভ অপারেশনাল কন্ট্রোল প্রমাণ সংগ্রহ করে বাহ্যিক নিরীক্ষার প্রস্তুতি সহজতর করে।
        </Paragraph>

        <SubHeading>১. ৭টি স্বয়ংক্রিয় ISO/IEC 27001:2022 Annex A কন্ট্রোল প্রমাণ</SubHeading>
        <SpecTable
          headers={['Annex A কন্ট্রোল', 'বিষয়বস্তু', 'সিস্টেম থেকে সংগৃহীত লাইভ প্রমাণ']}
          rows={[
            ['A.5.15', 'Access Control', 'ডিফল্ট-ডিনাই RBAC + v_rls_policy_audit (০ অরফান টেবিল)'],
            ['A.5.24', 'Incident Management', 'অ্যালার্ট ট্রায়াজ SLA মেট্রিক্স ও ডুয়াল-কন্ট্রোল অনুমোদন ট্রেইল'],
            ['A.5.36', 'Policy Compliance', 'CHECKSUMS.sha256 লক ও সাইনড কনটেইনার ভেরিফিকেশন'],
            ['A.8.5', 'Secure Authentication', 'Keycloak OIDC PKCE S256, AAL2 MFA ও Redis রিভোকেশন'],
            ['A.8.15', 'Logging', 'SHA-256 WORM অডিট চেইন (verify_audit_worm_chain() == 0)'],
            ['A.8.16', 'Monitoring Activities', 'এন্ডপয়েন্ট হার্টবিট, NATS ইনজেস্ট ও Sigma রুল ভার্সনিং'],
            ['A.8.24', 'Use of Cryptography', 'mTLS ইনজেস্ট, MinIO Object Lock হ্যাশ ও এনক্রিপ্টেড DR ব্যাকআপ'],
          ]}
        />

        <NoteBox
          title="সততা ও নন-সার্টিফিকেশন ডিসক্লেইমার"
          body="ISO/IEC 27001 এন্ডপয়েন্ট কেবল অপারেশনাল প্রস্তুতি ট্র্যাকিং (readiness_tracking_only: true) প্রদান করে। স্বীকৃত তৃতীয়-পক্ষ নিরীক্ষা সংস্থা কর্তৃক প্রদত্ত সনদ ব্যতীত কোনো সার্টিফিকেশন দাবি করা হয় না।"
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          GovShield AI provides a structured 30–60 day authorized pilot onboarding workflow for ministries, scheduled
          banks, and CII operators. Throughout the pilot, <code className="font-mono">GET /api/v1/compliance/iso27001</code>{' '}
          evaluates live technical controls and generates cryptographically hashed operational readiness bundles for
          independent assessor review.
        </Paragraph>

        <SubHeading>1. Seven Live ISO/IEC 27001:2022 Annex A Evidence Checks</SubHeading>
        <SpecTable
          headers={['Annex A Control', 'Control Domain', 'Live Control Plane Evidence Evaluated']}
          rows={[
            ['A.5.15', 'Access Control', 'Default-deny portal RBAC + v_rls_policy_audit (0 orphan tables)'],
            ['A.5.24', 'Incident Management', 'Alert triage SLA adherence & four-eyes containment approval trail'],
            ['A.5.36', 'Policy Compliance', '22/22 migration checksum lock & Cosign release policy verification'],
            ['A.8.5', 'Secure Authentication', 'Keycloak OIDC PKCE S256, AAL2 MFA claims & Redis revocation'],
            ['A.8.15', 'Logging', 'SHA-256 WORM audit hash-chain continuity (0 broken links)'],
            ['A.8.16', 'Monitoring Activities', 'Endpoint heartbeats, NATS JetStream pipeline & Sigma versions'],
            ['A.8.24', 'Use of Cryptography', 'mTLS agent ingest, MinIO WORM hashes & encrypted DR backups'],
          ]}
        />

        <NoteBox
          title="Honest Readiness & Non-Certification Policy"
          body="All compliance exports explicitly carry readiness_tracking_only: true with bilingual disclaimers. GovShield AI makes zero unverified certification claims prior to accredited third-party registrar sign-off."
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'অফলাইন লাইসেন্স যাচাই ও ISO 27001 প্রস্তুতি বান্ডেল এক্সপোর্ট',
        titleEn: 'Verify Offline License Entitlement & Export ISO 27001 Readiness Bundle',
        code: `# 1. Verify offline cryptographic license entitlement (zero internet egress)
curl -fsS -X POST "https://console.soc.agency.gov.bd/api/v1/licensing/verify" \\
  -H "Authorization: Bearer \${ADMIN_MFA_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -d '{"tenant_id":"ministry-finance-bd","entitlement_token":"GS1.<payload>.<signature>"}'

# 2. Export live Annex A operational control readiness bundle (appends WORM audit record)
curl -fsS -H "Authorization: Bearer \${AUDITOR_MFA_TOKEN}" \\
  "https://console.soc.agency.gov.bd/api/v1/compliance/iso27001?tenant_id=ministry-finance-bd&region=bd_primary"`,
        description: 'এয়ার-গ্যাপড পরিবেশেও সম্পূর্ণ অফলাইনে লাইসেন্স ও কন্ট্রোল এভিডেন্স যাচাই করুন।',
        descriptionEn: 'Verify signed GS1.* license entitlements offline and export Annex A operational evidence.',
      },
    ],
  },
];
