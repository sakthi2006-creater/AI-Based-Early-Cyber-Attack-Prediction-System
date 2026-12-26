import { describe, it, expect, beforeAll } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MissionControlProvider } from "@/app/providers/MissionControlContext";
import CommandOverviewPage from "@/pages/watch/CommandOverviewPage";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

function renderOverview() {
  return render(
    <TooltipProvider>
      <MissionControlProvider>
        <MemoryRouter initialEntries={["/watch/overview"]}>
          <CommandOverviewPage />
        </MemoryRouter>
      </MissionControlProvider>
    </TooltipProvider>,
  );
}

describe("Image-Driven Reference Command Center (/watch/overview)", () => {
  it("renders System Health Strip and honest 4-column Operational Metrics bar", () => {
    renderOverview();
    const health = screen.getByRole("region", { name: "Global Security Event Strip" });
    expect(health).toHaveTextContent(/Not connected — awaiting authorized WebSocket telemetry/i);
    expect(health).toHaveTextContent(/ML: Rule baseline active/i);

    const metrics = screen.getByRole("region", { name: "Operational Metrics" });
    expect(metrics).toHaveTextContent(/Active Alerts/i);
    expect(metrics).toHaveTextContent(/Open Incidents/i);
    expect(metrics).toHaveTextContent(/Flows Analyzed/i);
    expect(metrics).toHaveTextContent(/Sensors/i);
    expect(metrics).toHaveTextContent(/0\s*connected/i);
  });

  it("renders Network Intelligence Map, opens floating inspector on node selection, and expands", () => {
    renderOverview();
    const map = screen.getByRole("region", { name: "Network Intelligence Map" });
    expect(map).toHaveTextContent("Network Intelligence Map");
    expect(map).toHaveTextContent("INTERNET / EXTERNAL");
    expect(map).toHaveTextContent("PERIMETER");
    expect(map).toHaveTextContent("DMZ / CORE");
    expect(map).toHaveTextContent("RESTRICTED");

    const gatewayNode = within(map).getByRole("button", { name: /gw-edge-01/i });
    fireEvent.click(gatewayNode);

    const inspector = screen.getByRole("complementary", { name: "Selected Network Node Inspector" });
    expect(inspector).toHaveTextContent("gw-edge-01");
    expect(inspector).toHaveTextContent("10.0.0.1");
    expect(within(inspector).getByRole("link", { name: /View Investigation/i })).toHaveAttribute(
      "href",
      "/trace/ip-investigation?ip=10.0.0.1",
    );

    fireEvent.click(screen.getByRole("button", { name: "Close node inspector" }));
    expect(screen.queryByRole("complementary", { name: "Selected Network Node Inspector" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Expand topology view" }));
    expect(screen.getByRole("button", { name: "Exit expanded topology view" })).toBeInTheDocument();
  });

  it("renders Threat Activity feed with View All link and updates selected node on click", () => {
    renderOverview();
    const feed = screen.getByRole("region", { name: "Threat Activity" });
    expect(feed).toHaveTextContent("Threat Activity");
    expect(within(feed).getByRole("link", { name: /View All/i })).toHaveAttribute("href", "/respond/alerts");

    const firstEvent = within(feed).getAllByRole("button")[0];
    fireEvent.click(firstEvent);
    expect(screen.getByRole("complementary", { name: "Selected Network Node Inspector" })).toBeInTheDocument();
  });

  it("renders bottom Traffic Activity chart and Recent Network Flows table", () => {
    renderOverview();
    const traffic = screen.getByRole("region", { name: "Traffic Activity" });
    expect(traffic).toHaveTextContent("Traffic Activity");

    const flows = screen.getByRole("region", { name: "Recent Network Flows" });
    expect(flows).toHaveTextContent("Recent Network Flows");
    expect(within(flows).getByRole("link", { name: /View All/i })).toHaveAttribute("href", "/trace/explorer");
    expect(within(flows).getByRole("table")).toBeInTheDocument();
    expect(within(flows).getByRole("columnheader", { name: "Source" })).toBeInTheDocument();
    expect(within(flows).getByRole("columnheader", { name: "Destination" })).toBeInTheDocument();
    expect(within(flows).getByRole("columnheader", { name: "Protocol" })).toBeInTheDocument();
    expect(within(flows).getByRole("columnheader", { name: "Status" })).toBeInTheDocument();
  });
});
