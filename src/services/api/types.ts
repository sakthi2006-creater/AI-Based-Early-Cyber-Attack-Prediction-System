export type DependencyState = "healthy" | "degraded" | "not_connected" | "unavailable";

export interface ComponentStatus {
  name: string;
  status: DependencyState;
  detail: string;
  scheduled_phase?: string | null;
}

export interface BackendHealthResponse {
  status: "ok";
  service: string;
  version: string;
  environment: "development" | "test" | "production";
  timestamp: string;
  note: string;
}

export interface BackendReadinessResponse {
  api_status: "ok";
  platform_ready: boolean;
  environment: "development" | "test" | "production";
  timestamp: string;
  components: ComponentStatus[];
}

export interface ApiContractsMetaResponse {
  api_version: string;
  app_version: string;
  environment: string;
  persistence_connected: boolean;
  auth_enabled: boolean;
  implemented_endpoints: string[];
  planned_integrations: Record<string, string>;
}

export interface ApiErrorEnvelope {
  error_code?: string;
  message?: string;
  request_id?: string | null;
}
