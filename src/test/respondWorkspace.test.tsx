import { describe, it, expect, beforeAll } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NetworkSessionProvider } from "@/app/providers/NetworkSessionContext";
import IncidentCasesPage from "@/pages/respond/IncidentCasesPage";
import ResponsePlaybooksPage from "@/pages/respond/ResponsePlaybooksPage";
import ActionApprovalPage from "@/pages/respond/ActionApprovalPage";
import AlertCenterPage from "@/pages/respond/AlertCenterPage";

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
      <NetworkSessionProvider>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </NetworkSessionProvider>
    </TooltipProvider>,
  );
}

describe("Phase 7 — Incident Cases", () => {
  it("renders seeded demo incidents, creates a manual incident, and updates status", () => {
    wrap(<IncidentCasesPage />, "/respond/incidents");
    expect(screen.getByText("SESSION-ONLY CASES")).toBeInTheDocument();
    expect(screen.getAllByText("INC-2026-001").length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("button", { name: /New Manual Incident/i }));
    fireEvent.change(screen.getByLabelText("New incident title"), { target: { value: "Review internal DNS spike" } });
    fireEvent.change(screen.getByLabelText("New incident description"), { target: { value: "Manual session record." } });
    fireEvent.change(screen.getByLabelText("New incident related IP"), { target: { value: "10.0.20.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Incident Case" }));

    expect(screen.getAllByText("INC-2026-003").length).toBeGreaterThanOrEqual(1);
    fireEvent.change(screen.getByLabelText("Incident lifecycle status"), { target: { value: "Contained" } });
    expect(screen.getByText(/Status → Contained/i)).toBeInTheDocument();
  });
});

describe("Phase 7 — Response Playbooks", () => {
  it("starts a guided playbook workflow and tracks checklist steps", () => {
    wrap(<ResponsePlaybooksPage />, "/respond/playbooks");
    expect(screen.getByText(/Guided Procedures — Session-Only/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Start Workflow/i }));
    expect(screen.getByText("Active (0/5)")).toBeInTheDocument();

    const firstStep = screen.getByLabelText(/Inspect related flow records in Traffic Explorer/i);
    fireEvent.click(firstStep);
    expect(screen.getByText("Active (1/5)")).toBeInTheDocument();
  });
});

describe("Phase 7 — Action Approval", () => {
  it("shows safety notice, requires rejection reason, and records workflow-only approval", () => {
    wrap(<ActionApprovalPage />, "/respond/approvals");
    expect(screen.getByText(/APPROVAL WORKFLOW ONLY — NO NETWORK ACTION EXECUTED/i)).toBeInTheDocument();

    // Reject without reason -> error
    fireEvent.click(screen.getByRole("button", { name: /Reject Request/i }));
    expect(screen.getByText(/A reason is required when rejecting/i)).toBeInTheDocument();

    // Approve -> workflow only notice
    fireEvent.click(screen.getByRole("button", { name: /Approve Request \(Workflow Only\)/i }));
    expect(screen.getAllByText(/No network action executed/i).length).toBeGreaterThanOrEqual(2);
  });
});

describe("Phase 7 — Alert Center", () => {
  it("renders detection-derived alerts and updates triage without altering severity", () => {
    wrap(<AlertCenterPage />, "/respond/alerts");
    expect(screen.getByText("DERIVED FROM DETECTIONS")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Analyst Triage Status/i), { target: { value: "Acknowledged" } });
    expect(screen.getAllByText("Acknowledged").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("link", { name: /Open Linked Incident/i })).toBeInTheDocument();
  });
});
