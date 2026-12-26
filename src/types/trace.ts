import type { NetworkSeverity } from "@/types/network";

export type EvidenceItemType = "flow" | "detection";
export type EvidenceProvenance = "demo_fixture" | "imported_csv" | "manual_entry";

export interface EvidenceItem {
  evidenceId: string;
  itemType: EvidenceItemType;
  recordId: string;
  title: string;
  timestamp: string;
  sourceIP: string;
  destIP: string;
  protocol: string;
  port: number;
  severity: NetworkSeverity;
  provenance: EvidenceProvenance;
  sourceLabel: string;
  note: string;
  collectedAt: string;
}
