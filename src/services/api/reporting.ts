import { apiRequest } from "./client";
import { getApiBaseUrl } from "./config";
import { ApiClientError } from "./errors";

export type ReportCategoryId =
  | "security-overview"
  | "detection-activity"
  | "incident-summary"
  | "alert-triage"
  | "network-traffic"
  | "investigation-evidence"
  | "response-workflow";

export type Granularity = "hour" | "day" | "week" | "month";

export interface ReportCategoryMeta {
  id: ReportCategoryId;
  label: string;
  description: string;
}

export interface ReportRequest {
  category: ReportCategoryId;
  start_date?: string | null;
  end_date?: string | null;
  timezone: string;
  severity?: string | null;
  source_kind?: string | null;
  incident_status?: string | null;
  alert_status?: string | null;
  protocol?: string | null;
  batch_id?: string | null;
  limit?: number;
  offset?: number;
}

export interface ReportPreviewResponse {
  report_id: string;
  category: ReportCategoryId;
  title: string;
  generated_at: string;
  reporting_timezone: string;
  date_range_label: string;
  filters_applied: Record<string, string>;
  provenance: string;
  sections: Array<{ heading: string; metrics: Array<{ label: string; value: string }> }>;
  columns: string[];
  rows: Array<Record<string, unknown>>;
  total_rows: number;
  limit: number;
  offset: number;
  limitations: string[];
  unavailable_metrics: string[];
}

export interface AnalyticsOverviewResponse {
  provenance: string;
  reporting_timezone: string;
  date_range: { start_date: string | null; end_date: string | null };
  counts: {
    unique_alerts: number;
    alert_occurrences: number;
    correlation_groups: number;
    incidents: number;
    network_flows: number;
    bytes_in: number;
    bytes_out: number;
    evidence_items: number;
    approval_requests: number;
    playbook_sessions: number;
    ml_predictions: number;
    ml_anomalous_predictions: number;
  };
  unavailable_metrics: string[];
}

export interface AnalyticsTrendsResponse {
  provenance: string;
  reporting_timezone: string;
  granularity: Granularity;
  series: Array<{ bucket: string; alerts: number; flows: number; incidents: number; audit_events: number }>;
}

export interface AnalyticsDistributionsResponse {
  provenance: string;
  reporting_timezone: string;
  alerts_by_severity: Array<{ key: string; count: number }>;
  alerts_by_source_kind: Array<{ key: string; count: number }>;
  alerts_by_status: Array<{ key: string; count: number }>;
  incidents_by_status: Array<{ key: string; count: number }>;
  incidents_by_severity: Array<{ key: string; count: number }>;
  approvals_by_status: Array<{ key: string; count: number }>;
}

export interface AnalyticsNetworkResponse {
  provenance: string;
  reporting_timezone: string;
  total_flows: number;
  total_bytes_in: number;
  total_bytes_out: number;
  protocols: Array<{ protocol: string; flows: number; bytes_in: number; bytes_out: number }>;
}

export function fetchReportCategories(): Promise<ReportCategoryMeta[]> {
  return apiRequest<ReportCategoryMeta[]>("/reports");
}

export function previewReport(payload: ReportRequest): Promise<ReportPreviewResponse> {
  return apiRequest<ReportPreviewResponse>("/reports/preview", {
    method: "POST",
    body: payload,
  });
}

export async function exportReportFile(
  format: "csv" | "pdf",
  payload: ReportRequest,
  csrfToken: string | null,
): Promise<{ blob: Blob; filename: string }> {
  const url = `${getApiBaseUrl().replace(/\/+$/, "")}/reports/export/${format}`;
  const response = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    let message = `Export failed with HTTP ${response.status}.`;
    try {
      const json = (await response.json()) as { message?: string };
      if (json.message) message = json.message;
    } catch {
      // Keep default message
    }
    throw new ApiClientError("HTTP_ERROR", message, { status: response.status });
  }
  const cd = response.headers.get("Content-Disposition") ?? "";
  const match = /filename="([^"]+)"/.exec(cd);
  const filename = match?.[1] ?? `cybershield-${payload.category}.${format}`;
  return { blob: await response.blob(), filename };
}

function buildQs(params: Record<string, string | undefined | null>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) qs.set(k, v);
  }
  return qs.toString();
}

export function fetchAnalyticsOverview(params: {
  timezone: string;
  start_date?: string;
  end_date?: string;
  severity?: string;
  source_kind?: string;
  protocol?: string;
}): Promise<AnalyticsOverviewResponse> {
  return apiRequest<AnalyticsOverviewResponse>(`/analytics/overview?${buildQs(params)}`);
}

export function fetchAnalyticsTrends(params: {
  timezone: string;
  granularity: Granularity;
  start_date?: string;
  end_date?: string;
}): Promise<AnalyticsTrendsResponse> {
  return apiRequest<AnalyticsTrendsResponse>(`/analytics/trends?${buildQs(params)}`);
}

export function fetchAnalyticsDistributions(params: {
  timezone: string;
  start_date?: string;
  end_date?: string;
  severity?: string;
  source_kind?: string;
}): Promise<AnalyticsDistributionsResponse> {
  return apiRequest<AnalyticsDistributionsResponse>(`/analytics/distributions?${buildQs(params)}`);
}

export function fetchAnalyticsNetwork(params: {
  timezone: string;
  start_date?: string;
  end_date?: string;
  protocol?: string;
}): Promise<AnalyticsNetworkResponse> {
  return apiRequest<AnalyticsNetworkResponse>(`/analytics/network?${buildQs(params)}`);
}
