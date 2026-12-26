import type {
  DirectionSummary,
  NetworkDirection,
  NetworkFlowEvent,
  NetworkSeverity,
  ProtocolSummary,
  TrafficSeriesPoint,
  TrafficSummary,
} from "@/types/network";
import type { TimeRangeKey } from "@/types/overview";

/**
 * Deterministic demonstration network flow dataset for Phase 4 WATCH workspaces.
 * Uses RFC 1918 private and RFC 5737 documentation IPs only.
 * Fixed reference epoch ensures identical, reproducible rendering across sessions.
 */
const REF_EPOCH_MS = Date.parse("2026-12-21T15:30:00Z");

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

interface SeedTuple {
  offsetMs: number;
  src: string;
  dst: string;
  sPort: number;
  dPort: number;
  proto: string;
  dur: number;
  bIn: number;
  bOut: number;
  pSize: number;
  dir: NetworkDirection;
  sev: NetworkSeverity;
  cls?: string;
  det: "Rule-based" | "Demo Heuristic" | "None";
  node?: string;
}

const SEEDS: SeedTuple[] = [
  // Within 1H
  { offsetMs: 2 * MINUTE, src: "203.0.113.42", dst: "10.0.0.1", sPort: 51422, dPort: 4444, proto: "TCP", dur: 0.02, bIn: 1840, bOut: 14200, pSize: 512, dir: "inbound", sev: "critical", cls: "Port Scan Indicator", det: "Demo Heuristic", node: "ext-edge" },
  { offsetMs: 5 * MINUTE, src: "192.168.40.14", dst: "10.0.20.24", sPort: 49812, dPort: 22, proto: "SSH", dur: 12.4, bIn: 6200, bOut: 48600, pSize: 1280, dir: "internal", sev: "critical", cls: "Repeated SSH Auth Failures", det: "Rule-based", node: "ws-fin-14" },
  { offsetMs: 9 * MINUTE, src: "198.51.100.77", dst: "10.0.20.5", sPort: 53014, dPort: 53, proto: "DNS", dur: 0.14, bIn: 920, bOut: 18400, pSize: 320, dir: "inbound", sev: "medium", cls: "Elevated DNS TXT Lookups", det: "Rule-based", node: "ext-dns" },
  { offsetMs: 14 * MINUTE, src: "203.0.113.42", dst: "10.0.10.12", sPort: 44120, dPort: 443, proto: "HTTPS", dur: 1.85, bIn: 148200, bOut: 32400, pSize: 1460, dir: "inbound", sev: "high", cls: "Request Burst Indicator", det: "Demo Heuristic", node: "srv-web-01" },
  { offsetMs: 18 * MINUTE, src: "192.168.40.8", dst: "10.0.20.24", sPort: 55210, dPort: 443, proto: "HTTPS", dur: 4.2, bIn: 24500, bOut: 18900, pSize: 1200, dir: "internal", sev: "normal", det: "None", node: "ws-eng-08" },
  { offsetMs: 24 * MINUTE, src: "10.0.20.24", dst: "10.0.30.8", sPort: 41200, dPort: 5432, proto: "TCP", dur: 0.92, bIn: 88400, bOut: 126000, pSize: 1420, dir: "internal", sev: "normal", det: "None", node: "db-prod-01" },
  { offsetMs: 31 * MINUTE, src: "192.168.40.14", dst: "192.168.40.8", sPort: 50112, dPort: 445, proto: "TCP", dur: 3.1, bIn: 4800, bOut: 92400, pSize: 1480, dir: "internal", sev: "high", cls: "Asymmetric Outbound Transfer", det: "Demo Heuristic", node: "ws-fin-14" },
  { offsetMs: 38 * MINUTE, src: "10.0.10.12", dst: "10.0.20.24", sPort: 38110, dPort: 8443, proto: "HTTPS", dur: 1.6, bIn: 64200, bOut: 58100, pSize: 1380, dir: "internal", sev: "normal", det: "None", node: "srv-web-01" },
  { offsetMs: 46 * MINUTE, src: "10.0.20.5", dst: "198.51.100.77", sPort: 53411, dPort: 53, proto: "DNS", dur: 0.09, bIn: 1420, bOut: 960, pSize: 210, dir: "outbound", sev: "low", det: "None", node: "dns-int-01" },
  { offsetMs: 52 * MINUTE, src: "10.0.0.1", dst: "10.0.1.10", sPort: 44320, dPort: 443, proto: "TCP", dur: 2.4, bIn: 31200, bOut: 8400, pSize: 1180, dir: "internal", sev: "normal", det: "None", node: "gw-edge-01" },

  // Within 6H
  { offsetMs: 1.5 * HOUR, src: "203.0.113.42", dst: "10.0.0.1", sPort: 52010, dPort: 4444, proto: "TCP", dur: 0.01, bIn: 940, bOut: 8400, pSize: 400, dir: "inbound", sev: "high", cls: "Port Scan Indicator", det: "Demo Heuristic", node: "ext-edge" },
  { offsetMs: 2.2 * HOUR, src: "192.168.40.8", dst: "198.51.100.20", sPort: 58900, dPort: 443, proto: "HTTPS", dur: 6.8, bIn: 184000, bOut: 42000, pSize: 1440, dir: "outbound", sev: "normal", det: "None", node: "ws-eng-08" },
  { offsetMs: 3.1 * HOUR, src: "10.0.10.12", dst: "10.0.20.24", sPort: 39220, dPort: 445, proto: "TCP", dur: 0.45, bIn: 2400, bOut: 6200, pSize: 640, dir: "internal", sev: "low", cls: "Unexpected SMB Attempt", det: "Rule-based", node: "srv-web-01" },
  { offsetMs: 3.8 * HOUR, src: "192.168.40.14", dst: "10.0.20.5", sPort: 54122, dPort: 53, proto: "UDP", dur: 0.06, bIn: 840, bOut: 620, pSize: 180, dir: "internal", sev: "normal", det: "None", node: "ws-fin-14" },
  { offsetMs: 4.5 * HOUR, src: "198.51.100.77", dst: "10.0.0.1", sPort: 51190, dPort: 53, proto: "DNS", dur: 0.18, bIn: 1120, bOut: 14800, pSize: 290, dir: "inbound", sev: "medium", cls: "Unusual DNS Activity", det: "Rule-based", node: "ext-dns" },
  { offsetMs: 5.4 * HOUR, src: "10.0.20.24", dst: "10.0.30.8", sPort: 42910, dPort: 5432, proto: "TCP", dur: 1.25, bIn: 124000, bOut: 196000, pSize: 1460, dir: "internal", sev: "normal", det: "None", node: "db-prod-01" },

  // Within 24H
  { offsetMs: 8.5 * HOUR, src: "10.0.10.12", dst: "203.0.113.15", sPort: 44100, dPort: 80, proto: "HTTP", dur: 3.4, bIn: 56000, bOut: 112000, pSize: 1280, dir: "outbound", sev: "normal", det: "None", node: "srv-web-01" },
  { offsetMs: 11.2 * HOUR, src: "192.168.40.14", dst: "10.0.20.24", sPort: 48200, dPort: 22, proto: "SSH", dur: 8.9, bIn: 4100, bOut: 29800, pSize: 1024, dir: "internal", sev: "medium", cls: "Repeated SSH Auth Failures", det: "Rule-based", node: "ws-fin-14" },
  { offsetMs: 14.7 * HOUR, src: "192.168.40.8", dst: "10.0.20.5", sPort: 56420, dPort: 53, proto: "DNS", dur: 0.05, bIn: 640, bOut: 480, pSize: 160, dir: "internal", sev: "normal", det: "None", node: "ws-eng-08" },
  { offsetMs: 18.0 * HOUR, src: "203.0.113.42", dst: "10.0.10.12", sPort: 46110, dPort: 443, proto: "HTTPS", dur: 2.1, bIn: 212000, bOut: 48400, pSize: 1460, dir: "inbound", sev: "high", cls: "Request Burst Indicator", det: "Demo Heuristic", node: "ext-edge" },
  { offsetMs: 21.5 * HOUR, src: "10.0.0.1", dst: "10.0.10.12", sPort: 43210, dPort: 80, proto: "HTTP", dur: 1.1, bIn: 42800, bOut: 19200, pSize: 1100, dir: "inbound", sev: "normal", det: "None", node: "gw-edge-01" },

  // Within 7D
  { offsetMs: 28 * HOUR, src: "10.0.20.24", dst: "198.51.100.40", sPort: 45120, dPort: 443, proto: "HTTPS", dur: 5.5, bIn: 146000, bOut: 98000, pSize: 1400, dir: "outbound", sev: "normal", det: "None", node: "srv-api-02" },
  { offsetMs: 52 * HOUR, src: "192.168.40.8", dst: "10.0.20.24", sPort: 55880, dPort: 22, proto: "SSH", dur: 18.2, bIn: 12400, bOut: 16800, pSize: 960, dir: "internal", sev: "normal", det: "None", node: "ws-eng-08" },
  { offsetMs: 76 * HOUR, src: "198.51.100.77", dst: "10.0.20.5", sPort: 53118, dPort: 53, proto: "UDP", dur: 0.12, bIn: 1620, bOut: 12400, pSize: 340, dir: "inbound", sev: "medium", cls: "Elevated DNS TXT Lookups", det: "Rule-based", node: "ext-dns" },
  { offsetMs: 98 * HOUR, src: "10.0.20.24", dst: "10.0.30.8", sPort: 41890, dPort: 5432, proto: "TCP", dur: 1.8, bIn: 164000, bOut: 248000, pSize: 1460, dir: "internal", sev: "normal", det: "None", node: "db-prod-01" },
  { offsetMs: 124 * HOUR, src: "10.0.10.12", dst: "198.51.100.90", sPort: 44780, dPort: 443, proto: "HTTPS", dur: 4.1, bIn: 84200, bOut: 132000, pSize: 1360, dir: "outbound", sev: "normal", det: "None", node: "srv-web-01" },
  { offsetMs: 148 * HOUR, src: "203.0.113.42", dst: "10.0.0.1", sPort: 50912, dPort: 31337, proto: "TCP", dur: 0.01, bIn: 760, bOut: 5800, pSize: 380, dir: "inbound", sev: "high", cls: "Port Scan Indicator", det: "Demo Heuristic", node: "ext-edge" },
];

export const RANGE_DURATION_MS: Record<TimeRangeKey, number> = {
  "1H": HOUR,
  "6H": 6 * HOUR,
  "24H": 24 * HOUR,
  "7D": 7 * 24 * HOUR,
};

function formatUtcTimestamp(epochMs: number): string {
  return new Date(epochMs).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export function getDemoNetworkEvents(): NetworkFlowEvent[] {
  return SEEDS.map((s, idx) => {
    const epochMs = REF_EPOCH_MS - s.offsetMs;
    return {
      id: `flw-${String(idx + 1).padStart(3, "0")}`,
      timestamp: formatUtcTimestamp(epochMs),
      epochMs,
      sourceIP: s.src,
      destIP: s.dst,
      sourcePort: s.sPort,
      destPort: s.dPort,
      protocol: s.proto,
      durationSec: s.dur,
      bytesIn: s.bIn,
      bytesOut: s.bOut,
      packetSize: s.pSize,
      direction: s.dir,
      severity: s.sev,
      classification: s.cls,
      detectorType: s.det,
      dataSource: "demo_fixture",
      sourceLabel: "Demo Fixture",
      relatedNodeId: s.node,
    };
  });
}

export function filterEventsByRange(events: NetworkFlowEvent[], range: TimeRangeKey): NetworkFlowEvent[] {
  const cutoff = REF_EPOCH_MS - RANGE_DURATION_MS[range];
  return events.filter((e) => e.epochMs >= cutoff);
}

export function computeTrafficSummary(events: NetworkFlowEvent[]): TrafficSummary {
  const flowCount = events.length;
  const totalBytesIn = events.reduce((acc, e) => acc + e.bytesIn, 0);
  const totalBytesOut = events.reduce((acc, e) => acc + e.bytesOut, 0);
  const avgDurationSec =
    flowCount > 0 ? Number((events.reduce((acc, e) => acc + e.durationSec, 0) / flowCount).toFixed(2)) : 0;
  const flaggedCount = events.filter((e) => e.severity !== "normal").length;

  return {
    flowCount,
    totalBytesIn,
    totalBytesOut,
    totalBytes: totalBytesIn + totalBytesOut,
    avgDurationSec,
    flaggedCount,
  };
}

export function computeProtocolSummary(events: NetworkFlowEvent[]): ProtocolSummary[] {
  const map = new Map<string, ProtocolSummary>();
  for (const e of events) {
    const existing = map.get(e.protocol) ?? { protocol: e.protocol, flows: 0, bytesIn: 0, bytesOut: 0, flagged: 0 };
    existing.flows += 1;
    existing.bytesIn += e.bytesIn;
    existing.bytesOut += e.bytesOut;
    if (e.severity !== "normal") existing.flagged += 1;
    map.set(e.protocol, existing);
  }
  return Array.from(map.values()).sort((a, b) => b.flows - a.flows);
}

export function computeDirectionSummary(events: NetworkFlowEvent[]): DirectionSummary[] {
  const order: NetworkDirection[] = ["inbound", "outbound", "internal"];
  return order.map((direction) => {
    const subset = events.filter((e) => e.direction === direction);
    return {
      direction,
      flows: subset.length,
      bytes: subset.reduce((acc, e) => acc + e.bytesIn + e.bytesOut, 0),
    };
  });
}

export function computeTrafficSeries(events: NetworkFlowEvent[], range: TimeRangeKey): TrafficSeriesPoint[] {
  const bucketCount = range === "7D" ? 7 : 6;
  const spanMs = RANGE_DURATION_MS[range];
  const bucketMs = spanMs / bucketCount;
  const startMs = REF_EPOCH_MS - spanMs;

  const buckets: TrafficSeriesPoint[] = Array.from({ length: bucketCount }, (_, i) => {
    const bStart = startMs + i * bucketMs;
    const d = new Date(bStart);
    const label =
      range === "7D"
        ? d.toISOString().slice(5, 10)
        : d.toISOString().slice(11, 16);
    return { label, inboundKB: 0, outboundKB: 0, flows: 0 };
  });

  for (const e of events) {
    if (e.epochMs < startMs || e.epochMs > REF_EPOCH_MS) continue;
    const rawIdx = Math.floor((e.epochMs - startMs) / bucketMs);
    const idx = Math.min(bucketCount - 1, Math.max(0, rawIdx));
    buckets[idx].inboundKB += Number((e.bytesIn / 1024).toFixed(1));
    buckets[idx].outboundKB += Number((e.bytesOut / 1024).toFixed(1));
    buckets[idx].flows += 1;
  }

  return buckets.map((b) => ({
    ...b,
    inboundKB: Number(b.inboundKB.toFixed(1)),
    outboundKB: Number(b.outboundKB.toFixed(1)),
  }));
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}
