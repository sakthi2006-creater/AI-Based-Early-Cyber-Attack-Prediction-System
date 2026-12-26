import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fetchAlerts, promoteAlertToIncident, evaluateIngestionBatch } from "@/services/api/operations";

describe("Phase 14 — operations API client", () => {
  const fetchSpy = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSpy);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchSpy.mockReset();
  });

  it("queries /alerts with filter params", async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ total: 0, limit: 25, offset: 0, items: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const res = await fetchAlerts({ status: "New", severity: "high", limit: 25 });
    expect(res.total).toBe(0);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const url = String(fetchSpy.mock.calls[0][0]);
    expect(url).toContain("/alerts?");
    expect(url).toContain("status=New");
    expect(url).toContain("severity=high");
  });

  it("calls POST /alerts/{id}/promote", async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ incident_id: "INC-ABC", created_new: true, alert: { alert_id: "ALT-ABC" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const res = await promoteAlertToIncident("ALT-ABC");
    expect(res.incident_id).toBe("INC-ABC");
    expect(res.created_new).toBe(true);
    expect(String(fetchSpy.mock.calls[0][0])).toContain("/alerts/ALT-ABC/promote");
  });

  it("calls POST /alerts/evaluate-batch/{batchId}", async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          batch_id: "BAT-1",
          flows_evaluated: 3,
          events_evaluated: 0,
          alerts_created: 1,
          alerts_updated: 1,
          duplicates_suppressed: 0,
          skipped: 1,
          ml_status: "ML MODEL NOT AVAILABLE",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const res = await evaluateIngestionBatch("BAT-1");
    expect(res.alerts_created).toBe(1);
    expect(res.ml_status).toBe("ML MODEL NOT AVAILABLE");
  });
});
