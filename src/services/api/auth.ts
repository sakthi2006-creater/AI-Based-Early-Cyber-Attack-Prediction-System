import { apiRequest } from "./client";

export type RoleName = "super_admin" | "security_admin" | "security_analyst" | "read_only_analyst";

export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  role: RoleName;
  permissions: string[];
  is_active: boolean;
  created_at: string;
}

export interface AuthSessionPayload {
  user: UserProfile;
  csrf_token: string;
  expires_at: string;
}

export interface ServerAuditEntry {
  id: string;
  timestamp: string;
  actor_id: string | null;
  actor_email: string | null;
  action_type: string;
  entity_type: string;
  entity_id: string | null;
  outcome: string;
  request_id: string | null;
  metadata: Record<string, unknown>;
}

export interface PaginatedAuditPayload {
  total: number;
  limit: number;
  offset: number;
  items: ServerAuditEntry[];
}

export function loginWithPassword(email: string, password: string) {
  return apiRequest<AuthSessionPayload>("/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export function logoutSession(csrfToken: string | null) {
  return apiRequest<{ status: string }>("/auth/logout", {
    method: "POST",
    csrfToken,
  });
}

export function fetchCurrentUser(signal?: AbortSignal) {
  return apiRequest<AuthSessionPayload>("/auth/me", { signal, timeoutMs: 3000 });
}

export function fetchServerAuditLogs(params: { limit?: number; offset?: number; actionType?: string } = {}) {
  const query = new URLSearchParams();
  if (params.limit) query.set("limit", String(params.limit));
  if (params.offset) query.set("offset", String(params.offset));
  if (params.actionType) query.set("action_type", params.actionType);
  const qs = query.toString();
  return apiRequest<PaginatedAuditPayload>(`/audit${qs ? `?${qs}` : ""}`);
}
