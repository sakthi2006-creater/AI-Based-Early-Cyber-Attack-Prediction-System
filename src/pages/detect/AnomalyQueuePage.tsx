import * as React from "react";
import { RotateCcw, ShieldAlert, SlidersHorizontal } from "lucide-react";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import type { DetectionReviewStatus } from "@/types/detection";
import type { NetworkSeverity } from "@/types/network";
import { EmptyState, SearchField, SeverityBadge } from "@/components/foundation";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { DetectionDetailsPanel } from "@/components/detection/DetectionDetailsPanel";
import { LiveTelemetryFeedPanel } from "@/components/telemetry/LiveTelemetryFeedPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STATUS_OPTIONS: Array<"all" | DetectionReviewStatus> = [
  "all",
  "New",
  "Reviewing",
  "Confirmed Indicator",
  "False Positive",
];

const SEVERITY_OPTIONS: Array<"all" | NetworkSeverity> = ["all", "critical", "high", "medium", "low", "normal"];

export default function AnomalyQueuePage() {
  const { detections, updateDetectionReview } = useNetworkSession();
  const [search, setSearch] = React.useState("");
  const [severityFilter, setSeverityFilter] = React.useState<"all" | NetworkSeverity>("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | DetectionReviewStatus>("all");
  const [protocolFilter, setProtocolFilter] = React.useState("all");
  const [onlyFlagged, setOnlyFlagged] = React.useState(false);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const protocols = React.useMemo(
    () => ["all", ...Array.from(new Set(detections.map((d) => d.protocol))).sort()],
    [detections],
  );

  const queueCounts = React.useMemo(() => {
    return {
      total: detections.length,
      newCount: detections.filter((d) => d.reviewStatus === "New").length,
      reviewing: detections.filter((d) => d.reviewStatus === "Reviewing").length,
      confirmed: detections.filter((d) => d.reviewStatus === "Confirmed Indicator").length,
      falsePositive: detections.filter((d) => d.reviewStatus === "False Positive").length,
    };
  }, [detections]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return detections.filter((d) => {
      if (onlyFlagged && d.ruleScore === 0) return false;
      if (severityFilter !== "all" && d.severity !== severityFilter) return false;
      if (statusFilter !== "all" && d.reviewStatus !== statusFilter) return false;
      if (protocolFilter !== "all" && d.protocol !== protocolFilter) return false;
      if (q) {
        const hay = `${d.detectionId} ${d.sourceIP} ${d.destIP} ${d.protocol} ${d.triggeredRuleIds.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [detections, search, severityFilter, statusFilter, protocolFilter, onlyFlagged]);

  const selectedDetection =
    filtered.find((d) => d.detectionId === selectedId) ?? filtered[0] ?? null;

  const clearFilters = () => {
    setSearch("");
    setSeverityFilter("all");
    setStatusFilter("all");
    setProtocolFilter("all");
    setOnlyFlagged(false);
  };

  const severityCounts = React.useMemo(() => {
    return {
      critical: detections.filter((d) => d.severity === "critical").length,
      high: detections.filter((d) => d.severity === "high").length,
      medium: detections.filter((d) => d.severity === "medium").length,
      lowInfo: detections.filter((d) => d.severity === "low" || d.severity === "normal").length,
    };
  }, [detections]);

  return (
    <SocPageFrame>
      {/* Top Banner */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              02 DETECT / Anomaly Queue
            </span>
            <Badge variant="warning" className="font-mono text-[10px]">
              SESSION-ONLY TRIAGE
            </Badge>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground mt-1">
            Anomaly Triage Queue
          </h1>
          <p className="text-xs text-muted-foreground">
            Review, annotate, and classify rule-based baseline screening records. Changes are stored in browser memory only until backend persistence (Phase 10).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono shrink-0 rounded-lg border border-[#1C314D] bg-[#0B1728]/90 px-3.5 py-2">
          <span>Total: <strong className="text-foreground telemetry-num">{queueCounts.total}</strong></span>
          <span className="text-[#1C314D]">|</span>
          <span>New: <strong className="text-cs-electric telemetry-num">{queueCounts.newCount}</strong></span>
          <span>Reviewing: <strong className="text-cs-amber telemetry-num">{queueCounts.reviewing}</strong></span>
          <span>Confirmed: <strong className="text-cs-red telemetry-num">{queueCounts.confirmed}</strong></span>
          <span>FP: <strong className="text-cs-mint telemetry-num">{queueCounts.falsePositive}</strong></span>
        </div>
      </section>

      {/* Severity Summary Strip */}
      <section aria-label="Detection Severity Summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "CRITICAL", value: severityCounts.critical, tone: "border-t-[#F05C6C]", text: "text-[#F05C6C]" },
          { label: "HIGH", value: severityCounts.high, tone: "border-t-[#E8B45B]", text: "text-[#E8B45B]" },
          { label: "MEDIUM", value: severityCounts.medium, tone: "border-t-[#4E79FF]", text: "text-[#7695FF]" },
          { label: "LOW / INFO", value: severityCounts.lowInfo, tone: "border-t-[#55C6A1]", text: "text-[#55C6A1]" },
        ].map((card) => (
          <div
            key={card.label}
            className={cn(
              "rounded-xl border border-[#1C314D] border-t-2 bg-[#0B1728]/90 px-4 py-3 flex items-end justify-between gap-2 transition-colors hover:border-[#2E4F7D]",
              card.tone,
            )}
          >
            <div>
              <p className="font-mono text-[10px] tracking-wider text-muted-foreground">{card.label}</p>
              <p className={cn("text-2xl font-semibold telemetry-num mt-1 leading-none", card.text)}>{card.value}</p>
            </div>
            <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground/80">
              Detection Records
            </span>
          </div>
        ))}
      </section>

      {/* Filter Bar */}
      <section aria-label="Queue Filters" className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 px-4 py-3 flex flex-wrap items-center gap-3">
        <SlidersHorizontal className="h-4 w-4 text-cs-electric shrink-0" aria-hidden="true" />
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search ID, IP, rule..."
          className="h-9 w-56 text-xs"
        />
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as "all" | NetworkSeverity)}
          aria-label="Filter queue by severity"
          className="h-9 rounded-md border border-[#1C314D] bg-[#081321] px-3 text-xs font-mono text-foreground"
        >
          {SEVERITY_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s === "all" ? "All Severities" : s.toUpperCase()}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "all" | DetectionReviewStatus)}
          aria-label="Filter queue by review status"
          className="h-9 rounded-md border border-[#1C314D] bg-[#081321] px-3 text-xs font-mono text-foreground"
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s === "all" ? "All Statuses" : s}
            </option>
          ))}
        </select>
        <select
          value={protocolFilter}
          onChange={(e) => setProtocolFilter(e.target.value)}
          aria-label="Filter queue by protocol"
          className="h-9 rounded-md border border-[#1C314D] bg-[#081321] px-3 text-xs font-mono text-foreground"
        >
          {protocols.map((p) => (
            <option key={p} value={p}>
              {p === "all" ? "All Protocols" : p}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-2 text-xs font-mono text-muted-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={onlyFlagged}
            onChange={(e) => setOnlyFlagged(e.target.checked)}
            className="rounded border-input"
          />
          Flagged only
        </label>
        <Button variant="ghost" size="sm" onClick={clearFilters} className="ml-auto text-xs text-muted-foreground">
          <RotateCcw className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
          Reset
        </Button>
      </section>

      {/* Split-Pane Queue + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-7 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#1C314D] bg-[#081321]/70">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-cs-red" aria-hidden="true" />
              Priority Detection Queue
            </h2>
            <Badge variant="outline" className="font-mono text-[10px] border-[#2E4F7D] text-cs-electric">
              SORTED BY SEVERITY · {filtered.length}
            </Badge>
          </div>
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No detections match filters" description="Adjust or reset filters to inspect the queue." compact />
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[600px]">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-[#081321] border-b border-[#1C314D]">
                  <tr className="text-left">
                    {["ID", "Source → Dest", "Proto", "Score", "Rules", "Status"].map((h) => (
                      <th key={h} scope="col" className="px-3 py-2.5 font-mono text-[10px] uppercase text-muted-foreground whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C314D]/60">
                  {filtered.map((d) => (
                    <tr
                      key={d.detectionId}
                      onClick={() => setSelectedId(d.detectionId)}
                      className={cn(
                        "cursor-pointer transition-colors hover:bg-[#132540]",
                        selectedDetection?.detectionId === d.detectionId && "bg-[#4E79FF]/15 ring-1 ring-inset ring-[#4E79FF]/50",
                      )}
                    >
                      <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                        {d.detectionId}
                      </td>
                      <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                        <span className="text-cs-electric">{d.sourceIP}</span> → {d.destIP}
                      </td>
                      <td className="px-3 py-2.5 font-mono whitespace-nowrap">{d.protocol}:{d.port}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold telemetry-num">{d.ruleScore.toFixed(2)}</span>
                          <SeverityBadge level={d.severity} showIcon={false} className="px-1.5 py-0 text-[10px]" />
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[10px] text-muted-foreground whitespace-nowrap">
                        {d.triggeredRuleIds.length > 0 ? d.triggeredRuleIds.join(", ") : "None"}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-cs-electric whitespace-nowrap">
                        {d.reviewStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="xl:col-span-5">
          <DetectionDetailsPanel detection={selectedDetection} onUpdateReview={updateDetectionReview} />
        </div>
      </div>

      <LiveTelemetryFeedPanel mode="detect" />
    </SocPageFrame>
  );
}
