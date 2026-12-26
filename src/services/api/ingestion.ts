import { apiRequest } from "./client";
import { getApiBaseUrl } from "./config";
import { ApiClientError } from "./errors";
import type { ApiErrorEnvelope } from "./types";

export interface IngestionIssue {
  record_index: number;
  field: string;
  message: string;
}

export interface IngestionBatch {
  batch_id: string;
  filename: string;
  file_format: string;
  file_size_bytes: number;
  sha256_checksum: string;
  status: string;
  parser_version: string;
  total_records: number;
  accepted_records: number;
  rejected_records: number;
  skipped_records: number;
  warning_count: number;
  errors: IngestionIssue[];
  created_at: string;
  completed_at: string | null;
}

export interface PaginatedBatches {
  total: number;
  limit: number;
  offset: number;
  items: IngestionBatch[];
}

export interface PersistedNetworkFlow {
  flow_id: string;
  batch_id: string;
  source_record_id: string | null;
  source_ip: string;
  dest_ip: string;
  source_port: number | null;
  dest_port: number | null;
  protocol: string;
  timestamp: string;
  duration_sec: number | null;
  packets_in: number | null;
  packets_out: number | null;
  bytes_in: number | null;
  bytes_out: number | null;
  direction: string;
  source_format: string;
  provenance: string;
}

export interface PaginatedPersistedFlows {
  total: number;
  limit: number;
  offset: number;
  items: PersistedNetworkFlow[];
}

export interface IngestionSummary {
  total_batches: number;
  total_flows: number;
  total_events: number;
  formats_ingested: Record<string, number>;
}

export async function uploadIngestionFile(file: File, csrfToken: string | null): Promise<IngestionBatch> {
  const formData = new FormData();
  formData.append("file", file);
  const url = `${getApiBaseUrl()}/ingestion/upload`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
      },
      body: formData,
    });
  } catch {
    throw new ApiClientError("NETWORK_ERROR", "Backend ingestion endpoint is unavailable.");
  }

  const text = await response.text();
  let parsed: unknown = undefined;
  try {
    parsed = text ? JSON.parse(text) : undefined;
  } catch {
    throw new ApiClientError("INVALID_JSON", "Backend returned invalid JSON.", { status: response.status });
  }

  if (!response.ok) {
    const env = (parsed && typeof parsed === "object" ? parsed : {}) as ApiErrorEnvelope;
    throw new ApiClientError("HTTP_ERROR", env.message || `Upload failed (HTTP ${response.status}).`, {
      status: response.status,
      serverErrorCode: env.error_code,
      requestId: env.request_id ?? undefined,
    });
  }

  return parsed as IngestionBatch;
}

export function fetchIngestionSummary() {
  return apiRequest<IngestionSummary>("/ingestion/summary");
}

export function fetchIngestionBatches(limit = 20, offset = 0) {
  return apiRequest<PaginatedBatches>(`/ingestion/batches?limit=${limit}&offset=${offset}`);
}

export function fetchPersistedFlows(params: { batchId?: string; protocol?: string; ip?: string; limit?: number; offset?: number } = {}) {
  const q = new URLSearchParams();
  if (params.batchId) q.set("batch_id", params.batchId);
  if (params.protocol) q.set("protocol", params.protocol);
  if (params.ip) q.set("ip", params.ip);
  if (params.limit) q.set("limit", String(params.limit));
  if (params.offset) q.set("offset", String(params.offset));
  const qs = q.toString();
  return apiRequest<PaginatedPersistedFlows>(`/ingestion/flows${qs ? `?${qs}` : ""}`);
}
