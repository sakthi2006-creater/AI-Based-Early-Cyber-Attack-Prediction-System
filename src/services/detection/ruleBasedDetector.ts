import type {
  AttackCategoryAssessment,
  DetectionRecord,
  DetectionThresholds,
  TriggeredRule,
} from "@/types/detection";
import type { NetworkFlowEvent, NetworkSeverity } from "@/types/network";

export const DEFAULT_DETECTION_THRESHOLDS: DetectionThresholds = {
  minPacketSizeBytes: 20,
  maxPacketSizeBytes: 8000,
  minDurationSec: 0.01,
  maxDurationSec: 300,
  outboundInboundRatio: 5,
  minOutboundBytesForExfil: 10000,
  highRiskPorts: [4444, 31337, 1337, 6667, 8888],
  portScanDistinctPorts: 3,
};

function severityFromScore(score: number): NetworkSeverity {
  if (score >= 0.75) return "critical";
  if (score >= 0.55) return "high";
  if (score >= 0.3) return "medium";
  if (score > 0) return "low";
  return "normal";
}

function riskLabelFromScore(score: number): DetectionRecord["riskLabel"] {
  if (score >= 0.55) return "High-Risk Indicator";
  if (score >= 0.25) return "Suspicious Indicator";
  return "Normal";
}

function buildMissingEvidence(event: NetworkFlowEvent): string[] {
  const missing: string[] = [
    "No trained ML model score available (Phase 12 pending).",
    "No packet payload inspection or application-layer logs.",
  ];
  if (event.packetSize === undefined) {
    missing.push("Packet size was not present in the source record.");
  }
  if (event.protocol === "SSH") {
    missing.push("Authentication failure logs are required to confirm brute-force activity.");
  }
  if (event.protocol === "DNS") {
    missing.push("DNS query names, qtypes (e.g., TXT), and response codes are required for DNS abuse analysis.");
  }
  return missing;
}

/**
 * Deterministic, explainable RULE-BASED BASELINE screening engine.
 * Contains ZERO Math.random() calls and does NOT represent a trained ML model.
 */
export function screenNetworkFlow(
  event: NetworkFlowEvent,
  thresholds: DetectionThresholds = DEFAULT_DETECTION_THRESHOLDS,
): DetectionRecord {
  const triggeredRules: TriggeredRule[] = [];
  const ratio = event.bytesIn > 0 ? Number((event.bytesOut / event.bytesIn).toFixed(2)) : event.bytesOut > 0 ? event.bytesOut : 0;

  if (thresholds.highRiskPorts.includes(event.destPort)) {
    triggeredRules.push({
      ruleId: "RB-PORT-001",
      title: "Unusual / High-Risk Destination Port",
      weight: 0.35,
      severity: "high",
      reason: `Destination port ${event.destPort} is listed in the configured high-risk watch ports.`,
      falsePositiveNote: "Custom internal tooling or test harnesses may legitimately listen on non-standard ports.",
      investigationStep: "Verify service ownership and listening process on the destination host.",
    });
  }

  if (
    event.packetSize !== undefined &&
    (event.packetSize < thresholds.minPacketSizeBytes || event.packetSize > thresholds.maxPacketSizeBytes)
  ) {
    triggeredRules.push({
      ruleId: "RB-PKT-002",
      title: "Abnormal Packet Size",
      weight: 0.25,
      severity: "medium",
      reason: `Packet size (${event.packetSize} B) falls outside the expected [${thresholds.minPacketSizeBytes}, ${thresholds.maxPacketSizeBytes}] B baseline.`,
      falsePositiveNote: "Jumbo frames (MTU > 1500) or small TCP keep-alives can trigger this rule.",
      investigationStep: "Check interface MTU configuration and inspect peer flow history.",
    });
  }

  if (event.durationSec < thresholds.minDurationSec || event.durationSec > thresholds.maxDurationSec) {
    triggeredRules.push({
      ruleId: "RB-DUR-003",
      title: "Extreme Connection Duration",
      weight: 0.2,
      severity: "medium",
      reason: `Connection duration (${event.durationSec}s) is outside the [${thresholds.minDurationSec}s, ${thresholds.maxDurationSec}s] window.`,
      falsePositiveNote: "Long-lived WebSocket/SSH tunnels or rapid health-check probes are common benign causes.",
      investigationStep: "Correlate connection duration with session count and destination host role.",
    });
  }

  if (event.bytesOut >= thresholds.minOutboundBytesForExfil && ratio >= thresholds.outboundInboundRatio) {
    triggeredRules.push({
      ruleId: "RB-EGR-004",
      title: "High Outbound-to-Inbound Transfer Ratio",
      weight: 0.3,
      severity: "high",
      reason: `Outbound volume (${event.bytesOut} B) is ${ratio}x inbound volume (${event.bytesIn} B), exceeding the ${thresholds.outboundInboundRatio}x ratio threshold.`,
      falsePositiveNote: "Authorized backups, file uploads, and software artifact pushes naturally exhibit high egress ratios.",
      investigationStep: "Confirm whether the source host has a scheduled backup or authorized transfer to this destination.",
    });
  }

  if (event.direction === "internal" && event.destPort === 445) {
    triggeredRules.push({
      ruleId: "RB-LAT-005",
      title: "Internal SMB (Port 445) Communication",
      weight: 0.2,
      severity: "medium",
      reason: "Internal host-to-host connection on SMB port 445 observed.",
      falsePositiveNote: "Windows file sharing and domain administration regularly use TCP 445.",
      investigationStep: "Verify whether the source workstation requires administrative or file-share access to the target.",
    });
  }

  if (event.destPort === 22 && event.bytesOut > 20000) {
    triggeredRules.push({
      ruleId: "RB-SSH-006",
      title: "Elevated SSH Traffic Volume",
      weight: 0.15,
      severity: "low",
      reason: `SSH flow transferred ${event.bytesOut} B outbound.`,
      falsePositiveNote: "SCP/SFTP transfers and Git-over-SSH operations produce higher byte counts.",
      investigationStep: "Review SSH authentication logs on the target server (not available in flow metadata alone).",
    });
  }

  const rawScore = triggeredRules.reduce((sum, r) => sum + r.weight, 0);
  const ruleScore = Number(Math.min(1, rawScore).toFixed(2));
  const severity = severityFromScore(ruleScore);
  const riskLabel = riskLabelFromScore(ruleScore);

  const explanation =
    triggeredRules.length === 0
      ? "No rule-based baseline thresholds were exceeded for this flow record."
      : `Triggered ${triggeredRules.length} baseline rule(s): ${triggeredRules.map((r) => `${r.ruleId} (${r.title})`).join(", ")}.`;

  return {
    detectionId: `det-${event.id}`,
    sourceRecordId: event.id,
    timestamp: event.timestamp,
    sourceIP: event.sourceIP,
    destIP: event.destIP,
    protocol: event.protocol,
    port: event.destPort,
    ruleScore,
    severity,
    riskLabel,
    detectionMethod: "RULE-BASED BASELINE",
    triggeredRuleIds: triggeredRules.map((r) => r.ruleId),
    triggeredRules,
    explanation,
    missingEvidence: buildMissingEvidence(event),
    dataOrigin: event.dataSource === "imported_csv" ? "imported_csv" : event.sourceLabel.startsWith("Manual") ? "manual_entry" : "demo_fixture",
    sourceLabel: event.sourceLabel,
    features: {
      packetSize: event.packetSize,
      durationSec: event.durationSec,
      bytesIn: event.bytesIn,
      bytesOut: event.bytesOut,
      outboundRatio: ratio,
      direction: event.direction,
    },
    reviewStatus: "New",
    analystNotes: "",
  };
}

export function screenNetworkBatch(
  events: NetworkFlowEvent[],
  thresholds: DetectionThresholds = DEFAULT_DETECTION_THRESHOLDS,
): DetectionRecord[] {
  return events.map((e) => screenNetworkFlow(e, thresholds));
}

function highestSeverity(records: DetectionRecord[]): NetworkSeverity {
  const rank: Record<NetworkSeverity, number> = { normal: 0, low: 1, medium: 2, high: 3, critical: 4 };
  let best: NetworkSeverity = "normal";
  for (const r of records) {
    if (rank[r.severity] > rank[best]) best = r.severity;
  }
  return best;
}

/**
 * Evidence-based attack indicator assessment.
 * Explicitly returns INSUFFICIENT_TELEMETRY when flow metadata alone cannot justify a category.
 */
export function assessAttackCategories(
  events: NetworkFlowEvent[],
  detections: DetectionRecord[],
  thresholds: DetectionThresholds = DEFAULT_DETECTION_THRESHOLDS,
): AttackCategoryAssessment[] {
  const detBySource = new Map(detections.map((d) => [d.sourceRecordId, d]));

  // 1. Port Scanning: group by sourceIP -> distinct destPorts
  const portsBySrc = new Map<string, { ports: Set<number>; ids: string[]; dsts: Set<string> }>();
  for (const e of events) {
    const entry = portsBySrc.get(e.sourceIP) ?? { ports: new Set(), ids: [], dsts: new Set() };
    entry.ports.add(e.destPort);
    entry.ids.push(e.id);
    entry.dsts.add(e.destIP);
    portsBySrc.set(e.sourceIP, entry);
  }
  const portScanIds: string[] = [];
  const portScanSrcs: string[] = [];
  const portScanDsts = new Set<string>();
  portsBySrc.forEach((info, src) => {
    if (info.ports.size >= thresholds.portScanDistinctPorts) {
      portScanSrcs.push(src);
      portScanIds.push(...info.ids);
      info.dsts.forEach((d) => portScanDsts.add(d));
    }
  });
  // Also include flows hitting explicit watch ports
  for (const d of detections) {
    if (d.triggeredRuleIds.includes("RB-PORT-001") && !portScanIds.includes(d.sourceRecordId)) {
      portScanIds.push(d.sourceRecordId);
      if (!portScanSrcs.includes(d.sourceIP)) portScanSrcs.push(d.sourceIP);
      portScanDsts.add(d.destIP);
    }
  }
  const portScanDets = portScanIds.map((id) => detBySource.get(id)).filter(Boolean) as DetectionRecord[];

  // 2. Data Exfiltration Indicators: RB-EGR-004
  const exfilDets = detections.filter((d) => d.triggeredRuleIds.includes("RB-EGR-004"));

  // 3. Lateral Movement Indicators: RB-LAT-005
  const lateralDets = detections.filter((d) => d.triggeredRuleIds.includes("RB-LAT-005"));

  // 4. DDoS Indicators: high flow concentration to same destination (>= 5 flows)
  const flowsByDst = new Map<string, NetworkFlowEvent[]>();
  for (const e of events) {
    const list = flowsByDst.get(e.destIP) ?? [];
    list.push(e);
    flowsByDst.set(e.destIP, list);
  }
  const ddosEvents = Array.from(flowsByDst.values()).filter((list) => list.length >= 6).flat();
  const ddosDets = ddosEvents.map((e) => detBySource.get(e.id)).filter(Boolean) as DetectionRecord[];

  // 5. Other Network Anomalies (RB-PKT-002 / RB-DUR-003 without exfil/port)
  const otherDets = detections.filter(
    (d) =>
      (d.triggeredRuleIds.includes("RB-PKT-002") || d.triggeredRuleIds.includes("RB-DUR-003")) &&
      !d.triggeredRuleIds.includes("RB-PORT-001") &&
      !d.triggeredRuleIds.includes("RB-EGR-004"),
  );

  return [
    {
      id: "cat-port-scan",
      category: "Port Scanning Indicators",
      supportState: portScanIds.length > 0 ? "INDICATOR_FOUND" : "NO_INDICATOR",
      detectorType: "Rule-based Baseline",
      evidenceSummary:
        portScanIds.length > 0
          ? `Grouped flow analysis & watch-port rule flagged ${portScanIds.length} record(s) across ${portScanSrcs.length} source host(s).`
          : "No source host exceeded the distinct destination port threshold or watch-port rule.",
      matchedRecordIds: portScanIds,
      relatedSourceIPs: portScanSrcs,
      relatedDestIPs: Array.from(portScanDsts),
      highestSeverity: portScanDets.length > 0 ? highestSeverity(portScanDets) : "normal",
    },
    {
      id: "cat-ddos",
      category: "DDoS Indicators",
      supportState: ddosEvents.length > 0 ? "INDICATOR_FOUND" : "NO_INDICATOR",
      detectorType: "Rule-based Baseline",
      evidenceSummary:
        ddosEvents.length > 0
          ? `Detected ${ddosEvents.length} concentrated flow record(s) targeting a single destination host (>= 6 flows in session window).`
          : "Flow concentration did not exceed the baseline threshold; packet-rate telemetry would improve accuracy.",
      missingTelemetry: "Packet-per-second (pps) and SYN/ACK flag counters are not present.",
      matchedRecordIds: ddosEvents.map((e) => e.id),
      relatedSourceIPs: Array.from(new Set(ddosEvents.map((e) => e.sourceIP))),
      relatedDestIPs: Array.from(new Set(ddosEvents.map((e) => e.destIP))),
      highestSeverity: ddosDets.length > 0 ? highestSeverity(ddosDets) : "normal",
    },
    {
      id: "cat-exfil",
      category: "Data Exfiltration Indicators",
      supportState: exfilDets.length > 0 ? "INDICATOR_FOUND" : "NO_INDICATOR",
      detectorType: "Rule-based Baseline",
      evidenceSummary:
        exfilDets.length > 0
          ? `${exfilDets.length} flow record(s) exceeded the ${thresholds.outboundInboundRatio}x outbound-to-inbound ratio threshold.`
          : "No flows exceeded outbound-to-inbound volume ratio thresholds.",
      matchedRecordIds: exfilDets.map((d) => d.sourceRecordId),
      relatedSourceIPs: Array.from(new Set(exfilDets.map((d) => d.sourceIP))),
      relatedDestIPs: Array.from(new Set(exfilDets.map((d) => d.destIP))),
      highestSeverity: exfilDets.length > 0 ? highestSeverity(exfilDets) : "normal",
    },
    {
      id: "cat-lateral",
      category: "Lateral Movement Indicators",
      supportState: lateralDets.length > 0 ? "INDICATOR_FOUND" : "NO_INDICATOR",
      detectorType: "Rule-based Baseline",
      evidenceSummary:
        lateralDets.length > 0
          ? `${lateralDets.length} internal SMB (TCP:445) flow(s) flagged for analyst verification.`
          : "No internal SMB (TCP:445) flows observed in the current dataset.",
      missingTelemetry: "Endpoint authentication and process-creation logs are required to confirm lateral movement.",
      matchedRecordIds: lateralDets.map((d) => d.sourceRecordId),
      relatedSourceIPs: Array.from(new Set(lateralDets.map((d) => d.sourceIP))),
      relatedDestIPs: Array.from(new Set(lateralDets.map((d) => d.destIP))),
      highestSeverity: lateralDets.length > 0 ? highestSeverity(lateralDets) : "normal",
    },
    {
      id: "cat-bruteforce",
      category: "Brute-force Indicators",
      supportState: "INSUFFICIENT_TELEMETRY",
      detectorType: "Requires Additional Telemetry",
      evidenceSummary: "Flow metadata alone cannot reliably identify failed authentication attempts.",
      missingTelemetry: "Requires SSH/RDP/HTTP authentication failure logs (e.g., auth.log, Windows Event ID 4625, or Suricata/Zeek auth records).",
      matchedRecordIds: [],
      relatedSourceIPs: [],
      relatedDestIPs: [],
      highestSeverity: "normal",
    },
    {
      id: "cat-dns",
      category: "Unusual DNS Activity",
      supportState: "INSUFFICIENT_TELEMETRY",
      detectorType: "Requires Additional Telemetry",
      evidenceSummary: "Basic port 53 byte counts cannot verify DNS tunneling, DGA domains, or TXT query abuse.",
      missingTelemetry: "Requires Zeek dns.log or Suricata EVE DNS events (query name, qtype, rcode).",
      matchedRecordIds: [],
      relatedSourceIPs: [],
      relatedDestIPs: [],
      highestSeverity: "normal",
    },
    {
      id: "cat-sqli",
      category: "SQL Injection Indicators",
      supportState: "INSUFFICIENT_TELEMETRY",
      detectorType: "Requires Additional Telemetry",
      evidenceSummary: "Network flow metadata contains no HTTP URI, query string, or payload inspection data.",
      missingTelemetry: "Requires WAF logs, HTTP request bodies, or IDS/Suricata application-layer alerts.",
      matchedRecordIds: [],
      relatedSourceIPs: [],
      relatedDestIPs: [],
      highestSeverity: "normal",
    },
    {
      id: "cat-other",
      category: "Other Network Anomalies",
      supportState: otherDets.length > 0 ? "INDICATOR_FOUND" : "NO_INDICATOR",
      detectorType: "Rule-based Baseline",
      evidenceSummary:
        otherDets.length > 0
          ? `${otherDets.length} flow record(s) triggered packet-size or connection-duration baseline rules.`
          : "No secondary packet-size or duration anomalies triggered.",
      matchedRecordIds: otherDets.map((d) => d.sourceRecordId),
      relatedSourceIPs: Array.from(new Set(otherDets.map((d) => d.sourceIP))),
      relatedDestIPs: Array.from(new Set(otherDets.map((d) => d.destIP))),
      highestSeverity: otherDets.length > 0 ? highestSeverity(otherDets) : "normal",
    },
  ];
}
