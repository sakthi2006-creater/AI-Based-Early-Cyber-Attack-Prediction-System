import * as React from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowRight, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import { assessAttackCategories } from "@/services/detection";
import { DemoDataBadge, SeverityBadge } from "@/components/foundation";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const DONUT_COLORS = ["#F05C6C", "#E8B45B", "#4E79FF", "#55C6A1"];

export default function AttackClassificationPage() {
  const { flows, detections } = useNetworkSession();
  const categories = React.useMemo(() => assessAttackCategories(flows, detections), [flows, detections]);

  const indicators = categories.filter((c) => c.supportState === "INDICATOR_FOUND");
  const insufficient = categories.filter((c) => c.supportState === "INSUFFICIENT_TELEMETRY");
  const clean = categories.filter((c) => c.supportState !== "INDICATOR_FOUND" && c.supportState !== "INSUFFICIENT_TELEMETRY");

  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const selected = categories.find((c) => c.id === selectedId) ?? indicators[0] ?? categories[0] ?? null;

  const chartData = React.useMemo(
    () => [
      { name: "Indicators", value: indicators.length, color: DONUT_COLORS[0] },
      { name: "Insufficient", value: insufficient.length, color: DONUT_COLORS[1] },
      { name: "Clear", value: clean.length, color: DONUT_COLORS[3] },
    ].filter((item) => item.value > 0),
    [indicators.length, insufficient.length, clean.length],
  );

  return (
    <SocPageFrame>
      {/* Header */}
      <section className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              02 DETECT / Attack Classification
            </span>
            <Badge variant="info" className="text-[10px] font-mono">
              Evidence-Based Rules
            </Badge>
            <DemoDataBadge description="Categories are evaluated from available flow metadata only. Unsupported categories explicitly report insufficient telemetry." />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Attack Indicator Classification
          </h1>
          <p className="text-xs text-muted-foreground max-w-2xl">
            Separates rule-based indicators from categories that cannot be substantiated without additional sensor or application logs. Suspect activity is never labeled as a confirmed attack.
          </p>
        </div>
      </section>

      {/* Top 4 Summary Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "RULE INDICATORS", value: indicators.length, sub: "OBSERVED FINDINGS", tone: "border-t-[#F05C6C]", text: "text-[#F05C6C]" },
          { label: "INSUFFICIENT TELEMETRY", value: insufficient.length, sub: "SENSOR REQUIRED", tone: "border-t-[#E8B45B]", text: "text-[#E8B45B]" },
          { label: "NO INDICATOR", value: clean.length, sub: "CLEAR CATEGORIES", tone: "border-t-[#55C6A1]", text: "text-[#55C6A1]" },
          { label: "TOTAL CATEGORIES", value: categories.length, sub: "EVALUATED MATRIX", tone: "border-t-[#4E79FF]", text: "text-[#7695FF]" },
        ].map((card) => (
          <div key={card.label} className={cn("rounded-xl border border-[#1C314D] border-t-2 bg-[#0B1728]/90 px-4 py-3 flex items-end justify-between gap-2", card.tone)}>
            <div>
              <p className="font-mono text-[10px] tracking-wider text-muted-foreground">{card.label}</p>
              <p className={cn("text-2xl font-semibold telemetry-num mt-1 leading-none", card.text)}>
                {String(card.value).padStart(2, "0")}
              </p>
            </div>
            <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground/80 hidden sm:inline">
              {card.sub}
            </span>
          </div>
        ))}
      </section>

      {/* Main Split Workspace: Evidence-backed Matrix + Classification Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 space-y-4">
          {/* Band 1: Active Rule-Based Indicators */}
          <section className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#1C314D] bg-[#081321]/70">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-cs-red" aria-hidden="true" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Rule-Based Indicators ({indicators.length})
                </h2>
              </div>
              <Badge variant="outline" className="font-mono text-[10px] border-[#2E4F7D] text-cs-electric">
                RULE REFERENCES
              </Badge>
            </div>
            {indicators.length === 0 ? (
              <p className="text-xs text-muted-foreground px-4 py-6">No rule-based indicators found in the current session dataset.</p>
            ) : (
              <div className="divide-y divide-[#1C314D]/60">
                {indicators.map((cat) => (
                  <article
                    key={cat.id}
                    onClick={() => setSelectedId(cat.id)}
                    className={cn(
                      "px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-l-2 border-l-[#F05C6C] cursor-pointer transition-colors hover:bg-[#132540]",
                      selected?.id === cat.id && "bg-[#4E79FF]/12",
                    )}
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-sm font-semibold text-foreground">{cat.category}</h3>
                        <SeverityBadge level={cat.highestSeverity} label={`${cat.matchedRecordIds.length} indicator(s)`} />
                        <span className="font-mono text-[10px] text-muted-foreground">{cat.detectorType}</span>
                      </div>
                      <p className="text-xs text-foreground/85">{cat.evidenceSummary}</p>
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-mono text-muted-foreground pt-0.5">
                        <span>Src: <span className="text-cs-electric">{cat.relatedSourceIPs.slice(0, 4).join(", ")}</span></span>
                        <span>Dst: <span className="text-foreground">{cat.relatedDestIPs.slice(0, 4).join(", ")}</span></span>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-1.5 shrink-0">
                      <span className="text-[11px] text-muted-foreground">Not a confirmed attack</span>
                      <Link to="/detect/anomalies" className="inline-flex items-center gap-1.5 text-xs font-medium text-cs-electric hover:underline">
                        Review in Queue <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Band 2: Insufficient Telemetry Matrix */}
          <section className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-[#1C314D] bg-[#081321]/70">
              <AlertCircle className="h-4 w-4 text-cs-amber" aria-hidden="true" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                Insufficient Telemetry ({insufficient.length})
              </h2>
            </div>
            <div className="divide-y divide-[#1C314D]/60">
              {insufficient.map((cat) => (
                <div
                  key={cat.id}
                  onClick={() => setSelectedId(cat.id)}
                  className={cn(
                    "px-4 py-3 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center cursor-pointer transition-colors hover:bg-[#132540]",
                    selected?.id === cat.id && "bg-[#4E79FF]/12",
                  )}
                >
                  <div className="lg:col-span-4">
                    <p className="text-xs font-semibold text-foreground">{cat.category}</p>
                    <p className="font-mono text-[10px] text-muted-foreground">{cat.detectorType}</p>
                  </div>
                  <div className="lg:col-span-8 flex items-start gap-2 text-xs text-muted-foreground">
                    <Info className="h-3.5 w-3.5 text-cs-amber shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{cat.missingTelemetry ?? cat.evidenceSummary}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Band 3: Categories with No Indicators */}
          {clean.length > 0 && (
            <section className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-cs-mint" aria-hidden="true" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  No Indicator Observed ({clean.length})
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2">
                {clean.map((cat) => (
                  <div key={cat.id} className="py-2 border-b border-[#1C314D]/60 flex items-center justify-between gap-2">
                    <span className="text-xs text-foreground">{cat.category}</span>
                    <span className="font-mono text-[10px] text-cs-mint">Clear</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right: Classification Inspector */}
        <aside className="xl:col-span-4 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-[#1C314D] pb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Classification Inspector
            </h2>
            <Badge variant="outline" className="font-mono text-[10px] border-[#2E4F7D] text-cs-electric">
              SELECTED FINDING
            </Badge>
          </div>

          {chartData.length > 0 && (
            <div className="h-48 relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={72} paddingAngle={3} stroke="none">
                    {chartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#081321",
                      borderColor: "#1C314D",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[11px] font-mono uppercase tracking-wider text-foreground">Evidence</span>
                <span className="text-[10px] font-mono text-cs-electric">Linked</span>
              </div>
            </div>
          )}

          {selected && (
            <div className="space-y-3 pt-1">
              <div className="rounded-lg border border-[#1C314D] bg-[#081321] p-3">
                <p className="font-mono text-[10px] uppercase text-muted-foreground">Category</p>
                <p className="text-sm font-semibold text-foreground mt-0.5">{selected.category}</p>
                <p className="text-xs text-muted-foreground mt-1">{selected.missingTelemetry ?? selected.evidenceSummary}</p>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2 text-foreground/90">
                  <CheckCircle2 className="h-3.5 w-3.5 text-cs-mint" aria-hidden="true" />
                  <span>Detector: {selected.detectorType}</span>
                </div>
                <div className="flex items-center gap-2 text-foreground/90">
                  <CheckCircle2 className="h-3.5 w-3.5 text-cs-electric" aria-hidden="true" />
                  <span>Matched records: {selected.matchedRecordIds.length}</span>
                </div>
                <div className="flex items-center gap-2 text-foreground/90">
                  <CheckCircle2 className="h-3.5 w-3.5 text-cs-amber" aria-hidden="true" />
                  <span>State: {selected.supportState.replace(/_/g, " ")}</span>
                </div>
              </div>
              <Link
                to="/detect/anomalies"
                className="inline-flex items-center justify-center gap-1.5 w-full rounded-lg border border-[#4E79FF]/50 bg-[#4E79FF]/15 px-3 py-2 text-xs font-medium text-cs-electric hover:bg-[#4E79FF]/25 transition-colors"
              >
                Open Investigation <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </aside>
      </div>
    </SocPageFrame>
  );
}
