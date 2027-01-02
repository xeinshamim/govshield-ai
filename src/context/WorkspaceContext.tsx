import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase';
import {
  GateStatus,
  HiringStatus,
  Language,
  RiskImpact,
  RiskStatus,
  TaskStatus,
} from '../data/masterPlanData';

export interface CustomRiskRecord {
  id: string;
  ownerId: string;
  titleBn: string;
  titleEn: string;
  impact: RiskImpact;
  mitigationBn: string;
  mitigationEn: string;
  status: RiskStatus;
  ownerRole: string;
  createdAtMs: number;
}

export interface ForensicReportRecord {
  id: string;
  ownerId: string;
  mode: 'forensic_report' | 'stride_assessment' | 'gate_audit';
  scenarioKey: string;
  titleBn: string;
  titleEn: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  summaryBn: string;
  summaryEn: string;
  mitreTechniques: string[];
  containmentStepsBn: string[];
  containmentStepsEn: string[];
  sigmaRuleDraft: string;
  createdAtMs: number;
}

export interface ToastNotice {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

interface WorkspaceContextValue {
  user: User | null;
  authReady: boolean;
  syncing: boolean;
  language: Language;
  setLanguage: (lang: Language) => void;
  taskStatuses: Record<string, TaskStatus>;
  setTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  checklistDone: Record<string, boolean>;
  toggleChecklistItem: (itemId: string) => Promise<void>;
  gateStatuses: Record<string, GateStatus>;
  gateNotes: Record<string, string>;
  updateGate: (gateId: string, status: GateStatus, note: string) => Promise<void>;
  hiringStatuses: Record<string, HiringStatus>;
  setHiringStatus: (stageId: string, status: HiringStatus) => Promise<void>;
  budgetActuals: Record<string, number>;
  setBudgetActual: (lineId: string, amountLakh: number) => Promise<void>;
  riskStatuses: Record<string, RiskStatus>;
  setRiskStatus: (riskId: string, status: RiskStatus) => Promise<void>;
  adrNotes: Record<string, string>;
  saveAdrNote: (adrId: string, note: string) => Promise<void>;
  customRisks: CustomRiskRecord[];
  addCustomRisk: (input: {
    titleBn: string;
    titleEn: string;
    impact: RiskImpact;
    mitigationBn: string;
    mitigationEn: string;
    ownerRole: string;
  }) => Promise<void>;
  updateCustomRiskStatus: (riskId: string, status: RiskStatus) => Promise<void>;
  deleteCustomRisk: (riskId: string) => Promise<void>;
  forensicReports: ForensicReportRecord[];
  saveForensicReport: (input: Omit<ForensicReportRecord, 'id' | 'ownerId' | 'createdAtMs'>) => Promise<void>;
  deleteForensicReport: (reportId: string) => Promise<void>;
  handleGoogleSignIn: () => Promise<void>;
  handleSignOut: () => Promise<void>;
  toast: ToastNotice | null;
  notify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function makeValidDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'number') return ts;
  return Date.now();
}

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [language, setLanguageState] = useState<Language>('bn');
  const [taskStatuses, setTaskStatuses] = useState<Record<string, TaskStatus>>({});
  const [checklistDone, setChecklistDone] = useState<Record<string, boolean>>({});
  const [gateStatuses, setGateStatuses] = useState<Record<string, GateStatus>>({});
  const [gateNotes, setGateNotes] = useState<Record<string, string>>({});
  const [hiringStatuses, setHiringStatuses] = useState<Record<string, HiringStatus>>({
    'hire-m0': 'hired',
  });
  const [budgetActuals, setBudgetActuals] = useState<Record<string, number>>({});
  const [riskStatuses, setRiskStatuses] = useState<Record<string, RiskStatus>>({});
  const [adrNotes, setAdrNotes] = useState<Record<string, string>>({});
  const [customRisks, setCustomRisks] = useState<CustomRiskRecord[]>([]);
  const [forensicReports, setForensicReports] = useState<ForensicReportRecord[]>([]);

  const [toast, setToast] = useState<ToastNotice | null>(null);
  const toastTimer = useRef<number | null>(null);
  const parentReadyRef = useRef<string | null>(null);
  const workspaceDefaultsRef = useRef({
    language,
    taskStatuses,
    checklistDone,
    gateStatuses,
    gateNotes,
    hiringStatuses,
    budgetActuals,
    riskStatuses,
    adrNotes,
  });
  workspaceDefaultsRef.current = {
    language,
    taskStatuses,
    checklistDone,
    gateStatuses,
    gateNotes,
    hiringStatuses,
    budgetActuals,
    riskStatuses,
    adrNotes,
  };

  const notify = useCallback((message: string, tone: 'success' | 'info' | 'error' = 'success') => {
    setToast({ id: Date.now(), message, tone });
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        parentReadyRef.current = null;
      }
    });
    return unsub;
  }, []);

  const ensureWorkspaceParent = useCallback(async (uid: string) => {
    if (parentReadyRef.current === uid) return;
    const docPath = `users/${uid}`;
    const ref = doc(db, 'users', uid);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        const current = workspaceDefaultsRef.current;
        await setDoc(ref, {
          ownerId: uid,
          language: current.language,
          taskStatuses: current.taskStatuses,
          checklistDone: current.checklistDone,
          gateStatuses: current.gateStatuses,
          gateNotes: current.gateNotes,
          hiringStatuses: current.hiringStatuses,
          budgetActuals: current.budgetActuals,
          riskStatuses: current.riskStatuses,
          adrNotes: current.adrNotes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      parentReadyRef.current = uid;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, docPath);
    }
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;
    let active = true;
    setSyncing(true);

    let unsubWorkspace: (() => void) | undefined;
    let unsubRisks: (() => void) | undefined;
    let unsubReports: (() => void) | undefined;

    (async () => {
      await ensureWorkspaceParent(uid);
      if (!active) return;

      const userPath = `users/${uid}`;
      unsubWorkspace = onSnapshot(
        doc(db, 'users', uid),
        (snapshot) => {
          if (snapshot.exists()) {
            const d = snapshot.data();
            if (d.language === 'bn' || d.language === 'en') setLanguageState(d.language);
            if (d.taskStatuses && typeof d.taskStatuses === 'object') setTaskStatuses(d.taskStatuses);
            if (d.checklistDone && typeof d.checklistDone === 'object') setChecklistDone(d.checklistDone);
            if (d.gateStatuses && typeof d.gateStatuses === 'object') setGateStatuses(d.gateStatuses);
            if (d.gateNotes && typeof d.gateNotes === 'object') setGateNotes(d.gateNotes);
            if (d.hiringStatuses && typeof d.hiringStatuses === 'object') setHiringStatuses(d.hiringStatuses);
            if (d.budgetActuals && typeof d.budgetActuals === 'object') setBudgetActuals(d.budgetActuals);
            if (d.riskStatuses && typeof d.riskStatuses === 'object') setRiskStatuses(d.riskStatuses);
            if (d.adrNotes && typeof d.adrNotes === 'object') setAdrNotes(d.adrNotes);
          }
          setSyncing(false);
        },
        (error) => {
          setSyncing(false);
          handleFirestoreError(error, OperationType.GET, userPath);
        },
      );

      const risksPath = `users/${uid}/customRisks`;
      const risksQuery = query(
        collection(db, 'users', uid, 'customRisks'),
        where('ownerId', '==', uid),
        limit(50),
      );
      unsubRisks = onSnapshot(
        risksQuery,
        (snap) => {
          const items: CustomRiskRecord[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                ownerId: String(data.ownerId ?? uid),
                titleBn: String(data.titleBn ?? ''),
                titleEn: String(data.titleEn ?? ''),
                impact: (data.impact ?? 'medium') as RiskImpact,
                mitigationBn: String(data.mitigationBn ?? ''),
                mitigationEn: String(data.mitigationEn ?? ''),
                status: (data.status ?? 'open') as RiskStatus,
                ownerRole: String(data.ownerRole ?? 'CTO'),
                createdAtMs: toMillis(data.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setCustomRisks(items);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, risksPath);
        },
      );

      const reportsPath = `users/${uid}/forensicReports`;
      const reportsQuery = query(
        collection(db, 'users', uid, 'forensicReports'),
        where('ownerId', '==', uid),
        limit(50),
      );
      unsubReports = onSnapshot(
        reportsQuery,
        (snap) => {
          const items: ForensicReportRecord[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                ownerId: String(data.ownerId ?? uid),
                mode: (data.mode ?? 'forensic_report') as ForensicReportRecord['mode'],
                scenarioKey: String(data.scenarioKey ?? 'custom'),
                titleBn: String(data.titleBn ?? ''),
                titleEn: String(data.titleEn ?? ''),
                severity: (data.severity ?? 'high') as ForensicReportRecord['severity'],
                summaryBn: String(data.summaryBn ?? ''),
                summaryEn: String(data.summaryEn ?? ''),
                mitreTechniques: Array.isArray(data.mitreTechniques) ? data.mitreTechniques : [],
                containmentStepsBn: Array.isArray(data.containmentStepsBn) ? data.containmentStepsBn : [],
                containmentStepsEn: Array.isArray(data.containmentStepsEn) ? data.containmentStepsEn : [],
                sigmaRuleDraft: String(data.sigmaRuleDraft ?? ''),
                createdAtMs: toMillis(data.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setForensicReports(items);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, reportsPath);
        },
      );
    })();

    return () => {
      active = false;
      unsubWorkspace?.();
      unsubRisks?.();
      unsubReports?.();
    };
  }, [authReady, uid, ensureWorkspaceParent]);

  const patchWorkspaceField = useCallback(
    async (fieldName: string, nextValue: unknown) => {
      if (!user) return;
      const path = `users/${user.uid}`;
      try {
        await ensureWorkspaceParent(user.uid);
        await updateDoc(doc(db, 'users', user.uid), {
          [fieldName]: nextValue,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, ensureWorkspaceParent],
  );

  const setLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang);
      if (user) {
        void patchWorkspaceField('language', lang);
      }
    },
    [user, patchWorkspaceField],
  );

  const setTaskStatus = useCallback(
    async (taskId: string, status: TaskStatus) => {
      const next = { ...taskStatuses, [taskId]: status };
      setTaskStatuses(next);
      if (user) {
        await patchWorkspaceField('taskStatuses', next);
        notify(language === 'bn' ? 'টাস্কের অবস্থা ক্লাউডে সংরক্ষিত হয়েছে' : 'Task status synced to cloud');
      } else {
        notify(
          language === 'bn'
            ? 'লোকাল প্রিভিউ আপডেট হয়েছে · সিঙ্ক করতে সাইন ইন করুন'
            : 'Updated in preview · Sign in to sync across devices',
          'info',
        );
      }
    },
    [taskStatuses, user, patchWorkspaceField, notify, language],
  );

  const toggleChecklistItem = useCallback(
    async (itemId: string) => {
      const next = { ...checklistDone, [itemId]: !checklistDone[itemId] };
      setChecklistDone(next);
      if (user) {
        await patchWorkspaceField('checklistDone', next);
        notify(language === 'bn' ? '৩০ দিনের চেকলিস্ট সংরক্ষিত' : '30-day checklist synced');
      } else {
        notify(
          language === 'bn'
            ? 'প্রিভিউ আপডেট হয়েছে · স্থায়ী সেভের জন্য সাইন ইন করুন'
            : 'Updated in preview · Sign in to persist',
          'info',
        );
      }
    },
    [checklistDone, user, patchWorkspaceField, notify, language],
  );

  const updateGate = useCallback(
    async (gateId: string, status: GateStatus, note: string) => {
      const cleanNote = note.trim().slice(0, 500);
      const nextStatuses = { ...gateStatuses, [gateId]: status };
      const nextNotes = { ...gateNotes, [gateId]: cleanNote };
      setGateStatuses(nextStatuses);
      setGateNotes(nextNotes);
      if (user) {
        const path = `users/${user.uid}`;
        try {
          await ensureWorkspaceParent(user.uid);
          await updateDoc(doc(db, 'users', user.uid), {
            gateStatuses: nextStatuses,
            gateNotes: nextNotes,
            updatedAt: serverTimestamp(),
          });
          notify(language === 'bn' ? `গেট ${gateId} আপডেট সংরক্ষিত` : `Gate ${gateId} saved to cloud`);
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        notify(
          language === 'bn'
            ? `গেট ${gateId} প্রিভিউ আপডেট হয়েছে`
            : `Gate ${gateId} updated in preview`,
          'info',
        );
      }
    },
    [gateStatuses, gateNotes, user, ensureWorkspaceParent, notify, language],
  );

  const setHiringStatus = useCallback(
    async (stageId: string, status: HiringStatus) => {
      const next = { ...hiringStatuses, [stageId]: status };
      setHiringStatuses(next);
      if (user) {
        await patchWorkspaceField('hiringStatuses', next);
        notify(language === 'bn' ? 'নিয়োগ অগ্রগতি সংরক্ষিত' : 'Hiring status saved');
      }
    },
    [hiringStatuses, user, patchWorkspaceField, notify, language],
  );

  const setBudgetActual = useCallback(
    async (lineId: string, amountLakh: number) => {
      const bounded = Math.max(0, Math.min(5000, Number.isFinite(amountLakh) ? Number(amountLakh.toFixed(2)) : 0));
      const next = { ...budgetActuals, [lineId]: bounded };
      setBudgetActuals(next);
      if (user) {
        await patchWorkspaceField('budgetActuals', next);
        notify(language === 'bn' ? 'বাজেট ব্যয় সংরক্ষিত' : 'Budget actual synced');
      }
    },
    [budgetActuals, user, patchWorkspaceField, notify, language],
  );

  const setRiskStatus = useCallback(
    async (riskId: string, status: RiskStatus) => {
      const next = { ...riskStatuses, [riskId]: status };
      setRiskStatuses(next);
      if (user) {
        await patchWorkspaceField('riskStatuses', next);
        notify(language === 'bn' ? 'ঝুঁকির অবস্থা সংরক্ষিত' : 'Risk status synced');
      }
    },
    [riskStatuses, user, patchWorkspaceField, notify, language],
  );

  const saveAdrNote = useCallback(
    async (adrId: string, note: string) => {
      const cleanNote = note.trim().slice(0, 600);
      const next = { ...adrNotes, [adrId]: cleanNote };
      setAdrNotes(next);
      if (user) {
        await patchWorkspaceField('adrNotes', next);
        notify(language === 'bn' ? `${adrId} রিভিউ নোট সংরক্ষিত` : `${adrId} review note saved`);
      }
    },
    [adrNotes, user, patchWorkspaceField, notify, language],
  );

  const addCustomRisk = useCallback(
    async (input: {
      titleBn: string;
      titleEn: string;
      impact: RiskImpact;
      mitigationBn: string;
      mitigationEn: string;
      ownerRole: string;
    }) => {
      const riskId = makeValidDocId('risk');
      const titleBn = input.titleBn.trim().slice(0, 200);
      const titleEn = input.titleEn.trim().slice(0, 200);
      const mitigationBn = input.mitigationBn.trim().slice(0, 1000);
      const mitigationEn = input.mitigationEn.trim().slice(0, 1000);
      const ownerRole = input.ownerRole.trim().slice(0, 80) || 'CTO';

      if (titleBn.length < 2 || titleEn.length < 2 || mitigationBn.length < 2 || mitigationEn.length < 2) {
        notify(
          language === 'bn'
            ? 'অনুগ্রহ করে ঝুঁকির শিরোনাম ও প্রশমন সঠিকভাবে পূরণ করুন'
            : 'Please complete risk title and mitigation fields',
          'error',
        );
        return;
      }

      if (!user) {
        setCustomRisks((prev) => [
          {
            id: riskId,
            ownerId: 'local',
            titleBn,
            titleEn,
            impact: input.impact,
            mitigationBn,
            mitigationEn,
            status: 'open',
            ownerRole,
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
        notify(
          language === 'bn'
            ? 'প্রিভিউ রেজিস্টারে যোগ হয়েছে · ক্লাউডে সেভ করতে সাইন ইন করুন'
            : 'Added locally · Sign in to save to cloud',
          'info',
        );
        return;
      }

      const path = `users/${user.uid}/customRisks/${riskId}`;
      try {
        await ensureWorkspaceParent(user.uid);
        await setDoc(doc(db, 'users', user.uid, 'customRisks', riskId), {
          ownerId: user.uid,
          titleBn,
          titleEn,
          impact: input.impact,
          mitigationBn,
          mitigationEn,
          status: 'open',
          ownerRole,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify(language === 'bn' ? 'নতুন ঝুঁকি ক্লাউডে যোগ হয়েছে' : 'New risk saved to cloud');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, ensureWorkspaceParent, notify, language],
  );

  const updateCustomRiskStatus = useCallback(
    async (riskId: string, status: RiskStatus) => {
      if (!user) {
        setCustomRisks((prev) => prev.map((r) => (r.id === riskId ? { ...r, status } : r)));
        return;
      }
      const path = `users/${user.uid}/customRisks/${riskId}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'customRisks', riskId), {
          status,
          updatedAt: serverTimestamp(),
        });
        notify(language === 'bn' ? 'ঝুঁকির অবস্থা আপডেট হয়েছে' : 'Risk status updated');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, notify, language],
  );

  const deleteCustomRisk = useCallback(
    async (riskId: string) => {
      if (!user) {
        setCustomRisks((prev) => prev.filter((r) => r.id !== riskId));
        return;
      }
      const path = `users/${user.uid}/customRisks/${riskId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'customRisks', riskId));
        notify(language === 'bn' ? 'ঝুঁকি মুছে ফেলা হয়েছে' : 'Custom risk removed');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, notify, language],
  );

  const saveForensicReport = useCallback(
    async (input: Omit<ForensicReportRecord, 'id' | 'ownerId' | 'createdAtMs'>) => {
      const reportId = makeValidDocId('rep');
      const payload = {
        mode: input.mode,
        scenarioKey: input.scenarioKey.slice(0, 64) || 'custom',
        titleBn: input.titleBn.trim().slice(0, 220) || 'ফরেনসিক রিপোর্ট',
        titleEn: input.titleEn.trim().slice(0, 220) || 'Forensic Report',
        severity: input.severity,
        summaryBn: input.summaryBn.trim().slice(0, 4000),
        summaryEn: input.summaryEn.trim().slice(0, 4000),
        mitreTechniques: input.mitreTechniques.slice(0, 12).map((s) => s.slice(0, 380)),
        containmentStepsBn: input.containmentStepsBn.slice(0, 12).map((s) => s.slice(0, 380)),
        containmentStepsEn: input.containmentStepsEn.slice(0, 12).map((s) => s.slice(0, 380)),
        sigmaRuleDraft: input.sigmaRuleDraft.slice(0, 3500),
      };

      if (!user) {
        setForensicReports((prev) => [
          {
            id: reportId,
            ownerId: 'local',
            ...payload,
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
        notify(
          language === 'bn'
            ? 'রিপোর্ট সেশনে সংরক্ষিত · স্থায়ী আর্কাইভের জন্য সাইন ইন করুন'
            : 'Saved in session · Sign in to archive in cloud',
          'info',
        );
        return;
      }

      const path = `users/${user.uid}/forensicReports/${reportId}`;
      try {
        await ensureWorkspaceParent(user.uid);
        await setDoc(doc(db, 'users', user.uid, 'forensicReports', reportId), {
          ownerId: user.uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
        notify(language === 'bn' ? 'ফরেনসিক রিপোর্ট ক্লাউড আর্কাইভে সংরক্ষিত' : 'Forensic report archived to cloud');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, ensureWorkspaceParent, notify, language],
  );

  const deleteForensicReport = useCallback(
    async (reportId: string) => {
      if (!user) {
        setForensicReports((prev) => prev.filter((r) => r.id !== reportId));
        return;
      }
      const path = `users/${user.uid}/forensicReports/${reportId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'forensicReports', reportId));
        notify(language === 'bn' ? 'আর্কাইভ রিপোর্ট মুছে ফেলা হয়েছে' : 'Archived report deleted');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, notify, language],
  );

  const handleGoogleSignIn = useCallback(async () => {
    try {
      const credential = await signInWithGoogle();
      if (credential) {
        notify(language === 'bn' ? 'গুগল অ্যাকাউন্টে সাইন ইন সফল' : 'Signed in with Google');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled';
      if (!msg.includes('popup-closed-by-user') && !msg.includes('cancelled-popup-request')) {
        notify(
          language === 'bn' ? `সাইন ইন ব্যর্থ হয়েছে: ${msg}` : `Sign-in failed: ${msg}`,
          'error',
        );
      }
    }
  }, [notify, language]);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    notify(language === 'bn' ? 'সাইন আউট সম্পন্ন' : 'Signed out', 'info');
  }, [notify, language]);

  const contextValue = useMemo<WorkspaceContextValue>(
    () => ({
      user,
      authReady,
      syncing,
      language,
      setLanguage,
      taskStatuses,
      setTaskStatus,
      checklistDone,
      toggleChecklistItem,
      gateStatuses,
      gateNotes,
      updateGate,
      hiringStatuses,
      setHiringStatus,
      budgetActuals,
      setBudgetActual,
      riskStatuses,
      setRiskStatus,
      adrNotes,
      saveAdrNote,
      customRisks,
      addCustomRisk,
      updateCustomRiskStatus,
      deleteCustomRisk,
      forensicReports,
      saveForensicReport,
      deleteForensicReport,
      handleGoogleSignIn,
      handleSignOut,
      toast,
      notify,
    }),
    [
      user,
      authReady,
      syncing,
      language,
      setLanguage,
      taskStatuses,
      setTaskStatus,
      checklistDone,
      toggleChecklistItem,
      gateStatuses,
      gateNotes,
      updateGate,
      hiringStatuses,
      setHiringStatus,
      budgetActuals,
      setBudgetActual,
      riskStatuses,
      setRiskStatus,
      adrNotes,
      saveAdrNote,
      customRisks,
      addCustomRisk,
      updateCustomRiskStatus,
      deleteCustomRisk,
      forensicReports,
      saveForensicReport,
      deleteForensicReport,
      handleGoogleSignIn,
      handleSignOut,
      toast,
      notify,
    ],
  );

  return <WorkspaceContext.Provider value={contextValue}>{children}</WorkspaceContext.Provider>;
};

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
