import type { NetworkSeverity } from "@/types/network";

export type IncidentStatus = "Open" | "Investigating" | "Contained" | "Resolved" | "Closed";

export interface IncidentActivityEntry {
  id: string;
  timestamp: string;
  action: string;
  detail: string;
}

export interface IncidentCase {
  incidentId: string;
  title: string;
  description: string;
  severity: NetworkSeverity;
  status: IncidentStatus;
  createdAt: string;
  updatedAt: string;
  sourceOrigin: "demo_fixture" | "detection_linked" | "manual_session";
  relatedIPs: string[];
  detectionIds: string[];
  evidenceIds: string[];
  activity: IncidentActivityEntry[];
}

export interface PlaybookChecklistItem {
  id: string;
  step: string;
}

export interface ResponsePlaybook {
  playbookId: string;
  name: string;
  category: string;
  severity: Exclude<NetworkSeverity, "normal">;
  purpose: string;
  triggerConditions: string[];
  validationSteps: string[];
  checklist: PlaybookChecklistItem[];
  evidenceToCollect: string[];
  recommendedActions: string[];
  approvalRequirements: string;
  escalationGuidance: string;
  completionCriteria: string;
}

export interface PlaybookSession {
  sessionId: string;
  playbookId: string;
  incidentId: string;
  startedAt: string;
  completedStepIds: string[];
  notes: string;
  status: "Active" | "Completed";
}

export type ActionCategory =
  | "IP Blocking Review"
  | "Endpoint Isolation Review"
  | "Account Access Restriction Review"
  | "Escalate to Security Admin"
  | "Additional Investigation"
  | "Manual Network Policy Review";

export type ActionApprovalStatus = "Pending Review" | "Approved" | "Rejected" | "Cancelled";

export interface ActionApprovalRequest {
  requestId: string;
  incidentId: string;
  category: ActionCategory;
  description: string;
  reason: string;
  evidenceSummary: string;
  requestedBy: string;
  createdAt: string;
  status: ActionApprovalStatus;
  reviewerNotes: string;
  reviewedAt?: string;
  reviewedByLabel?: string;
}

export type AlertTriageStatus = "New" | "Acknowledged" | "Investigating" | "Resolved";
