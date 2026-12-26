import * as React from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowRight, Globe, Plus } from "lucide-react";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import { isValidIPv4 } from "@/services/network";
import type { IndicatorType, ThreatIndicator } from "@/types/insights";
import type { NetworkSeverity } from "@/types/network";
import { DemoDataBadge, EmptyState, SearchField, SeverityBadge } from "@/components/foundation";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const DOMAIN_REGEX = /^(?!-)[a-zA-Z0-9-]{1,63}(?<!-)(\.[a-zA-Z0-9-]{1,63})+\.?$/;
const SHA256_REGEX = /^[a-fA-F0-9]{64}$/;
const SEV_RANK: Record<NetworkSeverity, number> = { normal: 0, low: 1, medium: 2, high: 3, critical: 4 };

export default function ThreatIntelligencePage() {
  const { flows, detections, incidents } = useNetworkSession();
  const [importedIndicators, setImportedIndicators] = React.useState<ThreatIndicator[]>([]);
  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<"all" | IndicatorType>("all");
  const [sourceFilter, setSourceFilter] = React.useState<"all" | "local_observed" | "imported_local">("all");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  // Add local indicator form
  const [newValue, setNewValue] = React.useState("");
  const [newType, setNewType] = React.useState<IndicatorType>("ipv4");
  const [newNote, setNewNote] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);

  // Derive locally observed IPv4 indicators strictly from existing flows & detections
  const localIndicators = React.useMemo<ThreatIndicator[]>(() => {
    const map = new Map<string, ThreatIndicator>();
    for (const f of flows) {
      for (const ip of [f.sourceIP, f.destIP]) {
        const existing = map.get(ip);
        if (!existing) {
          map.set(ip, {
            id: `ioc-ip-${ip}`,
            value: ip,
            type: "ipv4",
            sourceKind: "local_observed",
            sourceLabel: "Locally Observed (Demo / Session)",
            firstSeen: f.timestamp,
            lastSeen: f.timestamp,
            relatedDetectionCount: 0,
            relatedIncidentIds: [],
            highestSeverity: "normal",
            notes: "Observed in local flow records. No external reputation data connected.",
          });
        } else {
          if (f.timestamp < existing.firstSeen) existing.firstSeen = f.timestamp;
          if (f.timestamp > existing.lastSeen) existing.lastSeen = f.timestamp;
        }
      }
    }

    for (const d of detections) {
      if (d.ruleScore === 0) continue;
      for (const ip of [d.sourceIP, d.destIP]) {
        const entry = map.get(ip);
        if (!entry) continue;
        entry.relatedDetectionCount += 1;
        if (SEV_RANK[d.severity] > SEV_RANK[entry.highestSeverity]) {
          entry.highestSeverity = d.severity;
        }
      }
    }

    for (const inc of incidents) {
      for (const ip of inc.relatedIPs) {
        const entry = map.get(ip);
        if (entry && !entry.relatedIncidentIds.includes(inc.incidentId)) {
          entry.relatedIncidentIds.push(inc.incidentId);
        }
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.relatedDetectionCount - a.relatedDetectionCount || SEV_RANK[b.highestSeverity] - SEV_RANK[a.highestSeverity],
    );
  }, [flows, detections, incidents]);

  const allIndicators = React.useMemo(
    () => [...importedIndicators, ...localIndicators],
    [importedIndicators, localIndicators],
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return allIndicators.filter((ioc) => {
      if (typeFilter !== "all" && ioc.type !== typeFilter) return false;
      if (sourceFilter !== "all" && ioc.sourceKind !== sourceFilter) return false;
      if (q && !`${ioc.value} ${ioc.type} ${ioc.sourceLabel} ${ioc.notes}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allIndicators, search, typeFilter, sourceFilter]);

  const selected = filtered.find((i) => i.id === selectedId) ?? filtered[0] ?? null;

  const handleAddIndicator = (e: React.FormEvent) => {
    e.preventDefault();
    const val = newValue.trim();
    if (!val) {
      setFormError("Indicator value is required.");
      return;
    }
    if (newType === "ipv4" && !isValidIPv4(val)) {
      setFormError("Enter a valid IPv4 address.");
      return;
    }
    if (newType === "domain" && !DOMAIN_REGEX.test(val)) {
      setFormError("Enter a valid domain name (e.g., example.org).");
      return;
    }
    if (newType === "sha256" && !SHA256_REGEX.test(val)) {
      setFormError("Enter a valid 64-character hexadecimal SHA-256 hash.");
      return;
    }
    setFormError(null);
    const ts = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";
    const ioc: ThreatIndicator = {
      id: `ioc-imp-${Date.now()}`,
      value: val,
      type: newType,
      sourceKind: "imported_local",
      sourceLabel: "Analyst-Added (Local Session)",
      firstSeen: ts,
      lastSeen: ts,
      relatedDetectionCount: 0,
      relatedIncidentIds: [],
      highestSeverity: "normal",
      notes: newNote.trim() || "Added locally during current session; unverified externally.",
    };
    setImportedIndicators((prev) => [ioc, ...prev]);
    setSelectedId(ioc.id);
    setNewValue("");
    setNewNote("");
  };

  return (
    <SocPageFrame>
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              05 INSIGHTS / Threat Intelligence
            </span>
            <DemoDataBadge description="External threat intelligence feeds are not connected. Indicators shown are derived from local session records or manually added." />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground mt-1">
            Threat Intelligence (IOCs)
          </h1>
          <p className="text-xs text-muted-foreground">
            Inspect locally observed IPv4 indicators and manually added session IOCs with explicit source provenance.
          </p>
        </div>
        <span className="font-mono text-xs text-muted-foreground rounded-lg border border-[#1C314D] bg-[#0B1728]/90 px-3 py-2">
          Indicators: <strong className="text-foreground telemetry-num">{allIndicators.length}</strong>
        </span>
      </section>

      <div className="rounded-lg border border-cs-amber/35 bg-cs-amber/10 px-4 py-2.5 text-xs text-cs-amber flex items-start gap-2">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong>INSUFFICIENT DATA — External feeds not connected:</strong> no third-party reputation, ASN, geolocation, or feed lookups are performed. Presence of an IP/domain here does not classify it as malicious.
        </span>
      </div>

      {/* Add Local Indicator */}
      <form onSubmit={handleAddIndicator} className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-4 space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
          Add Local Session Indicator (IPv4 / Domain / SHA-256)
        </p>
        {formError && <p role="alert" className="text-xs text-cs-red">{formError}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as IndicatorType)}
            aria-label="Indicator type"
            className="sm:col-span-2 h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
          >
            <option value="ipv4">IPv4</option>
            <option value="domain">Domain</option>
            <option value="sha256">SHA-256</option>
          </select>
          <Input
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            placeholder="Indicator value (e.g., example.org or 192.0.2.10)"
            aria-label="Indicator value"
            className="sm:col-span-4 h-9 text-xs font-mono bg-surface-sunken"
          />
          <Input
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Optional analyst note"
            aria-label="Indicator note"
            className="sm:col-span-4 h-9 text-xs bg-surface-sunken"
          />
          <Button type="submit" size="sm" className="sm:col-span-2 h-9">
            <Plus className="h-3.5 w-3.5 mr-1" /> Add IOC
          </Button>
        </div>
      </form>

      {/* Filters */}
      <div className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-3.5 flex flex-wrap items-center gap-3">
        <SearchField value={search} onChange={setSearch} placeholder="Search indicator value or source..." className="h-9 w-64 text-xs" />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as "all" | IndicatorType)}
          aria-label="Filter indicators by type"
          className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
        >
          <option value="all">All Types</option>
          <option value="ipv4">IPv4</option>
          <option value="domain">Domain</option>
          <option value="sha256">SHA-256</option>
        </select>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as "all" | "local_observed" | "imported_local")}
          aria-label="Filter indicators by source"
          className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
        >
          <option value="all">All Sources</option>
          <option value="local_observed">Locally Observed</option>
          <option value="imported_local">Analyst-Added</option>
        </select>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-7 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={Globe} title="No indicators match" description="Adjust search or filters." compact />
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[500px]">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-surface-sunken border-b border-border text-left">
                  <tr>
                    {["Value", "Type", "Detections", "Severity", "Source"].map((h) => (
                      <th key={h} scope="col" className="px-3 py-2.5 font-mono text-[10px] uppercase text-muted-foreground whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 font-mono">
                  {filtered.map((ioc) => (
                    <tr
                      key={ioc.id}
                      onClick={() => setSelectedId(ioc.id)}
                      className={cn(
                        "cursor-pointer hover:bg-surface-elevated/60",
                        selected?.id === ioc.id && "bg-cs-blue/12",
                      )}
                    >
                      <td className="px-3 py-2.5 text-cs-electric whitespace-nowrap max-w-[200px] truncate">{ioc.value}</td>
                      <td className="px-3 py-2.5 uppercase text-[10px]">{ioc.type}</td>
                      <td className="px-3 py-2.5 telemetry-num">{ioc.relatedDetectionCount}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <SeverityBadge level={ioc.highestSeverity} showIcon={false} className="px-2 py-0 text-[10px]" />
                      </td>
                      <td className="px-3 py-2.5 text-[10px] text-muted-foreground whitespace-nowrap">{ioc.sourceLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <aside aria-label="Indicator Inspector" className="xl:col-span-5 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-4">
          {!selected ? (
            <EmptyState title="Select an indicator" description="Choose an IOC row to view provenance and related records." compact />
          ) : (
            <>
              <div className="border-b border-border pb-3">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <Badge variant="outline" className="font-mono text-[10px] uppercase">{selected.type}</Badge>
                  <SeverityBadge level={selected.highestSeverity} />
                </div>
                <h2 className="font-mono text-sm font-semibold text-cs-electric break-all">{selected.value}</h2>
                <p className="text-[11px] text-muted-foreground mt-1">{selected.sourceLabel}</p>
              </div>
              <div className="space-y-2 font-mono text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">First Seen</span>
                  <span className="text-foreground">{selected.firstSeen}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Last Seen</span>
                  <span className="text-foreground">{selected.lastSeen}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Rule Detections</span>
                  <span className="telemetry-num">{selected.relatedDetectionCount}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Linked Incidents</span>
                  <span>{selected.relatedIncidentIds.join(", ") || "None"}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">External Reputation</span>
                  <span className="text-cs-amber">INSUFFICIENT DATA</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground border-t border-border pt-3">{selected.notes}</p>
              {selected.type === "ipv4" && (
                <div className="grid grid-cols-2 gap-2">
                  <Button asChild size="sm" variant="default">
                    <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(selected.value)}`}>
                      TRACE IP <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/trace/explorer?ip=${encodeURIComponent(selected.value)}`}>
                      View Flows
                    </Link>
                  </Button>
                </div>
              )}
            </>
          )}
        </aside>
      </div>
    </SocPageFrame>
  );
}
