import * as React from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import { useOptionalAuth } from "@/app/providers/authState";
import { BackendAnalyticsPanel } from "@/components/insights/BackendAnalyticsPanel";
import { computeProtocolSummary, formatBytes } from "@/services/network";
import { DemoDataBadge } from "@/components/foundation";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Button } from "@/components/ui/button";

const TOOLTIP_STYLE = {
  backgroundColor: "#141F33",
  border: "1px solid #293851",
  borderRadius: "8px",
  fontFamily: "Inter, sans-serif",
  fontSize: "12px",
  color: "#EDF2FA",
};

export default function AnalyticsPage() {
  const { isAuthenticated } = useOptionalAuth();
  if (isAuthenticated) {
    return <BackendAnalyticsPanel />;
  }
  return <DemoAnalyticsPage />;
}

function DemoAnalyticsPage() {
  const { flows, detections, incidents, approvalRequests, alertTriage } = useNetworkSession();

  const severityCounts = React.useMemo(() => {
    const levels = [
      { key: "critical", label: "Critical", color: "#F05C6C" },
      { key: "high", label: "High", color: "#D84455" },
      { key: "medium", label: "Medium", color: "#E8B45B" },
      { key: "low", label: "Low", color: "#7695FF" },
      { key: "normal", label: "Normal", color: "#55C6A1" },
    ];
    return levels.map((l) => ({
      ...l,
      count: detections.filter((d) => d.severity === l.key).length,
    }));
  }, [detections]);

  const protocolData = React.useMemo(() => computeProtocolSummary(flows), [flows]);

  const incidentData = React.useMemo(
    () =>
      ["Open", "Investigating", "Contained", "Resolved", "Closed"].map((status) => ({
        status,
        count: incidents.filter((i) => i.status === status).length,
      })),
    [incidents],
  );

  const approvalData = React.useMemo(
    () =>
      ["Pending Review", "Approved", "Rejected", "Cancelled"].map((status) => ({
        status,
        count: approvalRequests.filter((r) => r.status === status).length,
      })),
    [approvalRequests],
  );

  const triageData = React.useMemo(() => {
    const flagged = detections.filter((d) => d.ruleScore > 0);
    return ["New", "Acknowledged", "Investigating", "Resolved"].map((st) => ({
      status: st,
      count: flagged.filter((a) => (alertTriage[a.detectionId] ?? "New") === st).length,
    }));
  }, [detections, alertTriage]);

  const totalBytes = flows.reduce((s, f) => s + f.bytesIn + f.bytesOut, 0);

  const handleExportAnalytics = () => {
    const header = "detection_id,source_ip,dest_ip,protocol,port,severity,rule_score,review_status";
    const rows = detections.map((d) =>
      [d.detectionId, d.sourceIP, d.destIP, d.protocol, d.port, d.severity, d.ruleScore, d.reviewStatus].join(","),
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cybershield-session-analytics.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <SocPageFrame className="space-y-5">
      <section className="pb-4 border-b border-[#1C314D] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              05 INSIGHTS / Analytics
            </span>
            <DemoDataBadge description="All charts and distributions are calculated directly from current session records with zero random or fabricated values." />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Security Analytics</h1>
          <p className="text-xs text-muted-foreground max-w-2xl">
            Evidence-based distributions derived from {flows.length} flows ({formatBytes(totalBytes)}), {detections.length} detections, and {incidents.length} incidents.
          </p>
        </div>

        <Button variant="outline" size="sm" className="h-9 text-xs shrink-0 border-[#2E4F7D] bg-[#0B1728]" onClick={handleExportAnalytics}>
          <Download className="h-3.5 w-3.5 mr-1.5" /> Export CSV
        </Button>
      </section>

      {/* Featured Asymmetric Analytical Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <section className="xl:col-span-7 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="type-section-title">Detection Distribution by Severity</h2>
              <p className="text-[13px] text-muted-foreground mt-0.5">Counts across all current session rule-engine evaluations.</p>
            </div>
            <Link to="/detect/anomalies" className="text-[13px] font-medium text-cs-electric hover:underline shrink-0">Drill down →</Link>
          </div>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityCounts}>
                <CartesianGrid strokeDasharray="3 3" stroke="#293851" strokeOpacity={0.6} />
                <XAxis dataKey="label" stroke="#A3ADC0" fontSize={12} fontFamily="Inter, sans-serif" />
                <YAxis stroke="#A3ADC0" fontSize={12} fontFamily="Inter, sans-serif" allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" name="Records" radius={[6, 6, 0, 0]}>
                  {severityCounts.map((s) => <Cell key={s.key} fill={s.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-5 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="type-section-title">Protocol Distribution</h2>
              <p className="text-[13px] text-muted-foreground mt-0.5">Total vs rule-flagged flows per protocol.</p>
            </div>
            <Link to="/watch/traffic" className="text-[13px] font-medium text-cs-electric hover:underline shrink-0">Traffic →</Link>
          </div>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={protocolData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#293851" strokeOpacity={0.6} />
                <XAxis dataKey="protocol" stroke="#A3ADC0" fontSize={12} fontFamily="Inter, sans-serif" />
                <YAxis stroke="#A3ADC0" fontSize={12} fontFamily="Inter, sans-serif" allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="flows" name="Flows" fill="#4E79FF" radius={[5, 5, 0, 0]} />
                <Bar dataKey="flagged" name="Flagged" fill="#F05C6C" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Secondary Operational Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch region-divider pt-6">
        <section className="xl:col-span-6 space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="type-section-title">Incident Lifecycle Distribution</h2>
              <p className="text-[13px] text-muted-foreground mt-0.5">Case status progression in current session.</p>
            </div>
            <Link to="/respond/incidents" className="text-[13px] font-medium text-cs-electric hover:underline shrink-0">Cases →</Link>
          </div>
          <div className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={incidentData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#293851" strokeOpacity={0.6} />
                <XAxis dataKey="status" stroke="#A3ADC0" fontSize={12} fontFamily="Inter, sans-serif" />
                <YAxis stroke="#A3ADC0" fontSize={12} fontFamily="Inter, sans-serif" allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" name="Incidents" fill="#7695FF" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-6 space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="type-section-title">Alert Triage & Approvals</h2>
              <p className="text-[13px] text-muted-foreground mt-0.5">Human review queues across alerts and action requests.</p>
            </div>
            <Link to="/respond/approvals" className="text-[13px] font-medium text-cs-electric hover:underline shrink-0">Approvals →</Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-3">
              <p className="text-xs font-medium text-muted-foreground">Alert Triage Status</p>
              <div className="divide-y divide-[#1C314D]/60">
                {triageData.map((t) => (
                  <div key={t.status} className="flex items-center justify-between py-2 text-sm">
                    <span className="text-muted-foreground">{t.status}</span>
                    <span className="font-semibold text-foreground telemetry-num">{t.count}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-3">
              <p className="text-xs font-medium text-muted-foreground">Approval Requests</p>
              <div className="divide-y divide-[#1C314D]/60">
                {approvalData.map((a) => (
                  <div key={a.status} className="flex items-center justify-between py-2 text-[14px]">
                    <span className="text-muted-foreground">{a.status}</span>
                    <span className="font-semibold text-foreground telemetry-num">{a.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </SocPageFrame>
  );
}
