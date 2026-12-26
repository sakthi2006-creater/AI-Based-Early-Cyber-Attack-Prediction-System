import { describe, it, expect, beforeAll } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/app/providers/AuthContext";
import { NetworkSessionProvider } from "@/app/providers/NetworkSessionContext";
import LiveNetworkPage from "@/pages/watch/LiveNetworkPage";
import NetworkTopologyPage from "@/pages/watch/NetworkTopologyPage";
import TrafficStreamsPage from "@/pages/watch/TrafficStreamsPage";
import {
  computeTrafficSummary,
  getDemoNetworkEvents,
  MAX_CSV_FILE_BYTES,
  parseCsvNetworkFlows,
  validateCsvFileMeta,
} from "@/services/network";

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

describe("Phase 4 — CSV Import Service", () => {
  it("parses valid CSV rows with RFC 5737 / RFC 1918 IPs", () => {
    const csv = [
      "source_ip,dest_ip,protocol,port,duration,bytes_in,bytes_out,direction",
      "192.168.1.10,10.0.0.5,TCP,443,1.25,4000,8000,internal",
      "203.0.113.42,10.0.10.12,HTTPS,443,0.75,12000,3000,inbound",
    ].join("\n");

    const result = parseCsvNetworkFlows(csv, { fileName: "sample.csv" });
    expect(result.validRows).toBe(2);
    expect(result.invalidRows).toBe(0);
    expect(result.missingRequiredHeaders).toHaveLength(0);
    expect(result.records[0].dataSource).toBe("imported_csv");
  });

  it("rejects missing required headers without silent defaults", () => {
    const result = parseCsvNetworkFlows("source_ip,protocol\n192.168.1.1,TCP", { fileName: "bad.csv" });
    expect(result.validRows).toBe(0);
    expect(result.missingRequiredHeaders).toContain("destIP");
    expect(result.missingRequiredHeaders).toContain("bytesIn");
  });

  it("reports invalid IPv4 addresses, missing values, and malformed rows", () => {
    const csv = [
      "source_ip,dest_ip,protocol,port,duration,bytes_in,bytes_out",
      "999.1.1.1,10.0.0.1,TCP,80,1.0,100,200",
      "192.168.1.2,10.0.0.1,UDP,99999,1.0,100,200",
      "192.168.1.3,10.0.0.1",
    ].join("\n");

    const result = parseCsvNetworkFlows(csv, { fileName: "errors.csv" });
    expect(result.validRows).toBe(0);
    expect(result.invalidRows).toBe(3);
    expect(result.issues.length).toBeGreaterThanOrEqual(3);
  });

  it("handles empty content and enforces file size/extension limits", () => {
    expect(parseCsvNetworkFlows("", { fileName: "empty.csv" }).issues[0].field).toBe("file");
    expect(validateCsvFileMeta("data.exe", 100)).toMatch(/Unsupported file extension/i);
    expect(validateCsvFileMeta("empty.csv", 0)).toMatch(/empty/i);
    expect(validateCsvFileMeta("huge.csv", MAX_CSV_FILE_BYTES + 1)).toMatch(/exceeds/i);
    expect(validateCsvFileMeta("valid.csv", 1024)).toBeNull();
  });
});

describe("Phase 4 — Live Network Page", () => {
  it("renders demo stream status, filters by severity, and toggles pause display", () => {
    wrap(<LiveNetworkPage />, "/watch/live-network");
    expect(screen.getByText("DEMO STREAM")).toBeInTheDocument();
    expect(screen.getByText("DEMO DATA")).toBeInTheDocument();

    const pauseBtn = screen.getByRole("button", { name: /Pause Display/i });
    fireEvent.click(pauseBtn);
    expect(screen.getByText("DISPLAY PAUSED")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Resume Display/i })).toBeInTheDocument();

    // Open collapsible Filters drawer
    fireEvent.click(screen.getByRole("button", { name: /Filters/i }));

    const sevSelect = screen.getByLabelText("Filter by Severity");
    fireEvent.change(sevSelect, { target: { value: "critical" } });
    const summary = screen.getByRole("region", { name: "Stream Summary" });
    expect(within(summary).getAllByText("2")).toHaveLength(2);
  });
});

describe("Phase 4 — Network Topology Page", () => {
  it("renders graph, filters node types, and inspects selected node", () => {
    wrap(<NetworkTopologyPage />, "/watch/topology");
    expect(screen.getByText("DEMO GRAPH")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Interactive network topology graph" })).toBeInTheDocument();

    // Default selected host gw-edge-01
    expect(screen.getByRole("complementary", { name: "Selected Host Details" })).toHaveTextContent("10.0.0.1");

    // Filter to Databases
    fireEvent.click(screen.getByRole("button", { name: "Databases" }));
    expect(screen.getByRole("button", { name: /db-prod-01/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /ws-eng-08/i })).not.toBeInTheDocument();
  });
});

describe("Phase 4 — Traffic Streams Page", () => {
  it("derives summary totals consistently from demo events and switches time ranges", () => {
    const events = getDemoNetworkEvents();
    const expectedAll = computeTrafficSummary(events);
    expect(expectedAll.totalBytes).toBe(expectedAll.totalBytesIn + expectedAll.totalBytesOut);

    wrap(<TrafficStreamsPage />, "/watch/traffic");
    const summary24 = screen.getByRole("region", { name: "Traffic Summary" });
    expect(summary24).toHaveTextContent("21");

    fireEvent.click(screen.getByRole("button", { name: "1H" }));
    expect(screen.getByRole("region", { name: "Traffic Summary" })).toHaveTextContent("10");
  });

  it("previews and loads valid CSV rows into Traffic Streams", () => {
    wrap(<TrafficStreamsPage />, "/watch/traffic");
    const csv = [
      "source_ip,dest_ip,protocol,port,duration,bytes_in,bytes_out",
      "192.168.10.1,10.0.0.8,TCP,443,1.0,1024,2048",
      "192.168.10.2,10.0.0.9,DNS,53,0.1,512,512",
    ].join("\n");

    // Expand collapsible ingestion workspace
    fireEvent.click(screen.getByRole("button", { name: /Import Data/i }));

    fireEvent.change(screen.getByLabelText("CSV flow records input"), { target: { value: csv } });
    fireEvent.click(screen.getByRole("button", { name: "Validate & Preview" }));
    expect(screen.getByText("2 rows")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Load Valid Rows into Traffic View" }));
    expect(screen.getByText("LOCAL CSV ACTIVE")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Traffic Summary" })).toHaveTextContent("2");
  });
});
