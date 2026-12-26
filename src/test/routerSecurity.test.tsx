import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { MissionControlProvider } from "@/app/providers/MissionControlContext";
import { NetworkSessionProvider } from "@/app/providers/NetworkSessionContext";
import { AuthProvider } from "@/app/providers/AuthContext";
import { TelemetryProvider } from "@/app/providers/TelemetryContext";
import { AppRoutes } from "@/app/routes/AppRoutes";

describe("React Router 7.18.8 — crafted long-path ReDoS regression", () => {
  it("matches crafted long paths with trailing slashes in bounded time", () => {
    const crafted = `/watch/${"a".repeat(2000)}${"/".repeat(500)}`;
    const start = performance.now();
    render(
      <MemoryRouter initialEntries={[crafted]}>
        <AuthProvider disableAutoCheck>
          <TelemetryProvider>
            <MissionControlProvider>
              <NetworkSessionProvider>
                <AppRoutes />
              </NetworkSessionProvider>
            </MissionControlProvider>
          </TelemetryProvider>
        </AuthProvider>
      </MemoryRouter>,
    );
    const elapsedMs = performance.now() - start;
    // Must complete far below any ReDoS backtracking threshold
    expect(elapsedMs).toBeLessThan(1500);
  });
});
