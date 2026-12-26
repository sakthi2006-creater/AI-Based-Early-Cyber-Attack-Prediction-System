import * as React from "react";
import { Download, FileSpreadsheet, Printer } from "lucide-react";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import { useOptionalAuth } from "@/app/providers/authState";
import { BackendSecurityReportsPanel } from "@/components/insights/BackendSecurityReportsPanel";
import { formatBytes } from "@/services/network";
import type { ReportCategoryId, SecurityReportSnapshot } from "@/types/insights";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const REPORT_CATEGORIES: Array<{ id: ReportCategoryId; label: string; description: string }> = [
  { id: "security-overview", label: "Security Overview Report", description: "Cross-workspace snapshot of flows, rule detections, incidents, and evidence." },
  { id: "detection-activity", label: "Detection Activity Report", description: "Rule-based baseline detections grouped by severity and rule ID." },
  { id: "incident-summary", label: "Incident Summary Report", description: "Lifecycle distribution and case identifiers in current session." },
  { id: "alert-triage", label: "Alert Triage Report", description: "Alerts derived from detections with current analyst triage status." },
  { id: "network-traffic", label: "Network Traffic Report", description: "Observed flow counts, inbound/outbound bytes, and protocol mix." },
  { id: "investigation-evidence", label: "Investigation & Evidence Report", description: "Session-only evidence items and analyst notes." },
  { id: "response-workflow", label: "Response Workflow Report", description: "Playbook checklist progress and human approval request decisions." },
];

export default function SecurityReportsPage() {
  const { isAuthenticated } = useOptionalAuth();
  if (isAuthenticated) {
    return <BackendSecurityReportsPanel />;
  }
  return <DemoSecurityReportsPage />;
}

function DemoSecurityReportsPage() {
  const { flows, detections, incidents, evidenceItems, playbookSessions, approvalRequests, alertTriage } = useNetworkSession();
  const [selectedCategory, setSelectedCategory] = React.useState<ReportCategoryId>("security-overview");

  const report = React.useMemo<SecurityReportSnapshot>(() => {
    const generatedAt = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";
    const meta = REPORT_CATEGORIES.find((c) => c.id === selectedCategory)!;
    const baseLimitations = [
      "Generated strictly from in-memory browser session and deterministic demo records.",
      "Not an official compliance audit, certification, or production telemetry report.",
      "No trained ML model metrics (Phase 12 pending) or MTTD/MTTR values are fabricated.",
    ];

    const flagged = detections.filter((d) => d.ruleScore > 0);
    const totalIn = flows.reduce((s, f) => s + f.bytesIn, 0);
    const totalOut = flows.reduce((s, f) => s + f.bytesOut, 0);

    if (selectedCategory === "detection-activity") {
      return {
        reportId: `RPT-${selectedCategory.toUpperCase()}`,
        category: selectedCategory,
        title: meta.label,
        generatedAt,
        provenance: "DEMO / SESSION REPORT",
        limitations: baseLimitations,
        sections: [
          {
            heading: "Detection Counts (Rule-Based Baseline)",
            rows: [
              { label: "Total Analysed", value: String(detections.length) },
              { label: "Flagged Indicators", value: String(flagged.length) },
              { label: "Critical / High", value: String(flagged.filter((d) => d.severity === "critical" || d.severity === "high").length) },
              { label: "False Positives Marked", value: String(detections.filter((d) => d.reviewStatus === "False Positive").length) },
            ],
          },
        ],
        rawRecords: flagged.map((d) => ({
          detectionId: d.detectionId,
          sourceIP: d.sourceIP,
          destIP: d.destIP,
          severity: d.severity,
          ruleScore: d.ruleScore,
          rules: d.triggeredRuleIds.join(";"),
          reviewStatus: d.reviewStatus,
        })),
      };
    }

    if (selectedCategory === "incident-summary") {
      return {
        reportId: `RPT-${selectedCategory.toUpperCase()}`,
        category: selectedCategory,
        title: meta.label,
        generatedAt,
        provenance: "DEMO / SESSION REPORT",
        limitations: baseLimitations,
        sections: [
          {
            heading: "Incident Lifecycle",
            rows: ["Open", "Investigating", "Contained", "Resolved", "Closed"].map((st) => ({
              label: st,
              value: String(incidents.filter((i) => i.status === st).length),
            })),
          },
        ],
        rawRecords: incidents.map((i) => ({
          incidentId: i.incidentId,
          title: i.title,
          severity: i.severity,
          status: i.status,
          detections: i.detectionIds.join(";"),
        })),
      };
    }

    if (selectedCategory === "alert-triage") {
      return {
        reportId: `RPT-${selectedCategory.toUpperCase()}`,
        category: selectedCategory,
        title: meta.label,
        generatedAt,
        provenance: "DEMO / SESSION REPORT",
        limitations: baseLimitations,
        sections: [
          {
            heading: "Alert Triage Distribution",
            rows: ["New", "Acknowledged", "Investigating", "Resolved"].map((st) => ({
              label: st,
              value: String(flagged.filter((a) => (alertTriage[a.detectionId] ?? "New") === st).length),
            })),
          },
        ],
        rawRecords: flagged.map((a) => ({
          detectionId: a.detectionId,
          severity: a.severity,
          triageStatus: alertTriage[a.detectionId] ?? "New",
          sourceIP: a.sourceIP,
          destIP: a.destIP,
        })),
      };
    }

    if (selectedCategory === "network-traffic") {
      return {
        reportId: `RPT-${selectedCategory.toUpperCase()}`,
        category: selectedCategory,
        title: meta.label,
        generatedAt,
        provenance: "DEMO / SESSION REPORT",
        limitations: baseLimitations,
        sections: [
          {
            heading: "Observed Traffic Volume",
            rows: [
              { label: "Total Flows", value: String(flows.length) },
              { label: "Inbound Bytes", value: formatBytes(totalIn) },
              { label: "Outbound Bytes", value: formatBytes(totalOut) },
              { label: "Total Transferred", value: formatBytes(totalIn + totalOut) },
            ],
          },
        ],
        rawRecords: flows.map((f) => ({
          id: f.id,
          sourceIP: f.sourceIP,
          destIP: f.destIP,
          protocol: f.protocol,
          port: f.destPort,
          bytesIn: f.bytesIn,
          bytesOut: f.bytesOut,
          dataSource: f.dataSource,
        })),
      };
    }

    if (selectedCategory === "investigation-evidence") {
      return {
        reportId: `RPT-${selectedCategory.toUpperCase()}`,
        category: selectedCategory,
        title: meta.label,
        generatedAt,
        provenance: "DEMO / SESSION REPORT",
        limitations: baseLimitations,
        sections: [
          {
            heading: "Session Evidence Collection",
            rows: [
              { label: "Total Collected Items", value: String(evidenceItems.length) },
              { label: "Flow References", value: String(evidenceItems.filter((e) => e.itemType === "flow").length) },
              { label: "Detection References", value: String(evidenceItems.filter((e) => e.itemType === "detection").length) },
            ],
          },
        ],
        rawRecords: evidenceItems.map((e) => ({
          evidenceId: e.evidenceId,
          itemType: e.itemType,
          recordId: e.recordId,
          provenance: e.provenance,
          note: e.note,
        })),
      };
    }

    if (selectedCategory === "response-workflow") {
      return {
        reportId: `RPT-${selectedCategory.toUpperCase()}`,
        category: selectedCategory,
        title: meta.label,
        generatedAt,
        provenance: "DEMO / SESSION REPORT",
        limitations: baseLimitations,
        sections: [
          {
            heading: "Playbooks & Approvals (Workflow Only)",
            rows: [
              { label: "Playbook Workflows Started", value: String(playbookSessions.length) },
              { label: "Approval Requests Total", value: String(approvalRequests.length) },
              { label: "Pending Review", value: String(approvalRequests.filter((r) => r.status === "Pending Review").length) },
              { label: "Approved (Not Executed)", value: String(approvalRequests.filter((r) => r.status === "Approved").length) },
            ],
          },
        ],
        rawRecords: approvalRequests.map((r) => ({
          requestId: r.requestId,
          incidentId: r.incidentId,
          category: r.category,
          status: r.status,
          reviewerNotes: r.reviewerNotes,
        })),
      };
    }

    // Security Overview default
    return {
      reportId: "RPT-SECURITY-OVERVIEW",
      category: "security-overview",
      title: meta.label,
      generatedAt,
      provenance: "DEMO / SESSION REPORT",
      limitations: baseLimitations,
      sections: [
        {
          heading: "Session Record Summary",
          rows: [
            { label: "Network Flows", value: String(flows.length) },
            { label: "Rule-Flagged Detections", value: String(flagged.length) },
            { label: "Incident Cases", value: String(incidents.length) },
            { label: "Collected Evidence", value: String(evidenceItems.length) },
            { label: "Pending Approvals", value: String(approvalRequests.filter((r) => r.status === "Pending Review").length) },
          ],
        },
      ],
      rawRecords: incidents.map((i) => ({
        incidentId: i.incidentId,
        severity: i.severity,
        status: i.status,
        title: i.title,
      })),
    };
  }, [selectedCategory, flows, detections, incidents, evidenceItems, playbookSessions, approvalRequests, alertTriage]);

  const download = (content: string, name: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    download(JSON.stringify(report, null, 2), `${report.reportId.toLowerCase()}.json`, "application/json");
  };

  const handleExportCsv = () => {
    if (report.rawRecords.length === 0) return;
    const keys = Object.keys(report.rawRecords[0]);
    const rows = report.rawRecords.map((rec) =>
      keys.map((k) => `"${String(rec[k] ?? "").replace(/"/g, '""')}"`).join(","),
    );
    download([keys.join(","), ...rows].join("\n"), `${report.reportId.toLowerCase()}.csv`, "text/csv;charset=utf-8;");
  };

  return (
    <SocPageFrame className="space-y-5">
      <section className="pb-4 border-b border-[#1C314D] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              05 INSIGHTS / Security Reports
            </span>
            <Badge variant="warning" className="text-[10px] font-mono">
              DEMO / SESSION REPORT
            </Badge>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Security Reports</h1>
          <p className="text-xs text-muted-foreground max-w-2xl">
            Build previewable CSV, JSON, and printable reports directly from actual session records with explicit provenance and limitations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" className="h-9 text-xs border-[#2E4F7D] bg-[#0B1728]" onClick={handleExportJson}>
            <Download className="h-3.5 w-3.5 mr-1.5" /> Export JSON
          </Button>
          <Button variant="outline" size="sm" className="h-9 text-xs border-[#2E4F7D] bg-[#0B1728]" onClick={handleExportCsv} disabled={report.rawRecords.length === 0}>
            <Download className="h-3.5 w-3.5 mr-1.5" /> Export CSV
          </Button>
          <Button variant="outline" size="sm" className="h-9 text-xs border-[#2E4F7D] bg-[#0B1728]" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5 mr-1.5" /> Print
          </Button>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-4 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 divide-y divide-[#1C314D]/60 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-[#081321]/70">
            <span className="text-xs font-semibold uppercase tracking-wider text-foreground">Report Categories</span>
            <Badge variant="outline" className="font-mono text-[10px] border-[#2E4F7D] text-cs-electric">
              {REPORT_CATEGORIES.length} REPORTS
            </Badge>
          </div>
          {REPORT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`w-full text-left px-4 py-3.5 transition-colors ${
                selectedCategory === cat.id
                  ? "bg-cs-blue/12 border-l-2 border-l-cs-blue"
                  : "border-border bg-card hover:bg-surface-elevated/60"
              }`}
            >
              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <FileSpreadsheet className="h-3.5 w-3.5 text-cs-electric shrink-0" aria-hidden="true" />
                {cat.label}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{cat.description}</p>
            </button>
          ))}
        </div>

        <section aria-label="Report Preview" className="xl:col-span-8 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-4">
          <div className="border-b border-border pb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] text-cs-electric uppercase">{report.reportId}</p>
              <h2 className="text-base font-semibold text-foreground mt-0.5">{report.title}</h2>
              <p className="font-mono text-[11px] text-muted-foreground">Generated: {report.generatedAt}</p>
            </div>
            <Badge variant="warning" className="font-mono text-[10px]">{report.provenance}</Badge>
          </div>

          {report.sections.map((sec) => (
            <div key={sec.heading} className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{sec.heading}</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {sec.rows.map((r) => (
                  <div key={r.label} className="rounded-md border border-border bg-surface-sunken px-3 py-2">
                    <p className="font-mono text-[10px] uppercase text-muted-foreground">{r.label}</p>
                    <p className="text-lg font-semibold text-foreground telemetry-num mt-0.5">{r.value}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}

          <div className="rounded-md border border-cs-amber/35 bg-cs-amber/10 p-3 space-y-1 text-[11px] text-cs-amber">
            <p className="font-mono uppercase text-[10px]">Report Limitations</p>
            <ul className="list-disc pl-4 space-y-0.5">
              {report.limitations.map((l, i) => <li key={i}>{l}</li>)}
            </ul>
          </div>

          <p className="font-mono text-[11px] text-muted-foreground">
            Exportable rows: <strong className="text-foreground telemetry-num">{report.rawRecords.length}</strong>
          </p>
        </section>
      </div>
    </SocPageFrame>
  );
}
