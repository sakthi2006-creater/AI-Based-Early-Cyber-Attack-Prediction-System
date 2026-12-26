import * as React from "react";
import type { UserProfile } from "@/services/api/auth";

export interface AuthContextValue {
  user: UserProfile | null;
  csrfToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
}

export const AuthContext = React.createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}

const FALLBACK_AUTH: AuthContextValue = {
  user: null,
  csrfToken: null,
  isAuthenticated: false,
  isLoading: false,
  login: async () => {
    throw new Error("AuthProvider not mounted");
  },
  logout: async () => {},
  hasPermission: () => false,
};

export function useOptionalAuth(): AuthContextValue {
  return React.useContext(AuthContext) ?? FALLBACK_AUTH;
}
