import type { NetworkFlowEvent, NetworkSeverity, NetworkSourceType } from "@/types/network";

export type DetectionMethod = "RULE-BASED BASELINE";
export type DetectionReviewStatus = "New" | "Reviewing" | "Confirmed Indicator" | "False Positive";

export interface DetectionThresholds {
  minPacketSizeBytes: number;
  maxPacketSizeBytes: number;
  minDurationSec: number;
  maxDurationSec: number;
  outboundInboundRatio: number;
  minOutboundBytesForExfil: number;
  highRiskPorts: number[];
  portScanDistinctPorts: number;
}

export interface TriggeredRule {
  ruleId: string;
  title: string;
  weight: number;
  severity: Exclude<NetworkSeverity, "normal">;
  reason: string;
  falsePositiveNote: string;
  investigationStep: string;
}

export interface DetectionRecord {
  detectionId: string;
  sourceRecordId: string;
  timestamp: string;
  sourceIP: string;
  destIP: string;
  protocol: string;
  port: number;
  /** Deterministic heuristic rule score [0..1] — NOT a trained ML probability or confidence. */
  ruleScore: number;
  severity: NetworkSeverity;
  riskLabel: "Normal" | "Suspicious Indicator" | "High-Risk Indicator";
  detectionMethod: DetectionMethod;
  triggeredRuleIds: string[];
  triggeredRules: TriggeredRule[];
  explanation: string;
  missingEvidence: string[];
  dataOrigin: NetworkSourceType | "manual_entry";
  sourceLabel: string;
  features: {
    packetSize?: number;
    durationSec: number;
    bytesIn: number;
    bytesOut: number;
    outboundRatio: number;
    direction: NetworkFlowEvent["direction"];
  };
  reviewStatus: DetectionReviewStatus;
  analystNotes: string;
}

export type CategorySupportState = "INDICATOR_FOUND" | "NO_INDICATOR" | "INSUFFICIENT_TELEMETRY";

export interface AttackCategoryAssessment {
  id: string;
  category: string;
  supportState: CategorySupportState;
  detectorType: "Rule-based Baseline" | "Requires Additional Telemetry";
  evidenceSummary: string;
  missingTelemetry?: string;
  matchedRecordIds: string[];
  relatedSourceIPs: string[];
  relatedDestIPs: string[];
  highestSeverity: NetworkSeverity;
}

export interface MlDatasetColumn {
  name: string;
  inferredType: "numeric" | "string" | "mixed";
  missingCount: number;
  sampleValues: string[];
}

export interface MlDatasetSummary {
  fileName: string;
  fileSizeBytes: number;
  rowCount: number;
  columnCount: number;
  columns: MlDatasetColumn[];
  uploadedAt: string;
}
