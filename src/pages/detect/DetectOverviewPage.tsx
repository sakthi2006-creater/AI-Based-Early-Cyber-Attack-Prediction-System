import * as React from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import { MissionControlContext } from "@/app/providers/missionControlState";
import { useTelemetry } from "@/app/providers/telemetryState";
import { SystemHealthStrip } from "@/components/overview/SystemHealthStrip";
import { AiDetectionEngineCard } from "@/components/detection/AiDetectionEngineCard";
import { ObservedThreatMapCard } from "@/components/detection/ObservedThreatMapCard";
import { SelectedAlertInspector } from "@/components/detection/SelectedAlertInspector";
import { ManualAnalysisForm } from "@/components/detection/ManualAnalysisForm";
import { DemoDataBadge, SearchField, SeverityBadge } from "@/components/foundation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { NetworkSeverity } from "@/types/network";

const DIST_COLORS = ["#4E79FF", "#5BC0EB", "#E8B45B", "#F05C6C", "#55C6A1", "#7695FF"];
const SEVERITY_TABS: Array<{ key: "all" | NetworkSeverity; label: string }> = [
  { key: "all", label: "All" },
  { key: "critical", label: "Critical" },
  { key: "high", label: "High" },
  { key: "medium", label: "Medium" },
  { key: "low", label: "Low" },
  { key: "normal", label: "Normal" },
];

export default function DetectOverviewPage() {
  const { detections, importedSummary, addManualFlow, updateDetectionReview } = useNetworkSession();
  const mc = React.useContext(MissionControlContext);
  const status = mc?.status ?? { appStatus: "ready", backendHealth: "offline" };
  const { sourceState } = useTelemetry();

  const [selectedId, setSelectedId] = React.useState<string | null>(detections[0]?.detectionId ?? null);
  const [severityFilter, setSeverityFilter] = React.useState<"all" | NetworkSeverity>("all");
  const [search, setSearch] = React.useState("");
  const [manualOpen, setManualOpen] = React.useState(false);

  const counts = React.useMemo(() => {
    const critical = detections.filter((d) => d.severity === "critical").length;
    const high = detections.filter((d) => d.severity === "high").length;
    const medium = detections.filter((d) => d.severity === "medium").length;
    const lowOrNormal = detections.filter((d) => d.severity === "low" || d.severity === "normal").length;
    const flagged = detections.filter((d) => d.ruleScore > 0).length;
    return { total: detections.length, critical, high, medium, lowOrNormal, flagged };
  }, [detections]);

  // Real time-bucket trend derived strictly from actual detection timestamps
  const trendData = React.useMemo(() => {
    const buckets = new Map<string, { label: string; count: number; flagged: number }>();
    for (const d of detections) {
      const hour = d.timestamp.slice(11, 13) || "00";
      const label = `${hour}:00`;
      const prev = buckets.get(label) ?? { label, count: 0, flagged: 0 };
      prev.count += 1;
      if (d.ruleScore > 0) prev.flagged += 1;
      buckets.set(label, prev);
    }
    return Array.from(buckets.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [detections]);

  // Real classification distribution derived strictly from triggered rule titles
  const categoryData = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const d of detections) {
      if (d.triggeredRules.length === 0) {
        map.set("Normal / Unflagged", (map.get("Normal / Unflagged") ?? 0) + 1);
      } else {
        const key = d.triggeredRules[0].title;
        map.set(key, (map.get(key) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [detections]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return detections.filter((d) => {
      if (severityFilter !== "all" && d.severity !== severityFilter) return false;
      if (q) {
        const hay = `${d.detectionId} ${d.sourceIP} ${d.destIP} ${d.protocol} ${d.riskLabel} ${d.triggeredRuleIds.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [detections, severityFilter, search]);

  const selectedDetection =
    filtered.find((d) => d.detectionId === selectedId) ??
    filtered.find((d) => d.ruleScore > 0) ??
    filtered[0] ??
    null;

  return (
    <div className="mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-6 py-4 space-y-4">
      {/* Shared System Health Strip */}
      <SystemHealthStrip
        appStatus={status.appStatus}
        backendHealth={status.backendHealth}
        telemetryState={sourceState}
        mlStatusLabel="ML: Rule baseline active"
      />

      {/* Page Header & Honest Provenance (keeps exact heading for existing tests) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-tight text-[#EDF2FA]">
            Detection Overview & Manual Screening
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <Badge variant="info" className="text-[11px] font-medium">RULE-BASED BASELINE</Badge>
            {importedSummary ? (
              <Badge variant="warning" className="text-[11px] font-medium">CSV Included ({importedSummary.validRows})</Badge>
            ) : (
              <DemoDataBadge description="Deterministic rule-based screening over demo session records. Not a trained ML model." />
            )}
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setManualOpen((v) => !v)}
          className="h-9 gap-1.5 border-[#4E79FF]/45 bg-[#0F203B] text-[#7695FF] hover:bg-[#4E79FF]/15 text-[13px]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          {manualOpen ? "Hide screener" : "Open screener"}
          {manualOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </Button>
      </div>

      {/* Collapsible Manual Flow Screener Tool */}
      {manualOpen && (
        <section className="rounded-xl border border-[#4E79FF]/35 bg-[#0A1529] p-4 sm:p-5">
          <ManualAnalysisForm
            onAnalyze={(flow) => {
              const det = addManualFlow(flow);
              setSelectedId(det.detectionId);
              return det;
            }}
          />
        </section>
      )}

      {/* 5 Severity Summary Panels */}
      <section aria-label="Detection Summary" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-[#223656] border-t-2 border-t-[#4E79FF] bg-[#0E192D]/95 px-4 py-3 flex items-center gap-3">
          <ShieldAlert className="h-6 w-6 text-[#7695FF] shrink-0" aria-hidden="true" />
          <div>
            <div className="text-[11px] font-medium text-[#A3ADC0]">Total Detections</div>
            <div className="text-[24px] font-bold text-[#EDF2FA] telemetry-num leading-tight">{counts.total}</div>
          </div>
        </div>
        <div className="rounded-xl border border-[#4A2030] border-t-2 border-t-[#F05C6C] bg-[#1A1322]/90 px-4 py-3 flex items-center gap-3">
          <AlertOctagon className="h-6 w-6 text-[#F05C6C] shrink-0" aria-hidden="true" />
          <div>
            <div className="text-[11px] font-medium text-[#A3ADC0]">Critical</div>
            <div className="text-[24px] font-bold text-[#F05C6C] telemetry-num leading-tight">{counts.critical}</div>
          </div>
        </div>
        <div className="rounded-xl border border-[#4B3A20] border-t-2 border-t-[#E8B45B] bg-[#1E1A18]/90 px-4 py-3 flex items-center gap-3">
          <AlertTriangle className="h-6 w-6 text-[#E8B45B] shrink-0" aria-hidden="true" />
          <div>
            <div className="text-[11px] font-medium text-[#A3ADC0]">High</div>
            <div className="text-[24px] font-bold text-[#E8B45B] telemetry-num leading-tight">{counts.high}</div>
          </div>
        </div>
        <div className="rounded-xl border border-[#1E3B5C] border-t-2 border-t-[#5BC0EB] bg-[#0E1C2E]/90 px-4 py-3 flex items-center gap-3">
          <Info className="h-6 w-6 text-[#5BC0EB] shrink-0" aria-hidden="true" />
          <div>
            <div className="text-[11px] font-medium text-[#A3ADC0]">Medium</div>
            <div className="text-[24px] font-bold text-[#5BC0EB] telemetry-num leading-tight">{counts.medium}</div>
          </div>
        </div>
        <div className="rounded-xl border border-[#1E443B] border-t-2 border-t-[#55C6A1] bg-[#0E2023]/90 px-4 py-3 flex items-center gap-3 col-span-2 sm:col-span-1">
          <ShieldCheck className="h-6 w-6 text-[#55C6A1] shrink-0" aria-hidden="true" />
          <div>
            <div className="text-[11px] font-medium text-[#A3ADC0]">Low / Normal</div>
            <div className="text-[24px] font-bold text-[#55C6A1] telemetry-num leading-tight">{counts.lowOrNormal}</div>
          </div>
        </div>
      </section>

      {/* Main Layout: Left Analytics & Table (~70%) + Persistent Right Alert Inspector (~30%) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 space-y-4 min-w-0">
          {/* Upper Row: AI Detection Engine + Detection Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 min-w-0">
              <AiDetectionEngineCard
                backendHealth={status.backendHealth}
                totalAnalysed={counts.total}
                flaggedCount={counts.flagged}
                telemetryState={sourceState}
              />
            </div>
            <section className="lg:col-span-5 rounded-xl border border-[#223656] bg-[#0B172C]/95 p-5 flex flex-col">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="h-4.5 w-4.5 text-[#5BC0EB]" aria-hidden="true" />
                <h2 className="text-[17px] font-semibold tracking-tight text-[#EDF2FA]">Detection Trend</h2>
              </div>
              <div className="h-[195px] w-full flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="detTrendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4E79FF" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#4E79FF" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E304C" vertical={false} />
                    <XAxis dataKey="label" stroke="#8FA0BC" fontSize={11} tickLine={false} />
                    <YAxis stroke="#8FA0BC" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#0D1A30", border: "1px solid #2D456E", borderRadius: 8, color: "#EDF2FA", fontSize: 12 }} />
                    <Area type="monotone" dataKey="count" name="Evaluated" stroke="#4E79FF" fill="url(#detTrendGrad)" strokeWidth={2.2} />
                    <Area type="monotone" dataKey="flagged" name="Rule-flagged" stroke="#F05C6C" fillOpacity={0} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Middle Row: Observed Threat Relationships + Attack Category Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 min-w-0">
              <ObservedThreatMapCard
                detections={detections}
                onSelectIp={(ip) => setSearch(ip)}
              />
            </div>

            <section className="lg:col-span-5 rounded-xl border border-[#223656] bg-[#0B172C]/95 p-5 flex flex-col">
              <h2 className="text-[17px] font-semibold tracking-tight text-[#EDF2FA] mb-3">
                Category Distribution
              </h2>
              <div className="relative h-[160px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categoryData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={46} outerRadius={68} paddingAngle={2}>
                      {categoryData.map((c, idx) => (
                        <Cell key={c.name} fill={DIST_COLORS[idx % DIST_COLORS.length]} stroke="#0B172C" strokeWidth={2} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: "#0D1A30", border: "1px solid #2D456E", borderRadius: 8, color: "#EDF2FA", fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[20px] font-bold text-[#EDF2FA] telemetry-num leading-none">{counts.total}</span>
                  <span className="text-[10px] text-[#8FA0BC] uppercase">records</span>
                </div>
              </div>
              <div className="mt-3 space-y-1.5 text-[12px]">
                {categoryData.slice(0, 4).map((c, idx) => (
                  <div key={c.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[#CBD5E6] truncate">
                      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: DIST_COLORS[idx % DIST_COLORS.length] }} />
                      <span className="truncate">{c.name}</span>
                    </span>
                    <span className="font-mono text-[#A3ADC0] shrink-0">{Math.round((c.value / Math.max(counts.total, 1)) * 100)}%</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Bottom Row: Recent Threat Detections Analyst Table */}
          <section className="rounded-xl border border-[#223656] bg-[#0B172C]/95 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#1A2D4A] flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[17px] font-semibold tracking-tight text-[#EDF2FA]">Recent Threat Detections</h2>
              <div className="flex flex-wrap items-center gap-2">
                <div role="tablist" aria-label="Filter detections by severity" className="flex items-center rounded-lg border border-[#223656] bg-[#071122] p-0.5 overflow-x-auto">
                  {SEVERITY_TABS.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      role="tab"
                      aria-selected={severityFilter === t.key}
                      onClick={() => setSeverityFilter(t.key)}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors",
                        severityFilter === t.key ? "bg-[#1A44A8] text-[#EDF2FA]" : "text-[#9FB0CA] hover:text-[#EDF2FA]",
                      )}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <SearchField value={search} onChange={setSearch} placeholder="Search detections..." className="h-8 w-44 text-xs" />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-[#1A2D4A] bg-[#081224] text-left text-[11px] font-semibold uppercase tracking-wider text-[#8FA0BC]">
                    <th scope="col" className="px-4 py-2.5 whitespace-nowrap">Time</th>
                    <th scope="col" className="px-4 py-2.5 whitespace-nowrap">Detection</th>
                    <th scope="col" className="px-4 py-2.5 whitespace-nowrap">Source</th>
                    <th scope="col" className="px-4 py-2.5 whitespace-nowrap">Destination</th>
                    <th scope="col" className="px-4 py-2.5 whitespace-nowrap">Score</th>
                    <th scope="col" className="px-4 py-2.5 whitespace-nowrap">Severity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#16253E]">
                  {filtered.slice(0, 12).map((d) => (
                    <tr
                      key={d.detectionId}
                      tabIndex={0}
                      onClick={() => setSelectedId(d.detectionId)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedId(d.detectionId);
                        }
                      }}
                      className={cn(
                        "cursor-pointer transition-colors hover:bg-[#13233E] focus:outline-none focus-visible:bg-[#162B52]",
                        selectedDetection?.detectionId === d.detectionId && "bg-[#162B52]/75",
                      )}
                    >
                      <td className="px-4 py-2.5 font-mono text-[12px] text-[#A3ADC0] whitespace-nowrap tabular-nums">{d.timestamp.slice(11, 19)}</td>
                      <td className="px-4 py-2.5 font-medium text-[#EDF2FA] whitespace-nowrap">{d.riskLabel}</td>
                      <td className="px-4 py-2.5 font-mono text-[12px] text-[#7695FF] whitespace-nowrap">{d.sourceIP}</td>
                      <td className="px-4 py-2.5 font-mono text-[12px] text-[#CBD5E6] whitespace-nowrap">{d.destIP}</td>
                      <td className="px-4 py-2.5 font-mono text-[12px] tabular-nums whitespace-nowrap">{d.ruleScore.toFixed(2)}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap"><SeverityBadge level={d.severity} showIcon={false} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Persistent Right-Side Selected Alert Inspector */}
        <div className="xl:col-span-4 xl:sticky xl:top-20 min-w-0">
          <SelectedAlertInspector
            detection={selectedDetection}
            onUpdateReview={updateDetectionReview}
          />
        </div>
      </div>
    </div>
  );
}
