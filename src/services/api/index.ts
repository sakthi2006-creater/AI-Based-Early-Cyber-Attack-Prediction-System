export { apiRequest, type ApiRequestOptions } from "./client";
export { DEFAULT_API_BASE_URL, DEFAULT_API_TIMEOUT_MS, getApiBaseUrl } from "./config";
export { ApiClientError, type ApiErrorCode } from "./errors";
export { fetchApiContractsMeta, fetchBackendHealth, fetchBackendReadiness } from "./health";
export * as operationsApi from "./operations";
export type {
  ApiContractsMetaResponse,
  ApiErrorEnvelope,
  BackendHealthResponse,
  BackendReadinessResponse,
  ComponentStatus,
  DependencyState,
} from "./types";
