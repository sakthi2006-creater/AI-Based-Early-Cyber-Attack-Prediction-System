import { describe, it, expect, vi, afterEach } from "vitest";
import { apiRequest, ApiClientError, fetchBackendHealth } from "@/services/api";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Phase 9 — Frontend API Client", () => {
  it("parses a successful backend health response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            status: "ok",
            service: "CYBERSHIELD AI 2.0 API",
            version: "0.9.0",
            environment: "test",
            timestamp: "2026-12-21T16:50:00Z",
            note: "ok",
          }),
      }),
    );

    const health = await fetchBackendHealth({ baseUrl: "http://localhost:8000/api/v1" });
    expect(health.status).toBe("ok");
    expect(health.version).toBe("0.9.0");
  });

  it("throws NETWORK_ERROR when backend is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(fetchBackendHealth({ baseUrl: "http://localhost:8000/api/v1" })).rejects.toMatchObject({
      name: "ApiClientError",
      code: "NETWORK_ERROR",
    });
  });

  it("throws HTTP_ERROR with server error envelope details", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        text: async () =>
          JSON.stringify({
            error_code: "NOT_FOUND",
            message: "Not Found",
            request_id: "req-123",
          }),
      }),
    );

    try {
      await apiRequest("/missing", { baseUrl: "http://localhost:8000/api/v1" });
      expect.unreachable("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiClientError);
      const apiErr = err as ApiClientError;
      expect(apiErr.code).toBe("HTTP_ERROR");
      expect(apiErr.status).toBe(404);
      expect(apiErr.serverErrorCode).toBe("NOT_FOUND");
      expect(apiErr.requestId).toBe("req-123");
    }
  });

  it("throws INVALID_JSON when response body is malformed JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => "<html>not json</html>",
      }),
    );

    await expect(apiRequest("/health", { baseUrl: "http://localhost:8000/api/v1" })).rejects.toMatchObject({
      code: "INVALID_JSON",
      status: 200,
    });
  });

  it("throws TIMEOUT when request exceeds configured timeoutMs", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(
        (_url, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
          }),
      ),
    );

    await expect(apiRequest("/health", { baseUrl: "http://localhost:8000/api/v1", timeoutMs: 25 })).rejects.toMatchObject({
      code: "TIMEOUT",
    });
  });
});
