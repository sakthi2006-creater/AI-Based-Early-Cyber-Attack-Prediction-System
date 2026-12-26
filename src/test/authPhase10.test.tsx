import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "@/app/providers/AuthContext";
import LoginPage from "@/pages/auth/LoginPage";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Phase 10 — LoginPage & Auth Flow", () => {
  it("validates required fields and surfaces backend 503 database-not-configured message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        text: async () =>
          JSON.stringify({
            error_code: "DATABASE_NOT_CONFIGURED",
            message: "Database is not configured.",
          }),
      }),
    );

    render(
      <MemoryRouter>
        <AuthProvider disableAutoCheck>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    // Empty submit validation
    fireEvent.click(screen.getByRole("button", { name: /Sign In/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/Email and password are required/i);

    // Submit with backend 503
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: "admin@example.org" } });
    fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: "StrongPassword!123" } });
    fireEvent.click(screen.getByRole("button", { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/PostgreSQL database is not configured/i);
    });
    expect(screen.getByRole("link", { name: /Continue in Demo Mode/i })).toHaveAttribute("href", "/watch/overview");
  });
});
