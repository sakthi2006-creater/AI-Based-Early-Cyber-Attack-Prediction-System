import * as React from "react";
import { useAuth } from "@/app/providers/authState";
import {
  createTelemetryClient,
  type TelemetryMessage,
  type TelemetrySocketState,
} from "@/services/telemetry/client";
import { TelemetryContext, type TelemetryContextValue, type TelemetrySourceState } from "./telemetryState";

const MAX_BUFFERED_EVENTS = 50;

export function TelemetryProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, hasPermission } = useAuth();
  const canConnect = isAuthenticated && hasPermission("telemetry:read") && import.meta.env.MODE !== "test";

  const [socketState, setSocketState] = React.useState<TelemetrySocketState>("disconnected");
  const [connectedSensors, setConnectedSensors] = React.useState<string[]>([]);
  const [events, setEvents] = React.useState<TelemetryMessage[]>([]);
  const [lastEventAt, setLastEventAt] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!canConnect) {
      setSocketState("disconnected");
      setConnectedSensors([]);
      return;
    }

    const client = createTelemetryClient({
      onStateChange: (next) => setSocketState(next),
      onMessage: (msg) => {
        if (msg.category === "sensor.connected") {
          setConnectedSensors((prev) => (prev.includes(msg.sensor_id) ? prev : [...prev, msg.sensor_id]));
          return;
        }
        if (msg.category === "sensor.disconnected") {
          setConnectedSensors((prev) => prev.filter((id) => id !== msg.sensor_id));
          return;
        }
        if (msg.category === "sensor.heartbeat" && Array.isArray(msg.payload.sensor_ids)) {
          setConnectedSensors(msg.payload.sensor_ids.map(String));
          return;
        }
        setLastEventAt(msg.received_at ?? msg.timestamp);
        setEvents((prev) => [msg, ...prev].slice(0, MAX_BUFFERED_EVENTS));
      },
    });
    client.connect();
    return () => {
      client.disconnect();
    };
  }, [canConnect]);

  const sourceState: TelemetrySourceState = React.useMemo(() => {
    if (!canConnect || socketState === "disconnected" || socketState === "error") {
      return "NO SOURCE CONNECTED";
    }
    if (connectedSensors.length === 0) {
      return "NO SOURCE CONNECTED";
    }
    if (events.length > 0) {
      return "TELEMETRY RECEIVED";
    }
    return "SENSOR CONNECTED";
  }, [canConnect, socketState, connectedSensors.length, events.length]);

  const value = React.useMemo<TelemetryContextValue>(
    () => ({
      socketState,
      sourceState,
      connectedSensors,
      events,
      lastEventAt,
    }),
    [socketState, sourceState, connectedSensors, events, lastEventAt],
  );

  return <TelemetryContext.Provider value={value}>{children}</TelemetryContext.Provider>;
}
