import { apiRequest } from "./client";

export type AlertSourceKind = "rule_based_baseline" | "ml_isolation_forest" | "suricata_eve";
export type SecurityAlertStatus =
  | "New"
  | "Acknowledged"
  | "In Progress"
  | "Resolved"
  | "False Positive"
  | "Promoted";
export type SeverityLevel = "normal" | "low" | "medium" | "high" | "critical";
export type PersistedIncidentStatus = "Open" | "Investigating" | "Contained" | "Resolved" | "Closed";
export type PersistedApprovalStatus = "Pending Review" | "Approved" | "Rejected" | "Cancelled";
export type PersistedPlaybookStatus = "Active" | "Completed";

export interface PersistedSecurityAlert {
  alert_id: string;
  dedup_key: string;
  correlation_group_id: string;
  source_kind: AlertSourceKind;
  flow_id: string | null;
  event_id: string | null;
  prediction_id: string | null;
  rule_ids: string[];
  title: string;
  description: string;
  severity: SeverityLevel;
  status: SecurityAlertStatus;
  source_ip: string | null;
  dest_ip: string | null;
  dest_port: number | null;
  protocol: string | null;
  occurrence_count: number;
  first_seen_at: string;
  last_seen_at: string;
  incident_id: string | null;
  provenance: string;
  evidence: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface PaginatedAlertsResponse {
  total: number;
  limit: number;
  offset: number;
  items: PersistedSecurityAlert[];
}

export interface BatchEvaluationResponse {
  batch_id: string;
  flows_evaluated: number;
  events_evaluated: number;
  alerts_created: number;
  alerts_updated: number;
  duplicates_suppressed: number;
  skipped: number;
  ml_status: string;
}

export interface PersistedIncidentActivity {
  id: string;
  action: string;
  detail: string;
  actor_id: string | null;
  created_at: string;
}

export interface PersistedIncident {
  incident_id: string;
  title: string;
  description: string;
  severity: SeverityLevel;
  status: PersistedIncidentStatus;
  related_ips: string[];
  detection_ids: string[];
  created_at: string;
  updated_at: string;
  activities: PersistedIncidentActivity[];
}

export interface PersistedEvidenceItem {
  evidence_id: string;
  item_type: string;
  record_id: string;
  source_ip: string | null;
  dest_ip: string | null;
  provenance: string;
  note: string;
  incident_ref: string | null;
  created_at: string;
}

export interface PersistedApproval {
  request_id: string;
  incident_ref: string;
  category: string;
  description: string;
  reason: string;
  evidence_summary: string;
  status: PersistedApprovalStatus;
  requested_by: string | null;
  reviewer_notes: string;
  reviewed_at: string | null;
  created_at: string;
}

export interface PersistedPlaybookSession {
  session_id: string;
  playbook_id: string;
  incident_ref: string;
  completed_steps: string[];
  notes: string;
  status: PersistedPlaybookStatus;
  started_at: string;
  updated_at: string;
}

export interface IncidentDossierResponse {
  incident: PersistedIncident;
  alerts: PersistedSecurityAlert[];
  flows: Array<{
    flow_id: string;
    source_ip: string;
    dest_ip: string;
    source_port: number | null;
    dest_port: number | null;
    protocol: string;
    timestamp: string;
    provenance: string;
  }>;
  ml_predictions: Array<{
    prediction_id: string;
    flow_id: string;
    prediction_label: string;
    raw_score: number;
    threshold: number;
    feature_schema_version: string;
    provenance: string;
  }>;
  evidence: PersistedEvidenceItem[];
  approvals: PersistedApproval[];
  playbook_sessions: PersistedPlaybookSession[];
  audit_events: Array<{
    id: string;
    timestamp: string;
    actor_email: string | null;
    action_type: string;
    entity_type: string;
    entity_id: string | null;
    outcome: string;
  }>;
  audit_restricted: boolean;
  note: string;
}

// --- Alerts ---

export function fetchAlerts(params: {
  status?: string;
  severity?: string;
  source_kind?: string;
  ip?: string;
  correlation_group_id?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<PaginatedAlertsResponse> {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.severity) qs.set("severity", params.severity);
  if (params.source_kind) qs.set("source_kind", params.source_kind);
  if (params.ip) qs.set("ip", params.ip);
  if (params.correlation_group_id) qs.set("correlation_group_id", params.correlation_group_id);
  qs.set("limit", String(params.limit ?? 50));
  qs.set("offset", String(params.offset ?? 0));
  return apiRequest<PaginatedAlertsResponse>(`/alerts?${qs.toString()}`);
}

export function fetchAlertDetail(alertId: string): Promise<PersistedSecurityAlert> {
  return apiRequest<PersistedSecurityAlert>(`/alerts/${encodeURIComponent(alertId)}`);
}

export function updateAlertStatus(
  alertId: string,
  status: SecurityAlertStatus,
  note = "",
): Promise<PersistedSecurityAlert> {
  return apiRequest<PersistedSecurityAlert>(`/alerts/${encodeURIComponent(alertId)}`, {
    method: "PATCH",
    body: { status, note },
  });
}

export function promoteAlertToIncident(alertId: string): Promise<{
  alert: PersistedSecurityAlert;
  incident_id: string;
  created_new: boolean;
}> {
  return apiRequest(`/alerts/${encodeURIComponent(alertId)}/promote`, {
    method: "POST",
  });
}

export function evaluateIngestionBatch(batchId: string): Promise<BatchEvaluationResponse> {
  return apiRequest<BatchEvaluationResponse>(
    `/alerts/evaluate-batch/${encodeURIComponent(batchId)}`,
    { method: "POST" },
  );
}

// --- Incidents & Dossier ---

export function fetchIncidents(): Promise<PersistedIncident[]> {
  return apiRequest<PersistedIncident[]>("/incidents");
}

export function createIncident(payload: {
  incident_id: string;
  title: string;
  description: string;
  severity: SeverityLevel;
  status?: PersistedIncidentStatus;
  related_ips?: string[];
  detection_ids?: string[];
}): Promise<PersistedIncident> {
  return apiRequest<PersistedIncident>("/incidents", {
    method: "POST",
    body: payload,
  });
}

export function updateIncident(
  incidentId: string,
  payload: { title?: string; description?: string; status?: PersistedIncidentStatus },
): Promise<PersistedIncident> {
  return apiRequest<PersistedIncident>(`/incidents/${encodeURIComponent(incidentId)}`, {
    method: "PATCH",
    body: payload,
  });
}

export function fetchIncidentDossier(incidentId: string): Promise<IncidentDossierResponse> {
  return apiRequest<IncidentDossierResponse>(`/incidents/${encodeURIComponent(incidentId)}/dossier`);
}

// --- Evidence ---

export function fetchEvidence(): Promise<PersistedEvidenceItem[]> {
  return apiRequest<PersistedEvidenceItem[]>("/evidence");
}

export function createEvidence(payload: {
  evidence_id: string;
  item_type: "flow" | "detection";
  record_id: string;
  source_ip?: string | null;
  dest_ip?: string | null;
  provenance: string;
  note?: string;
  incident_ref?: string | null;
}): Promise<PersistedEvidenceItem> {
  return apiRequest<PersistedEvidenceItem>("/evidence", {
    method: "POST",
    body: payload,
  });
}

export function deleteEvidence(evidenceId: string): Promise<{ status: string; evidence_id: string }> {
  return apiRequest(`/evidence/${encodeURIComponent(evidenceId)}`, { method: "DELETE" });
}

// --- Action Approvals ---

export function fetchApprovals(): Promise<PersistedApproval[]> {
  return apiRequest<PersistedApproval[]>("/approvals");
}

export function createApproval(payload: {
  request_id: string;
  incident_ref: string;
  category: string;
  description: string;
  reason: string;
  evidence_summary?: string;
}): Promise<PersistedApproval> {
  return apiRequest<PersistedApproval>("/approvals", {
    method: "POST",
    body: payload,
  });
}

export function decideApproval(
  requestId: string,
  decision: "Approved" | "Rejected" | "Cancelled",
  reviewerNotes: string,
): Promise<PersistedApproval> {
  return apiRequest<PersistedApproval>(`/approvals/${encodeURIComponent(requestId)}/decision`, {
    method: "POST",
    body: { decision, reviewer_notes: reviewerNotes },
  });
}

// --- Playbook Sessions ---

export function fetchPlaybookSessions(): Promise<PersistedPlaybookSession[]> {
  return apiRequest<PersistedPlaybookSession[]>("/playbooks/sessions");
}

export function createPlaybookSession(payload: {
  session_id: string;
  playbook_id: string;
  incident_ref: string;
}): Promise<PersistedPlaybookSession> {
  return apiRequest<PersistedPlaybookSession>("/playbooks/sessions", {
    method: "POST",
    body: payload,
  });
}

export function updatePlaybookSession(
  sessionId: string,
  payload: { completed_steps?: string[]; notes?: string; status?: PersistedPlaybookStatus },
): Promise<PersistedPlaybookSession> {
  return apiRequest<PersistedPlaybookSession>(
    `/playbooks/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: "PATCH",
      body: payload,
    },
  );
}
