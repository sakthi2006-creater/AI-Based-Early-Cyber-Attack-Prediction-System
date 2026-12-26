import * as React from "react";
import { Download, Filter, Pause, Play, RotateCcw } from "lucide-react";
import {
  computeDirectionSummary,
  computeProtocolSummary,
  computeTrafficSummary,
  exportFlowsToCsv,
  filterEventsByRange,
  formatBytes,
  getDemoNetworkEvents,
} from "@/services/network";
import { MissionControlContext } from "@/app/providers/missionControlState";
import { useTelemetry } from "@/app/providers/telemetryState";
import type { NetworkSeverity } from "@/types/network";
import type { TimeRangeKey } from "@/types/overview";
import {
  DemoDataBadge,
  EmptyState,
  SearchField,
  SeverityBadge,
  StatusIndicator,
} from "@/components/foundation";
import { SystemHealthStrip } from "@/components/overview/SystemHealthStrip";
import { GlobalNetworkGlobe } from "@/components/network/GlobalNetworkGlobe";
import { NetworkEventInspector } from "@/components/network/NetworkEventInspector";
import { LiveTelemetryFeedPanel } from "@/components/telemetry/LiveTelemetryFeedPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;
const TIME_RANGES: TimeRangeKey[] = ["1H", "6H", "24H", "7D"];
const SEVERITIES: Array<"all" | NetworkSeverity> = ["all", "critical", "high", "medium", "low", "normal"];

export default function LiveNetworkPage() {
  const allEvents = React.useMemo(() => getDemoNetworkEvents(), []);
  const mc = React.useContext(MissionControlContext);
  const status = mc?.status ?? { appStatus: "ready", backendHealth: "offline" };
  const { sourceState } = useTelemetry();

  const [isPaused, setIsPaused] = React.useState(false);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [timeRange, setTimeRange] = React.useState<TimeRangeKey>("24H");
  const [search, setSearch] = React.useState("");
  const [sourceIPFilter, setSourceIPFilter] = React.useState("");
  const [destIPFilter, setDestIPFilter] = React.useState("");
  const [protocolFilter, setProtocolFilter] = React.useState("all");
  const [severityFilter, setSeverityFilter] = React.useState<"all" | NetworkSeverity>("all");
  const [page, setPage] = React.useState(1);
  const [selectedId, setSelectedId] = React.useState<string | null>(allEvents[0]?.id ?? null);

  const protocols = React.useMemo(() => {
    const set = new Set(allEvents.map((e) => e.protocol));
    return ["all", ...Array.from(set).sort()];
  }, [allEvents]);

  const filtered = React.useMemo(() => {
    const ranged = filterEventsByRange(allEvents, timeRange);
    const q = search.trim().toLowerCase();
    const sIP = sourceIPFilter.trim();
    const dIP = destIPFilter.trim();

    return ranged.filter((e) => {
      if (protocolFilter !== "all" && e.protocol !== protocolFilter) return false;
      if (severityFilter !== "all" && e.severity !== severityFilter) return false;
      if (sIP && !e.sourceIP.includes(sIP)) return false;
      if (dIP && !e.destIP.includes(dIP)) return false;
      if (q) {
        const hay = `${e.id} ${e.sourceIP} ${e.destIP} ${e.protocol} ${e.destPort} ${e.classification ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allEvents, timeRange, search, sourceIPFilter, destIPFilter, protocolFilter, severityFilter]);

  const summary = React.useMemo(() => computeTrafficSummary(filtered), [filtered]);
  const protoSummary = React.useMemo(() => computeProtocolSummary(filtered), [filtered]);
  const dirSummary = React.useMemo(() => computeDirectionSummary(filtered), [filtered]);

  const inboundCount = dirSummary.find((d) => d.direction === "inbound")?.flows ?? 0;
  const outboundCount = dirSummary.find((d) => d.direction === "outbound")?.flows ?? 0;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedEvents = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const selectedEvent = React.useMemo(
    () => filtered.find((e) => e.id === selectedId) ?? pagedEvents[0] ?? null,
    [filtered, selectedId, pagedEvents],
  );

  const handleClearFilters = () => {
    setSearch("");
    setSourceIPFilter("");
    setDestIPFilter("");
    setProtocolFilter("all");
    setSeverityFilter("all");
    setTimeRange("24H");
    setPage(1);
  };

  const handleExportCsv = () => {
    const csv = exportFlowsToCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cybershield-demo-stream-${timeRange.toLowerCase()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-6 py-4 space-y-4">
      {/* Row 1: Shared System Health Strip */}
      <SystemHealthStrip
        appStatus={status.appStatus}
        backendHealth={status.backendHealth}
        telemetryState={sourceState}
        mlStatusLabel="ML: Rule baseline active"
      />

      {/* Row 2: Sub-header Controls & Honest Provenance */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="sr-only">Live Network Stream</h1>
          <DemoDataBadge description="Deterministic reproducible fixture. No packet capture or backend WebSocket is connected." />
          <StatusIndicator
            state={isPaused ? "paused" : sourceState === "TELEMETRY RECEIVED" ? "live" : "demo"}
            label={isPaused ? "DISPLAY PAUSED" : sourceState === "TELEMETRY RECEIVED" ? "LIVE STREAM" : "DEMO STREAM"}
            pulse={sourceState === "TELEMETRY RECEIVED" && !isPaused}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setFiltersOpen((v) => !v)}
            className="h-8 gap-1.5 border-[#2A3F63] bg-[#11203A] hover:bg-[#192D50] text-[12px]"
          >
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            Filters
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsPaused((p) => !p)}
            aria-pressed={isPaused}
            className="h-8 border-[#4E79FF]/45 bg-[#11203A] text-[#7695FF] hover:bg-[#4E79FF]/15 text-[12px]"
          >
            {isPaused ? <Play className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />}
            {isPaused ? "Resume Display" : "Pause Display"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="h-8 border-[#2A3F63] bg-[#11203A] hover:bg-[#192D50] text-[12px]"
          >
            <Download className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Row 3: 4 Semantic Top-Accent Metric Tiles matching reference */}
      <section aria-label="Stream Summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#223452] border-t-2 border-t-[#5BC0EB] bg-[#0E192D]/95 px-5 py-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A3ADC0]">Active Connections</div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-[28px] font-bold leading-none text-[#5BC0EB] telemetry-num">{summary.flowCount}</span>
            <span className="text-[10px] font-mono text-[#7D8FA9]">DEMO FIXTURE</span>
          </div>
        </div>
        <div className="rounded-xl border border-[#223452] border-t-2 border-t-[#4E79FF] bg-[#0E192D]/95 px-5 py-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A3ADC0]">Inbound Flows</div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-[28px] font-bold leading-none text-[#7695FF] telemetry-num">{inboundCount}</span>
            <span className="text-[10px] font-mono text-[#7D8FA9]">{formatBytes(summary.totalBytesIn)}</span>
          </div>
        </div>
        <div className="rounded-xl border border-[#223452] border-t-2 border-t-[#55C6A1] bg-[#0E192D]/95 px-5 py-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A3ADC0]">Outbound Flows</div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-[28px] font-bold leading-none text-[#55C6A1] telemetry-num">{outboundCount}</span>
            <span className="text-[10px] font-mono text-[#7D8FA9]">{formatBytes(summary.totalBytesOut)}</span>
          </div>
        </div>
        <div className="rounded-xl border border-[#223452] border-t-2 border-t-[#F05C6C] bg-[#0E192D]/95 px-5 py-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A3ADC0]">Priority Events</div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-[28px] font-bold leading-none text-[#F05C6C] telemetry-num">
              {summary.flaggedCount}
            </span>
            <span className="text-[10px] font-mono text-[#7D8FA9]">AVG {summary.avgDurationSec}s</span>
          </div>
        </div>
      </section>

      {/* Collapsible Filter Drawer */}
      {filtersOpen && (
        <section aria-label="Stream Filters" className="rounded-xl border border-[#223452] bg-[#0E192D]/95 p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <SearchField
              value={search}
              onChange={(v) => { setSearch(v); setPage(1); }}
              placeholder="Search ID, IP, port..."
              className="h-9 text-xs"
            />
            <Input
              value={sourceIPFilter}
              onChange={(e) => { setSourceIPFilter(e.target.value); setPage(1); }}
              placeholder="Source IP filter..."
              aria-label="Filter by Source IP"
              className="h-9 text-xs font-mono bg-[#081224]"
            />
            <Input
              value={destIPFilter}
              onChange={(e) => { setDestIPFilter(e.target.value); setPage(1); }}
              placeholder="Dest IP filter..."
              aria-label="Filter by Destination IP"
              className="h-9 text-xs font-mono bg-[#081224]"
            />
            <select
              value={protocolFilter}
              onChange={(e) => { setProtocolFilter(e.target.value); setPage(1); }}
              aria-label="Filter by Protocol"
              className="h-9 rounded-md border border-[#2A3F63] bg-[#081224] px-3 text-xs font-mono text-[#EDF2FA]"
            >
              {protocols.map((p) => (
                <option key={p} value={p}>{p === "all" ? "All Protocols" : p}</option>
              ))}
            </select>
            <select
              value={severityFilter}
              onChange={(e) => { setSeverityFilter(e.target.value as "all" | NetworkSeverity); setPage(1); }}
              aria-label="Filter by Severity"
              className="h-9 rounded-md border border-[#2A3F63] bg-[#081224] px-3 text-xs font-mono text-[#EDF2FA]"
            >
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>{s === "all" ? "All Severities" : s.toUpperCase()}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label="Time Range Filter" className="flex items-center rounded-lg border border-[#223452] bg-[#081224] p-0.5">
              {TIME_RANGES.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={timeRange === r}
                  onClick={() => { setTimeRange(r); setPage(1); }}
                  className={cn(
                    "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                    timeRange === r ? "bg-[#1F4AB8] text-[#EDF2FA]" : "text-[#A3ADC0] hover:text-[#EDF2FA]",
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
            <Button variant="ghost" size="sm" onClick={handleClearFilters} className="text-xs text-[#A3ADC0]">
              <RotateCcw className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
              Clear Filters
            </Button>
          </div>
        </section>
      )}

      {/* Row 4: Dominant Animated Globe (Left ~70%) + Live Event Stream Rail (Right ~30%) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-8 min-w-0">
          <GlobalNetworkGlobe
            events={filtered}
            selectedId={selectedEvent?.id ?? null}
            onSelectEvent={setSelectedId}
            sourceState={sourceState}
            isPaused={isPaused}
          />
        </div>

        <aside
          aria-label="Live Event Stream"
          className="xl:col-span-4 rounded-xl border border-[#223452] bg-[#0C1628]/95 flex flex-col overflow-hidden min-h-[360px] max-h-[470px]"
        >
          <div className="px-5 py-3.5 border-b border-[#1A2B45] flex items-center justify-between gap-2 shrink-0">
            <h2 className="text-[18px] font-semibold tracking-tight text-[#EDF2FA]">Live Event Stream</h2>
            <span className="rounded-full border border-[#4E79FF]/45 bg-[#4E79FF]/12 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#7695FF]">
              STREAM
            </span>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-[#16253E]">
            {filtered.slice(0, 12).map((evt) => {
              const active = selectedEvent?.id === evt.id;
              const dot =
                evt.severity === "critical" || evt.severity === "high"
                  ? "bg-[#F05C6C]"
                  : evt.severity === "medium"
                    ? "bg-[#E8B45B]"
                    : evt.direction === "outbound"
                      ? "bg-[#55C6A1]"
                      : "bg-[#5BC0EB]";
              return (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => setSelectedId(evt.id)}
                  className={cn(
                    "w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-[#13233E]",
                    active && "bg-[#162B52]/75 border-l-2 border-l-[#4E79FF]",
                  )}
                >
                  <span className={cn("mt-1.5 h-2.5 w-2.5 rounded-full shrink-0", dot)} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold text-[#EDF2FA] truncate">
                      {evt.sourceIP} → {evt.destIP}
                    </div>
                    <div className="text-[11px] text-[#A3ADC0] font-mono mt-0.5 truncate">
                      {evt.protocol}:{evt.destPort} · {evt.timestamp.slice(11, 19)} · {evt.direction}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Row 5: Wide Recent Network Connections Table + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <section className="xl:col-span-8 rounded-xl border border-[#223452] bg-[#0C1628]/95 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#1A2B45] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[17px] font-semibold tracking-tight text-[#EDF2FA]">Recent Network Connections</h2>
            <div className="flex flex-wrap items-center gap-2">
              {protoSummary.slice(0, 4).map((p) => (
                <span key={p.protocol} className="rounded bg-[#11203A] px-2 py-0.5 font-mono text-[11px] text-[#CBD5E6]">
                  {p.protocol}: {p.flows}
                </span>
              ))}
              <span className="rounded-full border border-[#4E79FF]/40 bg-[#4E79FF]/12 px-2.5 py-0.5 text-[10px] font-semibold text-[#7695FF]">
                DEMO FIXTURE
              </span>
            </div>
          </div>

          {pagedEvents.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No matching network events"
                description="Adjust or clear filters to inspect demo stream records."
                action={<Button size="sm" variant="outline" onClick={handleClearFilters}>Clear Filters</Button>}
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="border-b border-[#1A2B45] bg-[#091324] text-left text-[11px] font-semibold uppercase tracking-wider text-[#8FA0BC]">
                      {["Time", "Source", "Destination", "Protocol", "Dir", "Bytes", "State"].map((h) => (
                        <th key={h} scope="col" className="px-4 py-2.5 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#16253E]">
                    {pagedEvents.map((e) => (
                      <tr
                        key={e.id}
                        onClick={() => setSelectedId(e.id)}
                        className={cn(
                          "cursor-pointer transition-colors hover:bg-[#13233E]",
                          selectedEvent?.id === e.id && "bg-[#162B52]/75",
                        )}
                      >
                        <td className="px-4 py-2.5 font-mono text-[12px] text-[#A3ADC0] whitespace-nowrap tabular-nums">{e.timestamp.slice(11, 19)}</td>
                        <td className="px-4 py-2.5 font-mono text-[12px] text-[#7695FF] whitespace-nowrap">{e.sourceIP}</td>
                        <td className="px-4 py-2.5 font-mono text-[12px] text-[#EDF2FA] whitespace-nowrap">{e.destIP}</td>
                        <td className="px-4 py-2.5 font-mono text-[12px] whitespace-nowrap">{e.protocol}/{e.destPort}</td>
                        <td className="px-4 py-2.5 text-[12px] capitalize text-[#A3ADC0] whitespace-nowrap">{e.direction}</td>
                        <td className="px-4 py-2.5 font-mono text-[12px] tabular-nums whitespace-nowrap">{formatBytes(e.bytesIn + e.bytesOut)}</td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <SeverityBadge level={e.severity} showIcon={false} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-[#1A2B45] px-4 py-2.5 flex items-center justify-between text-xs text-[#A3ADC0]">
                <span>Page {currentPage} of {totalPages} ({filtered.length} events)</span>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" className="h-7 text-xs" disabled={currentPage <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
                  <Button variant="outline" size="sm" className="h-7 text-xs" disabled={currentPage >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
                </div>
              </div>
            </>
          )}
        </section>

        <div className="xl:col-span-4 min-w-0">
          <NetworkEventInspector event={selectedEvent} />
        </div>
      </div>

      {/* Real WebSocket Sensor Telemetry Panel (honestly separated) */}
      <LiveTelemetryFeedPanel mode="watch" />
    </div>
  );
}
