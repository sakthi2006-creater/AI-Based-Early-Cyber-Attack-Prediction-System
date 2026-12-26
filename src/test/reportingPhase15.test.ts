import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchAnalyticsOverview, fetchReportCategories, previewReport } from "@/services/api/reporting";

describe("Phase 15 — reporting API client", () => {
  const fetchSpy = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSpy);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchSpy.mockReset();
  });

  it("loads report categories from /reports", async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify([{ id: "security-overview", label: "Security Overview Report", description: "d" }]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const cats = await fetchReportCategories();
    expect(cats).toHaveLength(1);
    expect(cats[0].id).toBe("security-overview");
  });

  it("posts preview request with timezone", async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          report_id: "RPT-1",
          category: "incident-summary",
          title: "Incident Summary Report",
          generated_at: "2026-12-26 00:30:00 Asia/Kolkata",
          reporting_timezone: "Asia/Kolkata",
          date_range_label: "All",
          filters_applied: {},
          provenance: "POSTGRESQL PERSISTED",
          sections: [],
          columns: [],
          rows: [],
          total_rows: 0,
          limit: 50,
          offset: 0,
          limitations: [],
          unavailable_metrics: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const res = await previewReport({ category: "incident-summary", timezone: "Asia/Kolkata" });
    expect(res.reporting_timezone).toBe("Asia/Kolkata");
    expect(res.provenance).toBe("POSTGRESQL PERSISTED");
  });

  it("passes timezone and date bounds to analytics overview", async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          provenance: "POSTGRESQL PERSISTED",
          reporting_timezone: "Asia/Kolkata",
          date_range: { start_date: "2026-12-26", end_date: "2026-12-26" },
          counts: {
            unique_alerts: 1,
            alert_occurrences: 2,
            correlation_groups: 1,
            incidents: 1,
            network_flows: 2,
            bytes_in: 100,
            bytes_out: 200,
            evidence_items: 1,
            approval_requests: 0,
            playbook_sessions: 0,
            ml_predictions: 0,
            ml_anomalous_predictions: 0,
          },
          unavailable_metrics: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    await fetchAnalyticsOverview({ timezone: "Asia/Kolkata", start_date: "2026-12-26", end_date: "2026-12-26" });
    const url = String(fetchSpy.mock.calls[0][0]);
    expect(url).toContain("timezone=Asia%2FKolkata");
    expect(url).toContain("start_date=2026-12-26");
  });
});
