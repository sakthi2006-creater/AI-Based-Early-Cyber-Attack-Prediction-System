import type { ResponsePlaybook } from "@/types/respond";

export const RESPONSE_PLAYBOOKS: ResponsePlaybook[] = [
  {
    playbookId: "PB-PORT-01",
    name: "Suspicious Port Activity",
    category: "Suspicious Port Activity",
    severity: "high",
    purpose: "Guide analysts in validating unusual destination port probes or watch-port connections before recommending containment.",
    triggerConditions: [
      "Rule RB-PORT-001 triggered on high-risk watch ports (e.g., 4444, 31337, 1337).",
      "Grouped flow telemetry indicates elevated destination port diversity from a single source IP.",
    ],
    validationSteps: [
      "Confirm whether the destination host legitimately runs a service on the flagged port.",
      "Review source IP history in TRACE IP Investigation and Traffic Explorer.",
      "Check whether the connection completed or was rejected by perimeter controls.",
    ],
    checklist: [
      { id: "pb1-s1", step: "Inspect related flow records in Traffic Explorer." },
      { id: "pb1-s2", step: "Verify listening service ownership on destination host." },
      { id: "pb1-s3", step: "Cross-check source IP activity in Attack Timeline." },
      { id: "pb1-s4", step: "Collect relevant flows into Evidence Center." },
      { id: "pb1-s5", step: "Document findings and submit approval request if containment is warranted." },
    ],
    evidenceToCollect: ["Flow records for source IP", "Destination service inventory", "Firewall allow/deny logs (when available)"],
    recommendedActions: [
      "Request manual network policy review for unexpected inbound ports.",
      "Request IP blocking review only after confirming malicious or unauthorized intent.",
    ],
    approvalRequirements: "Human approval via Action Approval is required before any IP blocking or firewall rule change.",
    escalationGuidance: "Escalate to the Security Administrator if probes target restricted database or core infrastructure segments.",
    completionCriteria: "All validation steps documented, false-positive status ruled out or confirmed, and any containment request logged.",
  },
  {
    playbookId: "PB-EXFIL-02",
    name: "Potential Data Exfiltration",
    category: "Potential Data Exfiltration",
    severity: "critical",
    purpose: "Assess unusually high outbound-to-inbound transfer ratios to distinguish authorized backups/uploads from potential data leakage.",
    triggerConditions: [
      "Rule RB-EGR-004 triggered (outbound >= 10 KB and ratio >= 5x inbound).",
      "Sustained outbound bytes to external or unexpected internal destinations.",
    ],
    validationSteps: [
      "Verify whether the source host has a scheduled backup, artifact upload, or software sync job.",
      "Confirm destination ownership via approved internal inventory (do not assume maliciousness).",
      "Review correlated flows across 24H and 7D windows.",
    ],
    checklist: [
      { id: "pb2-s1", step: "Validate outbound byte totals and duration in Traffic Explorer." },
      { id: "pb2-s2", step: "Confirm business owner of the source workstation or server." },
      { id: "pb2-s3", step: "Check for concurrent SSH or SMB activity from the same host." },
      { id: "pb2-s4", step: "Collect relevant flow and detection records as session evidence." },
      { id: "pb2-s5", step: "Escalate or request endpoint isolation review if unauthorized transfer is suspected." },
    ],
    evidenceToCollect: ["Outbound flow records", "Host baseline comparison", "Proxy/DLP logs (outside current phase)"],
    recommendedActions: [
      "Request additional investigation with host owner.",
      "Request endpoint isolation review if transfer is confirmed unauthorized.",
    ],
    approvalRequirements: "Disruptive isolation or blocking requests strictly require human approval.",
    escalationGuidance: "Escalate immediately to Incident Commander / Security Admin if regulated data exposure is suspected.",
    completionCriteria: "Transfer either verified as authorized or escalated with documented evidence and approval requests.",
  },
  {
    playbookId: "PB-SSH-03",
    name: "SSH Brute-Force Indicators",
    category: "SSH Brute-Force Indicators",
    severity: "high",
    purpose: "Structure verification of elevated SSH traffic or suspected repeated login attempts while accounting for missing auth-log telemetry.",
    triggerConditions: [
      "Rule RB-SSH-006 triggered on TCP:22 with elevated outbound bytes.",
      "Authentication failure logs (when integrated in later phases) show repeated failures.",
    ],
    validationSteps: [
      "Confirm whether the flow reflects authorized SCP/SFTP or Git-over-SSH activity.",
      "Obtain host SSH auth.log / journald records (flow metadata alone cannot confirm brute force).",
    ],
    checklist: [
      { id: "pb3-s1", step: "Inspect SSH flow volume and duration in Traffic Explorer." },
      { id: "pb3-s2", step: "Verify whether source host is an authorized admin jump box." },
      { id: "pb3-s3", step: "Record missing authentication-log evidence gap clearly." },
      { id: "pb3-s4", step: "Recommend MFA/key-only SSH policy review if password auth is enabled." },
    ],
    evidenceToCollect: ["SSH flow records", "Target host auth.log (external to current demo)", "Account access roster"],
    recommendedActions: [
      "Request account access restriction review if unauthorized login attempts are verified.",
      "Request manual network policy review to restrict SSH to management subnets.",
    ],
    approvalRequirements: "Account restriction or IP blocking requires explicit Action Approval review.",
    escalationGuidance: "Escalate if successful unauthorized login is confirmed in target host authentication logs.",
    completionCriteria: "SSH activity verified against authorized admin workflows or escalated with host log review request.",
  },
  {
    playbookId: "PB-SMB-04",
    name: "Suspicious Internal Communication (SMB)",
    category: "Suspicious Network Communication",
    severity: "medium",
    purpose: "Investigate unexpected internal host-to-host SMB (TCP:445) flows for potential lateral movement or misconfigured file sharing.",
    triggerConditions: [
      "Rule RB-LAT-005 triggered on internal TCP:445 traffic.",
    ],
    validationSteps: [
      "Verify whether source workstation normally accesses file shares on the destination host.",
      "Check endpoint security or Windows Event Logs for suspicious authentication patterns.",
    ],
    checklist: [
      { id: "pb4-s1", step: "Inspect internal peer relationships on Network Topology." },
      { id: "pb4-s2", step: "Verify workstation owner and authorized file-share mappings." },
      { id: "pb4-s3", step: "Document findings and collect supporting flow records." },
    ],
    evidenceToCollect: ["Internal SMB flow records", "Workstation-to-server peer list", "Endpoint auth logs (external)"],
    recommendedActions: [
      "Request additional investigation with IT operations.",
      "Request network segmentation review if peer access violates policy.",
    ],
    approvalRequirements: "Any segmentation or isolation change requires human approval.",
    escalationGuidance: "Escalate if multiple internal targets are contacted sequentially by one workstation.",
    completionCriteria: "Internal SMB connection confirmed authorized or routed for remediation review.",
  },
  {
    playbookId: "PB-DNS-05",
    name: "Unusual DNS Activity Review",
    category: "Unusual DNS Activity",
    severity: "medium",
    purpose: "Guide investigation of elevated DNS traffic when full DNS query-level telemetry (Zeek/Suricata) is needed.",
    triggerConditions: [
      "Elevated DNS (port 53) flow counts or asymmetric bytes observed.",
    ],
    validationSteps: [
      "Explicitly note that port 53 flow metadata alone cannot confirm DNS tunneling or TXT abuse.",
      "Request resolver query logs (qname, qtype, rcode) from authorized DNS infrastructure.",
    ],
    checklist: [
      { id: "pb5-s1", step: "Confirm resolver and external DNS peer IP in IP Investigation." },
      { id: "pb5-s2", step: "Note telemetry gap (Zeek dns.log / Suricata EVE DNS pending Phase 11)." },
      { id: "pb5-s3", step: "Request resolver log export for manual analyst inspection." },
    ],
    evidenceToCollect: ["DNS flow records", "DNS resolver query logs (external)"],
    recommendedActions: [
      "Request additional investigation using authoritative DNS resolver logs.",
    ],
    approvalRequirements: "Blocking DNS destinations requires human approval to avoid service disruption.",
    escalationGuidance: "Escalate if resolver logs reveal high-entropy subdomain tunneling patterns.",
    completionCriteria: "DNS telemetry reviewed or investigation parked pending resolver log integration.",
  },
];
