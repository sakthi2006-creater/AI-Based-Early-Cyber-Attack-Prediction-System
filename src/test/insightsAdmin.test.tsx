import { describe, it, expect, beforeAll } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/app/providers/AuthContext";
import { NetworkSessionProvider } from "@/app/providers/NetworkSessionContext";
import ThreatIntelligencePage from "@/pages/insights/ThreatIntelligencePage";
import SecurityReportsPage from "@/pages/insights/SecurityReportsPage";
import ModelPerformancePage from "@/pages/insights/ModelPerformancePage";
import AnalyticsPage from "@/pages/insights/AnalyticsPage";
import UserProfilePage from "@/pages/administration/UserProfilePage";
import SystemSettingsPage from "@/pages/administration/SystemSettingsPage";
import AuditLogsPage from "@/pages/administration/AuditLogsPage";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

function wrap(ui: React.ReactElement, route: string) {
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

describe("Phase 8 — Threat Intelligence", () => {
  it("renders local IOCs, shows INSUFFICIENT DATA notice, validates input, and adds a local IOC", () => {
    wrap(<ThreatIntelligencePage />, "/insights/intelligence");
    expect(screen.getByText(/INSUFFICIENT DATA — External feeds not connected/i)).toBeInTheDocument();

    // Invalid IPv4
    fireEvent.change(screen.getByLabelText("Indicator value"), { target: { value: "999.999.999.999" } });
    fireEvent.click(screen.getByRole("button", { name: /Add IOC/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/valid IPv4 address/i);

    // Invalid Domain
    fireEvent.change(screen.getByLabelText("Indicator type"), { target: { value: "domain" } });
    fireEvent.change(screen.getByLabelText("Indicator value"), { target: { value: "not a domain" } });
    fireEvent.click(screen.getByRole("button", { name: /Add IOC/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/valid domain name/i);

    // Invalid SHA-256
    fireEvent.change(screen.getByLabelText("Indicator type"), { target: { value: "sha256" } });
    fireEvent.change(screen.getByLabelText("Indicator value"), { target: { value: "abc123" } });
    fireEvent.click(screen.getByRole("button", { name: /Add IOC/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/64-character hexadecimal SHA-256/i);

    // Valid Domain
    fireEvent.change(screen.getByLabelText("Indicator type"), { target: { value: "domain" } });
    fireEvent.change(screen.getByLabelText("Indicator value"), { target: { value: "telemetry.example.org" } });
    fireEvent.change(screen.getByLabelText("Indicator note"), { target: { value: "Observed in test." } });
    fireEvent.click(screen.getByRole("button", { name: /Add IOC/i }));
    expect(screen.getAllByText("telemetry.example.org").length).toBeGreaterThanOrEqual(1);

    // Filter by Analyst-Added source
    fireEvent.change(screen.getByLabelText("Filter indicators by source"), { target: { value: "imported_local" } });
    expect(screen.getAllByText("telemetry.example.org").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByPlaceholderText(/Search indicator value/i)).toBeInTheDocument();
  });
});

describe("Phase 8 — Security Reports", () => {
  it("switches report categories, displays DEMO / SESSION REPORT provenance, and shows limitations", () => {
    wrap(<SecurityReportsPage />, "/insights/reports");
    expect(screen.getAllByText("DEMO / SESSION REPORT").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Report Limitations/i)).toBeInTheDocument();
    expect(screen.getByText(/RPT-SECURITY-OVERVIEW/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Detection Activity Report/i }));
    expect(screen.getByText(/RPT-DETECTION-ACTIVITY/i)).toBeInTheDocument();
    expect(screen.getByText("Detection Counts (Rule-Based Baseline)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Incident Summary Report/i }));
    expect(screen.getByText(/RPT-INCIDENT-SUMMARY/i)).toBeInTheDocument();
    expect(screen.getByText("Incident Lifecycle")).toBeInTheDocument();
  });
});

describe("Phase 8 — Model Performance", () => {
  it("shows honest no-model state with 8 placeholders and zero fabricated accuracy percentages", () => {
    wrap(<ModelPerformancePage />, "/insights/model-performance");
    expect(screen.getAllByText("NO TRAINED MODEL AVAILABLE").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("MODEL EVALUATION NOT CONNECTED")).toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBe(8);
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open ML Laboratory/i })).toHaveAttribute("href", "/detect/ml-lab");
  });
});

describe("Phase 8 — Security Analytics", () => {
  it("renders all 4 analytical sections and drill-down links", () => {
    wrap(<AnalyticsPage />, "/insights/analytics");
    expect(screen.getByText("Detection Distribution by Severity")).toBeInTheDocument();
    expect(screen.getByText("Protocol Distribution")).toBeInTheDocument();
    expect(screen.getByText("Incident Lifecycle Distribution")).toBeInTheDocument();
    expect(screen.getByText("Alert Triage & Approvals")).toBeInTheDocument();

    expect(screen.getByRole("link", { name: /Drill down/i })).toHaveAttribute("href", "/detect/anomalies");
    expect(screen.getByRole("link", { name: /Traffic/i })).toHaveAttribute("href", "/watch/traffic");
    expect(screen.getByRole("link", { name: /Cases/i })).toHaveAttribute("href", "/respond/incidents");
    expect(screen.getByRole("link", { name: /Approvals/i })).toHaveAttribute("href", "/respond/approvals");
  });
});

describe("Phase 8 — Administration", () => {
  it("UserProfilePage shows unauthenticated demo session and saves local alias", () => {
    wrap(<UserProfilePage />, "/administration");
    expect(screen.getByText("UNAUTHENTICATED DEMO SESSION")).toBeInTheDocument();

    const input = screen.getByLabelText(/Local Display Alias/i);
    fireEvent.change(input, { target: { value: "SOC Analyst A" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Local Alias/i }));
    expect(screen.getByText(/Local session display alias updated to "SOC Analyst A"/i)).toBeInTheDocument();
  });

  it("SystemSettingsPage updates preferences and resets to defaults", () => {
    wrap(<SystemSettingsPage />, "/administration/settings");
    const density = screen.getByLabelText(/Interface Density/i) as HTMLSelectElement;
    const defaultWs = screen.getByLabelText(/Default Landing Workspace/i) as HTMLSelectElement;

    fireEvent.change(density, { target: { value: "compact" } });
    fireEvent.change(defaultWs, { target: { value: "/detect/overview" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Local Preferences/i }));
    expect(screen.getByText(/Local UI preferences updated for current session/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Reset to Defaults/i }));
    expect(density.value).toBe("comfortable");
    expect(defaultWs.value).toBe("/watch/overview");
    expect(screen.getByText(/Preferences reset to approved defaults/i)).toBeInTheDocument();
  });

  it("AuditLogsPage displays session-only activity from incidents and approvals", () => {
    wrap(<AuditLogsPage />, "/administration/audit-logs");
    expect(screen.getByText("SESSION ACTIVITY ONLY")).toBeInTheDocument();
    expect(screen.getAllByText(/INC-2026-001|APR-/i).length).toBeGreaterThanOrEqual(1);
  });
});
