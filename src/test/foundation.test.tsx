import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  SearchField,
  StatusIndicator,
  DemoDataBadge,
  SeverityBadge,
  LoadingState,
  EmptyState,
  ErrorState,
  SectionHeader,
  PageContainer,
} from "@/components/foundation";

describe("CYBERSHIELD AI 2.0 Foundation Components", () => {
  it("renders SearchField and clears value on click", () => {
    const onChange = vi.fn();
    render(<SearchField value="192.168.1.1" onChange={onChange} placeholder="Filter IP" />);
    const input = screen.getByPlaceholderText("Filter IP");
    expect(input).toHaveValue("192.168.1.1");

    const clearBtn = screen.getByRole("button", { name: "Clear search" });
    fireEvent.click(clearBtn);
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("renders StatusIndicator with accessible status role", () => {
    render(<StatusIndicator state="demo" label="SIMULATING" />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("SIMULATING");
  });

  it("renders DemoDataBadge with provenance note", () => {
    render(
      <TooltipProvider>
        <DemoDataBadge />
      </TooltipProvider>,
    );
    expect(screen.getByRole("note")).toHaveTextContent("DEMO DATA");
  });

  it("renders SeverityBadge variants", () => {
    render(
      <div>
        <SeverityBadge level="normal" />
        <SeverityBadge level="suspicious" />
        <SeverityBadge level="critical" />
      </div>,
    );
    expect(screen.getByText("Normal")).toBeInTheDocument();
    expect(screen.getByText("Suspicious")).toBeInTheDocument();
    expect(screen.getByText("Critical")).toBeInTheDocument();
  });

  it("renders LoadingState, EmptyState, and ErrorState with retry", () => {
    const onRetry = vi.fn();
    render(
      <PageContainer>
        <SectionHeader title="Telemetry" subtitle="Network stream" />
        <LoadingState label="Fetching flows" />
        <EmptyState title="No flows" description="Try adjusting filters." />
        <ErrorState message="Connection timed out" onRetry={onRetry} />
      </PageContainer>,
    );

    expect(screen.getByText("Telemetry")).toBeInTheDocument();
    expect(screen.getByText("Fetching flows")).toBeInTheDocument();
    expect(screen.getByText("No flows")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Connection timed out");

    fireEvent.click(screen.getByRole("button", { name: /Retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
