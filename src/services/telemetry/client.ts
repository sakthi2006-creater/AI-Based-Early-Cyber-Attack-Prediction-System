import { getApiBaseUrl } from "@/services/api/config";

export type TelemetrySocketState = "disconnected" | "connecting" | "connected" | "error";

export interface TelemetryMessage {
  schema_version: "1.0";
  event_id: string;
  category:
    | "sensor.connected"
    | "sensor.heartbeat"
    | "sensor.disconnected"
    | "network.flow"
    | "network.event"
    | "detection.rule"
    | "ml.prediction"
    | "alert.created"
    | "alert.updated"
    | "telemetry.warning";
  sensor_id: string;
  source_type: string;
  timestamp: string;
  received_at?: string | null;
  provenance: string;
  payload: Record<string, unknown>;
}

export function getTelemetryWsUrl(): string {
  const apiUrl = getApiBaseUrl();
  const wsBase = apiUrl.replace(/^http/i, "ws");
  return `${wsBase}/telemetry/ws`;
}

export interface TelemetryClientOptions {
  onMessage: (msg: TelemetryMessage) => void;
  onStateChange?: (state: TelemetrySocketState) => void;
  maxRetries?: number;
}

/**
 * Centralized browser WebSocket telemetry client with exponential backoff + jitter,
 * bounded duplicate-event suppression, and clean unmount teardown.
 * Never places long-lived tokens in query strings; relies on HttpOnly session cookies.
 */
export function createTelemetryClient(options: TelemetryClientOptions) {
  const maxRetries = options.maxRetries ?? 5;
  const seenIds = new Set<string>();
  const seenQueue: string[] = [];
  let ws: WebSocket | null = null;
  let retries = 0;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const setState = (state: TelemetrySocketState) => options.onStateChange?.(state);

  const trackId = (id: string): boolean => {
    if (seenIds.has(id)) return false;
    seenIds.add(id);
    seenQueue.push(id);
    if (seenQueue.length > 200) {
      const oldest = seenQueue.shift();
      if (oldest) seenIds.delete(oldest);
    }
    return true;
  };

  const connect = () => {
    if (stopped) return;
    setState("connecting");
    try {
      ws = new WebSocket(getTelemetryWsUrl());
    } catch {
      setState("error");
      return;
    }

    ws.onopen = () => {
      retries = 0;
      setState("connected");
    };

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(String(event.data)) as TelemetryMessage;
        if (!parsed || parsed.schema_version !== "1.0" || typeof parsed.event_id !== "string") {
          return;
        }
        if (!trackId(parsed.event_id)) return;
        options.onMessage(parsed);
      } catch {
        // Ignore malformed payloads safely
      }
    };

    ws.onerror = () => {
      setState("error");
    };

    ws.onclose = () => {
      if (stopped) {
        setState("disconnected");
        return;
      }
      setState("disconnected");
      if (retries < maxRetries) {
        const backoffMs = Math.min(30000, 1000 * 2 ** retries);
        const jitterMs = Math.floor(Math.random() * 400);
        retries += 1;
        timer = setTimeout(connect, backoffMs + jitterMs);
      }
    };
  };

  const disconnect = () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    if (ws) {
      ws.close();
      ws = null;
    }
    setState("disconnected");
  };

  return { connect, disconnect };
}
