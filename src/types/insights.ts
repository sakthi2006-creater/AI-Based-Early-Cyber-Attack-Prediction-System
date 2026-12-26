import type { NetworkSeverity } from "@/types/network";

export type IndicatorType = "ipv4" | "domain" | "sha256";
export type IndicatorSourceKind = "local_observed" | "imported_local";

export interface ThreatIndicator {
  id: string;
  value: string;
  type: IndicatorType;
  sourceKind: IndicatorSourceKind;
  sourceLabel: string;
  firstSeen: string;
  lastSeen: string;
  relatedDetectionCount: number;
  relatedIncidentIds: string[];
  highestSeverity: NetworkSeverity;
  notes: string;
}

export type ReportCategoryId =
  | "security-overview"
  | "detection-activity"
  | "incident-summary"
  | "alert-triage"
  | "network-traffic"
  | "investigation-evidence"
  | "response-workflow";

export interface SecurityReportSnapshot {
  reportId: string;
  category: ReportCategoryId;
  title: string;
  generatedAt: string;
  provenance: "DEMO / SESSION REPORT";
  limitations: string[];
  sections: Array<{ heading: string; rows: Array<{ label: string; value: string }> }>;
  rawRecords: Record<string, unknown>[];
}

export interface ModelMetadata {
  name: string;
  version: string;
  type: string;
  trainingDatasetRef: string;
  trainedAt: string;
  status: "trained" | "not_trained";
}

export interface ModelEvaluationMetrics {
  accuracy?: number;
  precision?: number;
  recall?: number;
  f1Score?: number;
  rocAuc?: number;
  falsePositiveRate?: number;
}

export interface ApplicationPreferences {
  density: "comfortable" | "compact";
  defaultWorkspace: string;
  showDemoNotices: boolean;
  desktopNotifications: boolean;
  displayAlias: string;
}

export const DEFAULT_APP_PREFERENCES: ApplicationPreferences = {
  density: "comfortable",
  defaultWorkspace: "/watch/overview",
  showDemoNotices: true,
  desktopNotifications: false,
  displayAlias: "Local Session Analyst",
};
