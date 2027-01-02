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

export const DEPLOYMENT_AND_INFRA_ARTICLES: DocArticle[] = [
  // =========================================================================
  // 1. WINDOWS NATIVE SETUP
  // =========================================================================
  {
    id: 'windows-native-setup',
    category: 'windows',
    titleBn: 'উইন্ডোজ লোকাল ওয়ার্কস্টেশনে GovShield AI চালু করার পূর্ণাঙ্গ গাইড',
    titleEn: 'Running GovShield AI Locally on Windows (Node.js, Python & Sub-Apps)',
    summaryBn:
      'Windows 10/11 PowerShell 7 থেকে Track B হাইব্রিড ওয়ার্কবেঞ্চ, Track A FastAPI কন্ট্রোল প্লেন এবং স্বতন্ত্র Next.js অ্যাপগুলো নিরাপদভাবে ইনস্টল, কনফিগার ও যাচাই করার বিস্তারিত ধাপ।',
    summaryEn:
      'Complete PowerShell 7 guide to install, configure, boot, and verify the Track B hybrid hub, Track A FastAPI control plane, and standalone Next.js portals locally on Windows.',
    readTime: '9 min',
    badgeBn: 'উইন্ডোজ গাইড',
    badgeEn: 'Windows Guide',
    relatedDocIds: ['installation', 'development', 'testing', 'env-vars'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          GovShield AI একটি ডুয়াল-ট্র্যাক আর্কিটেকচার অনুসরণ করে: রুট ওয়ার্কস্পেসে Track B Express + Vite হাইব্রিড হাব
          (পোর্ট 3000), এবং <code className="font-mono">apps/corporate-web</code>,{' '}
          <code className="font-mono">apps/console</code> ও <code className="font-mono">services/api</code>-এ Track A
          প্রোডাকশন সার্ভিসসমূহ পৃথক লকফাইলসহ রক্ষণাবেক্ষণ করা হয়। Windows ওয়ার্কস্টেশনে লোকাল ডেভেলপমেন্ট ও
          ভেরিফিকেশনের জন্য প্রতিটি ইউনিট আলাদাভাবে ইনস্টল ও যাচাই করতে হবে।
        </Paragraph>

        <SubHeading>১. আবশ্যক টুলচেইন ও হার্ডওয়্যার পূর্বশর্ত</SubHeading>
        <SpecTable
          headers={['কম্পোনেন্ট', 'সর্বনিম্ন সংস্করণ', 'ব্যবহার ও উদ্দেশ্য']}
          rows={[
            ['Node.js + npm', 'v22.x LTS / npm v10+', 'রুট Express হাব, Vite SPA এবং Next.js 15 সাব-অ্যাপ বিল্ড'],
            ['Python', '3.11+ (3.12 প্রস্তাবিত)', 'Track A FastAPI কন্ট্রোল প্লেন (services/api) ও AI ইভ্যাল স্যুইট'],
            ['PowerShell / WSL2', 'PowerShell 7+ বা WSL2 Ubuntu', 'সিকিউরিটি লিন্ট, মাইগ্রেশন চেকসাম ও Bash রিলিজ স্ক্রিপ্ট রান'],
            ['ওয়ার্কস্টেশন রিসোর্স', '4 vCPU · 8 GB RAM · 20 GB SSD', 'একাধিক সার্ভিস ও টেস্ট স্যুইট একসাথে চালানোর জন্য'],
          ]}
        />

        <SubHeading>২. ধাপে ধাপে ইনস্টলেশন ও যাচাইকরণ প্রক্রিয়া</SubHeading>
        <StepList
          steps={[
            {
              title: 'এনভায়রনমেন্ট ফাইল প্রস্তুত করুন',
              detail:
                '.env.example কপি করে .env তৈরি করুন। কখনোই রিয়েল সিক্রেট, প্রাইভেট কী বা ক্লাউড টোকেন গিট রিপোজিটরিতে কমিট করবেন না।',
            },
            {
              title: 'রুট ও সাব-অ্যাপ ডিপেনডেন্সি আলাদাভাবে ইনস্টল করুন',
              detail:
                'apps/corporate-web এবং apps/console-এর নিজস্ব package-lock.json থাকায় রুট npm ci ছাড়াও প্রতিটি ফোল্ডারে npm ci চালাতে হবে।',
            },
            {
              title: 'Python ভার্চুয়াল এনভায়রনমেন্টে Control Plane টেস্ট করুন',
              detail:
                'লোকাল PostgreSQL না থাকলে কেবল আইসোলেটেড ইউনিট টেস্টের জন্য GOVSHIELD_TESTING=1 সেট করে services/api টেস্ট ও ২০-কেস AI ইভ্যাল চালান।',
            },
            {
              title: 'হেলথ ও সিকিউরিটি হেডার প্রোব যাচাই করুন',
              detail:
                '/api/health (HTTP 200), /api/public/live-status (রিপো ফ্যাক্টস) এবং আন-অথেনটিকেটেড /metrics (HTTP 401 fail-closed) নিশ্চিত করুন।',
            },
          ]}
        />

        <NoteBox
          title="প্রোডাকশন ফেইল-ক্লোজড সতর্কতা"
          body="NODE_ENV=production অবস্থায় DATABASE_URL, GOVSHIELD_ATTESTATION_KEY এবং MinIO S3 Object Lock (অথবা স্পষ্ট পাইলট ওয়েভার) না থাকলে সার্ভার ইচ্ছাকৃতভাবে বুট হতে অস্বীকার করবে।"
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          GovShield AI maintains isolated dependency boundaries across the root Track B Express + Vite hybrid workbench
          (port 3000) and the canonical Track A services (<code className="font-mono">apps/corporate-web</code>,{' '}
          <code className="font-mono">apps/console</code>, and <code className="font-mono">services/api</code>). Each
          deployable unit manages its own lockfile and must be installed and verified independently on Windows 10/11
          workstations.
        </Paragraph>

        <SubHeading>1. Required Toolchains & Workstation Sizing</SubHeading>
        <SpecTable
          headers={['Component', 'Minimum Version', 'Operational Role']}
          rows={[
            ['Node.js + npm', 'v22.x LTS / npm v10+', 'Root Express hub, Vite SPA, and standalone Next.js 15 sub-apps'],
            ['Python', '3.11+ (3.12 recommended)', 'Track A FastAPI Control Plane (services/api) & adversarial AI eval'],
            ['PowerShell / WSL2', 'PowerShell 7+ or WSL2 Ubuntu', 'Security lint, migration SHA-256 verification, and release checks'],
            ['Workstation Sizing', '4 vCPU · 8 GB RAM · 20 GB SSD', 'Concurrent local server, builds, and automated verification'],
          ]}
        />

        <SubHeading>2. Step-by-Step Setup & Verification Sequence</SubHeading>
        <StepList
          steps={[
            {
              title: 'Bootstrap Local Environment Configuration',
              detail:
                'Copy .env.example to .env at workspace root and inside apps/corporate-web. Never commit live credentials, private keys, or signing secrets to Git.',
            },
            {
              title: 'Install Each Independent Lockfile Unit',
              detail:
                'Run npm ci at workspace root, then separately inside apps/corporate-web and apps/console so Next.js 15 sub-app builds remain deterministic.',
            },
            {
              title: 'Verify Python Control Plane & Golden AI Eval',
              detail:
                'Create services/api/.venv, install requirements.txt, and run unittest + eval/run_eval.py with GOVSHIELD_TESTING=1 (for isolated unit testing without a live PostgreSQL server).',
            },
            {
              title: 'Validate Health Probes & Fail-Closed Metrics',
              detail:
                'Confirm GET /api/health returns HTTP 200, GET /api/public/live-status returns real repository metadata, and unauthenticated GET /metrics fails closed with HTTP 401.',
            },
          ]}
        />

        <NoteBox
          title="Fail-Closed Production Startup Guard"
          body="When NODE_ENV=production is set (or GOVSHIELD_TESTING is unset on FastAPI), missing DATABASE_URL, weak GOVSHIELD_ATTESTATION_KEY, or unconfigured MinIO S3 Object Lock triggers an intentional fail-closed startup abort."
        />
      </div>
    ),
    snippets: [
      {
        language: 'powershell',
        title: 'রুট ওয়ার্কস্পেস ইনস্টল, সিকিউরিটি চেক ও লোকাল প্রোব',
        titleEn: 'Root Workspace Install, Security Gates & Health Probe',
        code: `Copy-Item .env.example .env
npm ci
npm run lint
npm run lint:security
npm run tokens:check
npm run contracts:check
npm test
npm run build
Invoke-RestMethod http://127.0.0.1:3000/api/health`,
        description: 'টাইপচেক, স্ট্যাটিক সিকিউরিটি স্ক্যান, টোকেন প্যারিটি, ইউনিট টেস্ট এবং হেলথ প্রোব যাচাই করুন।',
        descriptionEn: 'Run strict typecheck, security lint, token parity, unit tests, production build, and health probe.',
      },
      {
        language: 'powershell',
        title: 'Track A Python Control Plane ও গোল্ডেন AI ইভ্যাল (PowerShell)',
        titleEn: 'Track A Python Control Plane & Golden AI Evaluation (PowerShell)',
        code: `python -m venv services\\api\\.venv
.\\services\\api\\.venv\\Scripts\\Activate.ps1
pip install --disable-pip-version-check -r services\\api\\requirements.txt
$env:PYTHONPATH = "services\\api"
$env:GOVSHIELD_TESTING = "1"
python -m unittest discover -s services\\api\\tests -v
python services\\api\\eval\\run_eval.py`,
        description: 'লোকাল উইন্ডোজে FastAPI সিকিউরিটি টেস্ট এবং ২০-কেস অ্যাডভারসারিয়াল AI ইভ্যাল চালান।',
        descriptionEn: 'Execute FastAPI security tests and the 20-case adversarial AI golden evaluation suite on Windows.',
      },
    ],
  },

  // =========================================================================
  // 2. DOCKER & AIR-GAPPED DEPLOYMENT
  // =========================================================================
  {
    id: 'docker-compose-deployment',
    category: 'docker',
    titleBn: 'ডকার কম্পোজ, হার্ডেন্ড কনটেইনার ও এয়ার-গ্যাপড ডেপ্লয়মেন্ট গাইড',
    titleEn: 'Docker Compose, Hardened Containers & Sovereign Air-Gapped Deployment',
    summaryBn:
      'পিন্ড @sha256 বেস ইমেজ, নন-রুট UID (1001/10001), রিড-অনলি ফাইলসিস্টেম, Helm ওভারলে এবং জিরো-ইগ্রেস এয়ার-গ্যাপড বান্ডেল ডেপ্লয়মেন্ট নির্দেশিকা।',
    summaryEn:
      'Deploy non-root pinned containers with read-only filesystems via Docker Compose for pilots or 3-node HA Helm overlays for connected and zero-egress air-gapped sovereign clusters.',
    readTime: '11 min',
    badgeBn: 'কনটেইনার ও এয়ার-গ্যাপ',
    badgeEn: 'Containers & Air-Gap',
    relatedDocIds: ['deployment', 'deploy-container-release', 'guide-airgap-deploy', 'sec-container-hardening', 'adr-005'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          GovShield AI একই সোর্স কোডবেস ও একই সাইনড OCI কনটেইনার ইমেজ ব্যবহার করে দুটি প্রোফাইলে চলে:{' '}
          <strong>Connected On-Premises (Profile A)</strong> এবং{' '}
          <strong>Air-Gapped Sovereign Enclave (Profile B)</strong>। ৬টি প্রোডাকশন Dockerfile-ই অপরিবর্তনীয়{' '}
          <code className="font-mono">@sha256:</code> বেস ডাইজেস্টে পিন করা এবং নন-রুট নিউমেরিক UID-তে চলে।
        </Paragraph>

        <SubHeading>১. হার্ডেন্ড কনটেইনার সার্ভিস ম্যাট্রিক্স</SubHeading>
        <SpecTable
          headers={['সার্ভিস', 'পোর্ট', 'রানটাইম UID:GID', 'হেলথ ও সেগমেন্টেশন সীমানা']}
          rows={[
            ['apps/corporate-web', ':3000', '1001:1001', 'Zone Z1 পাবলিক DMZ; GET /api/health; কোনো DB বা OIDC কুকি নেই'],
            ['apps/console', ':3001', '1001:1001', 'Zone Z2 VPN/Zero-Trust; OIDC PKCE + AES-256-GCM HttpOnly কুকি'],
            ['services/ingest (Go)', ':8081 / :9091', '1001:1001', 'Zone Z3 mTLS ইনটেক (:8081); অ্যাডমিন প্রোব :9091-এ পৃথক'],
            ['services/api (FastAPI)', ':8000 / :9092', '1001:1001', 'Zone Z3 কন্ট্রোল প্লেন + Correlator; /api/v1/readyz প্রোব'],
            ['Track B Hub (server.ts)', ':3000', '10001:10001', 'স্যান্ডবক্স/হাইব্রিড হাব; রিড-অনলি /app + 0700 /var/lib/govshield'],
          ]}
        />

        <SubHeading>২. পাইলট থেকে প্রোডাকশন HA ও এয়ার-গ্যাপড ধাপসমূহ</SubHeading>
        <StepList
          steps={[
            {
              title: 'স্টেজ ১: সিঙ্গল-ভিএম ডকার কম্পোজ পাইলট (৩০–৬০ দিন)',
              detail:
                'infrastructure/docker/docker-compose.platform.yml ব্যবহার করে TimescaleDB, NATS JetStream, MinIO, Redis, Keycloak 26, Ingest, API ও Console চালু করুন।',
            },
            {
              title: 'চেকসাম-লকড ডাটাবেজ মাইগ্রেশন ও RLS অডিট চালান',
              detail:
                'bash database/verify_migration_checksums.sh চালিয়ে ./database/migrate.sh রান করুন এবং v_rls_policy_audit WHERE policy_count = 0 নিশ্চিত করুন।',
            },
            {
              title: 'স্টেজ ২: Harbor বিল্ড, Trivy স্ক্যান, Syft SBOM ও Cosign স্বাক্ষর',
              detail:
                'infrastructure/harbor/harbor-build-sign-push.sh চালিয়ে CRITICAL/HIGH CVE শূন্য নিশ্চিত করুন এবং @sha256: ডাইজেস্ট লক করুন।',
            },
            {
              title: 'এয়ার-গ্যাপড এনক্লেভে জিরো-ইগ্রেস Helm ওভারলে প্রয়োগ করুন',
              detail:
                'values-production.yaml + values-airgapped.yaml (অথবা values-gcc.yaml) দিয়ে ডেপ্লয় করুন; CI টেমপ্লেট চেক নিশ্চিত করে কোনো 0.0.0.0/0 ইগ্রেস নেই।',
            },
          ]}
        />

        <NoteBox
          title="ডাটাবেজ TLS ও সাইনিং কী বাধ্যবাধকতা"
          body="প্রোডাকশন ওভারলেতে PostgreSQL sslmode=verify-full এবং HashiCorp Vault ExternalSecret বা PKCS#11 HSM বাধ্যতামূলক। লোকাল ফাইলসিস্টেম WORM ফলব্যাক প্রোডাকশনে ফেইল-ক্লোজডভাবে ব্লক করা থাকে।"
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          GovShield AI deploys identical Cosign-signed OCI container images across{' '}
          <strong>Connected On-Premises (Profile A)</strong> and{' '}
          <strong>Air-Gapped Sovereign Enclaves (Profile B)</strong> without code forks. All six production Dockerfiles
          pin immutable <code className="font-mono">@sha256:</code> base image digests, run as numeric non-root UIDs,
          and support <code className="font-mono">readOnlyRootFilesystem: true</code> under Kubernetes PodSecurity
          Restricted mode.
        </Paragraph>

        <SubHeading>1. Hardened Container Service Matrix</SubHeading>
        <SpecTable
          headers={['Service', 'Port(s)', 'Runtime UID:GID', 'Trust Zone & Probe Boundary']}
          rows={[
            ['apps/corporate-web', ':3000', '1001:1001', 'Zone Z1 Public DMZ; GET /api/health; zero DB or OIDC session access'],
            ['apps/console', ':3001', '1001:1001', 'Zone Z2 VPN/Zero-Trust BFF; OIDC PKCE S256 + AES-256-GCM cookie'],
            ['services/ingest (Go)', ':8081 / :9091', '1001:1001', 'Zone Z3 mTLS intake (:8081); admin/metrics isolated on :9091'],
            ['services/api (FastAPI)', ':8000 / :9092', '1001:1001', 'Zone Z3 Control Plane + NATS Correlator; /api/v1/readyz'],
            ['Track B Hub (server.ts)', ':3000', '10001:10001', 'Sandbox/Hybrid Hub; immutable /app + 0700 /var/lib/govshield'],
          ]}
        />

        <SubHeading>2. Pilot-to-Production HA & Air-Gapped Rollout Sequence</SubHeading>
        <StepList
          steps={[
            {
              title: 'Stage 1: Single-VM Hardened Docker Compose Pilot',
              detail:
                'Boot PostgreSQL 16 + TimescaleDB, NATS JetStream, MinIO, Redis, Keycloak 26, Go Ingest, FastAPI, and Console via infrastructure/docker/docker-compose.platform.yml.',
            },
            {
              title: 'Verify Migration Checksums & Zero-Orphan RLS',
              detail:
                'Run bash database/verify_migration_checksums.sh, execute ./database/migrate.sh, and assert v_rls_policy_audit WHERE policy_count = 0 returns 0 rows.',
            },
            {
              title: 'Stage 2: Signed Sovereign Supply-Chain Build (Harbor)',
              detail:
                'Run infrastructure/harbor/harbor-build-sign-push.sh to enforce Trivy 0 Critical/High CVEs, attach Syft CycloneDX SBOMs, and sign @sha256: digests with Cosign.',
            },
            {
              title: 'Deploy Zero-Egress Air-Gapped Helm Overlays',
              detail:
                'Package offline artifacts with build-airgap-bundle.sh, verify hashes inside the enclave via verify-airgap-bundle.sh, and deploy with values-production.yaml + values-airgapped.yaml.',
            },
          ]}
        />

        <NoteBox
          title="Strict TLS & Secret Management"
          body="Production Helm overlays enforce PostgreSQL sslmode=verify-full, Vault ExternalSecret credential sync, and zero 0.0.0.0/0 egress rules in air-gapped or GCC profiles."
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'সovereign প্ল্যাটফর্ম ডকার কম্পোজ ও মাইগ্রেশন ভেরিফিকেশন',
        titleEn: 'Launch Sovereign Docker Compose Stack & Verify Migrations',
        code: `docker compose -f infrastructure/docker/docker-compose.platform.yml config --quiet
docker compose -f infrastructure/docker/docker-compose.platform.yml up --build -d
docker compose -f infrastructure/docker/docker-compose.platform.yml ps
bash database/verify_migration_checksums.sh`,
        description: 'কম্পোজ ম্যানিফেস্ট ভ্যালিডেট করে পূর্ণাঙ্গ ট্র্যাক-এ স্ট্যাক চালু ও মাইগ্রেশন চেকসাম যাচাই করুন।',
        descriptionEn: 'Validate compose configuration, start the full Track A sovereign stack, and check migration locks.',
      },
      {
        language: 'bash',
        title: 'এয়ার-গ্যাপড অফলাইন বান্ডেল তৈরি ও যাচাইকরণ',
        titleEn: 'Build & Cryptographically Verify Sovereign Air-Gap Bundle',
        code: `# On connected staging host:
bash infrastructure/airgap/build-airgap-bundle.sh /var/tmp/govshield-airgap-bundle

# Inside air-gapped enclave after physical transfer:
bash infrastructure/airgap/verify-airgap-bundle.sh /mnt/media/govshield-airgap-bundle

# Verify zero wildcard egress in air-gapped Helm render:
helm template govshield infrastructure/helm/govshield-platform \\
  -f infrastructure/helm/govshield-platform/values-production.yaml \\
  -f infrastructure/helm/govshield-platform/values-airgapped.yaml | grep "0.0.0.0/0" || echo "ZERO EGRESS PASS"`,
        description: 'অফলাইন মিডিয়ার মাধ্যমে স্থানান্তরের আগে ও পরে বান্ডেলের SHA-256 ও জিরো-ইগ্রেস যাচাই করুন।',
        descriptionEn: 'Package, verify checksums inside the enclave, and confirm zero wildcard egress in Helm manifests.',
      },
    ],
  },

  // =========================================================================
  // 3. LARGE-SCALE PORTAL DEFENSE & ENDPOINT TELEMETRY
  // =========================================================================
  {
    id: 'large-scale-portal-defense',
    category: 'websites_50k',
    titleBn: 'বৃহৎ সরকারি পোর্টাল প্রতিরক্ষা, Linux eBPF ও Windows Sysmon টেলিমেট্রি',
    titleEn: 'Large-Scale Public Portal Defense, Linux eBPF & Windows Sysmon Telemetry',
    summaryBn:
      'মন্ত্রণালয় ও সরকারি ওয়েব পোর্টালের জন্য Go mTLS ইনজেস্ট, Linux CO-RE eBPF, Windows প্যাসিভ Sysmon কালেক্টর, NATS JetStream এবং OCSF 1.1 নরমালাইজেশন আর্কিটেকচার।',
    summaryEn:
      'Reference multi-site telemetry architecture spanning Linux CO-RE eBPF agents, passive Windows Sysmon collectors, SPIFFE mTLS Go ingest, NATS JetStream, and OCSF 1.1 correlation.',
    readTime: '10 min',
    badgeBn: 'eBPF + Go ইনজেস্ট',
    badgeEn: 'eBPF + Go Ingest',
    relatedDocIds: ['guide-agents-ebpf', 'adr-001', 'adr-002', 'adr-009', 'architecture'],
    contentBn: (
      <div className="space-y-4">
        <Paragraph>
          জাতীয় পোর্টাল, ব্যাংকিং কোর সার্ভার এবং মন্ত্রণালয়ের হোস্টসমূহকে সুরক্ষিত রাখতে GovShield AI পাবলিক এজ
          টেলিমেট্রিকে SOC কমান্ড প্লেন থেকে সম্পূর্ণ বিচ্ছিন্ন রাখে। প্রতিটি এজেন্ট ন্যূনতম প্রিভিলেজে চলে, কোনো
          অননুমোদিত রিমোট কমান্ড চালায় না এবং নেটওয়ার্ক বিচ্ছিন্ন হলেও লোকাল ডিস্ক স্পুলে ইভেন্ট সংরক্ষণ করে।
        </Paragraph>

        <SubHeading>১. এন্ড-টু-এন্ড টেলিমেট্রি পাইপলাইন</SubHeading>
        <SpecTable
          headers={['স্তর', 'কম্পোনেন্ট', 'নিরাপত্তা ও নির্ভরযোগ্যতা গ্যারান্টি']}
          rows={[
            ['Linux এজেন্ট', 'agents/linux-endpoint (Go + CO-RE eBPF)', 'Kernel 5.8+ BTF থাকলে eBPF ringbuf; নইলে /proc diff + SHA-256 FIM ফলব্যাক; 0700 লোকাল স্পুল'],
            ['Windows এজেন্ট', 'agents/windows-endpoint (Go + WiX MSI)', 'প্যাসিভ রিড-অনলি wevtutil.exe (Sysmon, Security, System, PowerShell) + SHA-256 FIM'],
            ['mTLS ইনজেস্ট', 'services/ingest (:8081 mTLS / :9091 admin)', 'SPIFFE SAN বা OU/CN সার্টিফিকেট থেকে tenant_id ও agent_id বাইন্ডিং (স্পুফ করলে HTTP 403)'],
            ['ডিউরেবল বাস', 'NATS JetStream (GOVSHIELD_TELEMETRY)', 'সিঙ্ক্রোনাস PubAck-এর পরেই HTTP 202 ও O(1) LRU ডিডুপ; ব্রোকার ডাউন থাকলে HTTP 503'],
            ['কোরিলেটর', 'services/api worker (:9092)', 'OCSF 1.1 নরমালাইজেশন, Sigma রুল ম্যাচিং, W3C traceparent সংরক্ষণ ও TimescaleDB রাইট'],
          ]}
        />

        <SubHeading>২. পার্সার হার্ডেনিং ও ব্যাকপ্রেশার নিরাপত্তা</SubHeading>
        <BulletList
          items={[
            'নেটিভ Go ফাজ টেস্টিং: EventV0 JSON, Linux eBPF NDJSON ব্রিজ এবং Windows Sysmon XML পার্সারে স্বয়ংক্রিয় ফাজ স্যুইট চালু রয়েছে।',
            'ফেইল-ক্লোজড স্কিমা ভ্যালিডেশন: ত্রুটিপূর্ণ বা স্কিমা-বহির্ভূত ইভেন্ট অ্যালার্ট কিউতে না গিয়ে DLQ (govshield.v0.tenants.<id>.dlq)-তে কোয়ারেন্টাইন হয়।',
            'ব্যাচ কম্প্রেশন: POST /v0/ingest/batch সর্বোচ্চ ১০০ ইভেন্ট / ৪ MiB gzip পেলোড সমর্থন করে যাতে ব্রাঞ্চ-অফিস ব্যান্ডউইথ সাশ্রয় হয়।',
            'হোস্ট সার্টিফিকেট রোটেশন: এজেন্ট সার্ভিস রিস্টার্ট ছাড়াই নতুন mTLS ক্লায়েন্ট সার্টিফিকেট হট-রিলোড করে।',
          ]}
        />

        <NoteBox
          title="ডিজাইন টার্গেট ও যাচাইকৃত অবস্থা"
          body="Go ইনজেস্ট ও এজেন্টের ডিজাইন টার্গেট <2% CPU, <100 MB RAM এবং 5,000 EPS sustained / 10,000 EPS burst। কোড ও ফাজ স্যুইট সম্পন্ন; লাইভ ৬০-মিনিট সোয়াক টেস্ট স্টেজিং ক্লাস্টার গেট G-08-এ নির্বাহযোগ্য।"
        />
      </div>
    ),
    contentEn: (
      <div className="space-y-4">
        <Paragraph>
          To monitor national portals, ministry servers, and banking hosts at scale without exposing SOC command
          infrastructure, GovShield AI isolates endpoint collection behind a mutual-TLS Go ingest gateway and durable
          NATS JetStream bus. Agents operate strictly within least-privilege passive telemetry boundaries and buffer
          events to bounded local disk spools during WAN interruptions.
        </Paragraph>

        <SubHeading>1. End-to-End Sovereign Telemetry Pipeline</SubHeading>
        <SpecTable
          headers={['Stage', 'Component', 'Security & Reliability Guarantees']}
          rows={[
            ['Linux Agent', 'agents/linux-endpoint (Go + CO-RE eBPF)', 'CO-RE eBPF ringbuf on Linux 5.8+ BTF; graceful /proc diff + SHA-256 FIM fallback; 0700 disk spool'],
            ['Windows Agent', 'agents/windows-endpoint (Go + WiX MSI)', 'Passive read-only wevtutil.exe polling (Sysmon, Security, System, PowerShell) + SHA-256 FIM'],
            ['mTLS Ingest', 'services/ingest (:8081 mTLS / :9091 admin)', 'Cryptographic SPIFFE/OU/CN cert binding to tenant_id + agent_id (HTTP 403 on spoof)'],
            ['Durable Bus', 'NATS JetStream (GOVSHIELD_TELEMETRY)', 'Synchronous PubAck before HTTP 202 and O(1) LRU dedup; returns HTTP 503 if broker is down'],
            ['Correlator', 'services/api worker (:9092)', 'OCSF 1.1 normalization, Sigma matching, W3C traceparent preservation, TimescaleDB insert'],
          ]}
        />

        <SubHeading>2. Parser Hardening & Zero-Drop Backpressure</SubHeading>
        <BulletList
          items={[
            'Native Go Fuzz Suites: Continuous fuzz targets harden EventV0 JSON unmarshaling, Linux eBPF NDJSON bridge decoding, and Windows Sysmon Event XML parsing.',
            'Fail-Closed Quarantine: Malformed or schema-violating payloads are terminated cleanly and routed to tenant-scoped DLQ subjects (govshield.v0.tenants.<id>.dlq).',
            'Gzip Batch Delivery: POST /v0/ingest/batch accepts gzip-compressed batches (up to 100 events / 4 MiB) for low-bandwidth district and branch links.',
            'Zero-Downtime Cert Hot-Reload: Endpoint agents reload rotated Vault PKI mTLS client certificates without dropping active spool queues.',
          ]}
        />

        <NoteBox
          title="Design Targets vs. Live Verification"
          body="Endpoint overhead targets (<2% CPU, <100 MB RAM) and ingest targets (5,000 EPS sustained / 10,000 EPS burst) are engineering design targets validated via unit benchmarks; 60-minute cluster endurance verification closes Gate G-08 in staging."
        />
      </div>
    ),
    snippets: [
      {
        language: 'bash',
        title: 'Linux এজেন্ট systemd স্থাপন ও স্থিতি যাচাই',
        titleEn: 'Install & Verify Linux Endpoint Agent (systemd)',
        code: `sudo install -d -m 0700 -o govshield -g govshield /var/lib/govshield-agent/spool
sudo cp agents/linux-endpoint/deploy/govshield-agent.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now govshield-agent.service
sudo systemctl status govshield-agent.service --no-pager
sudo journalctl -u govshield-agent.service -n 50 --no-pager`,
        description: 'হোস্ট লিনাক্স সার্ভারে হার্ডেন্ড systemd ইউনিটের মাধ্যমে eBPF/FIM এজেন্ট চালু করুন।',
        descriptionEn: 'Deploy the hardened Linux eBPF/FIM endpoint agent via systemd with a mode-0700 disk spool.',
      },
      {
        language: 'bash',
        title: 'Go ইনজেস্ট ও এজেন্ট রেস টেস্ট + ফাজ স্যুইট (Go 1.23+ রানার)',
        titleEn: 'Run Go Ingest & Agent Race Tests + Native Fuzzing',
        code: `(cd services/ingest && go vet ./... && go test -race ./... && go test -fuzz=FuzzEventV0UnmarshalAndValidate -fuzztime=5s ./internal/schema)
(cd agents/linux-endpoint && go test -race ./... && go test -fuzz=FuzzParseBridgeNDJSON -fuzztime=5s ./internal/ebpf)
(cd agents/windows-endpoint && go test -race ./... && go test -fuzz=FuzzParseAndNormalizeWindowsEventXML -fuzztime=5s ./internal/sysmon)`,
        description: 'CI রানারে তিনটি Go মডিউলের রেস-কন্ডিশন ও পার্সার ফাজ পরীক্ষা চালান।',
        descriptionEn: 'Execute race detector and native parser fuzzing across Go ingest and both endpoint agents.',
      },
    ],
  },
];
