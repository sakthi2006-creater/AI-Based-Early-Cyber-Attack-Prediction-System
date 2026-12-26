import * as React from "react";
import type { TelemetryMessage, TelemetrySocketState } from "@/services/telemetry/client";

export type TelemetrySourceState =
  | "NO SOURCE CONNECTED"
  | "SENSOR CONNECTED"
  | "TELEMETRY RECEIVED"
  | "TELEMETRY DISCONNECTED";

export interface TelemetryContextValue {
  socketState: TelemetrySocketState;
  sourceState: TelemetrySourceState;
  connectedSensors: string[];
  events: TelemetryMessage[];
  lastEventAt: string | null;
}

export const TelemetryContext = React.createContext<TelemetryContextValue>({
  socketState: "disconnected",
  sourceState: "NO SOURCE CONNECTED",
  connectedSensors: [],
  events: [],
  lastEventAt: null,
});

export function useTelemetry() {
  return React.useContext(TelemetryContext);
}
