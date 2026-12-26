import type { ActionApprovalRequest, IncidentCase } from "@/types/respond";

/**
 * Deterministic initial demo incidents referencing existing fixture detection IDs.
 * Zero Math.random() calls. Clearly labeled as session-only demo records.
 */
export function getInitialDemoIncidents(): IncidentCase[] {
  return [
    {
      incidentId: "INC-2026-001",
      title: "Perimeter watch-port probing & egress ratio review",
      description:
        "Deterministic demo case referencing detection det-flw-001 (203.0.113.42 → 10.0.0.1, TCP:4444). Requires manual verification before any containment decision.",
      severity: "critical",
      status: "Investigating",
      createdAt: "2026-12-21 15:28:00 UTC",
      updatedAt: "2026-12-21 15:30:00 UTC",
      sourceOrigin: "demo_fixture",
      relatedIPs: ["203.0.113.42", "10.0.0.1"],
      detectionIds: ["det-flw-001"],
      evidenceIds: [],
      activity: [
        {
          id: "act-101",
          timestamp: "2026-12-21 15:28:00 UTC",
          action: "Incident seeded",
          detail: "Deterministic demo incident created referencing rule-based detection det-flw-001.",
        },
        {
          id: "act-102",
          timestamp: "2026-12-21 15:30:00 UTC",
          action: "Status set to Investigating",
          detail: "Awaiting analyst validation of perimeter watch-port activity.",
        },
      ],
    },
    {
      incidentId: "INC-2026-002",
      title: "Corporate workstation SSH volume & egress ratio check",
      description:
        "Deterministic demo case referencing detection det-flw-002 (192.168.40.14 → 10.0.20.24, SSH:22). Target host auth logs are required to verify whether brute force occurred.",
      severity: "high",
      status: "Open",
      createdAt: "2026-12-21 15:25:00 UTC",
      updatedAt: "2026-12-21 15:25:00 UTC",
      sourceOrigin: "demo_fixture",
      relatedIPs: ["192.168.40.14", "10.0.20.24"],
      detectionIds: ["det-flw-002"],
      evidenceIds: [],
      activity: [
        {
          id: "act-201",
          timestamp: "2026-12-21 15:25:00 UTC",
          action: "Incident seeded",
          detail: "Deterministic demo incident created referencing rule-based detection det-flw-002.",
        },
      ],
    },
  ];
}

export function getInitialDemoApprovals(): ActionApprovalRequest[] {
  return [
    {
      requestId: "APR-2026-001",
      incidentId: "INC-2026-001",
      category: "IP Blocking Review",
      description: "Review whether 203.0.113.42 should be submitted to perimeter firewall team for temporary blocking.",
      reason: "Triggered RB-PORT-001 (TCP:4444) and RB-EGR-004 in demo fixture. Requires human verification.",
      evidenceSummary: "Linked detection: det-flw-001 (RULE-BASED BASELINE).",
      requestedBy: "Demo Session Analyst (Unauthenticated)",
      createdAt: "2026-12-21 15:30:00 UTC",
      status: "Pending Review",
      reviewerNotes: "",
    },
  ];
}
