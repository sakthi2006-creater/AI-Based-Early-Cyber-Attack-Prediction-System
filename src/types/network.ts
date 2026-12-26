import type { SeverityLevel } from "@/components/foundation";
import type { TimeRangeKey } from "@/types/overview";

export type NetworkDirection = "inbound" | "outbound" | "internal";
export type NetworkSourceType = "demo_fixture" | "imported_csv" | "api" | "websocket";
export type NetworkSeverity = Exclude<SeverityLevel, "suspicious" | "high-risk">;

export interface NetworkFlowEvent {
  id: string;
  timestamp: string;
  epochMs: number;
  sourceIP: string;
  destIP: string;
  sourcePort?: number;
  destPort: number;
  protocol: string;
  durationSec: number;
  bytesIn: number;
  bytesOut: number;
  packetSize?: number;
  direction: NetworkDirection;
  severity: NetworkSeverity;
  classification?: string;
  detectorType?: "Rule-based" | "Demo Heuristic" | "None";
  dataSource: NetworkSourceType;
  sourceLabel: string;
  relatedNodeId?: string;
}

export interface TrafficSummary {
  flowCount: number;
  totalBytesIn: number;
  totalBytesOut: number;
  totalBytes: number;
  avgDurationSec: number;
  flaggedCount: number;
}

export interface ProtocolSummary {
  protocol: string;
  flows: number;
  bytesIn: number;
  bytesOut: number;
  flagged: number;
}

export interface DirectionSummary {
  direction: NetworkDirection;
  flows: number;
  bytes: number;
}

export interface TrafficSeriesPoint {
  label: string;
  inboundKB: number;
  outboundKB: number;
  flows: number;
}

export type CsvRequiredField =
  | "sourceIP"
  | "destIP"
  | "protocol"
  | "destPort"
  | "durationSec"
  | "bytesIn"
  | "bytesOut";

export type CsvOptionalField = "sourcePort" | "packetSize" | "timestamp" | "direction";
export type CsvFieldKey = CsvRequiredField | CsvOptionalField;
export type CsvColumnMapping = Partial<Record<CsvFieldKey, string>>;

export interface CsvRowIssue {
  rowNumber: number;
  field: string;
  message: string;
  rawValue?: string;
}

export interface CsvImportSummary {
  fileName: string;
  fileSizeBytes: number;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  headers: string[];
  mapping: CsvColumnMapping;
  missingRequiredHeaders: CsvRequiredField[];
  issues: CsvRowIssue[];
  records: NetworkFlowEvent[];
  importedAt: string;
}

/** Future backend API provider contract (Phase 9–13). */
export interface NetworkDataProvider {
  readonly sourceType: NetworkSourceType;
  getFlows(range: TimeRangeKey): Promise<NetworkFlowEvent[]>;
}

/** Future WebSocket stream provider contract (Phase 13). */
export interface NetworkEventStreamProvider {
  readonly status: "connected" | "disconnected" | "not_configured";
  subscribe(onEvent: (event: NetworkFlowEvent) => void): () => void;
}
