import * as React from "react";
import { ArrowUpDown, ChevronDown, ChevronUp, Download, Filter, RotateCcw, Upload } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  computeProtocolSummary,
  computeTrafficSeries,
  computeTrafficSummary,
  exportFlowsToCsv,
  filterEventsByRange,
  formatBytes,
  getDemoNetworkEvents,
} from "@/services/network";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import { MissionControlContext } from "@/app/providers/missionControlState";
import { useTelemetry } from "@/app/providers/telemetryState";
import { BackendIngestionPanel } from "@/components/watch/BackendIngestionPanel";
import { LiveTelemetryFeedPanel } from "@/components/telemetry/LiveTelemetryFeedPanel";
import { SystemHealthStrip } from "@/components/overview/SystemHealthStrip";
import { ProtocolIntelligenceCard } from "@/components/traffic/ProtocolIntelligenceCard";
import { PacketFlowStream } from "@/components/traffic/PacketFlowStream";
import { NetworkEventInspector } from "@/components/network/NetworkEventInspector";
import { CsvImportPanel } from "@/components/traffic/CsvImportPanel";
import type { CsvImportSummary, NetworkFlowEvent } from "@/types/network";
import type { TimeRangeKey } from "@/types/overview";
import { DemoDataBadge, EmptyState, SearchField, SeverityBadge, StatusIndicator } from "@/components/foundation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const RANGES: TimeRangeKey[] = ["1H", "6H", "24H", "7D"];
const PAGE_SIZE = 8;
type SortKey = "timestamp" | "bytes" | "durationSec" | "protocol";

const TOOLTIP_STYLE = {
  backgroundColor: "#0D1A30",
  border: "1px solid #2D456E",
  borderRadius: "8px",
  fontFamily: "Inter, sans-serif",
  fontSize: "12px",
  color: "#EDF2FA",
};

export default function TrafficStreamsPage() {
  const demoEvents = React.useMemo(() => getDemoNetworkEvents(), []);
  const { importCsvRecords, clearImportedCsv } = useNetworkSession();
  const mc = React.useContext(MissionControlContext);
  const status = mc?.status ?? { appStatus: "ready", backendHealth: "offline" };
  const { sourceState } = useTelemetry();

  const [importedSummary, setImportedSummary] = React.useState<CsvImportSummary | null>(null);
  const [importedRecords, setImportedRecords] = React.useState<NetworkFlowEvent[] | null>(null);
  const [timeRange, setTimeRange] = React.useState<TimeRangeKey>("24H");
  const [search, setSearch] = React.useState("");
  const [protocolFilter, setProtocolFilter] = React.useState("all");
  const [sortKey, setSortKey] = React.useState<SortKey>("timestamp");
  const [sortAsc, setSortAsc] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [importOpen, setImportOpen] = React.useState(false);
  const [filtersOpen, setFiltersOpen] = React.useState(false);

  const isLocalImport = importedRecords !== null;

  const baseEvents = React.useMemo(
    () => (isLocalImport ? importedRecords : filterEventsByRange(demoEvents, timeRange)),
    [isLocalImport, importedRecords, demoEvents, timeRange],
  );

  const protocols = React.useMemo(() => {
    const set = new Set(baseEvents.map((e) => e.protocol));
    return ["all", ...Array.from(set).sort()];
  }, [baseEvents]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = baseEvents.filter((e) => {
      if (protocolFilter !== "all" && e.protocol !== protocolFilter) return false;
      if (q) {
        const hay = `${e.sourceIP} ${e.destIP} ${e.protocol} ${e.destPort} ${e.direction}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "timestamp") cmp = a.epochMs - b.epochMs;
      else if (sortKey === "bytes") cmp = a.bytesIn + a.bytesOut - (b.bytesIn + b.bytesOut);
      else if (sortKey === "durationSec") cmp = a.durationSec - b.durationSec;
      else cmp = a.protocol.localeCompare(b.protocol);
      return sortAsc ? cmp : -cmp;
    });
  }, [baseEvents, search, protocolFilter, sortKey, sortAsc]);

  const summary = React.useMemo(() => computeTrafficSummary(filtered), [filtered]);
  const protoSummary = React.useMemo(() => computeProtocolSummary(baseEvents), [baseEvents]);
  const series = React.useMemo(() => computeTrafficSeries(filtered, timeRange), [filtered, timeRange]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const selectedEvent = filtered.find((e) => e.id === selectedId) ?? paged[0] ?? null;

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const handleExport = () => {
    const csv = exportFlowsToCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cybershield-traffic-${isLocalImport ? "imported" : timeRange.toLowerCase()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-6 py-4 space-y-4">
      {/* Shared System Health Strip */}
      <SystemHealthStrip
        appStatus={status.appStatus}
        backendHealth={status.backendHealth}
        telemetryState={sourceState}
        mlStatusLabel="ML: Rule baseline active"
      />

      {/* Page Actions & Honest Provenance Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="sr-only">Traffic Streams & Flow Analysis</h1>
          {isLocalImport ? (
            <Badge variant="warning" className="text-[11px] font-medium">Imported File / Local Session</Badge>
          ) : (
            <DemoDataBadge description="All summaries, charts, and records are derived from a single deterministic dataset." />
          )}
          <StatusIndicator
            state={isLocalImport ? "healthy" : "demo"}
            label={isLocalImport ? "LOCAL CSV ACTIVE" : "DEMO DATASET"}
            pulse={false}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isLocalImport && (
            <div role="group" aria-label="Traffic time range" className="flex items-center rounded-lg border border-[#223656] bg-[#081224] p-0.5">
              {RANGES.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={timeRange === r}
                  onClick={() => { setTimeRange(r); setPage(1); }}
                  className={cn(
                    "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                    timeRange === r ? "bg-[#1A44A8] text-[#EDF2FA]" : "text-[#A3ADC0] hover:text-[#EDF2FA]",
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setFiltersOpen((v) => !v)}
            className="h-8 gap-1.5 border-[#283E62] bg-[#0F203B] text-[12px]"
          >
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            Filters
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setImportOpen((v) => !v)}
            className="h-8 gap-1.5 border-[#4E79FF]/45 bg-[#0F203B] text-[#7695FF] hover:bg-[#4E79FF]/15 text-[12px]"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Import Data
            {importOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="h-8 border-[#283E62] bg-[#0F203B] text-[12px]"
          >
            <Download className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* 5 Compact Network Traffic Metric Panels */}
      <section aria-label="Traffic Summary" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-[#223656] border-t-2 border-t-[#4E79FF] bg-[#0E192D]/95 px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#A3ADC0]">Inbound</div>
          <div className="text-[22px] font-bold text-[#7695FF] telemetry-num mt-0.5">{formatBytes(summary.totalBytesIn)}</div>
        </div>
        <div className="rounded-xl border border-[#223656] border-t-2 border-t-[#55C6A1] bg-[#0E192D]/95 px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#A3ADC0]">Outbound</div>
          <div className="text-[22px] font-bold text-[#55C6A1] telemetry-num mt-0.5">{formatBytes(summary.totalBytesOut)}</div>
        </div>
        <div className="rounded-xl border border-[#223656] border-t-2 border-t-[#5BC0EB] bg-[#0E192D]/95 px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#A3ADC0]">Total Volume</div>
          <div className="text-[22px] font-bold text-[#EDF2FA] telemetry-num mt-0.5">{formatBytes(summary.totalBytes)}</div>
        </div>
        <div className="rounded-xl border border-[#223656] border-t-2 border-t-[#7695FF] bg-[#0E192D]/95 px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#A3ADC0]">Network Flows</div>
          <div className="text-[22px] font-bold text-[#EDF2FA] telemetry-num mt-0.5">{summary.flowCount}</div>
        </div>
        <div className="rounded-xl border border-[#223656] border-t-2 border-t-[#F05C6C] bg-[#0E192D]/95 px-4 py-3 col-span-2 sm:col-span-1">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#A3ADC0]">Flagged</div>
          <div className="text-[22px] font-bold text-[#F05C6C] telemetry-num mt-0.5">{summary.flaggedCount}</div>
        </div>
      </section>

      {/* Expandable Filter Panel */}
      {filtersOpen && (
        <div className="rounded-xl border border-[#223656] bg-[#0E192D]/95 p-4 flex flex-wrap items-center gap-3">
          <SearchField
            value={search}
            onChange={(v) => { setSearch(v); setPage(1); }}
            placeholder="Search IP, protocol, port..."
            className="h-9 w-64 text-xs"
          />
          <select
            value={protocolFilter}
            onChange={(e) => { setProtocolFilter(e.target.value); setPage(1); }}
            aria-label="Filter traffic records by protocol"
            className="h-9 rounded-lg border border-[#283E62] bg-[#081224] px-3 text-xs font-mono text-[#EDF2FA]"
          >
            {protocols.map((p) => (
              <option key={p} value={p}>{p === "all" ? "All Protocols" : p}</option>
            ))}
          </select>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setSearch(""); setProtocolFilter("all"); setPage(1); }}
            className="text-xs text-[#A3ADC0] ml-auto"
          >
            <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Reset
          </Button>
        </div>
      )}

      {/* Separate Collapsible Import Data Drawer (CSV / Zeek / Suricata / PCAP) */}
      {(importOpen || isLocalImport) && (
        <section className="rounded-xl border border-[#4E79FF]/35 bg-[#0A1529] p-4 sm:p-5 space-y-4">
          <CsvImportPanel
            activeImport={importedSummary}
            onImport={(records, sum) => {
              setImportedRecords(records);
              setImportedSummary(sum);
              importCsvRecords(records, sum);
              setPage(1);
            }}
            onClearImport={() => {
              setImportedRecords(null);
              setImportedSummary(null);
              clearImportedCsv();
              setPage(1);
            }}
          />
          <BackendIngestionPanel />
        </section>
      )}

      {/* Primary Analytics Split: Traffic Volume Chart (~68%) + Protocol Intelligence Donut (~32%) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <section className="xl:col-span-8 rounded-xl border border-[#223656] bg-[#0B172C]/95 p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[18px] font-semibold tracking-tight text-[#EDF2FA]">Traffic Volume Intelligence</h2>
              <p className="text-[12px] text-[#A3ADC0]">Inbound vs outbound throughput (KB) across selected window</p>
            </div>
            <span className="rounded-full border border-[#5BC0EB]/40 bg-[#5BC0EB]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#5BC0EB]">
              {timeRange} · TIME SERIES
            </span>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 10, right: 12, left: -6, bottom: 0 }}>
                <defs>
                  <linearGradient id="tsInGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4E79FF" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#4E79FF" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="tsOutGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#55C6A1" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#55C6A1" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E304C" vertical={false} />
                <XAxis dataKey="label" stroke="#8FA0BC" fontSize={11} tickLine={false} />
                <YAxis stroke="#8FA0BC" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 12, fontFamily: "Inter, sans-serif" }} />
                <Area type="monotone" dataKey="inboundKB" name="Inbound (KB)" stroke="#4E79FF" fill="url(#tsInGrad)" strokeWidth={2.4} />
                <Area type="monotone" dataKey="outboundKB" name="Outbound (KB)" stroke="#55C6A1" fill="url(#tsOutGrad)" strokeWidth={2.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <div className="xl:col-span-4 min-w-0">
          <ProtocolIntelligenceCard
            data={protoSummary}
            activeProtocol={protocolFilter}
            onSelectProtocol={(p) => { setProtocolFilter(p); setPage(1); }}
          />
        </div>
      </div>

      {/* Horizontal Packet Flow Intelligence */}
      <PacketFlowStream events={filtered} sourceState={sourceState} />

      {/* Network Flow Explorer Table + Selected Flow Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <section className="xl:col-span-8 rounded-xl border border-[#223656] bg-[#0B172C]/95 overflow-hidden">
          <div className="border-b border-[#1A2D4A] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[18px] font-semibold tracking-tight text-[#EDF2FA]">Network Flow Explorer</h2>
            <div className="flex items-center gap-2">
              <SearchField
                value={search}
                onChange={(v) => { setSearch(v); setPage(1); }}
                placeholder="Search IP, protocol, port..."
                className="h-8 w-52 text-xs"
              />
              <span className="hidden sm:inline-flex rounded-full border border-[#4E79FF]/40 bg-[#4E79FF]/12 px-2.5 py-0.5 text-[10px] font-semibold text-[#7695FF]">
                {filtered.length} RECORDS
              </span>
            </div>
          </div>

          {paged.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No traffic records match" description="Adjust search or protocol filters." compact />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="border-b border-[#1A2D4A] bg-[#081224] text-left text-[11px] font-semibold uppercase tracking-wider text-[#8FA0BC]">
                      <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                        <button type="button" onClick={() => toggleSort("timestamp")} className="inline-flex items-center gap-1 hover:text-[#EDF2FA]">
                          Time <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th scope="col" className="px-4 py-2.5 whitespace-nowrap">Source</th>
                      <th scope="col" className="px-4 py-2.5 whitespace-nowrap">Destination</th>
                      <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                        <button type="button" onClick={() => toggleSort("protocol")} className="inline-flex items-center gap-1 hover:text-[#EDF2FA]">
                          Protocol <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                        <button type="button" onClick={() => toggleSort("bytes")} className="inline-flex items-center gap-1 hover:text-[#EDF2FA]">
                          Bytes <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                        <button type="button" onClick={() => toggleSort("durationSec")} className="inline-flex items-center gap-1 hover:text-[#EDF2FA]">
                          Duration <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th scope="col" className="px-4 py-2.5 whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#16253E]">
                    {paged.map((row) => (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedId(row.id)}
                        className={cn(
                          "cursor-pointer transition-colors hover:bg-[#13233E]",
                          selectedEvent?.id === row.id && "bg-[#162B52]/75",
                        )}
                      >
                        <td className="px-4 py-2.5 font-mono text-[12px] text-[#A3ADC0] whitespace-nowrap tabular-nums">{row.timestamp.slice(11, 19)}</td>
                        <td className="px-4 py-2.5 font-mono text-[12px] text-[#7695FF] whitespace-nowrap">{row.sourceIP}{row.sourcePort ? `:${row.sourcePort}` : ""}</td>
                        <td className="px-4 py-2.5 font-mono text-[12px] text-[#EDF2FA] whitespace-nowrap">{row.destIP}:{row.destPort}</td>
                        <td className="px-4 py-2.5 font-mono text-[12px] whitespace-nowrap">{row.protocol}</td>
                        <td className="px-4 py-2.5 font-mono text-[12px] tabular-nums whitespace-nowrap">{formatBytes(row.bytesIn + row.bytesOut)}</td>
                        <td className="px-4 py-2.5 font-mono text-[12px] tabular-nums whitespace-nowrap">{row.durationSec.toFixed(2)}s</td>
                        <td className="px-4 py-2.5 whitespace-nowrap"><SeverityBadge level={row.severity} showIcon={false} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-[#1A2D4A] px-4 py-2.5 flex items-center justify-between text-xs text-[#A3ADC0]">
                <span>Page {currentPage} of {totalPages} ({filtered.length} records)</span>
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

      {/* Authorized Live WebSocket Telemetry Feed */}
      <LiveTelemetryFeedPanel mode="watch" />
    </div>
  );
}
