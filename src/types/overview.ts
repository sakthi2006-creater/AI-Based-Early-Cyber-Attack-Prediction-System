import type { SeverityLevel } from "@/components/foundation";

export type TimeRangeKey = "1H" | "6H" | "24H" | "7D";
export type DataOrigin = "demo" | "historical" | "live";
export type NodeType = "gateway" | "server" | "workstation" | "database" | "sensor" | "external";
export type NodeStatus = "normal" | "suspicious" | "critical";
export type InvestigationStatus = "Unreviewed" | "Triaging" | "Escalated" | "Resolved";

export interface NetworkNode {
  id: string;
  label: string;
  ip: string;
  type: NodeType;
  status: NodeStatus;
  zone: string;
  x: number;
  y: number;
  anomalyScore: number;
  protocols: string[];
  connectionCount: number;
  bytesInMB: number;
  bytesOutMB: number;
  associatedEventIds: string[];
  notes: string;
}

export interface NetworkEdge {
  id: string;
  sourceId: string;
  targetId: string;
  protocol: string;
  port: number;
  volumeMB: number;
  status: NodeStatus;
  flaggedReason?: string;
}

export interface SecurityEvent {
  id: string;
  timestamp: string;
  title: string;
  category: string;
  severity: Exclude<SeverityLevel, "normal" | "suspicious" | "high-risk">;
  sourceNodeId: string;
  sourceIP: string;
  targetIP: string;
  protocol: string;
  port: number;
  status: InvestigationStatus;
  detectorType: "Rule-based" | "Demo Heuristic";
  route: string;
}

export interface ThreatCategoryItem {
  id: string;
  category: string;
  count: number;
  severity: Exclude<SeverityLevel, "normal" | "suspicious" | "high-risk">;
  route: string;
}

export interface TrafficBucket {
  time: string;
  inboundMB: number;
  outboundMB: number;
  anomalousFlows: number;
}

export interface ProtocolMetric {
  protocol: string;
  flows: number;
  anomalies: number;
}

export interface SuspiciousEntity {
  nodeId: string;
  label: string;
  ip: string;
  role: string;
  status: NodeStatus;
  score: number;
  eventCount: number;
  topIndicator: string;
  route: string;
}

export interface IncidentBucket {
  status: "Open" | "Investigating" | "Contained" | "Resolved";
  count: number;
  tone: "coral" | "amber" | "teal" | "green";
  route: string;
}

export interface OverviewPosture {
  level: "Guarded" | "Elevated" | "Critical" | "Nominal";
  summary: string;
  dataOrigin: DataOrigin;
  sourceLabel: string;
  configuredSources: string[];
  lastUpdated: string;
}

export interface OverviewMetricsSummary {
  totalFlows: number;
  detectedAnomalies: number;
  criticalThreats: number;
  activeIncidents: number;
  flowsDeltaLabel: string;
  anomaliesDeltaLabel: string;
}

export interface OverviewSnapshot {
  posture: OverviewPosture;
  metrics: OverviewMetricsSummary;
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  events: SecurityEvent[];
  threatCategories: ThreatCategoryItem[];
  trafficByRange: Record<TimeRangeKey, TrafficBucket[]>;
  protocolsByRange: Record<TimeRangeKey, ProtocolMetric[]>;
  suspiciousEntities: SuspiciousEntity[];
  incidents: IncidentBucket[];
}
