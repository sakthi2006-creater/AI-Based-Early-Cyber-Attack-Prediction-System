import * as React from "react";
import { getDemoNetworkEvents } from "@/services/network";
import { screenNetworkBatch, screenNetworkFlow } from "@/services/detection";
import { getInitialDemoApprovals, getInitialDemoIncidents } from "@/services/respond/demoRespondData";
import type { DetectionRecord, DetectionReviewStatus } from "@/types/detection";
import type { CsvImportSummary, NetworkFlowEvent, NetworkSeverity } from "@/types/network";
import type { EvidenceItem } from "@/types/trace";
import type {
  ActionApprovalRequest,
  ActionApprovalStatus,
  ActionCategory,
  AlertTriageStatus,
  IncidentCase,
  IncidentStatus,
  PlaybookSession,
} from "@/types/respond";
import { NetworkSessionContext, type NetworkSessionContextValue } from "./networkSessionState";

interface ReviewOverride {
  status: DetectionReviewStatus;
  analystNotes: string;
}

function nowUtcLabel(): string {
  return new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export function NetworkSessionProvider({ children }: { children: React.ReactNode }) {
  const demoFlows = React.useMemo(() => getDemoNetworkEvents(), []);
  const [importedSummary, setImportedSummary] = React.useState<CsvImportSummary | null>(null);
  const [importedFlows, setImportedFlows] = React.useState<NetworkFlowEvent[]>([]);
  const [manualFlows, setManualFlows] = React.useState<NetworkFlowEvent[]>([]);
  const [reviewOverrides, setReviewOverrides] = React.useState<Record<string, ReviewOverride>>({});
  const [evidenceItems, setEvidenceItems] = React.useState<EvidenceItem[]>([]);

  // Phase 7 RESPOND session-only state
  const [incidents, setIncidents] = React.useState<IncidentCase[]>(() => getInitialDemoIncidents());
  const [playbookSessions, setPlaybookSessions] = React.useState<PlaybookSession[]>([]);
  const [approvalRequests, setApprovalRequests] = React.useState<ActionApprovalRequest[]>(() => getInitialDemoApprovals());
  const [alertTriage, setAlertTriage] = React.useState<Record<string, AlertTriageStatus>>({});

  const flows = React.useMemo(() => {
    const seen = new Set<string>();
    const combined: NetworkFlowEvent[] = [];
    for (const f of [...manualFlows, ...importedFlows, ...demoFlows]) {
      const key = `${f.dataSource}:${f.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(f);
      }
    }
    return combined;
  }, [manualFlows, importedFlows, demoFlows]);

  const detections = React.useMemo(() => {
    const screened = screenNetworkBatch(flows);
    return screened.map((d) => {
      const override = reviewOverrides[d.detectionId];
      if (!override) return d;
      return { ...d, reviewStatus: override.status, analystNotes: override.analystNotes };
    });
  }, [flows, reviewOverrides]);

  const importCsvRecords = React.useCallback((records: NetworkFlowEvent[], summary: CsvImportSummary) => {
    setImportedFlows(records);
    setImportedSummary(summary);
  }, []);

  const clearImportedCsv = React.useCallback(() => {
    setImportedFlows([]);
    setImportedSummary(null);
  }, []);

  const addManualFlow = React.useCallback((flow: NetworkFlowEvent): DetectionRecord => {
    setManualFlows((prev) => [flow, ...prev]);
    return screenNetworkFlow(flow);
  }, []);

  const updateDetectionReview = React.useCallback(
    (detectionId: string, status: DetectionReviewStatus, analystNotes?: string) => {
      setReviewOverrides((prev) => ({
        ...prev,
        [detectionId]: {
          status,
          analystNotes: analystNotes ?? prev[detectionId]?.analystNotes ?? "",
        },
      }));
    },
    [],
  );

  const addEvidence = React.useCallback((item: Omit<EvidenceItem, "evidenceId" | "collectedAt">) => {
    setEvidenceItems((prev) => {
      if (prev.some((e) => e.itemType === item.itemType && e.recordId === item.recordId)) {
        return prev;
      }
      const next: EvidenceItem = {
        ...item,
        evidenceId: `evd-${item.itemType}-${item.recordId}`,
        collectedAt: nowUtcLabel(),
      };
      return [next, ...prev];
    });
  }, []);

  const updateEvidenceNote = React.useCallback((evidenceId: string, note: string) => {
    setEvidenceItems((prev) => prev.map((e) => (e.evidenceId === evidenceId ? { ...e, note } : e)));
  }, []);

  const removeEvidence = React.useCallback((evidenceId: string) => {
    setEvidenceItems((prev) => prev.filter((e) => e.evidenceId !== evidenceId));
  }, []);

  const createIncidentFromDetection = React.useCallback(
    (detection: DetectionRecord) => {
      const existing = incidents.find((i) => i.detectionIds.includes(detection.detectionId));
      if (existing) {
        return { incident: existing, created: false };
      }
      const ts = nowUtcLabel();
      const nextNum = incidents.length + 1;
      const incident: IncidentCase = {
        incidentId: `INC-2026-${String(nextNum).padStart(3, "0")}`,
        title: `${detection.riskLabel}: ${detection.sourceIP} → ${detection.destIP}`,
        description: detection.explanation,
        severity: detection.severity,
        status: "Open",
        createdAt: ts,
        updatedAt: ts,
        sourceOrigin: "detection_linked",
        relatedIPs: Array.from(new Set([detection.sourceIP, detection.destIP])),
        detectionIds: [detection.detectionId],
        evidenceIds: [],
        activity: [
          {
            id: `act-${Date.now()}`,
            timestamp: ts,
            action: "Created from detection",
            detail: `Linked detection ${detection.detectionId} (${detection.detectionMethod}).`,
          },
        ],
      };
      setIncidents((prev) => [incident, ...prev]);
      return { incident, created: true };
    },
    [incidents],
  );

  const createManualIncident = React.useCallback(
    (input: { title: string; description: string; severity: NetworkSeverity; relatedIP?: string }) => {
      const ts = nowUtcLabel();
      const incident: IncidentCase = {
        incidentId: `INC-2026-${String(incidents.length + 1).padStart(3, "0")}`,
        title: input.title.trim(),
        description: input.description.trim(),
        severity: input.severity,
        status: "Open",
        createdAt: ts,
        updatedAt: ts,
        sourceOrigin: "manual_session",
        relatedIPs: input.relatedIP ? [input.relatedIP.trim()] : [],
        detectionIds: [],
        evidenceIds: [],
        activity: [
          {
            id: `act-${Date.now()}`,
            timestamp: ts,
            action: "Manual incident created",
            detail: "Documented manually in current browser session.",
          },
        ],
      };
      setIncidents((prev) => [incident, ...prev]);
      return incident;
    },
    [incidents.length],
  );

  const updateIncidentDetails = React.useCallback((incidentId: string, title: string, description: string) => {
    const ts = nowUtcLabel();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.incidentId === incidentId
          ? {
              ...inc,
              title: title.trim(),
              description: description.trim(),
              updatedAt: ts,
              activity: [
                { id: `act-${Date.now()}`, timestamp: ts, action: "Details updated", detail: "Title/description edited in session." },
                ...inc.activity,
              ],
            }
          : inc,
      ),
    );
  }, []);

  const updateIncidentStatus = React.useCallback((incidentId: string, status: IncidentStatus) => {
    const ts = nowUtcLabel();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.incidentId === incidentId
          ? {
              ...inc,
              status,
              updatedAt: ts,
              activity: [
                { id: `act-${Date.now()}`, timestamp: ts, action: `Status → ${status}`, detail: "Updated in frontend session (not persisted)." },
                ...inc.activity,
              ],
            }
          : inc,
      ),
    );
  }, []);

  const linkEvidenceToIncident = React.useCallback((incidentId: string, evidenceId: string) => {
    const ts = nowUtcLabel();
    setIncidents((prev) =>
      prev.map((inc) => {
        if (inc.incidentId !== incidentId || inc.evidenceIds.includes(evidenceId)) return inc;
        return {
          ...inc,
          evidenceIds: [...inc.evidenceIds, evidenceId],
          updatedAt: ts,
          activity: [
            { id: `act-${Date.now()}`, timestamp: ts, action: "Evidence linked", detail: `Referenced ${evidenceId}.` },
            ...inc.activity,
          ],
        };
      }),
    );
  }, []);

  const startPlaybookForIncident = React.useCallback(
    (playbookId: string, incidentId: string) => {
      const existing = playbookSessions.find((s) => s.playbookId === playbookId && s.incidentId === incidentId);
      if (existing) return existing;
      const session: PlaybookSession = {
        sessionId: `pbs-${playbookId}-${incidentId}`,
        playbookId,
        incidentId,
        startedAt: nowUtcLabel(),
        completedStepIds: [],
        notes: "",
        status: "Active",
      };
      setPlaybookSessions((prev) => [session, ...prev]);
      return session;
    },
    [playbookSessions],
  );

  const togglePlaybookStep = React.useCallback((sessionId: string, stepId: string, totalSteps: number) => {
    setPlaybookSessions((prev) =>
      prev.map((s) => {
        if (s.sessionId !== sessionId) return s;
        const exists = s.completedStepIds.includes(stepId);
        const completedStepIds = exists
          ? s.completedStepIds.filter((id) => id !== stepId)
          : [...s.completedStepIds, stepId];
        return {
          ...s,
          completedStepIds,
          status: completedStepIds.length >= totalSteps ? "Completed" : "Active",
        };
      }),
    );
  }, []);

  const updatePlaybookNote = React.useCallback((sessionId: string, notes: string) => {
    setPlaybookSessions((prev) => prev.map((s) => (s.sessionId === sessionId ? { ...s, notes } : s)));
  }, []);

  const createApprovalRequest = React.useCallback(
    (input: { incidentId: string; category: ActionCategory; description: string; reason: string; evidenceSummary: string }) => {
      const req: ActionApprovalRequest = {
        requestId: `APR-2026-${String(approvalRequests.length + 1).padStart(3, "0")}`,
        incidentId: input.incidentId,
        category: input.category,
        description: input.description.trim(),
        reason: input.reason.trim(),
        evidenceSummary: input.evidenceSummary.trim(),
        requestedBy: "Demo Session Analyst (Unauthenticated)",
        createdAt: nowUtcLabel(),
        status: "Pending Review",
        reviewerNotes: "",
      };
      setApprovalRequests((prev) => [req, ...prev]);
      return req;
    },
    [approvalRequests.length],
  );

  const reviewApprovalRequest = React.useCallback(
    (requestId: string, status: Exclude<ActionApprovalStatus, "Pending Review">, reviewerNotes: string) => {
      const ts = nowUtcLabel();
      setApprovalRequests((prev) =>
        prev.map((r) =>
          r.requestId === requestId
            ? {
                ...r,
                status,
                reviewerNotes: reviewerNotes.trim(),
                reviewedAt: ts,
                reviewedByLabel: "Demo Session Reviewer (Unauthenticated)",
              }
            : r,
        ),
      );
    },
    [],
  );

  const updateAlertTriage = React.useCallback((detectionId: string, status: AlertTriageStatus) => {
    setAlertTriage((prev) => ({ ...prev, [detectionId]: status }));
  }, []);

  const value = React.useMemo<NetworkSessionContextValue>(
    () => ({
      flows,
      importedSummary,
      importCsvRecords,
      clearImportedCsv,
      addManualFlow,
      detections,
      updateDetectionReview,
      evidenceItems,
      addEvidence,
      updateEvidenceNote,
      removeEvidence,
      incidents,
      createIncidentFromDetection,
      createManualIncident,
      updateIncidentDetails,
      updateIncidentStatus,
      linkEvidenceToIncident,
      playbookSessions,
      startPlaybookForIncident,
      togglePlaybookStep,
      updatePlaybookNote,
      approvalRequests,
      createApprovalRequest,
      reviewApprovalRequest,
      alertTriage,
      updateAlertTriage,
    }),
    [
      flows,
      importedSummary,
      importCsvRecords,
      clearImportedCsv,
      addManualFlow,
      detections,
      updateDetectionReview,
      evidenceItems,
      addEvidence,
      updateEvidenceNote,
      removeEvidence,
      incidents,
      createIncidentFromDetection,
      createManualIncident,
      updateIncidentDetails,
      updateIncidentStatus,
      linkEvidenceToIncident,
      playbookSessions,
      startPlaybookForIncident,
      togglePlaybookStep,
      updatePlaybookNote,
      approvalRequests,
      createApprovalRequest,
      reviewApprovalRequest,
      alertTriage,
      updateAlertTriage,
    ],
  );

  return <NetworkSessionContext.Provider value={value}>{children}</NetworkSessionContext.Provider>;
}
