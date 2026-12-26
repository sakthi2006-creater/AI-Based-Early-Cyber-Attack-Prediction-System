import * as React from "react";
import type { SeverityLevel } from "@/components/foundation";

export type AppLifecycleStatus = "ready" | "processing";
export type EnvironmentMode = "demo" | "production";
export type TelemetryConnectionState = "connected" | "disconnected" | "not_configured";
export type BackendHealthState = "healthy" | "degraded" | "unavailable";

export interface SystemStatusSnapshot {
  appStatus: AppLifecycleStatus;
  environmentMode: EnvironmentMode;
  telemetryConnection: TelemetryConnectionState;
  backendHealth: BackendHealthState;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  type: "security" | "system" | "ml" | "approval";
  severity: SeverityLevel;
  timestamp: string;
  read: boolean;
  relatedRoute?: string;
}

export interface GlobalEventItem {
  id: string;
  title: string;
  severity: SeverityLevel;
  timestamp: string;
  source: string;
  route?: string;
}

export interface MissionControlContextValue {
  status: SystemStatusSnapshot;
  notifications: NotificationItem[];
  unreadCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  globalEvents: GlobalEventItem[];
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  refreshBackendHealth: () => Promise<void>;
}

export const DEFAULT_STATUS: SystemStatusSnapshot = {
  appStatus: "ready",
  environmentMode: "demo",
  telemetryConnection: "not_configured",
  backendHealth: "unavailable",
};

export const MissionControlContext = React.createContext<MissionControlContextValue | null>(null);

export function useMissionControl() {
  const ctx = React.useContext(MissionControlContext);
  if (!ctx) {
    throw new Error("useMissionControl must be used within MissionControlProvider");
  }
  return ctx;
}
