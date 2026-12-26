import { DEFAULT_API_TIMEOUT_MS, getApiBaseUrl } from "./config";
import { ApiClientError } from "./errors";
import type { ApiErrorEnvelope } from "./types";

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  signal?: AbortSignal;
  baseUrl?: string;
  credentials?: RequestCredentials;
  csrfToken?: string | null;
}

let activeCsrfToken: string | null = null;

export function setDefaultCsrfToken(token: string | null): void {
  activeCsrfToken = token;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const baseUrl = (options.baseUrl ?? getApiBaseUrl()).replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;
  const timeoutMs = options.timeoutMs ?? DEFAULT_API_TIMEOUT_MS;

  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      options.signal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const method = options.method ?? "GET";
  const csrf = options.csrfToken !== undefined ? options.csrfToken : method !== "GET" ? activeCsrfToken : null;

  try {
    const response = await fetch(url, {
      method,
      credentials: options.credentials ?? "include",
      headers: {
        Accept: "application/json",
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(csrf ? { "X-CSRF-Token": csrf } : {}),
        ...options.headers,
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const rawText = await response.text();
    let parsed: unknown = undefined;

    if (rawText.length > 0) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new ApiClientError("INVALID_JSON", "Backend returned an invalid JSON response.", {
          status: response.status,
        });
      }
    }

    if (!response.ok) {
      const envelope = (parsed && typeof parsed === "object" ? parsed : {}) as ApiErrorEnvelope;
      throw new ApiClientError(
        "HTTP_ERROR",
        envelope.message || `Backend request failed with HTTP ${response.status}.`,
        {
          status: response.status,
          serverErrorCode: envelope.error_code,
          requestId: envelope.request_id ?? undefined,
        },
      );
    }

    return parsed as T;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (timedOut) {
      throw new ApiClientError("TIMEOUT", `Backend request timed out after ${timeoutMs}ms.`);
    }
    throw new ApiClientError(
      "NETWORK_ERROR",
      "Backend API is currently unavailable. Frontend remains in local session/demo mode.",
    );
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onExternalAbort);
  }
}
