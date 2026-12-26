import { describe, it, expect, beforeAll } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/app/providers/AuthContext";
import { NetworkSessionProvider } from "@/app/providers/NetworkSessionContext";
import TrafficExplorerPage from "@/pages/trace/TrafficExplorerPage";
import IpInvestigationPage from "@/pages/trace/IpInvestigationPage";
import AttackTimelinePage from "@/pages/trace/AttackTimelinePage";
import EvidenceCenterPage from "@/pages/trace/EvidenceCenterPage";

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

describe("Phase 6 — Traffic Explorer", () => {
  it("renders flows, filters by protocol, inspects details, and collects evidence", () => {
    wrap(<TrafficExplorerPage />, "/trace/explorer");
    expect(screen.getByRole("heading", { level: 1, name: "Traffic Explorer" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filter by Protocol"), { target: { value: "SSH" } });
    const inspector = screen.getByRole("complementary", { name: "Flow Detail Inspector" });
    expect(inspector).toHaveTextContent("SSH");

    const addBtn = within(inspector).getByRole("button", { name: /Add to Evidence Center/i });
    fireEvent.click(addBtn);
    expect(within(inspector).getByRole("button", { name: /Added to Session Evidence/i })).toBeDisabled();
  });
});

describe("Phase 6 — IP Investigation", () => {
  it("validates IPv4 input, displays found IP dossier, and shows empty state for unknown IP", () => {
    wrap(<IpInvestigationPage />, "/trace/ip-investigation?ip=203.0.113.42");
    expect(screen.getByText("INSUFFICIENT DATA")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "203.0.113.42" })).toBeInTheDocument();

    // Invalid IP
    const input = screen.getByLabelText("IPv4 address to investigate");
    fireEvent.change(input, { target: { value: "999.0.0.1" } });
    fireEvent.click(screen.getByRole("button", { name: /Investigate IP/i }));
    expect(screen.getByText(/Enter a valid IPv4 address/i)).toBeInTheDocument();

    // Valid unknown IP
    fireEvent.change(input, { target: { value: "192.0.2.99" } });
    fireEvent.click(screen.getByRole("button", { name: /Investigate IP/i }));
    expect(screen.getByText("No records found for 192.0.2.99")).toBeInTheDocument();
  });
});

describe("Phase 6 — Attack Timeline", () => {
  it("renders DEMO TIMESTAMPS, toggles sort order, and filters by event type", () => {
    wrap(<AttackTimelinePage />, "/trace/timeline");
    expect(screen.getByText("DEMO TIMESTAMPS")).toBeInTheDocument();

    const orderBtn = screen.getByRole("button", { name: /Order: Newest First/i });
    fireEvent.click(orderBtn);
    expect(screen.getByRole("button", { name: /Order: Oldest First/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filter by event type"), { target: { value: "detection" } });
    expect(screen.getByRole("complementary", { name: "Selected Timeline Event" })).toHaveTextContent("detection");
  });
});

describe("Phase 6 — Evidence Center", () => {
  it("shows honest session-only notice, empty state, collects item, updates note, and removes it", () => {
    wrap(<EvidenceCenterPage />, "/trace/evidence");
    expect(screen.getByText("SESSION-ONLY COLLECTION")).toBeInTheDocument();
    expect(screen.getByText(/No evidence items collected yet/i)).toBeInTheDocument();

    const select = screen.getByLabelText("Select flow or detection to collect");
    const firstOption = (select.querySelectorAll("option")[1] as HTMLOptionElement).value;
    fireEvent.change(select, { target: { value: firstOption } });
    fireEvent.click(screen.getByRole("button", { name: /Collect Item/i }));

    expect(screen.queryByText(/No evidence items collected yet/i)).not.toBeInTheDocument();
    const noteBox = screen.getByRole("textbox");
    fireEvent.change(noteBox, { target: { value: "Verified demo indicator." } });
    expect(noteBox).toHaveValue("Verified demo indicator.");

    fireEvent.click(screen.getByRole("button", { name: /Remove evidence/i }));
    expect(screen.getByText(/No evidence items collected yet/i)).toBeInTheDocument();
  });
});
