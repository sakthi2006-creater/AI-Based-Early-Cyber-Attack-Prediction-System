import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowUpDown, Download, FolderPlus, RotateCcw, Check } from "lucide-react";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import { exportFlowsToCsv, formatBytes } from "@/services/network";
import { getDemoOverviewSnapshot } from "@/services/overviewData";
import type { NetworkSeverity } from "@/types/network";
import type { DetectionReviewStatus } from "@/types/detection";
import { DemoDataBadge, EmptyState, SearchField, SeverityBadge } from "@/components/foundation";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;
type SortKey = "timestamp" | "bytes" | "protocol" | "severity";

const SEV_RANK: Record<NetworkSeverity, number> = { normal: 0, low: 1, medium: 2, high: 3, critical: 4 };

export default function TrafficExplorerPage() {
  const { flows, detections, evidenceItems, addEvidence } = useNetworkSession();
  const topologyNodes = React.useMemo(() => getDemoOverviewSnapshot().nodes, []);
  const [searchParams] = useSearchParams();

  const initialQuery = searchParams.get("q") ?? searchParams.get("ip") ?? "";
  const initialFlowId = searchParams.get("flowId");

  const [search, setSearch] = React.useState(initialQuery);
  const [protocolFilter, setProtocolFilter] = React.useState("all");
  const [severityFilter, setSeverityFilter] = React.useState<"all" | NetworkSeverity>("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | DetectionReviewStatus>("all");
  const [sortKey, setSortKey] = React.useState<SortKey>("timestamp");
  const [sortAsc, setSortAsc] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [selectedId, setSelectedId] = React.useState<string | null>(initialFlowId);

  const detectionByFlow = React.useMemo(
    () => new Map(detections.map((d) => [d.sourceRecordId, d])),
    [detections],
  );

  const hostByIp = React.useMemo(
    () => new Map(topologyNodes.map((n) => [n.ip, n])),
    [topologyNodes],
  );

  const protocols = React.useMemo(
    () => ["all", ...Array.from(new Set(flows.map((f) => f.protocol))).sort()],
    [flows],
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = flows.filter((f) => {
      const det = detectionByFlow.get(f.id);
      if (protocolFilter !== "all" && f.protocol !== protocolFilter) return false;
      if (severityFilter !== "all" && (det?.severity ?? f.severity) !== severityFilter) return false;
      if (statusFilter !== "all" && (det?.reviewStatus ?? "New") !== statusFilter) return false;
      if (q) {
        const hay = `${f.id} ${f.sourceIP} ${f.destIP} ${f.protocol} ${f.destPort} ${f.sourcePort ?? ""} ${f.sourceLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "timestamp") cmp = a.epochMs - b.epochMs;
      else if (sortKey === "bytes") cmp = a.bytesIn + a.bytesOut - (b.bytesIn + b.bytesOut);
      else if (sortKey === "protocol") cmp = a.protocol.localeCompare(b.protocol);
      else {
        const sa = SEV_RANK[detectionByFlow.get(a.id)?.severity ?? a.severity];
        const sb = SEV_RANK[detectionByFlow.get(b.id)?.severity ?? b.severity];
        cmp = sa - sb;
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [flows, detectionByFlow, search, protocolFilter, severityFilter, statusFilter, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const selectedFlow = filtered.find((f) => f.id === selectedId) ?? paged[0] ?? null;
  const selectedDetection = selectedFlow ? detectionByFlow.get(selectedFlow.id) ?? null : null;
  const selectedSrcHost = selectedFlow ? hostByIp.get(selectedFlow.sourceIP) : undefined;
  const selectedDstHost = selectedFlow ? hostByIp.get(selectedFlow.destIP) : undefined;

  const isInEvidence = selectedFlow
    ? evidenceItems.some((e) => e.itemType === "flow" && e.recordId === selectedFlow.id)
    : false;

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const handleExportCsv = () => {
    const csv = exportFlowsToCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "cybershield-trace-traffic-export.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const clearFilters = () => {
    setSearch("");
    setProtocolFilter("all");
    setSeverityFilter("all");
    setStatusFilter("all");
    setPage(1);
  };

  return (
    <SocPageFrame>
      {/* Header */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              03 TRACE / Traffic Explorer
            </span>
            <DemoDataBadge description="Shows deterministic fixture records, local CSV imports, and manual entries from the current session. Not live traffic." />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground mt-1">
            Traffic Explorer
          </h1>
          <p className="text-xs text-muted-foreground">
            Forensic flow search across shared session records with linked detections, host context, and CSV export.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={filtered.length === 0} className="border-[#2E4F7D] bg-[#0B1728] hover:bg-[#132540]">
          <Download className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
          Export Filtered CSV ({filtered.length})
        </Button>
      </section>

      {/* Filters */}
      <section aria-label="Traffic Explorer Filters" className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-3.5 flex flex-wrap items-center gap-3">
        <SearchField
          value={search}
          onChange={(v) => { setSearch(v); setPage(1); }}
          placeholder="Search IP, protocol, ID, port..."
          className="h-9 w-64 text-xs"
        />
        <select
          value={protocolFilter}
          onChange={(e) => { setProtocolFilter(e.target.value); setPage(1); }}
          aria-label="Filter by Protocol"
          className="h-9 rounded-md border border-[#1C314D] bg-[#081321] px-3 text-xs font-mono text-foreground"
        >
          {protocols.map((p) => (
            <option key={p} value={p}>{p === "all" ? "All Protocols" : p}</option>
          ))}
        </select>
        <select
          value={severityFilter}
          onChange={(e) => { setSeverityFilter(e.target.value as "all" | NetworkSeverity); setPage(1); }}
          aria-label="Filter by Severity"
          className="h-9 rounded-md border border-[#1C314D] bg-[#081321] px-3 text-xs font-mono text-foreground"
        >
          {["all", "critical", "high", "medium", "low", "normal"].map((s) => (
            <option key={s} value={s}>{s === "all" ? "All Severities" : s.toUpperCase()}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value as "all" | DetectionReviewStatus); setPage(1); }}
          aria-label="Filter by Detection Status"
          className="h-9 rounded-md border border-[#1C314D] bg-[#081321] px-3 text-xs font-mono text-foreground"
        >
          {["all", "New", "Reviewing", "Confirmed Indicator", "False Positive"].map((s) => (
            <option key={s} value={s}>{s === "all" ? "All Review States" : s}</option>
          ))}
        </select>
        <Button variant="ghost" size="sm" onClick={clearFilters} className="ml-auto text-xs text-muted-foreground">
          <RotateCcw className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
          Reset
        </Button>
      </section>

      {/* Main Split: Flow Table + Detail Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#1C314D] bg-[#081321]/70">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Network Flow Evidence
            </h2>
            <span className="font-mono text-[10px] rounded-full border border-[#2E4F7D] px-2.5 py-0.5 text-cs-electric">
              {filtered.length} RECORDS
            </span>
          </div>
          {paged.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No flow records match"
                description="No records in the current session match your search and filter criteria."
                action={<Button size="sm" variant="outline" onClick={clearFilters}>Clear Filters</Button>}
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#081321] border-b border-[#1C314D] text-left">
                    <tr>
                      <th scope="col" className="px-3 py-2.5 font-mono text-[10px] uppercase text-muted-foreground whitespace-nowrap">
                        <button type="button" onClick={() => toggleSort("timestamp")} className="inline-flex items-center gap-1 hover:text-foreground">
                          Timestamp <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th scope="col" className="px-3 py-2.5 font-mono text-[10px] uppercase text-muted-foreground whitespace-nowrap">Source IP:Port</th>
                      <th scope="col" className="px-3 py-2.5 font-mono text-[10px] uppercase text-muted-foreground whitespace-nowrap">Dest IP:Port</th>
                      <th scope="col" className="px-3 py-2.5 font-mono text-[10px] uppercase text-muted-foreground whitespace-nowrap">
                        <button type="button" onClick={() => toggleSort("protocol")} className="inline-flex items-center gap-1 hover:text-foreground">
                          Proto <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th scope="col" className="px-3 py-2.5 font-mono text-[10px] uppercase text-muted-foreground whitespace-nowrap">
                        <button type="button" onClick={() => toggleSort("bytes")} className="inline-flex items-center gap-1 hover:text-foreground">
                          Volume <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th scope="col" className="px-3 py-2.5 font-mono text-[10px] uppercase text-muted-foreground whitespace-nowrap">
                        <button type="button" onClick={() => toggleSort("severity")} className="inline-flex items-center gap-1 hover:text-foreground">
                          Detection <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1C314D]/60">
                    {paged.map((f) => {
                      const det = detectionByFlow.get(f.id);
                      const sev = det?.severity ?? f.severity;
                      return (
                        <tr
                          key={f.id}
                          onClick={() => setSelectedId(f.id)}
                          className={cn(
                            "cursor-pointer transition-colors hover:bg-[#132540]",
                            selectedFlow?.id === f.id && "bg-[#4E79FF]/15 ring-1 ring-inset ring-[#4E79FF]/40",
                          )}
                        >
                          <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap telemetry-num">
                            {f.timestamp.slice(5, 19)}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-cs-electric whitespace-nowrap">
                            {f.sourceIP}:{f.sourcePort ?? "—"}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-foreground whitespace-nowrap">
                            {f.destIP}:{f.destPort}
                          </td>
                          <td className="px-3 py-2.5 font-mono whitespace-nowrap">{f.protocol}</td>
                          <td className="px-3 py-2.5 font-mono telemetry-num whitespace-nowrap">
                            {formatBytes(f.bytesIn + f.bytesOut)}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <SeverityBadge level={sev} showIcon={false} className="px-2 py-0 text-[10px]" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-[#1C314D] px-4 py-2.5 flex items-center justify-between text-xs font-mono text-muted-foreground bg-[#081321]/60">
                <span>
                  Page {currentPage} of {totalPages} ({filtered.length} flows)
                </span>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" className="h-7 text-xs border-[#1C314D]" disabled={currentPage <= 1} onClick={() => setPage((p) => p - 1)}>
                    Prev
                  </Button>
                  <Button variant="outline" size="sm" className="h-7 text-xs border-[#1C314D]" disabled={currentPage >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Detail Drawer/Panel */}
        <aside aria-label="Flow Detail Inspector" className="xl:col-span-4 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-4 space-y-4">
          {!selectedFlow ? (
            <EmptyState title="No flow selected" description="Select a flow record to inspect details." compact />
          ) : (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
                <div>
                  <p className="font-mono text-[10px] uppercase text-muted-foreground">Flow Record: {selectedFlow.id}</p>
                  <h2 className="text-sm font-semibold text-foreground mt-0.5">
                    {selectedFlow.protocol}:{selectedFlow.destPort}
                  </h2>
                  <p className="font-mono text-[11px] text-muted-foreground telemetry-num">{selectedFlow.timestamp}</p>
                </div>
                <SeverityBadge level={selectedDetection?.severity ?? selectedFlow.severity} />
              </div>

              <div className="rounded-md border border-border bg-surface-sunken p-3 space-y-2 font-mono text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Source IP</span>
                  <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(selectedFlow.sourceIP)}`} className="text-cs-electric hover:underline">
                    {selectedFlow.sourceIP}{selectedFlow.sourcePort ? `:${selectedFlow.sourcePort}` : " (port N/A)"}
                  </Link>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Dest IP</span>
                  <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(selectedFlow.destIP)}`} className="text-cs-electric hover:underline">
                    {selectedFlow.destIP}:{selectedFlow.destPort}
                  </Link>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Direction</span>
                  <span className="uppercase">{selectedFlow.direction}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Duration</span>
                  <span className="telemetry-num">{selectedFlow.durationSec} s</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Bytes In / Out</span>
                  <span className="telemetry-num">{formatBytes(selectedFlow.bytesIn)} / {formatBytes(selectedFlow.bytesOut)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Packet Size</span>
                  <span className="telemetry-num">{selectedFlow.packetSize !== undefined ? `${selectedFlow.packetSize} B` : "Unavailable"}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Source</span>
                  <span className="text-cs-amber">{selectedFlow.sourceLabel}</span>
                </div>
              </div>

              {/* Associated Host Info */}
              <div className="space-y-1.5 text-xs">
                <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Associated Hosts</p>
                <div className="space-y-1 font-mono text-[11px]">
                  <p className="text-muted-foreground">
                    Source: <span className="text-foreground">{selectedSrcHost ? `${selectedSrcHost.label} (${selectedSrcHost.zone}, ${selectedSrcHost.type})` : "Not in topology fixture"}</span>
                  </p>
                  <p className="text-muted-foreground">
                    Dest: <span className="text-foreground">{selectedDstHost ? `${selectedDstHost.label} (${selectedDstHost.zone}, ${selectedDstHost.type})` : "Not in topology fixture"}</span>
                  </p>
                </div>
              </div>

              {/* Linked Detection */}
              {selectedDetection && (
                <div className="rounded-md border border-border bg-surface-sunken p-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase text-muted-foreground">Linked Detection</span>
                    <span className="font-mono text-[10px] text-cs-electric">{selectedDetection.reviewStatus}</span>
                  </div>
                  <p className="text-foreground">{selectedDetection.explanation}</p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 pt-1">
                <Button
                  size="sm"
                  variant={isInEvidence ? "outline" : "default"}
                  disabled={isInEvidence}
                  onClick={() =>
                    addEvidence({
                      itemType: "flow",
                      recordId: selectedFlow.id,
                      title: `${selectedFlow.protocol}:${selectedFlow.destPort} flow (${selectedFlow.sourceIP} → ${selectedFlow.destIP})`,
                      timestamp: selectedFlow.timestamp,
                      sourceIP: selectedFlow.sourceIP,
                      destIP: selectedFlow.destIP,
                      protocol: selectedFlow.protocol,
                      port: selectedFlow.destPort,
                      severity: selectedDetection?.severity ?? selectedFlow.severity,
                      provenance: selectedFlow.dataSource === "imported_csv" ? (selectedFlow.sourceLabel.startsWith("Manual") ? "manual_entry" : "imported_csv") : "demo_fixture",
                      sourceLabel: selectedFlow.sourceLabel,
                      note: "",
                    })
                  }
                >
                  {isInEvidence ? <Check className="h-3.5 w-3.5 mr-1.5" /> : <FolderPlus className="h-3.5 w-3.5 mr-1.5" />}
                  {isInEvidence ? "Added to Session Evidence" : "Add to Evidence Center"}
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(selectedFlow.sourceIP)}`}>
                      Investigate Source <ArrowRight className="h-3 w-3 ml-1" />
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/trace/timeline?ip=${encodeURIComponent(selectedFlow.sourceIP)}`}>
                      View Timeline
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
