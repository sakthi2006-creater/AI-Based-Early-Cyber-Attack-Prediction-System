import * as React from "react";
import { fetchCurrentUser, loginWithPassword, logoutSession, type UserProfile } from "@/services/api/auth";
import { setDefaultCsrfToken } from "@/services/api/client";
import { AuthContext, type AuthContextValue } from "./authState";

interface AuthProviderProps {
  children: React.ReactNode;
  disableAutoCheck?: boolean;
}

export function AuthProvider({ children, disableAutoCheck = false }: AuthProviderProps) {
  const [user, setUser] = React.useState<UserProfile | null>(null);
  const [csrfToken, setCsrfToken] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(!disableAutoCheck && import.meta.env.MODE !== "test");

  React.useEffect(() => {
    if (disableAutoCheck || import.meta.env.MODE === "test") return;
    let active = true;
    const controller = new AbortController();
    fetchCurrentUser(controller.signal)
      .then((res) => {
        if (!active) return;
        setUser(res.user);
        setCsrfToken(res.csrf_token);
        setDefaultCsrfToken(res.csrf_token);
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setCsrfToken(null);
        setDefaultCsrfToken(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [disableAutoCheck]);

  const login = React.useCallback(async (email: string, password: string) => {
    const res = await loginWithPassword(email, password);
    setUser(res.user);
    setCsrfToken(res.csrf_token);
    setDefaultCsrfToken(res.csrf_token);
  }, []);

  const logout = React.useCallback(async () => {
    try {
      await logoutSession(csrfToken);
    } finally {
      setUser(null);
      setCsrfToken(null);
      setDefaultCsrfToken(null);
    }
  }, [csrfToken]);

  const hasPermission = React.useCallback(
    (permission: string) => Boolean(user?.permissions.includes(permission)),
    [user],
  );

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      csrfToken,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      logout,
      hasPermission,
    }),
    [user, csrfToken, isLoading, login, logout, hasPermission],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
