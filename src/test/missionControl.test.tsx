import { describe, it, expect, beforeAll } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/app/providers/AuthContext";
import { MissionControlProvider } from "@/app/providers/MissionControlContext";
import { NetworkSessionProvider } from "@/app/providers/NetworkSessionContext";
import { AppRoutes } from "@/app/routes/AppRoutes";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
});

function renderShell(initialPath = "/watch/overview") {
  return render(
    <TooltipProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <AuthProvider disableAutoCheck>
          <MissionControlProvider>
            <NetworkSessionProvider>
              <AppRoutes />
            </NetworkSessionProvider>
          </MissionControlProvider>
        </AuthProvider>
      </MemoryRouter>
    </TooltipProvider>,
  );
}

describe("Phase 2 — Mission Control Shell & Routing", () => {
  it("renders all five Mission Control zones with active-zone state", async () => {
    renderShell("/watch/overview");
    const nav = screen.getByRole("navigation", { name: "Mission Control Zones" });
    expect(nav).toHaveTextContent("WATCH");
    expect(nav).toHaveTextContent("DETECT");
    expect(nav).toHaveTextContent("TRACE");
    expect(nav).toHaveTextContent("RESPOND");
    expect(nav).toHaveTextContent("INSIGHTS");

    const watchLink = screen.getByRole("link", { name: /01\s*WATCH/i });
    expect(watchLink).toHaveAttribute("aria-current", "page");
  });

  it("switches zones and updates contextual navigation", async () => {
    renderShell("/watch/overview");
    const detectZoneLink = screen.getByRole("link", { name: /02\s*DETECT/i });
    fireEvent.click(detectZoneLink);

    await waitFor(() => {
      expect(screen.getByRole("navigation", { name: "DETECT Workspace Navigation" })).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 1, name: "Detection Overview & Manual Screening" })).toBeInTheDocument();
    });
    const detectCtxNav = screen.getByRole("navigation", { name: "DETECT Workspace Navigation" });
    expect(within(detectCtxNav).getByRole("link", { name: /ML Laboratory/i })).toBeInTheDocument();
  });

  it("supports direct URL access to nested zone and administration routes", async () => {
    renderShell("/trace/evidence");
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: "Evidence Center" })).toBeInTheDocument();
    });
    expect(screen.getByText("SESSION-ONLY COLLECTION")).toBeInTheDocument();
  });

  it("redirects root / to /watch/overview", async () => {
    renderShell("/");
    await waitFor(() => {
      expect(screen.getByRole("navigation", { name: "WATCH Workspace Navigation" })).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: /01\s*WATCH/i })).toHaveAttribute("aria-current", "page");
  });

  it("renders NotFound page for unknown routes", async () => {
    renderShell("/non-existent-workspace");
    await waitFor(() => {
      expect(screen.getByText("404")).toBeInTheDocument();
    });
  });

  it("opens Global Command Palette via button and Ctrl+K, searches, and navigates via keyboard", async () => {
    renderShell("/watch/overview");

    // Open via button
    fireEvent.click(screen.getByRole("button", { name: "Open global command palette" }));
    const searchInput = await screen.findByPlaceholderText("Search workspaces and routes...");
    expect(searchInput).toBeInTheDocument();

    // Close via Escape, reopen via Ctrl+K
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByPlaceholderText("Search workspaces and routes...")).not.toBeInTheDocument();
    });

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const reopenedInput = await screen.findByPlaceholderText("Search workspaces and routes...");

    // Filter and select via keyboard
    fireEvent.change(reopenedInput, { target: { value: "ML Laboratory" } });
    await waitFor(() => {
      expect(screen.getByText("/detect/ml-lab")).toBeInTheDocument();
    });
    fireEvent.keyDown(reopenedInput, { key: "Enter", code: "Enter", keyCode: 13 });

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: "ML Laboratory Foundation" })).toBeInTheDocument();
    });
  });

  it("opens mobile navigation drawer with all zones", async () => {
    renderShell("/watch/overview");
    fireEvent.click(screen.getByRole("button", { name: "Open Mission Control navigation" }));
    await waitFor(() => {
      expect(screen.getByText("ADMINISTRATION")).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: "Action Approval" })).toBeInTheDocument();
  });

  it("shows honest empty state in NotificationCenter", async () => {
    renderShell("/watch/overview");
    fireEvent.click(screen.getByRole("button", { name: /Notifications/i }));
    await waitFor(() => {
      expect(screen.getByText("No notification source connected")).toBeInTheDocument();
    });
  });

  it("displays honest system status and GlobalEventStrip empty state", () => {
    renderShell("/watch/overview");
    expect(screen.getByText("APP READY")).toBeInTheDocument();
    expect(screen.getByText("NO SOURCE")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Global Security Event Strip" })).toHaveTextContent(
      /Not connected — awaiting authorized WebSocket telemetry/i,
    );
  });
});
