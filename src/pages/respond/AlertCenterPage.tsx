import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, RotateCcw, ShieldPlus } from "lucide-react";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import { useOptionalAuth } from "@/app/providers/authState";
import { BackendAlertCenterPanel } from "@/components/respond/BackendAlertCenterPanel";
import type { AlertTriageStatus } from "@/types/respond";
import type { NetworkSeverity } from "@/types/network";
import { EmptyState, SearchField, SeverityBadge } from "@/components/foundation";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TRIAGE_STATES: AlertTriageStatus[] = ["New", "Acknowledged", "Investigating", "Resolved"];

export default function AlertCenterPage() {
  const { isAuthenticated } = useOptionalAuth();
  if (isAuthenticated) {
    return <BackendAlertCenterPanel />;
  }
  return <DemoAlertCenterPage />;
}

function DemoAlertCenterPage() {
  const { detections, incidents, alertTriage, updateAlertTriage, createIncidentFromDetection } = useNetworkSession();
  const navigate = useNavigate();

  // Derive alerts strictly from flagged detections (zero duplicated/fabricated alerts)
  const alerts = React.useMemo(() => detections.filter((d) => d.ruleScore > 0), [detections]);

  const [search, setSearch] = React.useState("");
  const [severityFilter, setSeverityFilter] = React.useState<"all" | NetworkSeverity>("all");
  const [triageFilter, setTriageFilter] = React.useState<"all" | AlertTriageStatus>("all");
  const [selectedId, setSelectedId] = React.useState<string | null>(alerts[0]?.detectionId ?? null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return alerts.filter((d) => {
      const state = alertTriage[d.detectionId] ?? "New";
      if (severityFilter !== "all" && d.severity !== severityFilter) return false;
      if (triageFilter !== "all" && state !== triageFilter) return false;
      if (q && !`${d.detectionId} ${d.sourceIP} ${d.destIP} ${d.triggeredRuleIds.join(" ")}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [alerts, alertTriage, search, severityFilter, triageFilter]);

  const selected = filtered.find((a) => a.detectionId === selectedId) ?? filtered[0] ?? null;
  const linkedIncident = selected
    ? incidents.find((i) => i.detectionIds.includes(selected.detectionId))
    : undefined;

  const sevSummary = React.useMemo(
    () => [
      { label: "CRITICAL", value: alerts.filter((a) => a.severity === "critical").length, tone: "border-t-[#F05C6C]", text: "text-[#F05C6C]" },
      { label: "HIGH", value: alerts.filter((a) => a.severity === "high").length, tone: "border-t-[#E8B45B]", text: "text-[#E8B45B]" },
      { label: "MEDIUM", value: alerts.filter((a) => a.severity === "medium").length, tone: "border-t-[#4E79FF]", text: "text-[#7695FF]" },
      { label: "LOW", value: alerts.filter((a) => a.severity === "low" || a.severity === "normal").length, tone: "border-t-[#55C6A1]", text: "text-[#55C6A1]" },
    ],
    [alerts],
  );

  return (
    <SocPageFrame>
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              04 RESPOND / Alert Center
            </span>
            <Badge variant="info" className="font-mono text-[10px]">
              DERIVED FROM DETECTIONS
            </Badge>
            <Badge variant="warning" className="font-mono text-[10px]">
              SESSION-ONLY TRIAGE
            </Badge>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground mt-1">
            Alert Center
          </h1>
          <p className="text-xs text-muted-foreground">
            Triage alerts generated directly from flagged detection records. Acknowledging or resolving an alert does not remove the underlying risk.
          </p>
        </div>
        <span className="font-mono text-xs text-muted-foreground rounded-lg border border-[#1C314D] bg-[#0B1728]/90 px-3 py-2">
          Total Alerts: <strong className="text-foreground telemetry-num">{alerts.length}</strong>
        </span>
      </section>

      <section aria-label="Alert Severity Summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {sevSummary.map((card) => (
          <div key={card.label} className={cn("rounded-xl border border-[#1C314D] border-t-2 bg-[#0B1728]/90 px-4 py-3 flex items-end justify-between gap-2", card.tone)}>
            <div>
              <p className="font-mono text-[10px] tracking-wider text-muted-foreground">{card.label}</p>
              <p className={cn("text-2xl font-semibold telemetry-num mt-1 leading-none", card.text)}>{card.value}</p>
            </div>
            <span className="font-mono text-[9px] uppercase text-muted-foreground/80 hidden sm:inline">Derived Alerts</span>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-3.5 flex flex-wrap items-center gap-3">
        <SearchField value={search} onChange={setSearch} placeholder="Search rule, IP, detection ID..." className="h-9 w-64 text-xs" />
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as "all" | NetworkSeverity)}
          aria-label="Filter alerts by severity"
          className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
        >
          <option value="all">All Severities</option>
          {["critical", "high", "medium", "low"].map((s) => (
            <option key={s} value={s}>{s.toUpperCase()}</option>
          ))}
        </select>
        <select
          value={triageFilter}
          onChange={(e) => setTriageFilter(e.target.value as "all" | AlertTriageStatus)}
          aria-label="Filter alerts by triage state"
          className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
        >
          <option value="all">All Triage States</option>
          {TRIAGE_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <Button variant="ghost" size="sm" className="ml-auto text-xs text-muted-foreground" onClick={() => { setSearch(""); setSeverityFilter("all"); setTriageFilter("all"); }}>
          <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Reset
        </Button>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-7 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No alerts match filters" description="Adjust search or filters to view detection-derived alerts." compact />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-surface-sunken border-b border-border text-left">
                  <tr>
                    {["Alert / Detection", "Source → Dest", "Rule", "Severity", "Triage"].map((h) => (
                      <th key={h} scope="col" className="px-3 py-2.5 font-mono text-[10px] uppercase text-muted-foreground whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filtered.map((a) => {
                    const triage = alertTriage[a.detectionId] ?? "New";
                    return (
                      <tr
                        key={a.detectionId}
                        onClick={() => setSelectedId(a.detectionId)}
                        className={cn(
                          "cursor-pointer hover:bg-surface-elevated/60 transition-colors",
                          selected?.detectionId === a.detectionId && "bg-cs-blue/12",
                        )}
                      >
                        <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                          {a.detectionId}
                        </td>
                        <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                          <span className="text-cs-electric">{a.sourceIP}</span> → {a.destIP}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[10px] text-foreground whitespace-nowrap">
                          {a.triggeredRuleIds.join(", ")}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <SeverityBadge level={a.severity} showIcon={false} className="px-2 py-0 text-[10px]" />
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-cs-electric whitespace-nowrap">
                          {triage}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <aside aria-label="Alert Detail Inspector" className="xl:col-span-5 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-4">
          {!selected ? (
            <EmptyState title="Select an alert" description="Choose an alert row to triage or open an incident." compact />
          ) : (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
                <div>
                  <p className="font-mono text-[10px] uppercase text-muted-foreground">Alert from {selected.detectionId}</p>
                  <h2 className="text-sm font-semibold text-foreground mt-0.5">{selected.riskLabel}</h2>
                  <p className="font-mono text-[11px] text-muted-foreground">{selected.timestamp}</p>
                </div>
                <SeverityBadge level={selected.severity} />
              </div>

              <div className="space-y-2 text-xs">
                <p className="text-foreground">{selected.explanation}</p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  Source: <span className="text-cs-electric">{selected.sourceIP}</span> → {selected.destIP} ({selected.protocol}:{selected.port})
                </p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  Detector: {selected.detectionMethod} • Rule Score: {selected.ruleScore.toFixed(2)}
                </p>
              </div>

              <div className="space-y-1.5 border-t border-border pt-3">
                <label htmlFor="alert-triage-select" className="font-mono text-[10px] uppercase text-muted-foreground">
                  Analyst Triage Status (preserves detection severity)
                </label>
                <select
                  id="alert-triage-select"
                  value={alertTriage[selected.detectionId] ?? "New"}
                  onChange={(e) => updateAlertTriage(selected.detectionId, e.target.value as AlertTriageStatus)}
                  className="w-full h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
                >
                  {TRIAGE_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-2 pt-1">
                {linkedIncident ? (
                  <Button asChild size="sm" variant="default">
                    <Link to={`/respond/incidents?id=${encodeURIComponent(linkedIncident.incidentId)}`}>
                      Open Linked Incident ({linkedIncident.incidentId}) <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </Link>
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => {
                      const { incident } = createIncidentFromDetection(selected);
                      navigate(`/respond/incidents?id=${encodeURIComponent(incident.incidentId)}`);
                    }}
                  >
                    <ShieldPlus className="h-3.5 w-3.5 mr-1.5" /> Create Incident from Alert
                  </Button>
                )}
                <Button asChild size="sm" variant="outline">
                  <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(selected.sourceIP)}`}>
                    Investigate Source IP in TRACE
                  </Link>
                </Button>
              </div>
            </>
          )}
        </aside>
      </div>
    </SocPageFrame>
  );
}
