import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Check, Clock, FolderPlus, RotateCcw } from "lucide-react";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import type { NetworkSeverity } from "@/types/network";
import { DemoDataBadge, EmptyState, SearchField, SeverityBadge } from "@/components/foundation";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface TimelineEntry {
  id: string;
  recordId: string;
  type: "flow" | "detection";
  timestamp: string;
  epochMs: number;
  title: string;
  sourceIP: string;
  destIP: string;
  protocol: string;
  port: number;
  severity: NetworkSeverity;
  ruleSummary?: string;
  provenance: "demo_fixture" | "imported_csv" | "manual_entry";
  sourceLabel: string;
}

export default function AttackTimelinePage() {
  const { flows, detections, evidenceItems, addEvidence } = useNetworkSession();
  const [searchParams] = useSearchParams();
  const [ipQuery, setIpQuery] = React.useState(searchParams.get("ip") ?? "");
  const [severityFilter, setSeverityFilter] = React.useState<"all" | NetworkSeverity>("all");
  const [typeFilter, setTypeFilter] = React.useState<"all" | "flow" | "detection">("all");
  const [sortOrder, setSortOrder] = React.useState<"desc" | "asc">("desc");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const flowById = React.useMemo(() => new Map(flows.map((f) => [f.id, f])), [flows]);

  const entries = React.useMemo<TimelineEntry[]>(() => {
    const list: TimelineEntry[] = [];

    for (const d of detections) {
      if (d.ruleScore === 0) continue;
      const srcFlow = flowById.get(d.sourceRecordId);
      list.push({
        id: `tl-${d.detectionId}`,
        recordId: d.detectionId,
        type: "detection",
        timestamp: d.timestamp,
        epochMs: srcFlow?.epochMs ?? Date.parse(d.timestamp) ?? 0,
        title: d.riskLabel,
        sourceIP: d.sourceIP,
        destIP: d.destIP,
        protocol: d.protocol,
        port: d.port,
        severity: d.severity,
        ruleSummary: d.triggeredRuleIds.join(", "),
        provenance: d.dataOrigin,
        sourceLabel: d.sourceLabel,
      });
    }

    for (const f of flows) {
      list.push({
        id: `tl-${f.id}`,
        recordId: f.id,
        type: "flow",
        timestamp: f.timestamp,
        epochMs: f.epochMs,
        title: `${f.protocol}:${f.destPort} network flow`,
        sourceIP: f.sourceIP,
        destIP: f.destIP,
        protocol: f.protocol,
        port: f.destPort,
        severity: f.severity,
        provenance: f.dataSource === "imported_csv" ? (f.sourceLabel.startsWith("Manual") ? "manual_entry" : "imported_csv") : "demo_fixture",
        sourceLabel: f.sourceLabel,
      });
    }

    return list;
  }, [flows, detections, flowById]);

  const filtered = React.useMemo(() => {
    const q = ipQuery.trim().toLowerCase();
    const list = entries.filter((e) => {
      if (typeFilter !== "all" && e.type !== typeFilter) return false;
      if (severityFilter !== "all" && e.severity !== severityFilter) return false;
      if (q && !`${e.sourceIP} ${e.destIP} ${e.title}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => (sortOrder === "desc" ? b.epochMs - a.epochMs : a.epochMs - b.epochMs));
  }, [entries, ipQuery, typeFilter, severityFilter, sortOrder]);

  const selected = filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? null;
  const isCollected = selected
    ? evidenceItems.some((ev) => ev.itemType === selected.type && ev.recordId === selected.recordId)
    : false;

  return (
    <SocPageFrame>
      <section className="pb-4 border-b border-[#1C314D] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              03 TRACE / Attack Timeline
            </span>
            <DemoDataBadge label="DEMO TIMESTAMPS" description="Chronological ordering uses underlying record timestamps from session/demo data. Does not prove a confirmed attack sequence." />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Chronological Event Timeline</h1>
          <p className="text-xs text-muted-foreground max-w-2xl">
            Correlate rule-based detection indicators and flow records across time without asserting unproven causal chains.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          className="h-9 text-xs shrink-0 border-[#2E4F7D] bg-[#0B1728]"
          onClick={() => setSortOrder((s) => (s === "desc" ? "asc" : "desc"))}
        >
          Order: {sortOrder === "desc" ? "Newest First" : "Oldest First"}
        </Button>
      </section>

      {/* Horizontal Forensic Timeline Ribbon */}
      {filtered.length > 0 && (
        <section aria-label="Horizontal forensic timeline" className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 px-5 py-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-muted-foreground">
              Interactive timeline strip ({Math.min(filtered.length, 24)} of {filtered.length} events)
            </span>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-cs-red" />High/Crit</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-cs-amber" />Medium</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-cs-blue" />Detection</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-cs-mint" />Flow</span>
            </div>
          </div>
          <div className="relative overflow-x-auto pb-2 no-scrollbar">
            <div className="relative flex items-center gap-3 min-w-max py-3 px-2">
              <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-px bg-border/80" aria-hidden="true" />
              {filtered.slice(0, 24).map((item) => {
                const isSel = selected?.id === item.id;
                const dotColor =
                  item.severity === "critical" || item.severity === "high"
                    ? "bg-cs-red"
                    : item.severity === "medium"
                      ? "bg-cs-amber"
                      : item.type === "detection"
                        ? "bg-cs-blue"
                        : "bg-cs-mint";
                return (
                  <button
                    key={`h-${item.id}`}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    title={`${item.timestamp} — ${item.title}`}
                    className={cn(
                      "relative z-10 flex flex-col items-center gap-1.5 px-2 py-1.5 rounded-lg transition-colors",
                      isSel ? "bg-cs-blue/15 ring-1 ring-cs-blue/60" : "hover:bg-surface-elevated/60",
                    )}
                  >
                    <span className={cn("h-3.5 w-3.5 rounded-full border-2 border-card", dotColor, isSel && "scale-125")} />
                    <span className="font-mono text-[10px] text-muted-foreground telemetry-num whitespace-nowrap">
                      {item.timestamp.slice(11, 16) || item.timestamp.slice(0, 5)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section aria-label="Timeline Filters" className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-3.5 flex flex-wrap items-center gap-3">
        <SearchField
          value={ipQuery}
          onChange={setIpQuery}
          placeholder="Filter by IP or event..."
          className="h-9 w-56 text-xs"
        />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as "all" | "flow" | "detection")}
          aria-label="Filter by event type"
          className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
        >
          <option value="all">All Event Types</option>
          <option value="detection">Detections Only</option>
          <option value="flow">Flows Only</option>
        </select>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as "all" | NetworkSeverity)}
          aria-label="Filter timeline by severity"
          className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
        >
          {["all", "critical", "high", "medium", "low", "normal"].map((s) => (
            <option key={s} value={s}>{s === "all" ? "All Severities" : s.toUpperCase()}</option>
          ))}
        </select>
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto text-xs text-muted-foreground"
          onClick={() => { setIpQuery(""); setTypeFilter("all"); setSeverityFilter("all"); }}
        >
          <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Reset
        </Button>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 rounded-lg border border-border bg-card p-4 max-h-[580px] overflow-y-auto">
          {filtered.length === 0 ? (
            <EmptyState icon={Clock} title="No timeline events match" description="Adjust filters to inspect available records." compact />
          ) : (
            <ol className="relative border-l border-border ml-3 space-y-3 pl-5">
              {filtered.map((item) => (
                <li key={item.id} className="relative">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute -left-[25px] top-2.5 h-2.5 w-2.5 rounded-full border-2 border-card",
                      item.severity === "critical" || item.severity === "high"
                        ? "bg-cs-red"
                        : item.severity === "medium"
                          ? "bg-cs-amber"
                          : item.type === "detection"
                            ? "bg-cs-blue"
                            : "bg-cs-mint",
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={cn(
                      "w-full text-left rounded-md border p-3 transition-colors hover:bg-surface-elevated/60",
                      selected?.id === item.id ? "border-cs-blue/50 bg-cs-blue/10" : "border-border bg-surface-sunken/70",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={item.type === "detection" ? "info" : "outline"} className="font-mono text-[10px]">
                          {item.type.toUpperCase()}
                        </Badge>
                        <SeverityBadge level={item.severity} showIcon={false} className="px-2 py-0 text-[10px]" />
                      </div>
                      <span className="font-mono text-[10px] text-muted-foreground telemetry-num">{item.timestamp}</span>
                    </div>
                    <p className="text-xs font-semibold text-foreground">{item.title}</p>
                    <p className="font-mono text-[11px] text-muted-foreground mt-0.5">
                      <span className="text-cs-electric">{item.sourceIP}</span> → {item.destIP} ({item.protocol}:{item.port})
                      {item.ruleSummary ? ` • Rules: ${item.ruleSummary}` : ""}
                    </p>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>

        <aside aria-label="Selected Timeline Event" className="xl:col-span-4 rounded-lg border border-border bg-card p-4 space-y-4">
          {!selected ? (
            <EmptyState title="Select an event" description="Choose any event on the timeline to inspect details." compact />
          ) : (
            <>
              <div className="border-b border-border pb-3">
                <p className="font-mono text-[10px] uppercase text-muted-foreground">
                  {selected.type} • {selected.recordId}
                </p>
                <h2 className="text-sm font-semibold text-foreground mt-0.5">{selected.title}</h2>
                <p className="font-mono text-[11px] text-muted-foreground mt-0.5 telemetry-num">{selected.timestamp}</p>
              </div>
              <div className="space-y-2 font-mono text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Source IP</span>
                  <span className="text-cs-electric">{selected.sourceIP}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Dest IP</span>
                  <span className="text-foreground">{selected.destIP}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Protocol</span>
                  <span>{selected.protocol}:{selected.port}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Source</span>
                  <span className="text-cs-amber">{selected.sourceLabel}</span>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 pt-2">
                <Button
                  size="sm"
                  variant={isCollected ? "outline" : "default"}
                  disabled={isCollected}
                  onClick={() =>
                    addEvidence({
                      itemType: selected.type,
                      recordId: selected.recordId,
                      title: selected.title,
                      timestamp: selected.timestamp,
                      sourceIP: selected.sourceIP,
                      destIP: selected.destIP,
                      protocol: selected.protocol,
                      port: selected.port,
                      severity: selected.severity,
                      provenance: selected.provenance,
                      sourceLabel: selected.sourceLabel,
                      note: "",
                    })
                  }
                >
                  {isCollected ? <Check className="h-3.5 w-3.5 mr-1.5" /> : <FolderPlus className="h-3.5 w-3.5 mr-1.5" />}
                  {isCollected ? "In Evidence Center" : "Save to Evidence Center"}
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(selected.sourceIP)}`}>
                      Investigate IP <ArrowRight className="h-3 w-3 ml-1" />
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/trace/explorer?ip=${encodeURIComponent(selected.sourceIP)}`}>
                      Traffic Explorer
                    </Link>
                  </Button>
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
    </SocPageFrame>
  );
}
