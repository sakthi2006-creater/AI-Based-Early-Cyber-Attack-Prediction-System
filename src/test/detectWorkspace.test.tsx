import { describe, it, expect, beforeAll } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/app/providers/AuthContext";
import { NetworkSessionProvider } from "@/app/providers/NetworkSessionContext";
import { assessAttackCategories, screenNetworkFlow } from "@/services/detection";
import { getDemoNetworkEvents } from "@/services/network";
import DetectOverviewPage from "@/pages/detect/DetectOverviewPage";
import AnomalyQueuePage from "@/pages/detect/AnomalyQueuePage";
import AttackClassificationPage from "@/pages/detect/AttackClassificationPage";
import MlLaboratoryPage from "@/pages/detect/MlLaboratoryPage";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

function renderWithSession(ui: React.ReactElement, route: string) {
  return render(
    <TooltipProvider>
      <AuthProvider disableAutoCheck>
        <NetworkSessionProvider>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </NetworkSessionProvider>
      </AuthProvider>
    </TooltipProvider>,
  );
}

describe("Phase 5 — Rule-Based Baseline Detector", () => {
  it("produces deterministic results with no randomness and explains triggered rules", () => {
    const flow = {
      id: "t-1",
      timestamp: "2026-12-21 15:00:00 UTC",
      epochMs: 1,
      sourceIP: "203.0.113.42",
      destIP: "10.0.0.1",
      destPort: 4444,
      protocol: "TCP",
      durationSec: 0.005,
      bytesIn: 500,
      bytesOut: 15000,
      packetSize: 9000,
      direction: "inbound" as const,
      severity: "normal" as const,
      dataSource: "imported_csv" as const,
      sourceLabel: "Manual Entry (Local Session)",
    };

    const r1 = screenNetworkFlow(flow);
    const r2 = screenNetworkFlow(flow);
    expect(r1.ruleScore).toBe(r2.ruleScore);
    expect(r1.triggeredRuleIds).toEqual(["RB-PORT-001", "RB-PKT-002", "RB-DUR-003", "RB-EGR-004"]);
    expect(r1.detectionMethod).toBe("RULE-BASED BASELINE");
  });

  it("reports INSUFFICIENT_TELEMETRY for SQLi, DNS, and Brute-force categories on flow data alone", () => {
    const events = getDemoNetworkEvents();
    const detections = events.map((e) => screenNetworkFlow(e));
    const cats = assessAttackCategories(events, detections);

    expect(cats.find((c) => c.id === "cat-sqli")?.supportState).toBe("INSUFFICIENT_TELEMETRY");
    expect(cats.find((c) => c.id === "cat-dns")?.supportState).toBe("INSUFFICIENT_TELEMETRY");
    expect(cats.find((c) => c.id === "cat-bruteforce")?.supportState).toBe("INSUFFICIENT_TELEMETRY");
    expect(cats.find((c) => c.id === "cat-port-scan")?.supportState).toBe("INDICATOR_FOUND");
  });
});

describe("Phase 5 — Detect Overview & Manual Analysis", () => {
  it("validates manual input and screens valid entries deterministically", () => {
    renderWithSession(<DetectOverviewPage />, "/detect/overview");

    // Expand collapsible manual screener tool
    fireEvent.click(screen.getByRole("button", { name: /Open screener/i }));

    // Submit empty -> validation errors
    fireEvent.click(screen.getByRole("button", { name: /Run Rule-Based Screening/i }));
    expect(screen.getByText("Source IP is required.")).toBeInTheDocument();
    expect(screen.getByText("Destination IP is required.")).toBeInTheDocument();

    // Invalid IP & port & negative bytes
    fireEvent.change(screen.getByLabelText("Source IP *"), { target: { value: "999.9.9.9" } });
    fireEvent.change(screen.getByLabelText("Destination IP *"), { target: { value: "10.0.0.5" } });
    fireEvent.change(screen.getByLabelText("Destination Port *"), { target: { value: "99999" } });
    fireEvent.change(screen.getByLabelText("Duration (s) *"), { target: { value: "-1" } });
    fireEvent.change(screen.getByLabelText("Bytes In *"), { target: { value: "100" } });
    fireEvent.change(screen.getByLabelText("Bytes Out *"), { target: { value: "20000" } });
    fireEvent.click(screen.getByRole("button", { name: /Run Rule-Based Screening/i }));
    expect(screen.getByText(/Enter a valid IPv4 address/i)).toBeInTheDocument();
    expect(screen.getByText(/Port must be an integer/i)).toBeInTheDocument();
    expect(screen.getByText(/Duration must be a non-negative/i)).toBeInTheDocument();

    // Valid high-risk entry
    fireEvent.change(screen.getByLabelText("Source IP *"), { target: { value: "203.0.113.50" } });
    fireEvent.change(screen.getByLabelText("Destination Port *"), { target: { value: "4444" } });
    fireEvent.change(screen.getByLabelText("Duration (s) *"), { target: { value: "0.002" } });
    fireEvent.click(screen.getByRole("button", { name: /Run Rule-Based Screening/i }));

    const result = screen.getByRole("region", { name: "Manual Screening Result" });
    expect(result).toHaveTextContent("RULE-BASED BASELINE");
    expect(result).toHaveTextContent("RB-PORT-001");
    expect(result).toHaveTextContent("RB-EGR-004");
  });
});

describe("Phase 5 — Anomaly Queue", () => {
  it("filters queue records and supports session-only review status updates", () => {
    renderWithSession(<AnomalyQueuePage />, "/detect/anomalies");
    expect(screen.getByText("SESSION-ONLY TRIAGE")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filter queue by severity"), { target: { value: "high" } });
    const statusSelect = screen.getByLabelText("Analyst Decision (Session-Only)");
    fireEvent.change(statusSelect, { target: { value: "False Positive" } });
    expect(screen.getByText("FP:").parentElement).toHaveTextContent("FP: 1");
  });
});

describe("Phase 5 — Attack Classification", () => {
  it("displays INSUFFICIENT TELEMETRY honestly for unsupported categories", () => {
    renderWithSession(<AttackClassificationPage />, "/detect/classification");
    expect(screen.getByRole("heading", { name: /Insufficient Telemetry/i })).toBeInTheDocument();
    expect(screen.getByText("SQL Injection Indicators")).toBeInTheDocument();
  });
});

describe("Phase 5 — ML Laboratory Foundation", () => {
  it("renders planned models and NOT YET TRAINED state without fabricated metrics", () => {
    renderWithSession(<MlLaboratoryPage />, "/detect/ml-lab");
    expect(screen.getByText("TRAINING NOT CONNECTED — PHASE 12")).toBeInTheDocument();
    expect(screen.getByText("NOT YET TRAINED")).toBeInTheDocument();
    expect(screen.getByText("Isolation Forest")).toBeInTheDocument();
    expect(screen.getByText("Random Forest")).toBeInTheDocument();
    expect(screen.getByText("Gradient Boosting")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Start Training/i })).toBeDisabled();
    const evalSection = screen.getByLabelText("Model Evaluation");
    expect(within(evalSection).getAllByText("—")).toHaveLength(7);
  });
});
