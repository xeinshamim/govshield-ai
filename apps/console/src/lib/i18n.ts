import type { AlertSeverity, AlertStatus, ConsoleRole } from "./contracts.ts";

export type ConsoleLocale = "bn" | "en";

export interface ConsoleDictionary {
  brand: {
    name: string;
    consoleLabel: string;
    sovereignNotice: string;
  };
  nav: {
    alerts: string;
    approvals: string;
    rules: string;
    audit: string;
    pilots: string;
    compliance: string;
    agency: string;
    admin: string;
    session: string;
    skipToContent: string;
    signOut: string;
    refresh: string;
    languageSwitch: string;
    themeToLight: string;
    themeToDark: string;
  };
  auth: {
    title: string;
    subtitle: string;
    tokenLabel: string;
    tokenPlaceholder: string;
    tenantOverrideLabel: string;
    tenantOverrideHint: string;
    submitButton: string;
    memoryOnlyNotice: string;
    keycloakHeader: string;
    issuerLabel: string;
    clientIdLabel: string;
    apiStatusLabel: string;
    apiReachable: string;
    apiUnreachable: string;
    rulesLoadedLabel: string;
    profileLabel: string;
    verifyingButton: string;
    invalidTokenPrefix: string;
    mfaWarning: string;
  };
  alerts: {
    heading: string;
    subtitle: string;
    searchPlaceholder: string;
    filterAll: string;
    severityFilterLabel: string;
    countLabel: string;
    columns: {
      severity: string;
      alertTitle: string;
      ruleId: string;
      mitre: string;
      status: string;
      detectedAt: string;
    };
    emptyTitle: string;
    emptyBody: string;
    noAlertsIngestedTitle: string;
    noAlertsIngestedBody: string;
    resetFiltersButton: string;
    errorTitle: string;
    selectPrompt: string;
    detailHeading: string;
    bilingualTitleLabel: string;
    alertIdLabel: string;
    ruleVersionLabel: string;
    sourceEventsLabel: string;
    aiAdvisoryNotice: string;
    triageHeading: string;
    newStatusLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    submitTriage: string;
    submittingTriage: string;
    triageReadOnlyNotice: string;
    triageSuccessPrefix: string;
    auditHashLabel: string;
    ai: {
      heading: string;
      generateButton: string;
      generatingButton: string;
      readOnlyNotice: string;
      modeLabels: {
        local_llm: string;
        deterministic_only: string;
        deterministic_fallback: string;
      };
      fallbackNoticePrefix: string;
      injectionWarningTitle: string;
      summaryLabel: string;
      actionsLabel: string;
      citationsLabel: string;
      auditCommittedLabel: string;
    };
    shifts: {
      toggleShow: string;
      toggleHide: string;
      heading: string;
      subtitle: string;
      shiftCodeLabel: string;
      incomingAnalystLabel: string;
      criticalCountLabel: string;
      highCountLabel: string;
      notesLabel: string;
      notesPlaceholder: string;
      submitButton: string;
      submittingButton: string;
      emptyText: string;
      wormChainNotice: string;
      recordedSuccess: string;
      readOnlyNotice: string;
    };
  };
  rules: {
    heading: string;
    subtitle: string;
    searchPlaceholder: string;
    activeLabel: string;
    disabledLabel: string;
    columns: {
      ruleId: string;
      title: string;
      eventType: string;
      severity: string;
      mitre: string;
      state: string;
      actions: string;
    };
    emptyTitle: string;
    emptyBody: string;
    validator: {
      openButton: string;
      closeButton: string;
      heading: string;
      subtitle: string;
      positiveLabel: string;
      negativeLabel: string;
      submitButton: string;
      submittingButton: string;
      passedTitle: string;
      failedTitle: string;
      positiveResultLabel: string;
      negativeResultLabel: string;
      invalidJsonError: string;
    };
  };
  audit: {
    heading: string;
    subtitle: string;
    verifyButton: string;
    verifyingButton: string;
    chainValidTitle: string;
    chainValidBody: string;
    chainEmptyTitle: string;
    chainEmptyBody: string;
    chainInvalidTitle: string;
    chainInvalidBody: string;
    checkedEntriesLabel: string;
    tenantScopeLabel: string;
    wormPolicyNotice: string;
    forbiddenTitle: string;
    forbiddenBody: string;
    emptyTitle: string;
    emptyBody: string;
    columns: {
      seq: string;
      timestamp: string;
      actor: string;
      action: string;
      resource: string;
      hashLink: string;
    };
    merkle: {
      heading: string;
      subtitle: string;
      toggleShow: string;
      toggleHide: string;
      rootLabel: string;
      rootPlaceholder: string;
      leafLabel: string;
      proofLabel: string;
      submitButton: string;
      submittingButton: string;
      useAnchorButton: string;
      invalidLeafJson: string;
      invalidProofJson: string;
      verifiedTitle: string;
      unverifiedTitle: string;
      proofValidLabel: string;
      anchoredLabel: string;
      anchorAuditIdLabel: string;
      yesLabel: string;
      noLabel: string;
    };
    custody: {
      toggleShow: string;
      toggleHide: string;
      heading: string;
      subtitle: string;
      evidenceIdLabel: string;
      payloadLabel: string;
      expectedSha256Label: string;
      prevCustodyHashLabel: string;
      submitButton: string;
      submittingButton: string;
      validTitle: string;
      invalidTitle: string;
      computedShaLabel: string;
      linkHashLabel: string;
    };
  };
  session: {
    heading: string;
    subtitle: string;
    principalLabel: string;
    roleLabel: string;
    tenantLabel: string;
    mfaLabel: string;
    mfaVerified: string;
    mfaNotVerified: string;
    expiresLabel: string;
    capabilitiesHeading: string;
    storagePolicyHeading: string;
    storagePolicyBody: string;
  };
  pilots: {
    heading: string;
    subtitle: string;
    bankTrackLabel: string;
    govTrackLabel: string;
    exportJsonButton: string;
    gateHeading: string;
    gateReadyLabel: string;
    gateAttentionLabel: string;
    alignmentHeading: string;
    kpiLabels: {
      verifiedAssets: string;
      triageRate: string;
      totalAlerts: string;
      openCritical: string;
      aiAnalyses: string;
      aiReviewed: string;
      injectionsBlocked: string;
      wormEntries: string;
      wormStatus: string;
    };
    emptyTelemetryNotice: string;
    noAlertsIngestedBadge: string;
    forbiddenTitle: string;
    forbiddenBody: string;
    auditExportReceipt: string;
  };
  compliance: {
    heading: string;
    subtitle: string;
    regionLabels: {
      bd_primary: string;
      south_asia: string;
      gcc: string;
    };
    exportJsonButton: string;
    summaryLabels: {
      readinessScore: string;
      triageSla: string;
      wormStatus: string;
      licenseStatus: string;
    };
    controlsHeading: string;
    licenseHeading: string;
    licensePlaceholder: string;
    verifyButton: string;
    verifyingButton: string;
    licenseValidTitle: string;
    forbiddenTitle: string;
    forbiddenBody: string;
    auditReceiptLabel: string;
  };
  severities: Record<AlertSeverity, string>;
  statuses: Record<AlertStatus, string>;
  roles: Record<ConsoleRole, string>;
}

export const CONSOLE_DICTIONARY: Record<ConsoleLocale, ConsoleDictionary> = {
  bn: {
    brand: {
      name: "গভশিল্ড এআই",
      consoleLabel: "এন্টারপ্রাইজ সিকিউরিটি কনসোল",
      sovereignNotice: "সার্বভৌম অন-প্রিমিসেস অপারেশনস",
    },
    nav: {
      alerts: "এসওসি অ্যালার্ট ট্রায়াজ",
      approvals: "ফোর-আইজ অনুমোদন কেন্দ্র",
      rules: "ডিটেকশন রুলস",
      audit: "অপরিবর্তনীয় অডিট চেইন",
      pilots: "পাইলট রিপোর্ট ও প্রস্তুতি",
      compliance: "ISO 27001 ও লাইসেন্সিং",
      agency: "এজেন্সি পোর্টাল",
      admin: "প্ল্যাটফর্ম অ্যাডমিন ও AI কিল সুইচ",
      session: "সেশন ও আরবিএসি",
      skipToContent: "মূল কন্টেন্টে যান",
      signOut: "সাইন আউট",
      refresh: "রিফ্রেশ",
      languageSwitch: "English",
      themeToLight: "লাইট",
      themeToDark: "ডার্ক",
    },
    auth: {
      title: "অনুমোদিত অপারেটর প্রমাণীকরণ",
      subtitle:
        "কি-ক্লোক OIDC বিয়ারার টোকেনের মাধ্যমে আপনার প্রতিষ্ঠানের টেন্যান্ট-বিচ্ছিন্ন সাইবার অপারেশন কনসোলে প্রবেশ করুন।",
      tokenLabel: "OIDC বিয়ারার অ্যাক্সেস টোকেন (JWT)",
      tokenPlaceholder: "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...",
      tenantOverrideLabel: "টার্গেট টেন্যান্ট UUID (ঐচ্ছিক — সুপারঅ্যাডমিনের জন্য)",
      tenantOverrideHint: "সাধারণ অপারেটরদের ক্ষেত্রে টোকেনের tenant_id স্বয়ংক্রিয়ভাবে প্রযোজ্য হয়।",
      submitButton: "কনসোলে সংযুক্ত হন",
      verifyingButton: "টোকেন যাচাই হচ্ছে...",
      memoryOnlyNotice:
        "নিরাপত্তা নীতি: সেশন টোকেন সার্ভার-সাইড BFF কর্তৃক AES-256-GCM এনক্রিপ্টেড HttpOnly কুকিতে সংরক্ষিত থাকে এবং কখনোই localStorage, sessionStorage বা ব্রাউজার JavaScript-এ উন্মুক্ত হয় না।",
      keycloakHeader: "কনফিগারকৃত OIDC আইডেন্টিটি প্রোভাইডার",
      issuerLabel: "ইস্যুয়ার",
      clientIdLabel: "ক্লায়েন্ট আইডি",
      apiStatusLabel: "কন্ট্রোল প্লেন এপিআই অবস্থা",
      apiReachable: "সংযুক্ত",
      apiUnreachable: "সংযোগ বিচ্ছিন্ন",
      rulesLoadedLabel: "লোডকৃত সিগমা রুল",
      profileLabel: "ডিপ্লয়মেন্ট প্রোফাইল",
      invalidTokenPrefix: "টোকেন যাচাই ব্যর্থ",
      mfaWarning:
        "সতর্কতা: আপনার ভূমিকার জন্য MFA বাধ্যতামূলক। অডিট ও প্রশাসনিক API কল সার্ভার কর্তৃক প্রত্যাখ্যাত হতে পারে।",
    },
    alerts: {
      heading: "এসওসি অ্যালার্ট ট্রায়াজ ওয়ার্কবেঞ্চ",
      subtitle: "টেন্যান্ট-বিচ্ছিন্ন রিয়েল-টাইম সিকিউরিটি অ্যালার্ট পর্যালোচনা ও অডিট-লগড ট্রায়াজ",
      searchPlaceholder: "অ্যালার্ট শিরোনাম, রুল আইডি বা MITRE আইডি খুঁজুন...",
      filterAll: "সকল",
      severityFilterLabel: "তীব্রতা",
      countLabel: "মোট অ্যালার্ট",
      columns: {
        severity: "তীব্রতা",
        alertTitle: "অ্যালার্ট শিরোনাম",
        ruleId: "ডিটেকশন রুল",
        mitre: "MITRE ATT&CK",
        status: "অবস্থা",
        detectedAt: "শনাক্তকরণের সময় (UTC)",
      },
      emptyTitle: "ফিল্টার অনুযায়ী কোনো অ্যালার্ট মেলেনি",
      emptyBody:
        "বর্তমান সার্চ বা ফিল্টারের সাথে কোনো অ্যালার্ট মেলেনি। সকল অ্যালার্ট দেখতে ফিল্টার রিসেট করুন।",
      noAlertsIngestedTitle: "কোনো অ্যালার্ট ইনজেস্ট হয়নি",
      noAlertsIngestedBody:
        "এই টেন্যান্টে এখনো কোনো লাইভ সিকিউরিটি অ্যালার্ট ইনজেস্ট হয়নি। এন্ডপয়েন্ট এজেন্ট যুক্ত করে রিয়েল টেলিমেট্রি চালু করলে অ্যালার্ট এখানে প্রদর্শিত হবে।",
      resetFiltersButton: "ফিল্টার রিসেট করুন",
      errorTitle: "অ্যালার্ট লোড করতে ব্যর্থ",
      selectPrompt: "বিস্তারিত তথ্য ও ট্রায়াজ অ্যাকশনের জন্য তালিকা থেকে একটি অ্যালার্ট নির্বাচন করুন।",
      detailHeading: "অ্যালার্ট বিস্তারিত ও ট্রায়াজ",
      bilingualTitleLabel: "ইংরেজি শিরোনাম",
      alertIdLabel: "অ্যালার্ট UUID",
      ruleVersionLabel: "রুল ও সংস্করণ",
      sourceEventsLabel: "সম্পর্কিত সোর্স ইভেন্ট",
      aiAdvisoryNotice:
        "মানব-তত্ত্বাবধান নীতি: সকল ডিটেকশন ও এআই বিশ্লেষণ পরামর্শমূলক — স্বয়ংক্রিয় ধ্বংসাত্মক অ্যাকশন নিষিদ্ধ।",
      triageHeading: "ট্রায়াজ অবস্থা হালনাগাদ করুন",
      newStatusLabel: "নতুন অবস্থা",
      noteLabel: "অ্যানালিস্ট পর্যবেক্ষণ নোট",
      notePlaceholder: "হোস্ট আইসোলেশন, ফরেনসিক যাচাই বা রেসপন্স নোট লিখুন...",
      submitTriage: "ট্রায়াজ সংরক্ষণ ও অডিট লগ করুন",
      submittingTriage: "সংরক্ষণ হচ্ছে...",
      triageReadOnlyNotice:
        "আপনার বর্তমান RBAC ভূমিকায় শুধুমাত্র পর্যবেক্ষণের অনুমতি রয়েছে; ট্রায়াজ পরিবর্তনের জন্য soc_analyst বা soc_lead ভূমিকা প্রয়োজন।",
      triageSuccessPrefix: "ট্রায়াজ সম্পন্ন এবং WORM অডিট লগে লিপিবদ্ধ হয়েছে",
      auditHashLabel: "অডিট হ্যাশ",
      ai: {
        heading: "সোভেরেইন লোকাল এআই ফরেনসিক ব্রিফ",
        generateButton: "লোকাল ফরেনসিক ব্রিফ তৈরি করুন",
        generatingButton: "লোকাল ইনফারেন্স বিশ্লেষণ চলছে...",
        readOnlyNotice:
          "ফরেনসিক এআই বিশ্লেষণ চালাতে soc_analyst বা soc_lead ভূমিকা (ai:analyze) প্রয়োজন।",
        modeLabels: {
          local_llm: "লোকাল এলএলএম",
          deterministic_only: "ডিটারমিনিস্টিক প্লেবুক",
          deterministic_fallback: "ডিটারমিনিস্টিক ফলব্যাক",
        },
        fallbackNoticePrefix: "নিরাপদ ফলব্যাক সক্রিয়",
        injectionWarningTitle: "টেলিমেট্রিতে সম্ভাব্য প্রম্পট-ইনজেকশন শনাক্ত ও নিষ্ক্রিয় করা হয়েছে",
        summaryLabel: "ফরেনসিক সারসংক্ষেপ (পরামর্শমূলক)",
        actionsLabel: "মানব-অনুমোদিত প্রস্তাবিত পদক্ষেপ",
        citationsLabel: "যাচাইকৃত সোর্স ইভেন্ট উদ্ধৃতি",
        auditCommittedLabel: "এআই বিশ্লেষণ WORM অডিট হ্যাশ",
      },
      shifts: {
        toggleShow: "শিফট হ্যান্ডওভার (WORM)",
        toggleHide: "শিফট হ্যান্ডওভার বন্ধ করুন",
        heading: "SOC শিফট হ্যান্ডওভার লগ (CR-UIUX-06 · WORM)",
        subtitle: "প্রতিটি শিফট পরিবর্তনের অপরিবর্তনীয় SHA-256 হ্যাশ-চেইনড রেকর্ড",
        shiftCodeLabel: "শিফট কোড",
        incomingAnalystLabel: "পরবর্তী অ্যানালিস্ট",
        criticalCountLabel: "খোলা ক্রিটিক্যাল",
        highCountLabel: "খোলা উচ্চ",
        notesLabel: "হ্যান্ডওভার নোট",
        notesPlaceholder: "চলমান ইনসিডেন্ট, কন্টেইনমেন্ট টিকিট ও পর্যবেক্ষণ উল্লেখ করুন...",
        submitButton: "হ্যান্ডওভার সংরক্ষণ ও চেইন করুন",
        submittingButton: "সংরক্ষণ হচ্ছে...",
        emptyText: "এই টেন্যান্টে এখনো কোনো SOC শিফট হ্যান্ডওভার রেকর্ড হয়নি।",
        wormChainNotice: "প্রতিটি হ্যান্ডওভার SHA-256 WORM চেইনে সংরক্ষিত থাকে এবং মুছে ফেলা যায় না।",
        recordedSuccess: "শিফট হ্যান্ডওভার WORM লেজারে যুক্ত হয়েছে",
        readOnlyNotice: "শিফট হ্যান্ডওভার সংরক্ষণের জন্য soc_analyst বা soc_lead ভূমিকা প্রয়োজন।",
      },
    },
    rules: {
      heading: "সোভেরেইন সিগমা ডিটেকশন রুলস",
      subtitle: "কন্ট্রোল প্লেন ডিটেকশন ইঞ্জিনে সক্রিয় দ্বিভাষিক শনাক্তকরণ নিয়মাবলী",
      searchPlaceholder: "রুল আইডি, শিরোনাম বা ইভেন্ট টাইপ খুঁজুন...",
      activeLabel: "সক্রিয়",
      disabledLabel: "নিষ্ক্রিয়",
      columns: {
        ruleId: "রুল আইডি",
        title: "শিরোনাম (BN / EN)",
        eventType: "ইভেন্ট টাইপ",
        severity: "তীব্রতা",
        mitre: "MITRE কৌশল",
        state: "অবস্থা",
        actions: "যাচাই",
      },
      emptyTitle: "কোনো ডিটেকশন রুল পাওয়া যায়নি",
      emptyBody: "বর্তমান সার্চ ফিল্টারের সাথে কোনো রুল মেলেনি।",
      validator: {
        openButton: "ফিক্সচার টেস্ট",
        closeButton: "টেস্ট প্যানেল বন্ধ",
        heading: "সিগমা রুল ফিক্সচার ভ্যালিডেশন (ড্রাই-রান)",
        subtitle: "পজিটিভ ম্যাচ ও নেগেটিভ নন-ম্যাচ OCSF ইভেন্ট ফিক্সচার দিয়ে নির্ধারিত যাচাই চালান।",
        positiveLabel: "পজিটিভ ফিক্সচার ইভেন্ট (ম্যাচ হওয়া আবশ্যক)",
        negativeLabel: "নেগেটিভ ফিক্সচার ইভেন্ট (ঐচ্ছিক, ম্যাচ না হওয়া আবশ্যক)",
        submitButton: "ফিক্সচার যাচাই চালান",
        submittingButton: "যাচাই চলছে...",
        passedTitle: "সকল রুল ফিক্সচার উত্তীর্ণ হয়েছে",
        failedTitle: "রুল ফিক্সচার যাচাই ব্যর্থ হয়েছে",
        positiveResultLabel: "পজিটিভ ফিক্সচার",
        negativeResultLabel: "নেগেটিভ ফিক্সচার",
        invalidJsonError: "পজিটিভ ও নেগেটিভ ফিক্সচার অবশ্যই বৈধ JSON অবজেক্ট হতে হবে।",
      },
    },
    audit: {
      heading: "অপরিবর্তনীয় WORM অডিট লেজার ও চেইন যাচাই",
      subtitle: "প্রতিটি অপারেটর অ্যাকশনের SHA-256 হ্যাশ-চেইনড অখণ্ডতা পরীক্ষা",
      verifyButton: "চেইন অখণ্ডতা পুনঃযাচাই করুন",
      verifyingButton: "হ্যাশ-চেইন যাচাই হচ্ছে...",
      chainValidTitle: "ক্রিপ্টোগ্রাফিক হ্যাশ-চেইন অক্ষুণ্ণ রয়েছে",
      chainValidBody:
        "জেনেসিস থেকে সর্বশেষ এন্ট্রি পর্যন্ত সকল SHA-256 লিংক মিলেছে; কোনো অননুমোদিত পরিবর্তন শনাক্ত হয়নি।",
      chainEmptyTitle: "এখনো কোনো WORM অডিট এন্ট্রি লিপিবদ্ধ হয়নি",
      chainEmptyBody:
        "এই টেন্যান্ট লেজারে বর্তমানে ০টি অডিট রেকর্ড রয়েছে। লাইভ সিকিউরিটি ইভেন্ট বা অপারেটর অ্যাকশন রেকর্ড হলে SHA-256 চেইন যাচাই স্বয়ংক্রিয়ভাবে শুরু হবে।",
      chainInvalidTitle: "অডিট চেইন অখণ্ডতা ত্রুটি শনাক্ত হয়েছে",
      chainInvalidBody:
        "এক বা একাধিক অডিট রেকর্ডের হ্যাশ লিংক মেলেনি। অবিলম্বে ফরেনসিক তদন্ত শুরু করুন।",
      checkedEntriesLabel: "যাচাইকৃত রেকর্ড",
      tenantScopeLabel: "টেন্যান্ট স্কোপ",
      wormPolicyNotice:
        "WORM নীতি কার্যকর: অডিট রেকর্ড কখনোই সম্পাদনা বা মুছে ফেলা সম্ভব নয়।",
      forbiddenTitle: "অডিট লেজার প্রবেশাধিকার সীমাবদ্ধ",
      forbiddenBody:
        "WORM অডিট লগ দেখতে soc_lead, auditor_readonly, tenant_admin বা platform_superadmin ভূমিকা এবং যাচাইকৃত MFA বাধ্যতামূলক।",
      emptyTitle: "কোনো অডিট রেকর্ড নেই",
      emptyBody: "এই টেন্যান্টে এখনো কোনো অ্যালার্ট বা ট্রায়াজ ইভেন্ট লিপিবদ্ধ হয়নি।",
      columns: {
        seq: "ক্রম",
        timestamp: "সময় (UTC)",
        actor: "অপারেটর ও ভূমিকা",
        action: "অ্যাকশন",
        resource: "রিসোর্স ও রিকোয়েস্ট আইডি",
        hashLink: "SHA-256 চেইন লিংক",
      },
      merkle: {
        heading: "RFC 6962 মার্কেল ইনক্লুশন প্রুফ যাচাইকারী",
        subtitle:
          "ব্যাচ WORM অডিট অ্যাঙ্করের বিপরীতে পৃথক অ্যালার্ট/ইভেন্ট রেকর্ডের ক্রিপ্টোগ্রাফিক অন্তর্ভুক্তি যাচাই করুন।",
        toggleShow: "মার্কেল প্রুফ যাচাইকারী খুলুন",
        toggleHide: "মার্কেল প্রুফ যাচাইকারী বন্ধ করুন",
        rootLabel: "মার্কেল রুট (৬৪-হেক্স SHA-256)",
        rootPlaceholder: "64-character lowercase hex merkle_root",
        leafLabel: "লিফ রেকর্ড (JSON অবজেক্ট)",
        proofLabel: "ইনক্লুশন প্রুফ ধাপ (JSON অ্যারে)",
        submitButton: "মার্কেল প্রুফ যাচাই করুন",
        submittingButton: "প্রুফ যাচাই হচ্ছে...",
        useAnchorButton: "রুট ব্যবহার করুন",
        invalidLeafJson: "লিফ রেকর্ড অবশ্যই একটি বৈধ JSON অবজেক্ট হতে হবে।",
        invalidProofJson: "প্রুফ অবশ্যই একটি বৈধ JSON অ্যারে হতে হবে (সর্বোচ্চ ৬৪ ধাপ)।",
        verifiedTitle: "মার্কেল প্রুফ ও WORM অ্যাঙ্কর যাচাইকৃত",
        unverifiedTitle: "মার্কেল প্রুফ বা WORM অ্যাঙ্কর মেলেনি",
        proofValidLabel: "ক্রিপ্টোগ্রাফিক প্রুফ",
        anchoredLabel: "টেন্যান্ট WORM অ্যাঙ্কর",
        anchorAuditIdLabel: "অ্যাঙ্কর অডিট ID",
        yesLabel: "বৈধ",
        noLabel: "অবৈধ / অনুপস্থিত",
      },
      custody: {
        toggleShow: "কাস্টডি ডাইজেস্ট যাচাই",
        toggleHide: "কাস্টডি যাচাইকারী বন্ধ",
        heading: "ফরেনসিক কাস্টডি SHA-256 ডাইজেস্ট যাচাইকারী",
        subtitle: "ধ্রুব-সময় SHA-256 তুলনা এবং কাস্টডি চেইন লিংক হ্যাশ গণনা করুন।",
        evidenceIdLabel: "এভিডেন্স আইডি",
        payloadLabel: "এভিডেন্স পেলোড (UTF-8)",
        expectedSha256Label: "প্রত্যাশিত SHA-256 (৬৪-হেক্স)",
        prevCustodyHashLabel: "পূর্ববর্তী কাস্টডি হ্যাশ (ঐচ্ছিক, ৬৪-হেক্স)",
        submitButton: "ডাইজেস্ট যাচাই করুন",
        submittingButton: "যাচাই হচ্ছে...",
        validTitle: "ফরেনসিক এভিডেন্স SHA-256 ডাইজেস্ট মিলেছে",
        invalidTitle: "সতর্কতা: SHA-256 ডাইজেস্ট মেলেনি (সম্ভাব্য পরিবর্তন)",
        computedShaLabel: "গণনাকৃত SHA-256",
        linkHashLabel: "কাস্টডি লিংক হ্যাশ",
      },
    },
    session: {
      heading: "অপারেটর সেশন ও RBAC নীতি",
      subtitle: "সক্রিয় OIDC ক্লেইম, টেন্যান্ট বিচ্ছিন্নতা এবং ব্রাউজার নিরাপত্তা অবস্থা",
      principalLabel: "সাবজেক্ট (sub)",
      roleLabel: "অনুমোদিত ভূমিকা",
      tenantLabel: "টেন্যান্ট UUID",
      mfaLabel: "MFA প্রমাণীকরণ",
      mfaVerified: "যাচাইকৃত (AAL2+)",
      mfaNotVerified: "অযাচাইকৃত",
      expiresLabel: "টোকেনের মেয়াদ শেষ (UTC)",
      capabilitiesHeading: "ভূমিকা-ভিত্তিক অনুমোদন ম্যাট্রিক্স",
      storagePolicyHeading: "এনক্রিপ্টেড BFF HttpOnly সেশন নীতি",
      storagePolicyBody:
        "এই এন্টারপ্রাইজ কনসোল ব্রাউজারের localStorage, sessionStorage বা JavaScript-অ্যাক্সেসযোগ্য কুকিতে কোনো OIDC টোকেন সংরক্ষণ করে না। OIDC টোকেন সার্ভার-সাইড BFF-এ AES-256-GCM এনক্রিপ্টেড HttpOnly, SameSite=Lax, Secure কুকিতে সুরক্ষিত থাকে; সাইন আউট করলে কুকি তাৎক্ষণিকভাবে মুছে যায়।",
    },
    pilots: {
      heading: "অনুমোদিত পাইলট KPI ও গেট G6 প্রস্তুতি রিপোর্ট",
      subtitle: "ব্যাংক রেভিনিউ ট্র্যাক ও সরকারি রেফারেন্স ট্র্যাকের পরিমাপকৃত অপারেশনাল এভিডেন্স",
      bankTrackLabel: "ব্যাংক রেভিনিউ ট্র্যাক",
      govTrackLabel: "সরকারি রেফারেন্স ট্র্যাক",
      exportJsonButton: "JSON এভিডেন্স ডাউনলোড",
      gateHeading: "গেট G6 পাইলট গ্রহণযোগ্যতা যাচাই",
      gateReadyLabel: "সকল অপারেশনাল গেট উত্তীর্ণ",
      gateAttentionLabel: "সতর্কতা প্রয়োজন",
      alignmentHeading: "প্রাসঙ্গিক কমপ্লায়েন্স প্রস্তুতি ম্যাপিং",
      kpiLabels: {
        verifiedAssets: "যাচাইকৃত এন্ডপয়েন্ট / অ্যাসেট",
        triageRate: "ট্রায়াজ সম্পন্ন হার",
        totalAlerts: "মোট শনাক্ত অ্যালার্ট",
        openCritical: "খোলা সংকটজনক অ্যালার্ট",
        aiAnalyses: "এআই বিশ্লেষণ",
        aiReviewed: "মানব পর্যালোচিত এআই",
        injectionsBlocked: "নিষ্ক্রিয় প্রম্পট ইনজেকশন",
        wormEntries: "WORM অডিট রেকর্ড",
        wormStatus: "WORM অডিট চেইন",
      },
      emptyTelemetryNotice:
        "০টি নিবন্ধিত এন্ডপয়েন্ট · কোনো অ্যালার্ট ইনজেস্ট হয়নি · ০টি WORM অডিট এন্ট্রি — গেট G6 মূল্যায়ন শুরু করতে লাইভ অন-প্রেমিস এন্ডপয়েন্ট টেলিমেট্রি সংযুক্ত করুন।",
      noAlertsIngestedBadge: "কোনো অ্যালার্ট ইনজেস্ট হয়নি",
      forbiddenTitle: "পাইলট রিপোর্ট প্রবেশাধিকার সীমাবদ্ধ",
      forbiddenBody:
        "নির্বাহী পাইলট রিপোর্ট দেখতে soc_lead, auditor_readonly, tenant_admin বা platform_superadmin ভূমিকা এবং যাচাইকৃত MFA বাধ্যতামূলক।",
      auditExportReceipt: "রিপোর্ট এক্সপোর্ট WORM অডিট হ্যাশ",
    },
    compliance: {
      heading: "ISO/IEC 27001 প্রস্তুতি, আঞ্চলিক রেসিডেন্সি ও অফলাইন লাইসেন্স",
      subtitle: "বাণিজ্যিক SLA টেলিমেট্রি, অ্যানেক্স A কন্ট্রোল এভিডেন্স এবং ক্রিপ্টোগ্রাফিক এনটাইটেলমেন্ট যাচাই",
      regionLabels: {
        bd_primary: "বাংলাদেশ প্রাথমিক",
        south_asia: "দক্ষিণ এশিয়া",
        gcc: "জিসিসি (গালফ)",
      },
      exportJsonButton: "ISO এভিডেন্স ডাউনলোড",
      summaryLabels: {
        readinessScore: "কন্ট্রোল প্রস্তুতি স্কোর",
        triageSla: "ট্রায়াজ SLA হার",
        wormStatus: "WORM অডিট অবস্থা",
        licenseStatus: "লাইসেন্স এনটাইটেলমেন্ট",
      },
      controlsHeading: "ISO/IEC 27001:2022 অ্যানেক্স A অপারেশনাল কন্ট্রোল",
      licenseHeading: "অফলাইন / অন-প্রিমিসেস লাইসেন্স এনটাইটেলমেন্ট যাচাই",
      licensePlaceholder: "GS1.<payload>.<hmac_signature>",
      verifyButton: "স্বাক্ষরিত লাইসেন্স যাচাই করুন",
      verifyingButton: "লাইসেন্স যাচাই হচ্ছে...",
      licenseValidTitle: "লাইসেন্স এনটাইটেলমেন্ট যাচাইকৃত",
      forbiddenTitle: "কমপ্লায়েন্স ও লাইসেন্সিং প্রবেশাধিকার সীমাবদ্ধ",
      forbiddenBody:
        "ISO/IEC 27001 এভিডেন্স ও লাইসেন্স যাচাইয়ের জন্য soc_lead, auditor_readonly, tenant_admin বা platform_superadmin ভূমিকা এবং MFA বাধ্যতামূলক।",
      auditReceiptLabel: "কমপ্লায়েন্স WORM অডিট হ্যাশ",
    },
    severities: {
      critical: "সংকটজনক",
      high: "উচ্চ",
      medium: "মাঝারি",
      low: "নিম্ন",
      info: "তথ্যমূলক",
    },
    statuses: {
      open: "খোলা",
      triaged: "ট্রায়াজকৃত",
      in_progress: "তদন্তাধীন",
      resolved: "সমাধানকৃত",
      false_positive: "ফলস পজিটিভ",
    },
    roles: {
      platform_superadmin: "প্ল্যাটফর্ম সুপারঅ্যাডমিন",
      tenant_admin: "টেন্যান্ট অ্যাডমিন",
      soc_lead: "এসওসি লিড",
      soc_analyst: "এসওসি অ্যানালিস্ট",
      auditor_readonly: "অডিটর (রিড-অনলি)",
      agent_ingestor: "এজেন্ট ইনজেস্টর",
    },
  },
  en: {
    brand: {
      name: "GovShield AI",
      consoleLabel: "Enterprise Security Console",
      sovereignNotice: "Sovereign On-Premises Operations",
    },
    nav: {
      alerts: "SOC Alert Triage",
      approvals: "Four-Eyes Approvals",
      rules: "Detection Rules",
      audit: "WORM Audit Chain",
      pilots: "Pilot Readiness",
      compliance: "ISO 27001 & Licensing",
      agency: "Agency Portal",
      admin: "Platform Admin & AI Kill Switch",
      session: "Session & RBAC",
      skipToContent: "Skip to main content",
      signOut: "Sign Out",
      refresh: "Refresh",
      languageSwitch: "বাংলা",
      themeToLight: "Light",
      themeToDark: "Dark",
    },
    auth: {
      title: "Authorized Operator Authentication",
      subtitle:
        "Authenticate with an institutional Keycloak OIDC Bearer token to enter your tenant-isolated cyber defense console.",
      tokenLabel: "OIDC Bearer Access Token (JWT)",
      tokenPlaceholder: "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...",
      tenantOverrideLabel: "Target Tenant UUID (Optional — Platform Superadmin)",
      tenantOverrideHint: "Scoped roles are automatically restricted to their signed tenant_id claim.",
      submitButton: "Connect to Console",
      verifyingButton: "Verifying session...",
      memoryOnlyNotice:
        "Security invariant: OIDC tokens are sealed server-side in an AES-256-GCM encrypted HttpOnly BFF cookie and are never persisted to localStorage, sessionStorage, or browser-readable JavaScript storage.",
      keycloakHeader: "Configured OIDC Identity Provider",
      issuerLabel: "Issuer",
      clientIdLabel: "Client ID",
      apiStatusLabel: "Control Plane API Status",
      apiReachable: "Reachable",
      apiUnreachable: "Unreachable",
      rulesLoadedLabel: "Loaded Sigma Rules",
      profileLabel: "Deployment Profile",
      invalidTokenPrefix: "Token validation failed",
      mfaWarning:
        "Notice: MFA is mandatory for your role. Audit and administrative API requests will be rejected without verified MFA claims.",
    },
    alerts: {
      heading: "SOC Alert Triage Workbench",
      subtitle: "Tenant-isolated security alert investigation and WORM-audited analyst triage",
      searchPlaceholder: "Search alert title, rule ID, or MITRE technique...",
      filterAll: "All",
      severityFilterLabel: "Severity",
      countLabel: "Alerts",
      columns: {
        severity: "Severity",
        alertTitle: "Alert Title",
        ruleId: "Detection Rule",
        mitre: "MITRE ATT&CK",
        status: "Status",
        detectedAt: "Detected (UTC)",
      },
      emptyTitle: "No alerts match active filters",
      emptyBody:
        "Adjust or reset your status, severity, or search filters to view alerts in this tenant scope.",
      noAlertsIngestedTitle: "No alerts ingested",
      noAlertsIngestedBody:
        "No live security alerts have been ingested for this tenant yet. Enroll endpoints and stream real on-premises telemetry to populate this queue.",
      resetFiltersButton: "Reset Filters",
      errorTitle: "Failed to load alerts",
      selectPrompt: "Select an alert from the queue to inspect bilingual context and submit triage updates.",
      detailHeading: "Alert Inspection & Triage",
      bilingualTitleLabel: "Bengali Title",
      alertIdLabel: "Alert UUID",
      ruleVersionLabel: "Rule & Version",
      sourceEventsLabel: "Correlated Source Events",
      aiAdvisoryNotice:
        "Human-in-the-loop invariant: detections and AI summaries are strictly advisory; autonomous destructive actions are prohibited.",
      triageHeading: "Update Triage Status",
      newStatusLabel: "Target Status",
      noteLabel: "Analyst Triage Note",
      notePlaceholder: "Document host verification, containment ticket, or investigation findings...",
      submitTriage: "Save Triage & Append WORM Audit",
      submittingTriage: "Recording triage...",
      triageReadOnlyNotice:
        "Your RBAC role has read-only alert visibility. Submitting triage changes requires soc_analyst or soc_lead privileges.",
      triageSuccessPrefix: "Triage recorded and committed to WORM audit ledger",
      auditHashLabel: "Audit Hash",
      ai: {
        heading: "Sovereign Local AI Forensic Brief",
        generateButton: "Generate Local Forensic Brief",
        generatingButton: "Running local sovereign inference...",
        readOnlyNotice:
          "Generating AI forensic briefs requires soc_analyst or soc_lead privileges (ai:analyze).",
        modeLabels: {
          local_llm: "Local LLM",
          deterministic_only: "Deterministic Playbook",
          deterministic_fallback: "Deterministic Fallback",
        },
        fallbackNoticePrefix: "Safe fallback engaged",
        injectionWarningTitle: "Prompt-injection directives detected and neutralized in telemetry",
        summaryLabel: "Advisory Forensic Summary",
        actionsLabel: "Recommended Human-Approved Actions",
        citationsLabel: "Verified Evidence Citations",
        auditCommittedLabel: "AI Analysis WORM Audit Hash",
      },
      shifts: {
        toggleShow: "Shift Handovers (WORM)",
        toggleHide: "Hide Shift Handovers",
        heading: "SOC Shift Handover Log (CR-UIUX-06 · WORM)",
        subtitle: "Immutable SHA-256 hash-chained operational briefings across shift rotations",
        shiftCodeLabel: "Shift Code",
        incomingAnalystLabel: "Incoming Analyst",
        criticalCountLabel: "Open Critical",
        highCountLabel: "Open High",
        notesLabel: "Handover Notes",
        notesPlaceholder: "Document active incidents, containment tickets, and pending actions...",
        submitButton: "Record & Hash-Chain Handover",
        submittingButton: "Recording handover...",
        emptyText: "No SOC shift handovers have been recorded for this tenant yet.",
        wormChainNotice: "Every shift handover is SHA-256 WORM hash-chained and cannot be altered or deleted.",
        recordedSuccess: "Shift handover committed to Track A WORM ledger",
        readOnlyNotice: "Recording shift handovers requires soc_analyst or soc_lead privileges.",
      },
    },
    rules: {
      heading: "Sovereign Sigma Detection Rules",
      subtitle: "Active bilingual rule pack loaded in the Control Plane deterministic detection engine",
      searchPlaceholder: "Search rule ID, title, or event type...",
      activeLabel: "Enabled",
      disabledLabel: "Disabled",
      columns: {
        ruleId: "Rule ID",
        title: "Title (EN / BN)",
        eventType: "Event Type",
        severity: "Severity",
        mitre: "MITRE Techniques",
        state: "State",
        actions: "Validate",
      },
      emptyTitle: "No matching detection rules",
      emptyBody: "Adjust your search filter to inspect active rules in the detection engine.",
      validator: {
        openButton: "Test Fixtures",
        closeButton: "Close Tester",
        heading: "Sigma Rule Fixture Validation (Dry-Run)",
        subtitle: "Deterministically test positive match and negative non-match OCSF event fixtures against the backend rule engine.",
        positiveLabel: "Positive Event Fixture (Expected Match)",
        negativeLabel: "Negative Event Fixture (Optional Non-Match)",
        submitButton: "Run Fixture Validation",
        submittingButton: "Validating fixtures...",
        passedTitle: "All Rule Fixtures Passed",
        failedTitle: "Rule Fixture Validation Failed",
        positiveResultLabel: "Positive Fixture",
        negativeResultLabel: "Negative Fixture",
        invalidJsonError: "Positive and negative fixtures must be valid JSON objects.",
      },
    },
    audit: {
      heading: "WORM Audit Ledger & Chain Verification",
      subtitle: "Cryptographic SHA-256 hash-chain verification for append-only tenant audit records",
      verifyButton: "Re-Verify Chain Integrity",
      verifyingButton: "Verifying hash chain...",
      chainValidTitle: "Cryptographic Hash Chain Verified",
      chainValidBody:
        "Every SHA-256 link from GENESIS to the latest audit entry matched with zero detected mutations.",
      chainEmptyTitle: "No WORM Audit Entries Recorded Yet",
      chainEmptyBody:
        "This tenant ledger currently contains 0 audit entries. Cryptographic SHA-256 chain verification activates once live tenant events or operator actions are recorded.",
      chainInvalidTitle: "Audit Chain Integrity Failure Detected",
      chainInvalidBody:
        "One or more audit log entries failed SHA-256 linkage verification. Escalate for immediate forensic review.",
      checkedEntriesLabel: "Verified Entries",
      tenantScopeLabel: "Tenant Scope",
      wormPolicyNotice:
        "WORM enforcement active: audit records are strictly append-only and cannot be updated or deleted.",
      forbiddenTitle: "Audit Ledger Access Restricted",
      forbiddenBody:
        "Reading WORM audit logs requires soc_lead, auditor_readonly, tenant_admin, or platform_superadmin with verified MFA.",
      emptyTitle: "No audit records yet",
      emptyBody: "No alerts or triage actions have been recorded for this tenant scope.",
      columns: {
        seq: "Seq",
        timestamp: "Timestamp (UTC)",
        actor: "Actor & Role",
        action: "Action",
        resource: "Resource & Request ID",
        hashLink: "SHA-256 Chain Link",
      },
      merkle: {
        heading: "RFC 6962 Merkle Inclusion Proof Verifier",
        subtitle:
          "Cryptographically verify individual alert inclusion against a tenant-anchored WORM batch Merkle root.",
        toggleShow: "Open Merkle Verifier",
        toggleHide: "Hide Merkle Verifier",
        rootLabel: "Merkle Root (64-hex SHA-256)",
        rootPlaceholder: "64-character lowercase hex merkle_root",
        leafLabel: "Leaf Record (JSON Object)",
        proofLabel: "Inclusion Proof Steps (JSON Array)",
        submitButton: "Verify Merkle Proof",
        submittingButton: "Verifying proof...",
        useAnchorButton: "Load Root",
        invalidLeafJson: "Leaf record must be a valid non-array JSON object.",
        invalidProofJson: "Proof must be a valid JSON array of {position, hash} steps (max 64).",
        verifiedTitle: "Merkle Inclusion & Tenant WORM Anchor Verified",
        unverifiedTitle: "Merkle Proof or WORM Anchor Verification Failed",
        proofValidLabel: "Cryptographic Proof",
        anchoredLabel: "Tenant WORM Anchor",
        anchorAuditIdLabel: "Anchor Audit ID",
        yesLabel: "Valid",
        noLabel: "Invalid / Missing",
      },
      custody: {
        toggleShow: "Verify Custody Hash",
        toggleHide: "Hide Custody Verifier",
        heading: "Forensic Custody SHA-256 Digest Verifier",
        subtitle: "Perform constant-time SHA-256 integrity verification and compute deterministic custody link hashes.",
        evidenceIdLabel: "Evidence Identifier",
        payloadLabel: "Evidence Payload (UTF-8)",
        expectedSha256Label: "Expected SHA-256 (64-hex)",
        prevCustodyHashLabel: "Previous Custody Hash (Optional, 64-hex)",
        submitButton: "Verify Custody Digest",
        submittingButton: "Verifying digest...",
        validTitle: "Forensic Evidence SHA-256 Digest Verified",
        invalidTitle: "Alert: SHA-256 Digest Mismatch Detected",
        computedShaLabel: "Computed SHA-256",
        linkHashLabel: "Custody Link Hash",
      },
    },
    session: {
      heading: "Operator Session & RBAC Policy",
      subtitle: "Active OIDC claims, ABAC tenant isolation scope, and browser memory policy",
      principalLabel: "Subject (sub)",
      roleLabel: "Authorized Role",
      tenantLabel: "Tenant UUID",
      mfaLabel: "MFA Verification",
      mfaVerified: "Verified (AAL2+)",
      mfaNotVerified: "Not Verified",
      expiresLabel: "Token Expiry (UTC)",
      capabilitiesHeading: "Role-Based Capability Matrix",
      storagePolicyHeading: "Encrypted HttpOnly BFF Session Policy",
      storagePolicyBody:
        "This Enterprise Security Console never stores OIDC tokens in localStorage, sessionStorage, or JavaScript-accessible cookies. Active OIDC tokens are sealed server-side inside an AES-256-GCM encrypted HttpOnly, SameSite=Lax, Secure BFF cookie and cleared immediately upon Sign Out or token expiry.",
    },
    pilots: {
      heading: "Authorized Pilot KPI & Gate G6 Readiness Report",
      subtitle: "Measured operational evidence for Bank Revenue Track & Government Reference Track pilots",
      bankTrackLabel: "Bank Revenue Track",
      govTrackLabel: "Government Reference Track",
      exportJsonButton: "Export JSON Evidence",
      gateHeading: "Gate G6 Pilot Acceptance Checks",
      gateReadyLabel: "All Operational Gates Passed",
      gateAttentionLabel: "Attention Required",
      alignmentHeading: "Regulatory Readiness Mapping",
      kpiLabels: {
        verifiedAssets: "Verified Endpoints / Assets",
        triageRate: "Triage Completion Rate",
        totalAlerts: "Total Detected Alerts",
        openCritical: "Open Critical Alerts",
        aiAnalyses: "AI Analyses",
        aiReviewed: "AI Reviewed",
        injectionsBlocked: "Prompt Injections Neutralized",
        wormEntries: "WORM Audit Entries",
        wormStatus: "WORM Audit Chain",
      },
      emptyTelemetryNotice:
        "0 enrolled endpoints · No alerts ingested · 0 WORM audit entries — connect live on-premises endpoint telemetry and register verified assets to begin Gate G6 evaluation.",
      noAlertsIngestedBadge: "No alerts ingested",
      forbiddenTitle: "Executive Pilot Report Access Restricted",
      forbiddenBody:
        "Exporting executive pilot reports requires soc_lead, auditor_readonly, tenant_admin, or platform_superadmin with verified MFA.",
      auditExportReceipt: "Report Export WORM Audit Hash",
    },
    compliance: {
      heading: "ISO/IEC 27001 Readiness, Regional Residency & Offline Licensing",
      subtitle: "Commercial SLA telemetry, Annex A operational control evidence, and cryptographic entitlement verification",
      regionLabels: {
        bd_primary: "Bangladesh Primary",
        south_asia: "South Asia",
        gcc: "GCC (Gulf)",
      },
      exportJsonButton: "Export ISO Evidence",
      summaryLabels: {
        readinessScore: "Control Readiness Score",
        triageSla: "Triage SLA Compliance",
        wormStatus: "WORM Audit Chain",
        licenseStatus: "License Entitlement",
      },
      controlsHeading: "ISO/IEC 27001:2022 Annex A Operational Controls",
      licenseHeading: "Offline / On-Premises License Entitlement Verification",
      licensePlaceholder: "GS1.<payload>.<hmac_signature>",
      verifyButton: "Verify Signed License",
      verifyingButton: "Verifying signature...",
      licenseValidTitle: "License Entitlement Verified",
      forbiddenTitle: "Compliance & Licensing Access Restricted",
      forbiddenBody:
        "ISO/IEC 27001 evidence and license verification require soc_lead, auditor_readonly, tenant_admin, or platform_superadmin with verified MFA.",
      auditReceiptLabel: "Compliance WORM Audit Hash",
    },
    severities: {
      critical: "Critical",
      high: "High",
      medium: "Medium",
      low: "Low",
      info: "Info",
    },
    statuses: {
      open: "Open",
      triaged: "Triaged",
      in_progress: "In Progress",
      resolved: "Resolved",
      false_positive: "False Positive",
    },
    roles: {
      platform_superadmin: "Platform Superadmin",
      tenant_admin: "Tenant Admin",
      soc_lead: "SOC Lead",
      soc_analyst: "SOC Analyst",
      auditor_readonly: "Auditor (Read-Only)",
      agent_ingestor: "Agent Ingestor",
    },
  },
};
