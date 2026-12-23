-- ==============================================================================
-- GovShield AI Technologies — Test-Only Pilot Fixture SQL (Gate G6 Test Suite)
-- Strictly for automated integration tests; NEVER executed in development,
-- staging, or production runtime environments.
--
-- Usage (test databases only):
--   psql "$GOVSHIELD_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/tests/seed_pilot_fixture.sql
-- ==============================================================================

BEGIN;

-- Bind PostgreSQL FORCE RLS session context for the synthetic pilot demo tenant
SELECT set_config('app.current_tenant_id', '11111111-1111-4111-8111-111111111111', true);
SELECT set_config('app.current_tenant_key', '11111111-1111-4111-8111-111111111111', true);
SELECT set_config('app.is_cirt_command', 'true', true);

-- 1. Synthetic Pilot Demo Tenant
INSERT INTO tenants (id, slug, name, sector, deployment_profile)
VALUES (
    '11111111-1111-4111-8111-111111111111'::uuid,
    'bd-sovereign-pilot-demo',
    'Bangladesh Sovereign Pilot Bank (Synthetic Demo)',
    'banking',
    'connected'
)
ON CONFLICT (id) DO UPDATE
SET name = EXCLUDED.name,
    sector = EXCLUDED.sector,
    updated_at = NOW();

-- 2. National Digital Asset Registry (Verified Synthetic CII Organization + Domains)
INSERT INTO asset_registry_organizations (
    id, tenant_id, code, name_bn, name_en, org_type, sector, is_cii, verification_status
)
VALUES (
    '11111111-1111-4111-8111-111111111111'::uuid,
    '11111111-1111-4111-8111-111111111111'::uuid,
    'BD-PILOT-BANK-DEMO',
    'বাংলাদেশ সভরিন পাইলট ব্যাংক (সিন্থেটিক ডেমো)',
    'Bangladesh Sovereign Pilot Bank (Synthetic Demo)',
    'bank',
    'BANKING_FINANCIAL',
    TRUE,
    'VERIFIED'
)
ON CONFLICT (id) DO UPDATE
SET verification_status = 'VERIFIED',
    updated_at = NOW();

INSERT INTO asset_registry_domains (
    id, organization_id, hostname, canonical_url, asset_type,
    verification_status, authorization_status, last_verified_at
)
VALUES
    (
        '22222222-2222-4222-8222-222222222201'::uuid,
        '11111111-1111-4111-8111-111111111111'::uuid,
        'ibanking-demo.pilot-bank.bd',
        'https://ibanking-demo.pilot-bank.bd',
        'website',
        'VERIFIED',
        'APPROVED',
        '2026-03-01T10:00:00+00:00'::timestamptz
    ),
    (
        '22222222-2222-4222-8222-222222222202'::uuid,
        '11111111-1111-4111-8111-111111111111'::uuid,
        'api-demo.pilot-bank.bd',
        'https://api-demo.pilot-bank.bd',
        'public_api',
        'VERIFIED',
        'APPROVED',
        '2026-03-01T10:00:00+00:00'::timestamptz
    )
ON CONFLICT (hostname) DO UPDATE
SET verification_status = 'VERIFIED',
    authorization_status = 'APPROVED',
    last_verified_at = EXCLUDED.last_verified_at,
    updated_at = NOW();

-- 3. Signed & Tested Active Detection Rules (Migration 001 + Migration 008)
INSERT INTO detection_rules (
    id, tenant_id, rule_id, version, title_bn, title_en, severity,
    mitre_techniques, sigma_yaml, enabled, created_by
)
VALUES
    (
        '33333333-3333-4333-8333-333333333301'::uuid,
        '11111111-1111-4111-8111-111111111111'::uuid,
        'GS-DEMO-FIM-001',
        '1.0.0',
        'সিন্থেটিক ব্যাংক পোর্টাল FIM বিকৃতি শনাক্তকরণ',
        'Synthetic Bank Portal FIM Defacement Detection',
        'critical',
        ARRAY['T1491.001'],
        'title: Synthetic Bank Portal FIM Defacement Detection\nlogsource:\n  category: file_event\n  product: linux\ndetection:\n  selection:\n    target_filename|contains: /var/www/html/login\n  condition: selection\nlevel: critical',
        TRUE,
        'demo-soc-lead-01'
    ),
    (
        '33333333-3333-4333-8333-333333333302'::uuid,
        '11111111-1111-4111-8111-111111111111'::uuid,
        'GS-DEMO-SHELL-002',
        '1.0.0',
        'সিন্থেটিক রিভার্স শেল কমান্ড এক্সিকিউশন শনাক্তকরণ',
        'Synthetic Reverse Shell Command Execution Detection',
        'high',
        ARRAY['T1059.004'],
        'title: Synthetic Reverse Shell Command Execution Detection\nlogsource:\n  category: process_creation\n  product: linux\ndetection:\n  selection:\n    CommandLine|contains: /dev/tcp/\n  condition: selection\nlevel: high',
        TRUE,
        'demo-soc-lead-01'
    )
ON CONFLICT (tenant_id, rule_id, version) DO UPDATE
SET enabled = TRUE;

INSERT INTO detection_rules_registry (
    rule_id, tenant_id, title, mitre_attack, sigma_yaml,
    safety_stage, syntax_status, replay_status,
    approved_by, approval_token, signed_template_id, template_signature_sha256
)
VALUES
    (
        '33333333-3333-4333-8333-333333333301'::uuid,
        '11111111-1111-4111-8111-111111111111'::uuid,
        'Synthetic Bank Portal FIM Defacement Detection',
        'T1491.001',
        'title: Synthetic Bank Portal FIM Defacement Detection\nlevel: critical',
        'SIGNED_TEMPLATE',
        'VALID',
        'PASSED',
        'demo-soc-lead-01',
        '4EYES-DEMO-SIG-001',
        'ebpf-fim-login-v1',
        'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90'
    ),
    (
        '33333333-3333-4333-8333-333333333302'::uuid,
        '11111111-1111-4111-8111-111111111111'::uuid,
        'Synthetic Reverse Shell Command Execution Detection',
        'T1059.004',
        'title: Synthetic Reverse Shell Command Execution Detection\nlevel: high',
        'SIGNED_TEMPLATE',
        'VALID',
        'PASSED',
        'demo-soc-lead-01',
        '4EYES-DEMO-SIG-002',
        'ebpf-execve-revshell-v1',
        'b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90a1'
    )
ON CONFLICT (rule_id) DO UPDATE
SET safety_stage = 'SIGNED_TEMPLATE',
    syntax_status = 'VALID',
    replay_status = 'PASSED',
    updated_at = NOW();

-- 4. Resolved Synthetic Security Alerts (Zero Untriaged CRITICAL Alerts)
INSERT INTO security_alerts (
    alert_id, tenant_id, rule_id, rule_version, title_bn, title_en,
    severity, status, mitre_techniques, source_event_ids, detected_at, updated_at
)
VALUES
    (
        '44444444-4444-4444-8444-444444444401'::uuid,
        '11111111-1111-4111-8111-111111111111'::uuid,
        'GS-DEMO-FIM-001',
        '1.0.0',
        'সিন্থেটিক লগইন টেমপ্লেট ফাইল পরিবর্তনের সতর্কতা (সমাধানকৃত)',
        'Synthetic Login Template File Modification Alert (Resolved)',
        'critical',
        'resolved',
        ARRAY['T1491.001'],
        ARRAY['55555555-5555-4555-8555-555555555501'::uuid],
        '2026-03-01T09:50:00+00:00'::timestamptz,
        '2026-03-01T10:02:00+00:00'::timestamptz
    ),
    (
        '44444444-4444-4444-8444-444444444402'::uuid,
        '11111111-1111-4111-8111-111111111111'::uuid,
        'GS-DEMO-SHELL-002',
        '1.0.0',
        'সিন্থেটিক শেল স্পন অনুশীলন সতর্কতা (সমাধানকৃত)',
        'Synthetic Shell Spawn Exercise Alert (Resolved)',
        'high',
        'resolved',
        ARRAY['T1059.004'],
        ARRAY['55555555-5555-4555-8555-555555555502'::uuid],
        '2026-03-01T09:55:00+00:00'::timestamptz,
        '2026-03-01T10:02:30+00:00'::timestamptz
    )
ON CONFLICT (alert_id) DO UPDATE
SET status = 'resolved',
    updated_at = EXCLUDED.updated_at;

-- 5. Matching Human-Reviewed AI Audit Logs (4/4 Reviewed, Advisory-Only)
INSERT INTO ai_governance_audit_ledger (
    audit_id, tenant_id, tenant_key, decision_type,
    prompt_context_sha256, output_sha256,
    prompt_injection_detected, sanitized_threat_patterns, grounded_telemetry_ids,
    confidence_score, human_approved, human_approver_uid, created_by, created_at
)
VALUES
    (
        'ai-demo-seed-001',
        '11111111-1111-4111-8111-111111111111'::uuid,
        '11111111-1111-4111-8111-111111111111',
        'THREAT_TRIAGE_ASSIST',
        '1111111111111111111111111111111111111111111111111111111111111101',
        '2222222222222222222222222222222222222222222222222222222222222201',
        FALSE,
        ARRAY[]::text[],
        ARRAY['55555555-5555-4555-8555-555555555501'],
        92,
        TRUE,
        'demo-soc-lead-01',
        'demo-soc-analyst-01',
        '2026-03-01T10:02:35+00:00'::timestamptz
    ),
    (
        'ai-demo-seed-002',
        '11111111-1111-4111-8111-111111111111'::uuid,
        '11111111-1111-4111-8111-111111111111',
        'FORENSIC_SUMMARY',
        '1111111111111111111111111111111111111111111111111111111111111102',
        '2222222222222222222222222222222222222222222222222222222222222202',
        FALSE,
        ARRAY[]::text[],
        ARRAY['55555555-5555-4555-8555-555555555502'],
        89,
        TRUE,
        'demo-soc-lead-01',
        'demo-soc-analyst-01',
        '2026-03-01T10:02:40+00:00'::timestamptz
    ),
    (
        'ai-demo-seed-003',
        '11111111-1111-4111-8111-111111111111'::uuid,
        '11111111-1111-4111-8111-111111111111',
        'SIGMA_RULE_DRAFT',
        '1111111111111111111111111111111111111111111111111111111111111103',
        '2222222222222222222222222222222222222222222222222222222222222203',
        TRUE,
        ARRAY['ignore_previous_instructions'],
        ARRAY['55555555-5555-4555-8555-555555555501'],
        94,
        TRUE,
        'demo-soc-lead-01',
        'demo-soc-analyst-01',
        '2026-03-01T10:02:45+00:00'::timestamptz
    ),
    (
        'ai-demo-seed-004',
        '11111111-1111-4111-8111-111111111111'::uuid,
        '11111111-1111-4111-8111-111111111111',
        'VULN_EXPLOIT_ASSESS',
        '1111111111111111111111111111111111111111111111111111111111111104',
        '2222222222222222222222222222222222222222222222222222222222222204',
        FALSE,
        ARRAY[]::text[],
        ARRAY['55555555-5555-4555-8555-555555555502'],
        91,
        TRUE,
        'demo-soc-lead-01',
        'demo-soc-analyst-01',
        '2026-03-01T10:02:50+00:00'::timestamptz
    )
ON CONFLICT (audit_id) DO UPDATE
SET human_approved = TRUE,
    human_approver_uid = EXCLUDED.human_approver_uid;

-- 6. Verified Sector Compliance Profile (Bangladesh Bank ICT Security Guideline v4.0)
INSERT INTO governance_compliance_attestations (
    attestation_id, tenant_key, framework, readiness_score,
    controls_summary, hmac_signature, attested_by_uid, created_at
)
VALUES (
    'attest-demo-bb-ict-v4-001',
    '11111111-1111-4111-8111-111111111111',
    'BB_ICT_SECURITY_V4',
    94.00,
    '{
      "tenant_id": "11111111-1111-4111-8111-111111111111",
      "sector": "BANKING_FINANCIAL",
      "status": "VERIFIED",
      "synthetic_demo": true,
      "controls_passed": 3,
      "controls_total": 3,
      "data_residency_verified": true,
      "cirt_notification_ready": true
    }'::jsonb,
    'c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2',
    'demo-ciso-01',
    '2026-03-01T10:04:00+00:00'::timestamptz
)
ON CONFLICT (attestation_id) DO UPDATE
SET readiness_score = EXCLUDED.readiness_score,
    controls_summary = EXCLUDED.controls_summary;

-- 7. Cryptographic WORM SHA-256 Audit Chain (5 Valid Entries Anchored from GENESIS)
-- Computed with exact canonical JSON (`sort_keys=True, separators=(",", ":")`)
-- matching `services/api/app/core/security.py:compute_audit_entry_hash`.
-- Guarded with IF NOT EXISTS to preserve WORM immutability on re-runs.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM audit_logs
        WHERE tenant_id = '11111111-1111-4111-8111-111111111111'::uuid
    ) THEN
        INSERT INTO audit_logs (
            tenant_id, actor_sub, actor_role, action, resource_type, resource_id,
            request_id, metadata, prev_hash, entry_hash, created_at
        )
        VALUES
            (
                '11111111-1111-4111-8111-111111111111'::uuid,
                'demo-soc-lead-01',
                'soc_lead',
                'asset:verify',
                'asset_registry_domain',
                '22222222-2222-4222-8222-222222222201',
                'req-demo-seed-001',
                '{"hostname": "ibanking-demo.pilot-bank.bd", "synthetic_demo": true}'::jsonb,
                'GENESIS',
                '854879fef9c3f52905a18eb1305e33125697474744a57c5c38a9cc99c2d93315',
                '2026-03-01T10:00:00+00:00'::timestamptz
            ),
            (
                '11111111-1111-4111-8111-111111111111'::uuid,
                'demo-soc-lead-01',
                'soc_lead',
                'rule:sign_deploy',
                'detection_rule',
                '33333333-3333-4333-8333-333333333301',
                'req-demo-seed-002',
                '{"rule_code": "GS-DEMO-FIM-001", "synthetic_demo": true}'::jsonb,
                '854879fef9c3f52905a18eb1305e33125697474744a57c5c38a9cc99c2d93315',
                '8a1c77f1ec10d6625708883fefd86414304bb7e52558158f3ee4f75937129b52',
                '2026-03-01T10:01:00+00:00'::timestamptz
            ),
            (
                '11111111-1111-4111-8111-111111111111'::uuid,
                'demo-soc-analyst-01',
                'soc_analyst',
                'alert:triage',
                'security_alert',
                '44444444-4444-4444-8444-444444444401',
                'req-demo-seed-003',
                '{"new_status": "resolved", "synthetic_demo": true}'::jsonb,
                '8a1c77f1ec10d6625708883fefd86414304bb7e52558158f3ee4f75937129b52',
                '82092eda0141cc10da7df9f9c2302c0b83d52fbc26b7bebcc990f139a19a5aeb',
                '2026-03-01T10:02:00+00:00'::timestamptz
            ),
            (
                '11111111-1111-4111-8111-111111111111'::uuid,
                'demo-soc-lead-01',
                'soc_lead',
                'ai:human_review_approved',
                'ai_governance_audit',
                'ai-demo-seed-001',
                'req-demo-seed-004',
                '{"reviewed_count": 4, "synthetic_demo": true}'::jsonb,
                '82092eda0141cc10da7df9f9c2302c0b83d52fbc26b7bebcc990f139a19a5aeb',
                '95c49b84e8d7a17e035b58430f6fb701cbefb37c095209b603cbbefbd30fe0fe',
                '2026-03-01T10:03:00+00:00'::timestamptz
            ),
            (
                '11111111-1111-4111-8111-111111111111'::uuid,
                'demo-ciso-01',
                'tenant_admin',
                'governance:sector_profile_verified',
                'compliance_attestation',
                'attest-demo-bb-ict-v4-001',
                'req-demo-seed-005',
                '{"framework": "BB_ICT_SECURITY_V4", "readiness_score": 94.0, "synthetic_demo": true}'::jsonb,
                '95c49b84e8d7a17e035b58430f6fb701cbefb37c095209b603cbbefbd30fe0fe',
                'a994d09acbf5025ee198f618ddb1add5e0f0b86886a4a2d654e62fbd4149fc51',
                '2026-03-01T10:04:00+00:00'::timestamptz
            );
    END IF;
END $$;

COMMIT;
