import { apiRequest, type ApiRequestOptions } from "./client";
import type { ApiContractsMetaResponse, BackendHealthResponse, BackendReadinessResponse } from "./types";

export function fetchBackendHealth(options?: Pick<ApiRequestOptions, "signal" | "timeoutMs" | "baseUrl">) {
  return apiRequest<BackendHealthResponse>("/health", options);
}

export function fetchBackendReadiness(options?: Pick<ApiRequestOptions, "signal" | "timeoutMs" | "baseUrl">) {
  return apiRequest<BackendReadinessResponse>("/health/ready", options);
}

export function fetchApiContractsMeta(options?: Pick<ApiRequestOptions, "signal" | "timeoutMs" | "baseUrl">) {
  return apiRequest<ApiContractsMetaResponse>("/meta/contracts", options);
}
