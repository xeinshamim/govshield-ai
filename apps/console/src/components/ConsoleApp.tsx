"use client";

import React, { useCallback, useState } from "react";
import { AlertsWorkbench } from "@/components/AlertsWorkbench";
import { AuditChainVerifier } from "@/components/AuditChainVerifier";
import { AuthGate } from "@/components/AuthGate";
import { ComplianceLicensingView } from "@/components/ComplianceLicensingView";
import { ConsoleShell } from "@/components/ConsoleShell";
import { PilotReportView } from "@/components/PilotReportView";
import { RulesInspector } from "@/components/RulesInspector";
import { SessionPanel } from "@/components/SessionPanel";
import {
  ConsoleSessionProvider,
  useConsoleSession,
  type ConsoleSection,
} from "@/context/ConsoleSessionContext";

function AuthenticatedWorkspace() {
  const { isAuthenticated } = useConsoleSession();
  const [activeSection, setActiveSection] = useState<ConsoleSection>("alerts");
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(() => {
    setRefreshSignal((prev) => prev + 1);
  }, []);

  if (!isAuthenticated) {
    return <AuthGate />;
  }

  return (
    <ConsoleShell
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      onRefresh={handleRefresh}
      refreshing={refreshing}
    >
      {activeSection === "alerts" && (
        <AlertsWorkbench
          refreshSignal={refreshSignal}
          onRefreshingChange={setRefreshing}
        />
      )}
      {activeSection === "rules" && (
        <RulesInspector
          refreshSignal={refreshSignal}
          onRefreshingChange={setRefreshing}
        />
      )}
      {activeSection === "audit" && (
        <AuditChainVerifier
          refreshSignal={refreshSignal}
          onRefreshingChange={setRefreshing}
        />
      )}
      {activeSection === "pilots" && (
        <PilotReportView
          refreshSignal={refreshSignal}
          onRefreshingChange={setRefreshing}
        />
      )}
      {activeSection === "compliance" && (
        <ComplianceLicensingView
          refreshSignal={refreshSignal}
          onRefreshingChange={setRefreshing}
        />
      )}
      {activeSection === "session" && <SessionPanel />}
    </ConsoleShell>
  );
}

export function ConsoleApp() {
  return (
    <ConsoleSessionProvider>
      <AuthenticatedWorkspace />
    </ConsoleSessionProvider>
  );
}
