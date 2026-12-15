import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Cpu,
  FileCode2,
  FlaskConical,
  GitBranch,
  KeyRound,
  Layers,
  Lock,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  createSovereignTenant,
  fetchVerifiedSession,
  listAccessibleTenants,
  TenantRecord,
  VerifiedSessionResponse,
} from '../../lib/foundationStore';
import {
  AiSigmaDraftApiResponse,
  approveDetectionRule,
  createDetectionRuleVersion,
  createDraftDetectionRule,
  deploySignedDetectionRule,
  DetectionRuleRecord,
  DetectionTestRunApiResponse,
  executeAndPersistRuleTestRun,
  generateAiSigmaDraftLive,
  listDetectionRules,
  listRuleTestRuns,
  rollbackOrDeprecateRule,
  RuleTestRunRecord,
  SigmaValidationApiResponse,
  submitRuleForApproval,
  validateAndPromoteDraft,
} from '../../lib/detectionStore';
import {
  DEFAULT_SAMPLE_SIGMA_YAML,
  DEFAULT_SAMPLE_TEST_CASES,
  DETECTION_CLASSIFICATION_VALUES,
  DetectionEngineType,
  DetectionRuleStatus,
  DetectionTestCase,
  MITRE_TACTIC_VALUES,
  RULE_ENGINE_VALUES,
  SIEM_SEVERITY_VALUES,
} from '../../shared/detectionSchema';
import { BASELINE_CORRELATION_RULES, SiemSeverity } from '../../shared/siemSchema';

export type DetectionSubTab = 'library' | 'ai_builder' | 'test_runner' | 'coverage';

interface DetectionEngineeringPanelProps {
  locale: 'bn' | 'en';
  initialSubTab?: DetectionSubTab;
}

const STATUS_BADGE: Record<DetectionRuleStatus, string> = {
  DRAFT: 'border-slate-600/60 bg-slate-800/70 text-slate-300',
  VALIDATED: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  TESTED: 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300',
  PENDING_APPROVAL: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  APPROVED: 'border-teal-500/40 bg-teal-500/15 text-teal-300',
  DEPLOYED: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300',
  ROLLED_BACK: 'border-orange-500/45 bg-orange-500/15 text-orange-300',
  DEPRECATED: 'border-rose-500/45 bg-rose-500/15 text-rose-300',
};

const SEVERITY_BADGE: Record<SiemSeverity, string> = {
  CRITICAL: 'border-rose-500/45 bg-rose-500/15 text-rose-300',
  HIGH: 'border-orange-500/45 bg-orange-500/15 text-orange-300',
  MEDIUM: 'border-amber-500/45 bg-amber-500/15 text-amber-300',
  LOW: 'border-cyan-500/45 bg-cyan-500/15 text-cyan-300',
  INFO: 'border-slate-600 bg-slate-800 text-slate-300',
};

const LOGSOURCE_OPTIONS = [
  'file_integrity',
  'linux_audit',
  'windows_event',
  'network_security',
  'web_application',
  'cloud_audit',
  'identity_idp',
  'ot_passive_tap',
] as const;

export const DetectionEngineeringPanel: React.FC<DetectionEngineeringPanelProps> = ({
  locale,
  initialSubTab = 'library',
}) => {
  const bn = locale === 'bn';

  const [subTab, setSubTab] = useState<DetectionSubTab>(initialSubTab);
  const [session, setSession] = useState<VerifiedSessionResponse | null>(null);
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [activeTenantId, setActiveTenantId] = useState<string>('');
  const activeTenantIdRef = useRef<string>('');

  const [rules, setRules] = useState<DetectionRuleRecord[]>([]);
  const [testRuns, setTestRuns] = useState<RuleTestRunRecord[]>([]);
  const [selectedRuleId, setSelectedRuleId] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create new DRAFT rule form
  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
  const [newRuleCode, setNewRuleCode] = useState<string>('gs-custom-webshell-001');
  const [newVersion, setNewVersion] = useState<string>('1.0.0');
  const [newTitleEn, setNewTitleEn] = useState<string>('Suspicious Webroot PHP Webshell Creation');
  const [newTitleBn, setNewTitleBn] = useState<string>('ওয়েবরুটে সন্দেহজনক পিএইচপি ওয়েবশেল শনাক্তকরণ');
  const [newEngineType, setNewEngineType] = useState<DetectionEngineType>('SIGMA_OCSF_PIPELINE');
  const [newSeverity, setNewSeverity] = useState<SiemSeverity>('CRITICAL');
  const [newConfidence, setNewConfidence] = useState<number>(85);
  const [newMitreTactic, setNewMitreTactic] = useState<string>('Persistence');
  const [newMitreTechs, setNewMitreTechs] = useState<string>('T1505.003');
  const [newSigmaYaml, setNewSigmaYaml] = useState<string>(DEFAULT_SAMPLE_SIGMA_YAML);
  const [newSuppressionNotes, setNewSuppressionNotes] = useState<string>(
    'Exclude signed CI/CD deployment pipeline service accounts.',
  );

  // Selected rule editor & lifecycle states
  const [editSigmaYaml, setEditSigmaYaml] = useState<string>('');
  const [editSuppressionNotes, setEditSuppressionNotes] = useState<string>('');
  const [lastValidation, setLastValidation] = useState<SigmaValidationApiResponse | null>(null);
  const [rollbackReason, setRollbackReason] = useState<string>('');
  const [showVersionForm, setShowVersionForm] = useState<boolean>(false);
  const [nextVersionInput, setNextVersionInput] = useState<string>('');
  const [versionChangeNotes, setVersionChangeNotes] = useState<string>('');

  // AI Rule Builder state
  const [aiThreatDesc, setAiThreatDesc] = useState<string>(
    'Detect unauthorized Linux persistence via crontab or systemd service creation launching curl/bash reverse shells on government web servers.',
  );
  const [aiLogSource, setAiLogSource] = useState<string>('linux_audit');
  const [aiSeverity, setAiSeverity] = useState<SiemSeverity>('HIGH');
  const [aiClassification, setAiClassification] = useState<
    (typeof DETECTION_CLASSIFICATION_VALUES)[number]
  >('OFFICIAL');
  const [aiDraft, setAiDraft] = useState<AiSigmaDraftApiResponse | null>(null);

  // Positive / Negative Test Runner state
  const [testRuleId, setTestRuleId] = useState<string>('');
  const [testCasesJson, setTestCasesJson] = useState<string>(() =>
    JSON.stringify(DEFAULT_SAMPLE_TEST_CASES, null, 2),
  );
  const [lastTestResult, setLastTestResult] = useState<DetectionTestRunApiResponse | null>(null);

  const actorRole = session?.identity.isPlatformAdmin ? 'PLATFORM_SUPER_ADMIN' : 'DETECTION_ENGINEER';

  const loadTenantData = useCallback(async (tenantId: string) => {
    if (!tenantId) {
      setRules([]);
      setTestRuns([]);
      return;
    }
    const [ruleList, runList] = await Promise.all([
      listDetectionRules(tenantId),
      listRuleTestRuns(tenantId),
    ]);
    setRules(ruleList);
    setTestRuns(runList);

    if (ruleList.length > 0) {
      setSelectedRuleId((prev) =>
        ruleList.some((r) => r.id === prev) ? prev : ruleList[0].id,
      );
      setTestRuleId((prev) =>
        ruleList.some((r) => r.id === prev) ? prev : ruleList[0].id,
      );
    } else {
      setSelectedRuleId('');
      setTestRuleId('');
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const verified = await fetchVerifiedSession();
      setSession(verified);
      const accessible = await listAccessibleTenants(verified.identity.isPlatformAdmin);
      setTenants(accessible);

      const currentTenant = activeTenantIdRef.current;
      const chosen =
        currentTenant && accessible.some((t) => t.tenantId === currentTenant)
          ? currentTenant
          : accessible[0]?.tenantId ?? '';

      activeTenantIdRef.current = chosen;
      setActiveTenantId(chosen);

      if (chosen) {
        await loadTenantData(chosen);
      } else {
        setRules([]);
        setTestRuns([]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load detection workspace.');
    } finally {
      setLoading(false);
    }
  }, [loadTenantData]);

  useEffect(() => {
    void refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedRule = useMemo(
    () => rules.find((r) => r.id === selectedRuleId) ?? null,
    [rules, selectedRuleId],
  );

  // Sync YAML editor when selecting another rule
  useEffect(() => {
    if (selectedRule) {
      setEditSigmaYaml(selectedRule.sigmaYaml);
      setEditSuppressionNotes(selectedRule.suppressionNotes);
      setLastValidation(null);
      setRollbackReason('');
    }
  }, [selectedRule?.id, selectedRule?.updatedAtMs]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSwitchTenant = async (tenantId: string) => {
    activeTenantIdRef.current = tenantId;
    setActiveTenantId(tenantId);
    setNotice(null);
    setErrorMsg(null);
    setLastValidation(null);
    setLastTestResult(null);
    setLoading(true);
    try {
      await loadTenantData(tenantId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to switch tenant.');
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapDefaultTenant = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const tenantId = 'national-soc-bd';
      await createSovereignTenant({
        tenantId,
        slug: 'national-soc-bd',
        nameEn: 'Bangladesh National SOC Command',
        nameBn: 'বাংলাদেশ ন্যাশনাল এসওসি কমান্ড',
        classificationBoundary: 'OFFICIAL',
        actorDisplayLabel: session?.identity.email || 'Platform Admin',
      });
      await refreshAll();
      setNotice(
        bn
          ? 'ডিফল্ট ন্যাশনাল SOC টেন্যান্ট তৈরি করা হয়েছে।'
          : 'Provisioned default National SOC tenant workspace.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Tenant bootstrap failed.');
    } finally {
      setBusy(false);
    }
  };

  // --- Actions ---
  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantId) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const mitreList = newMitreTechs
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const { ruleId, validation } = await createDraftDetectionRule({
        tenantId: activeTenantId,
        ruleCode: newRuleCode,
        version: newVersion,
        titleEn: newTitleEn,
        titleBn: newTitleBn || newTitleEn,
        engineType: newEngineType,
        severity: newSeverity,
        confidence: newConfidence,
        mitreTactic: newMitreTactic,
        mitreTechniques: mitreList,
        sigmaYaml: newSigmaYaml,
        suppressionNotes: newSuppressionNotes,
        aiAssisted: false,
        provenance: 'REAL',
        actorRole,
      });
      await loadTenantData(activeTenantId);
      setSelectedRuleId(ruleId);
      setTestRuleId(ruleId);
      setShowCreateForm(false);
      setLastValidation(validation);
      setNotice(
        bn
          ? `নতুন DRAFT সিগমা রুল তৈরি হয়েছে (${newRuleCode})। ডিপ্লয়ের আগে ভ্যালিডেশন, টেস্ট এবং ডুয়াল অনুমোদন বাধ্যতামূলক।`
          : `Created DRAFT Sigma rule ${newRuleCode} (sha256: ${validation.ruleDigestSha256.slice(0, 12)}). Validate, test, and dual-approve before release.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create draft rule.');
    } finally {
      setBusy(false);
    }
  };

  const handleValidateSelected = async () => {
    if (!activeTenantId || !selectedRule) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const validation = await validateAndPromoteDraft({
        tenantId: activeTenantId,
        rule: selectedRule,
        sigmaYaml: editSigmaYaml,
        suppressionNotes: editSuppressionNotes,
        actorRole,
      });
      setLastValidation(validation);
      await loadTenantData(activeTenantId);
      setNotice(
        bn
          ? `সিগমা রুল যাচাই সফল (eBPF বিচ্ছিন্ন, ReDoS নিরাপদ)। এখন পজিটিভ/নেগেটিভ টেস্ট রান করুন।`
          : `Sigma validation passed (eBPF separated, ReDoS safe, digest ${validation.ruleDigestSha256.slice(0, 12)}). Run positive/negative tests next.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sigma validation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitForApproval = async () => {
    if (!activeTenantId || !selectedRule) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await submitRuleForApproval({
        tenantId: activeTenantId,
        rule: selectedRule,
        actorRole,
      });
      await loadTenantData(activeTenantId);
      setNotice(
        bn
          ? 'টেস্টেড রুলটি ডুয়াল-কন্ট্রোল অনুমোদনের জন্য জমা দেওয়া হয়েছে।'
          : `Submitted ${selectedRule.ruleCode} for dual-control approval.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit rule for approval.');
    } finally {
      setBusy(false);
    }
  };

  const handleApproveRule = async () => {
    if (!activeTenantId || !selectedRule) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await approveDetectionRule({
        tenantId: activeTenantId,
        rule: selectedRule,
        actorRole,
      });
      await loadTenantData(activeTenantId);
      setNotice(
        bn
          ? 'ডুয়াল-কন্ট্রোল অনুমোদন সম্পন্ন। এখন ক্রিপ্টোগ্রাফিক সাইন্ড রিলিজ ডিপ্লয় করতে পারেন।'
          : `Dual-control approval recorded for ${selectedRule.ruleCode}. Ready for cryptographic signed release.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Dual-control approval rejected.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignAndDeploy = async () => {
    if (!activeTenantId || !selectedRule) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const signature = await deploySignedDetectionRule({
        tenantId: activeTenantId,
        rule: selectedRule,
        actorRole,
      });
      await loadTenantData(activeTenantId);
      setNotice(
        bn
          ? `সাইন্ড ডিটেকশন রিলিজ ডিপ্লয় সম্পন্ন (SHA-256: ${signature.slice(0, 16)}...)।`
          : `Signed detection release deployed (SHA-256: ${signature.slice(0, 16)}...).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Signed release deployment failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRollbackOrDeprecate = async (nextStatus: 'ROLLED_BACK' | 'DEPRECATED') => {
    if (!activeTenantId || !selectedRule) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await rollbackOrDeprecateRule({
        tenantId: activeTenantId,
        rule: selectedRule,
        nextStatus,
        reason: rollbackReason,
        actorRole,
      });
      setRollbackReason('');
      await loadTenantData(activeTenantId);
      setNotice(
        bn
          ? `রুল স্ট্যাটাস ${nextStatus} হিসেবে আপডেট ও অডিট লগ করা হয়েছে।`
          : `Rule ${selectedRule.ruleCode} transitioned to ${nextStatus} and logged to WORM audit ledger.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Rollback/deprecation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRuleVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantId || !selectedRule) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const { validation } = await createDetectionRuleVersion({
        tenantId: activeTenantId,
        ruleId: selectedRule.id,
        nextVersion: nextVersionInput,
        sigmaYaml: editSigmaYaml,
        suppressionNotes: editSuppressionNotes,
        changeNotes: versionChangeNotes,
      });
      setShowVersionForm(false);
      setNextVersionInput('');
      setVersionChangeNotes('');
      setLastValidation(validation);
      await loadTenantData(activeTenantId);
      setNotice(
        bn
          ? `নতুন ভার্সন তৈরি ও সংরক্ষিত হয়েছে (${nextVersionInput})। ডিপ্লয়ের আগে টেস্ট ও অনুমোদন করুন।`
          : `Created semantic version ${nextVersionInput} for ${selectedRule.ruleCode}. Run tests and dual-control approval before deploying.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Version bump failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateAiDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    setAiDraft(null);
    try {
      const draft = await generateAiSigmaDraftLive({
        threatDescription: aiThreatDesc,
        targetLogSource: aiLogSource,
        desiredSeverity: aiSeverity,
        declaredClassification: aiClassification,
      });
      setAiDraft(draft);
      setNotice(
        bn
          ? `সভরেইন AI খসড়া তৈরি হয়েছে (${draft.aiGovernance.modelId})। এটি কখনোই স্বয়ংক্রিয়ভাবে ডিপ্লয় হয় না।`
          : `Sovereign AI Sigma draft generated (${draft.aiGovernance.modelId}, redacted ${draft.aiGovernance.redactedEntitiesCount} PII tokens). Review & save as DRAFT.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Governed AI draft generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAiDraftAsRule = async () => {
    if (!activeTenantId || !aiDraft) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const { ruleId } = await createDraftDetectionRule({
        tenantId: activeTenantId,
        ruleCode: aiDraft.ruleCode,
        version: '1.0.0',
        titleEn: aiDraft.titleEn,
        titleBn: aiDraft.titleBn,
        engineType: 'SIGMA_OCSF_PIPELINE',
        severity: aiDraft.severity,
        confidence: 75,
        mitreTactic: aiDraft.mitreTactic,
        mitreTechniques: aiDraft.mitreTechniques,
        sigmaYaml: aiDraft.sigmaYaml,
        suppressionNotes: aiDraft.suppressionNotes,
        aiAssisted: true,
        aiInvocationSha256: aiDraft.aiGovernance.outputSha256,
        provenance: 'REAL',
        actorRole,
      });
      await loadTenantData(activeTenantId);
      setSelectedRuleId(ruleId);
      setTestRuleId(ruleId);
      if (aiDraft.suggestedTestCases.length >= 2) {
        setTestCasesJson(JSON.stringify(aiDraft.suggestedTestCases, null, 2));
      }
      setSubTab('library');
      setNotice(
        bn
          ? `AI-সহায়তাকৃত রুলটি DRAFT হিসেবে সংরক্ষিত হয়েছে এবং সাজেস্টেড টেস্ট কেস টেস্ট রানারে লোড করা হয়েছে।`
          : `Saved AI-assisted draft as DRAFT rule and loaded ${aiDraft.suggestedTestCases.length} test cases into the Test Runner. Validate, test, and dual-approve before deployment.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save AI draft as rule.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunTestSuite = async () => {
    if (!activeTenantId) return;
    const targetRule = rules.find((r) => r.id === testRuleId);
    if (!targetRule) {
      setErrorMsg(bn ? 'একটি সেভ করা রুল নির্বাচন করুন।' : 'Select a saved detection rule first.');
      return;
    }

    let parsedCases: DetectionTestCase[];
    try {
      const raw = JSON.parse(testCasesJson) as unknown;
      if (!Array.isArray(raw) || raw.length < 2) {
        throw new Error('Provide a JSON array of at least 2 test cases (1 positive + 1 negative).');
      }
      parsedCases = raw as DetectionTestCase[];
    } catch (err) {
      setErrorMsg(err instanceof Error ? `Invalid JSON fixtures: ${err.message}` : 'Invalid JSON test cases.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const report = await executeAndPersistRuleTestRun({
        tenantId: activeTenantId,
        rule: targetRule,
        testCases: parsedCases,
        actorRole,
      });
      setLastTestResult(report);
      await loadTenantData(activeTenantId);
      setNotice(
        report.passed
          ? bn
            ? `টেস্ট স্যুট সফল (${report.positiveMatched}/${report.positiveExpected} পজিটিভ, ০ ফলস পজিটিভ)। ইমিউটেবল প্রমাণ সংরক্ষিত।`
            : `Test suite PASSED (${report.positiveMatched}/${report.positiveExpected} positive, 0 false positives). Immutable evidence persisted.`
          : bn
            ? `টেস্ট স্যুট ব্যর্থ: ${report.summary}`
            : `Test suite FAILED: ${report.summary}`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Rule test execution failed.');
    } finally {
      setBusy(false);
    }
  };

  // KPIs & MITRE Coverage
  const kpis = useMemo(() => {
    const deployed = rules.filter((r) => r.status === 'DEPLOYED').length;
    const passingRuns = testRuns.filter((t) => t.passed).length;
    const uniqueMitre = new Set<string>();
    BASELINE_CORRELATION_RULES.forEach((b) => uniqueMitre.add(b.mitreTechnique));
    rules
      .filter((r) => r.status === 'DEPLOYED')
      .forEach((r) => r.mitreTechniques.forEach((m) => uniqueMitre.add(m)));
    return {
      totalRules: rules.length,
      deployedRules: deployed,
      passingRuns,
      uniqueMitreCount: uniqueMitre.size,
    };
  }, [rules, testRuns]);

  const mitreMatrix = useMemo(() => {
    const map = new Map<
      string,
      { tactic: string; entries: { code: string; title: string; techniques: string[]; source: 'BASELINE_P3' | 'SIGNED_P4'; severity: SiemSeverity }[] }
    >();
    MITRE_TACTIC_VALUES.forEach((tactic) => map.set(tactic, { tactic, entries: [] }));

    BASELINE_CORRELATION_RULES.forEach((b) => {
      const bucket = map.get(b.tactic) ?? { tactic: b.tactic, entries: [] };
      bucket.entries.push({
        code: b.ruleId,
        title: bn ? b.titleBn : b.titleEn,
        techniques: [b.mitreTechnique],
        source: 'BASELINE_P3',
        severity: b.severity,
      });
      map.set(b.tactic, bucket);
    });

    rules
      .filter((r) => r.status === 'DEPLOYED')
      .forEach((r) => {
        const bucket = map.get(r.mitreTactic) ?? { tactic: r.mitreTactic, entries: [] };
        bucket.entries.push({
          code: r.ruleCode,
          title: bn ? r.titleBn || r.titleEn : r.titleEn,
          techniques: r.mitreTechniques,
          source: 'SIGNED_P4',
          severity: r.severity,
        });
        map.set(r.mitreTactic, bucket);
      });

    return Array.from(map.values()).filter((g) => g.entries.length > 0);
  }, [rules, bn]);

  const signedReleases = useMemo(
    () => rules.filter((r) => r.releaseSignatureSha256.length === 64),
    [rules],
  );

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-lg border border-cyan-500/30 bg-[#0F172A] p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300">
                PHASE 4 · REAL PERSISTED
              </span>
              <span className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 text-cyan-300">
                SIGMA / OCSF-1.1
              </span>
              <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-amber-300">
                USER-SPACE ONLY (NO KERNEL eBPF)
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-100">
              {bn
                ? 'ডিটেকশন ইঞ্জিনিয়ারিং ও গভর্নড AI সিগমা রুল ওয়ার্কবেঞ্চ'
                : 'Detection Engineering & Governed AI Rule Workbench'}
            </h2>
            <p className="text-xs text-slate-400 max-w-3xl">
              {bn
                ? 'সিগমা YAML ভ্যালিডেশন, eBPF বিচ্ছিন্নকরণ, পজিটিভ/নেগেটিভ রিগ্রেশন টেস্টিং, ডুয়াল-কন্ট্রোল অনুমোদন এবং SHA-256 সাইন্ড রিলিজ ও রোলব্যাক।'
                : 'Deterministic Sigma YAML validation, strict user-space eBPF separation, mandatory positive/negative test verification, dual-control approval, and SHA-256 signed release & rollback.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tenants.length > 0 && (
              <select
                value={activeTenantId}
                onChange={(e) => void handleSwitchTenant(e.target.value)}
                aria-label="Active Tenant"
                className="rounded-md border border-slate-700 bg-[#0B1120] px-3 py-1.5 text-xs text-slate-200 font-mono focus:border-cyan-500 focus:outline-none"
              >
                {tenants.map((t) => (
                  <option key={t.tenantId} value={t.tenantId}>
                    {t.slug} ({t.classificationBoundary})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              disabled={loading || busy}
              onClick={() => void refreshAll()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {bn ? 'রিফ্রেশ' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-md border border-slate-800 bg-[#0B1120] p-3">
            <div className="text-[11px] font-mono text-slate-400">
              {bn ? 'মোট সিগমা রুল' : 'TOTAL SIGMA RULES'}
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-100 font-mono">{kpis.totalRules}</div>
          </div>
          <div className="rounded-md border border-slate-800 bg-[#0B1120] p-3">
            <div className="text-[11px] font-mono text-slate-400">
              {bn ? 'ডিপ্লয়েড সাইন্ড রুল' : 'DEPLOYED SIGNED RULES'}
            </div>
            <div className="mt-1 text-2xl font-bold text-emerald-400 font-mono">{kpis.deployedRules}</div>
          </div>
          <div className="rounded-md border border-slate-800 bg-[#0B1120] p-3">
            <div className="text-[11px] font-mono text-slate-400">
              {bn ? 'পাসিং টেস্ট রান' : 'PASSING TEST RUNS'}
            </div>
            <div className="mt-1 text-2xl font-bold text-cyan-400 font-mono">{kpis.passingRuns}</div>
          </div>
          <div className="rounded-md border border-slate-800 bg-[#0B1120] p-3">
            <div className="text-[11px] font-mono text-slate-400">
              {bn ? 'MITRE কভারেজ (টেকনিক)' : 'UNIQUE MITRE TECHNIQUES'}
            </div>
            <div className="mt-1 text-2xl font-bold text-indigo-300 font-mono">{kpis.uniqueMitreCount}</div>
          </div>
        </div>
      </div>

      {/* Empty Tenant Guard */}
      {!loading && tenants.length === 0 && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-950/20 p-5 text-sm text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-semibold text-amber-300">
              {bn ? 'কোনো অ্যাক্সেসযোগ্য টেন্যান্ট পাওয়া যায়নি' : 'No Accessible Sovereign Tenant Found'}
            </div>
            <p className="text-xs text-amber-200/80">
              {bn
                ? 'ডিটেকশন রুল সংরক্ষণ করতে প্রথমে একটি টেন্যান্ট ওয়ার্কস্পেস তৈরি করুন।'
                : 'Provision a sovereign tenant workspace to author, test, and sign Sigma detection rules.'}
            </p>
          </div>
          {session?.identity.isPlatformAdmin && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBootstrapDefaultTenant()}
              className="rounded-md border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer shrink-0"
            >
              {bn ? 'ন্যাশনাল SOC টেন্যান্ট তৈরি করুন' : 'Provision National SOC Tenant'}
            </button>
          )}
        </div>
      )}

      {/* Alerts / Notices */}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-md border border-rose-500/45 bg-rose-950/35 px-4 py-3 text-xs text-rose-200 flex items-start gap-2.5"
        >
          <XCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span className="flex-1">{errorMsg}</span>
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-md border border-emerald-500/45 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-200 flex items-start gap-2.5"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
          <span className="flex-1">{notice}</span>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      {activeTenantId && (
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          {(
            [
              {
                id: 'library' as const,
                icon: FileCode2,
                labelBn: '১. রুল লাইব্রেরি ও লাইফসাইকেল',
                labelEn: '1. Rule Library & Lifecycle',
              },
              {
                id: 'ai_builder' as const,
                icon: Sparkles,
                labelBn: '২. গভর্নড AI রুল বিল্ডার',
                labelEn: '2. Governed AI Rule Builder',
              },
              {
                id: 'test_runner' as const,
                icon: FlaskConical,
                labelBn: '৩. পজিটিভ/নেগেটিভ টেস্ট রানার',
                labelEn: '3. Positive / Negative Test Runner',
              },
              {
                id: 'coverage' as const,
                icon: Layers,
                labelBn: '৪. MITRE কভারেজ ও সাইন্ড রিলিজ',
                labelEn: '4. MITRE Coverage & Signed Releases',
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-[#0F172A] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{bn ? t.labelBn : t.labelEn}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 1: RULE LIBRARY & LIFECYCLE                                 */}
      {/* =================================================================== */}
      {activeTenantId && subTab === 'library' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-400">
              {bn
                ? 'লাইফসাইকেল: DRAFT → VALIDATED → TESTED → PENDING_APPROVAL → APPROVED → DEPLOYED (সাইন্ড) → ROLLED_BACK'
                : 'Enforced Lifecycle: DRAFT → VALIDATED → TESTED → PENDING_APPROVAL → APPROVED → DEPLOYED (Signed) → ROLLED_BACK'}
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {showCreateForm
                ? bn
                  ? 'ফর্ম বন্ধ করুন'
                  : 'Close Draft Form'
                : bn
                  ? 'নতুন DRAFT সিগমা রুল'
                  : 'New DRAFT Sigma Rule'}
            </button>
          </div>

          {showCreateForm && (
            <form
              onSubmit={(e) => void handleCreateDraft(e)}
              className="rounded-lg border border-cyan-500/35 bg-[#0F172A] p-4 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-cyan-300">
                  {bn ? 'নতুন সিগমা ডিটেকশন খসড়া তৈরি করুন' : 'Create New DRAFT Sigma Detection Rule'}
                </h3>
                <span className="text-[11px] font-mono text-slate-400">
                  Initial status locked to DRAFT · eBPF forbidden
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-slate-300 font-medium">Rule Code *</span>
                  <input
                    type="text"
                    required
                    value={newRuleCode}
                    onChange={(e) => setNewRuleCode(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-slate-300 font-medium">Version *</span>
                  <input
                    type="text"
                    required
                    value={newVersion}
                    onChange={(e) => setNewVersion(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-slate-300 font-medium">Execution Engine</span>
                  <select
                    value={newEngineType}
                    onChange={(e) => setNewEngineType(e.target.value as DetectionEngineType)}
                    className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                  >
                    {RULE_ENGINE_VALUES.map((eng) => (
                      <option key={eng} value={eng}>
                        {eng}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-slate-300 font-medium">Title (English) *</span>
                  <input
                    type="text"
                    required
                    value={newTitleEn}
                    onChange={(e) => setNewTitleEn(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-slate-300 font-medium">Title (বাংলা)</span>
                  <input
                    type="text"
                    value={newTitleBn}
                    onChange={(e) => setNewTitleBn(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-300 font-medium">Severity</span>
                    <select
                      value={newSeverity}
                      onChange={(e) => setNewSeverity(e.target.value as SiemSeverity)}
                      className="w-full rounded border border-slate-700 bg-[#0B1120] px-2 py-1.5 font-mono text-xs text-slate-100"
                    >
                      {SIEM_SEVERITY_VALUES.map((sev) => (
                        <option key={sev} value={sev}>
                          {sev}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-300 font-medium">Confidence %</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={newConfidence}
                      onChange={(e) => setNewConfidence(Number(e.target.value))}
                      className="w-full rounded border border-slate-700 bg-[#0B1120] px-2 py-1.5 font-mono text-xs text-slate-100"
                    />
                  </label>
                </div>
                <label className="space-y-1 text-xs">
                  <span className="text-slate-300 font-medium">MITRE Tactic</span>
                  <select
                    value={newMitreTactic}
                    onChange={(e) => setNewMitreTactic(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    {MITRE_TACTIC_VALUES.map((tac) => (
                      <option key={tac} value={tac}>
                        {tac}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-slate-300 font-medium">MITRE Techniques (comma-sep)</span>
                  <input
                    type="text"
                    value={newMitreTechs}
                    onChange={(e) => setNewMitreTechs(e.target.value)}
                    placeholder="T1505.003, T1059.004"
                    className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-slate-300 font-medium">Suppression / False-Positive Notes</span>
                  <input
                    type="text"
                    value={newSuppressionNotes}
                    onChange={(e) => setNewSuppressionNotes(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-slate-300 font-medium">Sigma YAML Definition *</span>
                <textarea
                  rows={11}
                  required
                  value={newSigmaYaml}
                  onChange={(e) => setNewSigmaYaml(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-[#0B1120] p-3 font-mono text-xs text-cyan-100 leading-relaxed"
                />
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded border border-emerald-500/45 bg-emerald-500/15 px-4 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50 cursor-pointer"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {bn ? 'DRAFT রুল সংরক্ষণ করুন' : 'Persist DRAFT Rule'}
                </button>
              </div>
            </form>
          )}

          {/* Split Rule List + Inspector */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Rule List */}
            <div className="xl:col-span-5 rounded-lg border border-slate-800 bg-[#0F172A] overflow-hidden">
              <div className="border-b border-slate-800 px-4 py-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  {bn ? `টেন্যান্ট ডিটেকশন রুল (${rules.length})` : `Tenant Detection Rules (${rules.length})`}
                </span>
                <span className="text-[11px] font-mono text-slate-400">Server API · WORM Audited</span>
              </div>
              {rules.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 space-y-2">
                  <Code2 className="h-6 w-6 text-slate-600 mx-auto" />
                  <p>
                    {bn
                      ? 'এখনও কোনো সিগমা রুল তৈরি হয়নি। উপরের বাটনে ক্লিক করে প্রথম DRAFT তৈরি করুন বা AI রুল বিল্ডার ব্যবহার করুন।'
                      : 'No custom Sigma rules yet. Create a DRAFT rule above or use the Governed AI Rule Builder.'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-800/80 max-h-[640px] overflow-y-auto">
                  {rules.map((r) => {
                    const active = r.id === selectedRuleId;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setSelectedRuleId(r.id)}
                        className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                          active
                            ? 'bg-cyan-500/10 ring-1 ring-inset ring-cyan-500/50'
                            : 'hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-cyan-300 truncate">
                            {r.ruleCode} <span className="text-slate-400">v{r.version}</span>
                          </span>
                          <span className={`rounded border px-1.5 py-0.5 text-[11px] font-mono ${STATUS_BADGE[r.status]}`}>
                            {r.status}
                          </span>
                        </div>
                        <div className="mt-1 text-xs font-medium text-slate-100 line-clamp-1">
                          {bn ? r.titleBn || r.titleEn : r.titleEn}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                          <span className={`rounded border px-1.5 py-0.5 ${SEVERITY_BADGE[r.severity]}`}>
                            {r.severity}
                          </span>
                          {r.aiAssisted && (
                            <span className="rounded border border-purple-500/40 bg-purple-500/15 px-1.5 py-0.5 text-purple-300">
                              AI-DRAFTED
                            </span>
                          )}
                          <span
                            className={`rounded border px-1.5 py-0.5 ${
                              r.lastTestPassed
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                : 'border-slate-700 bg-slate-800 text-slate-400'
                            }`}
                          >
                            {r.lastTestPassed ? 'TESTS: PASS' : 'TESTS: PENDING'}
                          </span>
                          {r.mitreTechniques.slice(0, 2).map((m) => (
                            <span key={m} className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                              {m}
                            </span>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Selected Rule Inspector & Lifecycle Controls */}
            <div className="xl:col-span-7 rounded-lg border border-slate-800 bg-[#0F172A] p-4 space-y-4">
              {!selectedRule ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  {bn
                    ? 'বিস্তারিত দেখতে ও লাইফসাইকেল পরিচালনা করতে বাম পাশ থেকে একটি রুল নির্বাচন করুন।'
                    : 'Select a detection rule from the list to validate, test, dual-approve, sign, or rollback.'}
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-cyan-300">
                          {selectedRule.ruleCode}
                        </span>
                        <span className="text-xs font-mono text-slate-400">v{selectedRule.version}</span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-mono font-semibold ${STATUS_BADGE[selectedRule.status]}`}
                        >
                          {selectedRule.status}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-mono ${SEVERITY_BADGE[selectedRule.severity]}`}
                        >
                          {selectedRule.severity}
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-slate-100">
                        {bn ? selectedRule.titleBn || selectedRule.titleEn : selectedRule.titleEn}
                      </h3>
                      <div className="mt-1 text-[11px] font-mono text-slate-400 space-y-0.5">
                        <div>
                          Digest SHA-256: <span className="text-slate-200">{selectedRule.ruleDigestSha256}</span>
                        </div>
                        {selectedRule.lastTestReportSha256 && (
                          <div>
                            Test Evidence SHA-256:{' '}
                            <span className="text-cyan-300">{selectedRule.lastTestReportSha256}</span>
                          </div>
                        )}
                        {selectedRule.releaseSignatureSha256 && (
                          <div>
                            Release Signature SHA-256:{' '}
                            <span className="text-emerald-300">{selectedRule.releaseSignatureSha256}</span>
                          </div>
                        )}
                        {selectedRule.releaseWormUri && (
                          <div>
                            WORM Manifest URI:{' '}
                            <span className="text-cyan-300">{selectedRule.releaseWormUri}</span>
                          </div>
                        )}
                        {selectedRule.rollbackReason && (
                          <div className="text-orange-300">
                            Rollback/Deprecation Reason: {selectedRule.rollbackReason}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setTestRuleId(selectedRule.id);
                          setSubTab('test_runner');
                        }}
                        className="inline-flex items-center gap-1.5 rounded border border-indigo-500/45 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 cursor-pointer"
                      >
                        <FlaskConical className="h-3.5 w-3.5" />
                        {bn ? 'টেস্ট রানারে খুলুন' : 'Open in Test Runner'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const parts = selectedRule.version.split('.').map((n) => Number.parseInt(n, 10));
                          const suggested =
                            parts.length === 3 && parts.every((n) => Number.isFinite(n))
                              ? `${parts[0]}.${parts[1]}.${parts[2] + 1}`
                              : `${selectedRule.version}-v2`;
                          setNextVersionInput(suggested);
                          setShowVersionForm((v) => !v);
                        }}
                        className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 cursor-pointer"
                      >
                        <GitBranch className="h-3.5 w-3.5" />
                        {bn ? 'নতুন ভার্সন' : 'New Version'}
                      </button>
                    </div>
                  </div>

                  {showVersionForm && (
                    <form
                      onSubmit={(e) => void handleCreateRuleVersion(e)}
                      className="rounded border border-cyan-500/35 bg-[#0B1120] p-3 space-y-2.5"
                    >
                      <div className="text-xs font-semibold text-cyan-300">
                        {bn ? 'সেমান্টিক ভার্সন স্ন্যাপশট তৈরি করুন' : 'Create Semantic Version Snapshot'}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          required
                          value={nextVersionInput}
                          onChange={(e) => setNextVersionInput(e.target.value)}
                          placeholder="1.0.1"
                          className="rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                        />
                        <input
                          type="text"
                          required
                          minLength={4}
                          value={versionChangeNotes}
                          onChange={(e) => setVersionChangeNotes(e.target.value)}
                          placeholder={bn ? 'পরিবর্তনের কারণ...' : 'Change notes (min 4 chars)...'}
                          className="sm:col-span-2 rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-100"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowVersionForm(false)}
                          className="rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-300 cursor-pointer"
                        >
                          {bn ? 'বাতিল' : 'Cancel'}
                        </button>
                        <button
                          type="submit"
                          disabled={busy}
                          className="rounded border border-cyan-500/50 bg-cyan-500/20 px-3 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50 cursor-pointer"
                        >
                          {bn ? 'ভার্সন সংরক্ষণ করুন' : 'Snapshot Version'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* YAML Editor (editable in DRAFT/VALIDATED/TESTED or when bumping version) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">Sigma YAML</span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {showVersionForm || ['DRAFT', 'VALIDATED', 'TESTED'].includes(selectedRule.status)
                          ? 'Editable'
                          : 'Locked after submission/approval (use New Version to edit)'}
                      </span>
                    </div>
                    <textarea
                      rows={10}
                      readOnly={!showVersionForm && !['DRAFT', 'VALIDATED', 'TESTED'].includes(selectedRule.status)}
                      value={editSigmaYaml}
                      onChange={(e) => setEditSigmaYaml(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-[#0B1120] p-3 font-mono text-xs text-cyan-100 leading-relaxed read-only:opacity-80"
                    />
                    <input
                      type="text"
                      readOnly={!showVersionForm && !['DRAFT', 'VALIDATED', 'TESTED'].includes(selectedRule.status)}
                      value={editSuppressionNotes}
                      onChange={(e) => setEditSuppressionNotes(e.target.value)}
                      placeholder="Suppression / tuning notes..."
                      className="w-full rounded border border-slate-700 bg-[#0B1120] px-3 py-1.5 text-xs text-slate-200 read-only:opacity-80"
                    />
                  </div>

                  {selectedRule.versions && selectedRule.versions.length > 0 && (
                    <div className="rounded border border-slate-800 bg-[#0B1120] p-3 space-y-2">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        {bn ? `ভার্সন ইতিহাস (${selectedRule.versions.length})` : `Version History (${selectedRule.versions.length})`}
                      </div>
                      <div className="space-y-1.5 max-h-32 overflow-y-auto">
                        {selectedRule.versions.map((ver) => (
                          <div
                            key={`${ver.version}-${ver.createdAtMs}`}
                            className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-b border-slate-800/70 pb-1 last:border-b-0"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-cyan-300">v{ver.version}</span>
                              <span className="text-slate-300">{ver.changeNotes}</span>
                            </div>
                            <span className="font-mono text-[10px] text-slate-500">
                              {ver.ruleDigestSha256.slice(0, 12)} · {new Date(ver.createdAtMs).toISOString().slice(0, 16)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {lastValidation && (
                    <div className="rounded border border-cyan-500/35 bg-cyan-950/20 p-3 text-xs space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                        <span className={lastValidation.valid ? 'text-emerald-300' : 'text-rose-300'}>
                          VALID: {String(lastValidation.valid)}
                        </span>
                        <span className={lastValidation.ebpfSeparated ? 'text-emerald-300' : 'text-rose-300'}>
                          eBPF_SEPARATED: {String(lastValidation.ebpfSeparated)}
                        </span>
                        <span className={lastValidation.redosSafe ? 'text-emerald-300' : 'text-rose-300'}>
                          REDOS_SAFE: {String(lastValidation.redosSafe)}
                        </span>
                      </div>
                      {lastValidation.warnings.length > 0 && (
                        <div className="text-amber-300 text-[11px]">
                          Warnings: {lastValidation.warnings.join(' | ')}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Lifecycle Action Bar */}
                  <div className="rounded-md border border-slate-800 bg-[#0B1120] p-3.5 space-y-3">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      {bn ? 'গভর্নড লাইফসাইকেল অ্যাকশন' : 'Governed Lifecycle Actions'}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {['DRAFT', 'VALIDATED', 'TESTED'].includes(selectedRule.status) && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleValidateSelected()}
                          className="inline-flex items-center gap-1.5 rounded border border-cyan-500/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50 cursor-pointer"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {bn ? 'সিগমা ভ্যালিডেট করুন' : 'Validate Sigma YAML'}
                        </button>
                      )}

                      {selectedRule.status === 'TESTED' && (
                        <button
                          type="button"
                          disabled={busy || !selectedRule.lastTestPassed}
                          onClick={() => void handleSubmitForApproval()}
                          className="inline-flex items-center gap-1.5 rounded border border-amber-500/45 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50 cursor-pointer"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          {bn ? 'ডুয়াল অনুমোদনের জন্য জমা দিন' : 'Submit for Dual Approval'}
                        </button>
                      )}

                      {selectedRule.status === 'PENDING_APPROVAL' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleApproveRule()}
                          className="inline-flex items-center gap-1.5 rounded border border-teal-500/45 bg-teal-500/15 px-3 py-1.5 text-xs font-semibold text-teal-200 hover:bg-teal-500/25 disabled:opacity-50 cursor-pointer"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          {bn ? 'ডুয়াল-কন্ট্রোল অনুমোদন দিন' : 'Dual-Control Approve'}
                        </button>
                      )}

                      {(selectedRule.status === 'APPROVED' || selectedRule.status === 'ROLLED_BACK') && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSignAndDeploy()}
                          className="inline-flex items-center gap-1.5 rounded border border-emerald-500/50 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50 cursor-pointer"
                        >
                          <Shield className="h-3.5 w-3.5" />
                          {bn ? 'সাইন ও রিলিজ ডিপ্লয় করুন' : 'Sign & Deploy Release'}
                        </button>
                      )}
                    </div>

                    {/* Rollback / Deprecation Controls */}
                    {selectedRule.status !== 'DEPRECATED' && (
                      <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={rollbackReason}
                          onChange={(e) => setRollbackReason(e.target.value)}
                          placeholder={
                            bn
                              ? 'রোলব্যাক বা বাতিলের কারণ লিখুন (কমপক্ষে ৪ অক্ষর)...'
                              : 'Mandatory reason for rollback or deprecation (min 4 chars)...'
                          }
                          className="flex-1 rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-200"
                        />
                        {selectedRule.status === 'DEPLOYED' && (
                          <button
                            type="button"
                            disabled={busy || rollbackReason.trim().length < 4}
                            onClick={() => void handleRollbackOrDeprecate('ROLLED_BACK')}
                            className="inline-flex items-center gap-1.5 rounded border border-orange-500/45 bg-orange-500/15 px-3 py-1.5 text-xs font-semibold text-orange-200 hover:bg-orange-500/25 disabled:opacity-40 cursor-pointer shrink-0"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            {bn ? 'রোলব্যাক' : 'Rollback'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy || rollbackReason.trim().length < 4}
                          onClick={() => void handleRollbackOrDeprecate('DEPRECATED')}
                          className="inline-flex items-center gap-1.5 rounded border border-rose-500/45 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-40 cursor-pointer shrink-0"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          {bn ? 'বাতিল (Deprecate)' : 'Deprecate'}
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 2: GOVERNED AI RULE BUILDER                                 */}
      {/* =================================================================== */}
      {activeTenantId && subTab === 'ai_builder' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <form
            onSubmit={(e) => void handleGenerateAiDraft(e)}
            className="xl:col-span-5 rounded-lg border border-slate-800 bg-[#0F172A] p-4 space-y-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-cyan-300 font-semibold text-sm">
                <Sparkles className="h-4 w-4" />
                <span>
                  {bn ? 'সভরেইন AI সিগমা রুল ড্রাফটার' : 'Sovereign AI Sigma Rule Drafter'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {bn
                  ? 'স্বয়ংক্রিয় PII রিড্যাকশন, ক্লাসিফিকেশন গেট (RESTRICTED/SECRET ব্লকড) এবং হিউম্যান ভেরিফিকেশন বাধ্যতামূলক।'
                  : 'Enforces pre-inference PII redaction, fail-closed classification blocking (RESTRICTED/SECRET denied), and draft-only output.'}
              </p>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-medium text-slate-300">
                {bn ? 'হুমকির বিবরণ বা আচরণগত সূচক *' : 'Threat Hypothesis / Behavior Description *'}
              </span>
              <textarea
                rows={5}
                required
                minLength={12}
                value={aiThreatDesc}
                onChange={(e) => setAiThreatDesc(e.target.value)}
                className="w-full rounded border border-slate-700 bg-[#0B1120] p-2.5 text-xs text-slate-100 leading-relaxed"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-medium text-slate-300">Target Logsource</span>
                <select
                  value={aiLogSource}
                  onChange={(e) => setAiLogSource(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                >
                  {LOGSOURCE_OPTIONS.map((ls) => (
                    <option key={ls} value={ls}>
                      {ls}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-medium text-slate-300">Severity</span>
                <select
                  value={aiSeverity}
                  onChange={(e) => setAiSeverity(e.target.value as SiemSeverity)}
                  className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                >
                  {SIEM_SEVERITY_VALUES.map((sev) => (
                    <option key={sev} value={sev}>
                      {sev}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-medium text-slate-300">Classification Tier</span>
                <select
                  value={aiClassification}
                  onChange={(e) =>
                    setAiClassification(
                      e.target.value as (typeof DETECTION_CLASSIFICATION_VALUES)[number],
                    )
                  }
                  className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                >
                  {DETECTION_CLASSIFICATION_VALUES.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {(aiClassification === 'RESTRICTED' || aiClassification === 'SECRET') && (
              <div className="rounded border border-rose-500/45 bg-rose-950/30 p-3 text-xs text-rose-200 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  {bn
                    ? 'সতর্কতা: RESTRICTED এবং SECRET ডেটা এক্সটার্নাল AI গেটওয়েতে ফেইল-ক্লোজড (HTTP 403) নীতিতে ব্লক করা হয়।'
                    : 'Sovereign Policy Warning: RESTRICTED and SECRET tiers are strictly blocked fail-closed (HTTP 403) by the Sovereign AI Gateway.'}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-cyan-500/50 bg-cyan-500/20 px-4 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {busy
                ? bn
                  ? 'সভরেইন AI খসড়া তৈরি হচ্ছে...'
                  : 'Generating Governed Sigma Draft...'
                : bn
                  ? 'গভর্নড সিগমা খসড়া তৈরি করুন'
                  : 'Generate Governed Sigma Draft'}
            </button>
          </form>

          {/* AI Output + Governance Separation */}
          <div className="xl:col-span-7 rounded-lg border border-slate-800 bg-[#0F172A] p-4 space-y-4">
            {!aiDraft ? (
              <div className="p-10 text-center text-xs text-slate-400 space-y-2">
                <Cpu className="h-7 w-7 text-slate-600 mx-auto" />
                <p>
                  {bn
                    ? 'বাম দিকের ফর্ম পূরণ করে একটি গভর্নড AI সিগমা রুল খসড়া তৈরি করুন। সব AI আউটপুট যাচাইকৃত তথ্য বনাম অনুমান হিসেবে আলাদা করে দেখানো হয়।'
                    : 'Submit a threat description to generate a governed Sigma draft. Output separates verified facts from AI hypotheses and never auto-deploys.'}
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="rounded border border-purple-500/40 bg-purple-500/15 px-2 py-0.5 text-purple-300">
                        MODEL: {aiDraft.aiGovernance.modelId}
                      </span>
                      <span className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 text-cyan-300">
                        TIER: {aiDraft.aiGovernance.classificationTier}
                      </span>
                      <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                        PII REDACTED: {aiDraft.aiGovernance.redactedEntitiesCount}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-slate-100">
                      {bn ? aiDraft.titleBn : aiDraft.titleEn}
                    </h3>
                    <div className="mt-1 text-[11px] font-mono text-slate-400">
                      In SHA-256: {aiDraft.aiGovernance.inputSha256.slice(0, 16)} · Out SHA-256:{' '}
                      {aiDraft.aiGovernance.outputSha256.slice(0, 16)}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSaveAiDraftAsRule()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/50 bg-emerald-500/20 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50 cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {bn
                      ? 'DRAFT হিসেবে সংরক্ষণ করুন (অনুমোদনের অপেক্ষায়)'
                      : 'Save as DRAFT Rule (Pending Validation & Dual Approval)'}
                  </button>
                </div>

                {/* Epistemic Separation */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="rounded border border-emerald-500/30 bg-emerald-950/15 p-3 space-y-1">
                    <div className="font-mono text-[10px] font-semibold text-emerald-300 uppercase">
                      Verified Facts
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300">
                      {aiDraft.verifiedFacts.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded border border-amber-500/30 bg-amber-950/15 p-3 space-y-1">
                    <div className="font-mono text-[10px] font-semibold text-amber-300 uppercase">
                      AI Hypotheses (Verify)
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300">
                      {aiDraft.aiHypotheses.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded border border-slate-700 bg-[#0B1120] p-3 space-y-1">
                    <div className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
                      Unknowns / Tuning Gaps
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-400">
                      {aiDraft.unknowns.map((u, i) => (
                        <li key={i}>{u}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Validation Strip */}
                <div className="flex flex-wrap items-center gap-3 rounded border border-slate-800 bg-[#0B1120] px-3 py-2 text-[11px] font-mono">
                  <span className={aiDraft.validation.valid ? 'text-emerald-300' : 'text-amber-300'}>
                    SIGMA_VALID: {String(aiDraft.validation.valid)}
                  </span>
                  <span className={aiDraft.validation.ebpfSeparated ? 'text-emerald-300' : 'text-rose-300'}>
                    eBPF_SEPARATED: {String(aiDraft.validation.ebpfSeparated)}
                  </span>
                  <span className={aiDraft.validation.redosSafe ? 'text-emerald-300' : 'text-rose-300'}>
                    REDOS_SAFE: {String(aiDraft.validation.redosSafe)}
                  </span>
                  <span className="text-cyan-300">
                    SUGGESTED TESTS: {aiDraft.suggestedTestCases.length}
                  </span>
                </div>

                <pre className="rounded border border-slate-800 bg-[#0B1120] p-3 font-mono text-xs text-cyan-100 overflow-x-auto max-h-72">
                  {aiDraft.sigmaYaml}
                </pre>
              </>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 3: POSITIVE / NEGATIVE TEST RUNNER                          */}
      {/* =================================================================== */}
      {activeTenantId && subTab === 'test_runner' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-6 rounded-lg border border-slate-800 bg-[#0F172A] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">
                {bn ? 'পজিটিভ ও নেগেটিভ টেস্ট ফিক্সচার' : 'Positive / Negative Test Fixtures'}
              </h3>
              <button
                type="button"
                onClick={() => setTestCasesJson(JSON.stringify(DEFAULT_SAMPLE_TEST_CASES, null, 2))}
                className="rounded border border-slate-700 bg-[#111827] px-2.5 py-1 text-[11px] font-mono text-cyan-300 hover:border-cyan-500/40 cursor-pointer"
              >
                {bn ? 'ডিফল্ট ২+ / ২- ফিক্সচার লোড' : 'Load Default 2+ / 2- Fixtures'}
              </button>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-medium text-slate-300">
                {bn ? 'টার্গেট সিগমা রুল নির্বাচন করুন' : 'Target Detection Rule'}
              </span>
              <select
                value={testRuleId}
                onChange={(e) => setTestRuleId(e.target.value)}
                className="w-full rounded border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono text-xs text-slate-100"
              >
                <option value="">{bn ? '-- রুল নির্বাচন করুন --' : '-- Select a saved rule --'}</option>
                {rules.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.ruleCode} v{r.version} [{r.status}]
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-medium text-slate-300">
                Test Cases JSON (min 1 expectedMatch: true + 1 expectedMatch: false)
              </span>
              <textarea
                rows={15}
                value={testCasesJson}
                onChange={(e) => setTestCasesJson(e.target.value)}
                className="w-full rounded border border-slate-700 bg-[#0B1120] p-3 font-mono text-[11px] text-slate-100 leading-relaxed"
              />
            </label>

            <button
              type="button"
              disabled={busy || !testRuleId}
              onClick={() => void handleRunTestSuite()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-indigo-500/50 bg-indigo-500/20 px-4 py-2 text-xs font-semibold text-indigo-100 hover:bg-indigo-500/30 disabled:opacity-40 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              {bn
                ? 'ইমিউটেবল টেস্ট স্যুট চালান ও সংরক্ষণ করুন'
                : 'Run & Persist Immutable Test Suite'}
            </button>
          </div>

          <div className="xl:col-span-6 rounded-lg border border-slate-800 bg-[#0F172A] p-4 space-y-4">
            <h3 className="text-sm font-semibold text-slate-100">
              {bn ? 'টেস্ট ফলাফল ও প্রমাণ ডাইজেস্ট' : 'Verification Verdicts & Evidence Digest'}
            </h3>

            {!lastTestResult ? (
              <div className="p-8 text-center text-xs text-slate-400">
                {bn
                  ? 'ফলাফল দেখতে একটি রুল নির্বাচন করে টেস্ট স্যুট রান করুন।'
                  : 'Execute the test suite to inspect per-case matches, filter exclusions, and the SHA-256 test report digest.'}
              </div>
            ) : (
              <>
                <div
                  className={`rounded-md border p-3 text-xs space-y-1 ${
                    lastTestResult.passed
                      ? 'border-emerald-500/45 bg-emerald-950/25 text-emerald-200'
                      : 'border-rose-500/45 bg-rose-950/25 text-rose-200'
                  }`}
                >
                  <div className="font-mono font-bold">
                    {lastTestResult.passed ? 'VERDICT: PASSED (0 FALSE POSITIVES)' : 'VERDICT: FAILED'}
                  </div>
                  <div>{lastTestResult.summary}</div>
                  <div className="font-mono text-[11px] opacity-85">
                    Test Report SHA-256: {lastTestResult.testReportSha256}
                  </div>
                </div>

                <div className="overflow-x-auto rounded border border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#0B1120] font-mono text-[10px] uppercase text-slate-400">
                      <tr>
                        <th className="px-3 py-2">Case</th>
                        <th className="px-3 py-2">Expected</th>
                        <th className="px-3 py-2">Actual</th>
                        <th className="px-3 py-2">Verdict</th>
                        <th className="px-3 py-2">Tokens / Filter</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {lastTestResult.outcomes.map((o) => (
                        <tr key={o.id} className="bg-[#0F172A]">
                          <td className="px-3 py-2 text-slate-200">
                            <div className="font-mono text-[11px] text-cyan-300">{o.id}</div>
                            <div className="text-[11px] text-slate-400">{o.label}</div>
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px]">
                            {o.expectedMatch ? 'MATCH' : 'NO_MATCH'}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px]">
                            {o.actualMatch ? 'MATCH' : 'NO_MATCH'}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px]">
                            <span className={o.passed ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                              {o.passed ? 'PASS' : 'FAIL'}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-mono text-[10px] text-slate-400">
                            {o.excludedByFilter
                              ? 'Excluded by Sigma filter'
                              : o.matchedTokens.length > 0
                                ? o.matchedTokens.slice(0, 3).join(', ')
                                : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 4: MITRE COVERAGE & SIGNED RELEASES                         */}
      {/* =================================================================== */}
      {activeTenantId && subTab === 'coverage' && (
        <div className="space-y-5">
          {/* MITRE Coverage Grid */}
          <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">
                {bn
                  ? 'MITRE ATT&CK কভারেজ ম্যাট্রিক্স (ফেজ ৩ বেসলাইন + ফেজ ৪ সাইন্ড ডিপ্লয়েড রুল)'
                  : 'Live MITRE ATT&CK Coverage (Phase 3 Baselines + Phase 4 Signed Deployed Rules)'}
              </h3>
              <span className="text-[11px] font-mono text-cyan-300">
                {kpis.uniqueMitreCount} active techniques covered
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {mitreMatrix.map((group) => (
                <div key={group.tactic} className="rounded-md border border-slate-800 bg-[#0B1120] p-3 space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                    <span className="text-xs font-bold text-cyan-300">{group.tactic}</span>
                    <span className="text-[10px] font-mono text-slate-400">{group.entries.length} rules</span>
                  </div>
                  <div className="space-y-2">
                    {group.entries.map((item) => (
                      <div key={item.code} className="rounded border border-slate-800/80 bg-[#0F172A] p-2 text-xs">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                          <span className="text-slate-200 font-semibold">{item.code}</span>
                          <span
                            className={
                              item.source === 'SIGNED_P4' ? 'text-emerald-400' : 'text-cyan-400'
                            }
                          >
                            {item.source === 'SIGNED_P4' ? 'P4 SIGNED' : 'P3 BASELINE'}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-300 line-clamp-1">{item.title}</div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {item.techniques.map((tech) => (
                            <span
                              key={tech}
                              className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-indigo-300"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Signed Releases Table */}
          <div className="rounded-lg border border-slate-800 bg-[#0F172A] overflow-hidden">
            <div className="border-b border-slate-800 px-4 py-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                {bn ? 'ক্রিপ্টোগ্রাফিক সাইন্ড রিলিজ লেজার' : 'Cryptographic Signed Releases Ledger'}
              </h3>
              <span className="text-[11px] font-mono text-emerald-400">
                {signedReleases.length} signed release(s)
              </span>
            </div>
            {signedReleases.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                {bn
                  ? 'এখনও কোনো সাইন্ড রিলিজ ডিপ্লয় হয়নি।'
                  : 'No signed detection releases deployed yet. Approve a tested rule to generate a release signature.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0B1120] font-mono text-[10px] uppercase text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5">Rule</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Approver UID</th>
                      <th className="px-4 py-2.5">Deployer UID</th>
                      <th className="px-4 py-2.5">Release Signature (SHA-256)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {signedReleases.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-2.5 font-mono text-cyan-300">
                          {r.ruleCode} v{r.version}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`rounded border px-1.5 py-0.5 text-[10px] font-mono ${STATUS_BADGE[r.status]}`}>
                            {r.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-slate-300">
                          {r.approvedBy.slice(0, 14)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-slate-300">
                          {r.deployedBy.slice(0, 14)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-emerald-300">
                          {r.releaseSignatureSha256.slice(0, 24)}…
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Immutable Rule Test Run History */}
          <div className="rounded-lg border border-slate-800 bg-[#0F172A] overflow-hidden">
            <div className="border-b border-slate-800 px-4 py-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                {bn ? 'ইমিউটেবল রুল টেস্ট হিস্ট্রি (WORM প্রমাণ)' : 'Immutable Rule Test Run Evidence History'}
              </h3>
              <span className="text-[11px] font-mono text-slate-400">
                {testRuns.length} append-only record(s)
              </span>
            </div>
            {testRuns.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                {bn ? 'কোনো টেস্ট রান রেকর্ড নেই।' : 'No test run evidence records persisted yet.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0B1120] font-mono text-[10px] uppercase text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5">Rule ID</th>
                      <th className="px-4 py-2.5">Verdict</th>
                      <th className="px-4 py-2.5">Positives</th>
                      <th className="px-4 py-2.5">False Positives</th>
                      <th className="px-4 py-2.5">Report SHA-256</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {testRuns.map((tr) => (
                      <tr key={tr.id}>
                        <td className="px-4 py-2.5 font-mono text-slate-200">{tr.ruleId}</td>
                        <td className="px-4 py-2.5 font-mono">
                          <span className={tr.passed ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                            {tr.passed ? 'PASS' : 'FAIL'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-300">
                          {tr.positiveMatched}/{tr.positiveExpected}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-300">{tr.falsePositives}</td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-cyan-300">
                          {tr.testReportSha256.slice(0, 24)}…
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
