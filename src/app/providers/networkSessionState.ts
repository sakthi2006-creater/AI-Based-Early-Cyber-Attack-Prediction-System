import * as React from "react";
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

export interface NetworkSessionContextValue {
  /** Demo flows + imported CSV flows + manual flows in current browser session */
  flows: NetworkFlowEvent[];
  importedSummary: CsvImportSummary | null;
  importCsvRecords: (records: NetworkFlowEvent[], summary: CsvImportSummary) => void;
  clearImportedCsv: () => void;
  addManualFlow: (flow: NetworkFlowEvent) => DetectionRecord;
  detections: DetectionRecord[];
  updateDetectionReview: (detectionId: string, status: DetectionReviewStatus, analystNotes?: string) => void;

  /** Session-only Evidence Center collection (NOT persistent or immutable). */
  evidenceItems: EvidenceItem[];
  addEvidence: (item: Omit<EvidenceItem, "evidenceId" | "collectedAt">) => void;
  updateEvidenceNote: (evidenceId: string, note: string) => void;
  removeEvidence: (evidenceId: string) => void;

  /** Phase 7 RESPOND session-only state (NOT persistent; NO network actions executed). */
  incidents: IncidentCase[];
  createIncidentFromDetection: (detection: DetectionRecord) => { incident: IncidentCase; created: boolean };
  createManualIncident: (input: { title: string; description: string; severity: NetworkSeverity; relatedIP?: string }) => IncidentCase;
  updateIncidentDetails: (incidentId: string, title: string, description: string) => void;
  updateIncidentStatus: (incidentId: string, status: IncidentStatus) => void;
  linkEvidenceToIncident: (incidentId: string, evidenceId: string) => void;

  playbookSessions: PlaybookSession[];
  startPlaybookForIncident: (playbookId: string, incidentId: string) => PlaybookSession;
  togglePlaybookStep: (sessionId: string, stepId: string, totalSteps: number) => void;
  updatePlaybookNote: (sessionId: string, notes: string) => void;

  approvalRequests: ActionApprovalRequest[];
  createApprovalRequest: (input: {
    incidentId: string;
    category: ActionCategory;
    description: string;
    reason: string;
    evidenceSummary: string;
  }) => ActionApprovalRequest;
  reviewApprovalRequest: (requestId: string, status: Exclude<ActionApprovalStatus, "Pending Review">, reviewerNotes: string) => void;

  alertTriage: Record<string, AlertTriageStatus>;
  updateAlertTriage: (detectionId: string, status: AlertTriageStatus) => void;
}

export const NetworkSessionContext = React.createContext<NetworkSessionContextValue | null>(null);

export function useNetworkSession() {
  const ctx = React.useContext(NetworkSessionContext);
  if (!ctx) {
    throw new Error("useNetworkSession must be used within NetworkSessionProvider");
  }
  return ctx;
}
