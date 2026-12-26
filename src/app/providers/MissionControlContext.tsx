import * as React from "react";
import { fetchBackendHealth } from "@/services/api";
import {
  DEFAULT_STATUS,
  MissionControlContext,
  type GlobalEventItem,
  type MissionControlContextValue,
  type NotificationItem,
  type SystemStatusSnapshot,
} from "./missionControlState";

interface MissionControlProviderProps {
  children: React.ReactNode;
  initialStatus?: Partial<SystemStatusSnapshot>;
  initialNotifications?: NotificationItem[];
  initialEvents?: GlobalEventItem[];
  disableAutoHealthCheck?: boolean;
}

export function MissionControlProvider({
  children,
  initialStatus,
  initialNotifications = [],
  initialEvents = [],
  disableAutoHealthCheck = false,
}: MissionControlProviderProps) {
  const [status, setStatus] = React.useState<SystemStatusSnapshot>({ ...DEFAULT_STATUS, ...initialStatus });
  const [notifications, setNotifications] = React.useState<NotificationItem[]>(initialNotifications);
  const [globalEvents] = React.useState<GlobalEventItem[]>(initialEvents);
  const [commandPaletteOpen, setCommandPaletteOpen] = React.useState(false);

  const refreshBackendHealth = React.useCallback(async () => {
    try {
      const res = await fetchBackendHealth({ timeoutMs: 3000 });
      setStatus((prev) => ({
        ...prev,
        backendHealth: res.status === "ok" ? "healthy" : "degraded",
      }));
    } catch {
      setStatus((prev) => ({
        ...prev,
        backendHealth: "unavailable",
      }));
    }
  }, []);

  React.useEffect(() => {
    if (disableAutoHealthCheck || import.meta.env.MODE === "test") return;
    let active = true;
    const controller = new AbortController();
    fetchBackendHealth({ timeoutMs: 3000, signal: controller.signal })
      .then((res) => {
        if (!active) return;
        setStatus((prev) => ({
          ...prev,
          backendHealth: res.status === "ok" ? "healthy" : "degraded",
        }));
      })
      .catch(() => {
        if (!active) return;
        setStatus((prev) => ({
          ...prev,
          backendHealth: "unavailable",
        }));
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [disableAutoHealthCheck]);

  const unreadCount = React.useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const markNotificationRead = React.useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = React.useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  // Global Ctrl+K / Cmd+K listener for the Command Palette
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const value = React.useMemo<MissionControlContextValue>(
    () => ({
      status,
      notifications,
      unreadCount,
      markNotificationRead,
      markAllNotificationsRead,
      globalEvents,
      commandPaletteOpen,
      setCommandPaletteOpen,
      refreshBackendHealth,
    }),
    [status, notifications, unreadCount, markNotificationRead, markAllNotificationsRead, globalEvents, commandPaletteOpen, refreshBackendHealth],
  );

  return <MissionControlContext.Provider value={value}>{children}</MissionControlContext.Provider>;
}
