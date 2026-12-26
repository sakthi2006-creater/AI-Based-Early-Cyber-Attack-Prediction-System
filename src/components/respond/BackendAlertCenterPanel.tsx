import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, RefreshCw, ShieldPlus } from "lucide-react";
import { useAuth } from "@/app/providers/authState";
import { useTelemetry } from "@/app/providers/telemetryState";
import {
  fetchAlerts,
  promoteAlertToIncident,
  updateAlertStatus,
  type PersistedSecurityAlert,
  type SecurityAlertStatus,
} from "@/services/api/operations";
import { EmptyState, PageContainer, SearchField, SeverityBadge } from "@/components/foundation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STATUS_OPTIONS: SecurityAlertStatus[] = [
  "New",
  "Acknowledged",
  "In Progress",
  "Resolved",
  "False Positive",
  "Promoted",
];

export function BackendAlertCenterPanel() {
  const { hasPermission } = useAuth();
  const { events } = useTelemetry();
  const navigate = useNavigate();
  const canTriage = hasPermission("alerts:triage");
  const canPromote = hasPermission("incidents:write");

  const [alerts, setAlerts] = React.useState<PersistedSecurityAlert[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [severityFilter, setSeverityFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [sourceFilter, setSourceFilter] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const loadAlerts = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAlerts({
        severity: severityFilter || undefined,
        status: statusFilter || undefined,
        source_kind: sourceFilter || undefined,
        limit: 100,
      });
      setAlerts(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load persisted security alerts.");
    } finally {
      setLoading(false);
    }
  }, [severityFilter, statusFilter, sourceFilter]);

  React.useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  // Refresh when centralized TelemetryProvider receives alert.created / alert.updated
  const latestAlertEventId = React.useMemo(() => {
    const found = events.find((e) => e.category === "alert.created" || e.category === "alert.updated");
    return found?.event_id ?? null;
  }, [events]);

  React.useEffect(() => {
    if (latestAlertEventId) {
      loadAlerts();
    }
  }, [latestAlertEventId, loadAlerts]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return alerts;
    return alerts.filter((a) =>
      `${a.alert_id} ${a.correlation_group_id} ${a.title} ${a.source_ip ?? ""} ${a.dest_ip ?? ""} ${a.rule_ids.join(" ")}`
        .toLowerCase()
        .includes(q),
    );
  }, [alerts, search]);

  const selected = filtered.find((a) => a.alert_id === selectedId) ?? filtered[0] ?? null;

  const handleStatusChange = async (alertId: string, nextStatus: SecurityAlertStatus) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateAlertStatus(alertId, nextStatus);
      setAlerts((prev) => prev.map((a) => (a.alert_id === alertId ? updated : a)));
      setNotice(`Alert ${alertId} updated to ${nextStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update alert status.");
    } finally {
      setBusy(false);
    }
  };

  const handlePromote = async (alertId: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await promoteAlertToIncident(alertId);
      setAlerts((prev) => prev.map((a) => (a.alert_id === alertId ? res.alert : a)));
      navigate(`/respond/incidents?id=${encodeURIComponent(res.incident_id)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to promote alert to incident.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageContainer>
      <section className="rounded-lg border border-border bg-card px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              04 RESPOND / Alert Center
            </span>
            <Badge variant="success" className="font-mono text-[10px]">
              POSTGRESQL PERSISTED
            </Badge>
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground mt-1">
            Security Alert Center
          </h1>
          <p className="text-xs text-muted-foreground">
            Deduplicated, correlated alerts from rule-based screening, active ML inference, and Suricata imports. Related alerts are observations, not confirmed attacks.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono text-xs text-muted-foreground">
            Total: <strong className="text-foreground telemetry-num">{total}</strong>
          </span>
          <Button variant="outline" size="sm" onClick={loadAlerts} disabled={loading}>
            <RefreshCw className={cn("h-3.5 w-3.5 mr-1.5", loading && "animate-spin")} /> Refresh
          </Button>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-lg border border-cs-red/40 bg-cs-red/10 px-4 py-2.5 text-xs text-cs-red font-mono">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-lg border border-cs-mint/40 bg-cs-mint/10 px-4 py-2.5 text-xs text-cs-mint font-mono">
          {notice}
        </div>
      )}

      <section className="rounded-lg border border-border bg-card p-4 flex flex-wrap items-center gap-3">
        <SearchField value={search} onChange={setSearch} placeholder="Search alert, correlation, IP, rule..." className="h-9 w-64 text-xs" />
        <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} aria-label="Filter by source kind" className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground">
          <option value="">All Sources</option>
          <option value="rule_based_baseline">Rule-Based Baseline</option>
          <option value="ml_isolation_forest">ML Isolation Forest</option>
          <option value="suricata_eve">Suricata EVE</option>
        </select>
        <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} aria-label="Filter alerts by severity" className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground">
          <option value="">All Severities</option>
          {["critical", "high", "medium", "low"].map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter alerts by status" className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground">
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 rounded-lg border border-border bg-card overflow-hidden">
          {loading ? (
            <p className="p-6 text-xs font-mono text-muted-foreground">Loading persisted alerts from PostgreSQL...</p>
          ) : filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No persisted alerts found" description="Upload and evaluate an ingestion batch in WATCH / Traffic Streams or connect an authorized telemetry sensor." compact />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-surface-sunken border-b border-border text-left">
                  <tr>
                    {["Alert / Group", "Source → Dest", "Kind", "Count", "Severity", "Status"].map((h) => (
                      <th key={h} scope="col" className="px-3 py-2.5 font-mono text-[10px] uppercase text-muted-foreground whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filtered.map((a) => (
                    <tr
                      key={a.alert_id}
                      onClick={() => setSelectedId(a.alert_id)}
                      className={cn("cursor-pointer hover:bg-surface-elevated/60", selected?.alert_id === a.alert_id && "bg-cs-blue/12")}
                    >
                      <td className="px-3 py-2 font-mono text-[11px] whitespace-nowrap">
                        <div className="text-cs-electric">{a.alert_id}</div>
                        <div className="text-[10px] text-muted-foreground">{a.correlation_group_id}</div>
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] whitespace-nowrap">
                        {a.source_ip ?? "—"} → {a.dest_ip ?? "—"}
                      </td>
                      <td className="px-3 py-2 font-mono text-[10px] text-muted-foreground whitespace-nowrap">{a.source_kind}</td>
                      <td className="px-3 py-2 font-mono telemetry-num whitespace-nowrap">{a.occurrence_count}</td>
                      <td className="px-3 py-2 whitespace-nowrap"><SeverityBadge level={a.severity} showIcon={false} className="px-2 py-0 text-[10px]" /></td>
                      <td className="px-3 py-2 font-mono text-[11px] whitespace-nowrap">{a.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <aside aria-label="Alert Detail Inspector" className="xl:col-span-5 rounded-lg border border-border bg-card p-5 space-y-4">
          {!selected ? (
            <EmptyState title="Select an alert" description="Choose a persisted alert row to triage or promote to an incident." compact />
          ) : (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
                <div>
                  <p className="font-mono text-[10px] uppercase text-muted-foreground">{selected.alert_id} · {selected.correlation_group_id}</p>
                  <h2 className="text-sm font-semibold text-foreground mt-0.5">{selected.title}</h2>
                  <p className="font-mono text-[10px] text-muted-foreground">
                    Occurrences: {selected.occurrence_count} · Provenance: {selected.provenance}
                  </p>
                </div>
                <SeverityBadge level={selected.severity} />
              </div>

              <p className="text-xs text-foreground">{selected.description}</p>
              <div className="text-[11px] font-mono text-muted-foreground space-y-1">
                <p>Flow: {selected.flow_id ?? "—"} · Event: {selected.event_id ?? "—"}</p>
                <p>Rules: {selected.rule_ids.length > 0 ? selected.rule_ids.join(", ") : "None"}</p>
                <p>First seen: {selected.first_seen_at}</p>
                <p>Last seen: {selected.last_seen_at}</p>
              </div>

              {canTriage && (
                <div className="space-y-1.5 border-t border-border pt-3">
                  <label htmlFor="pg-alert-status" className="font-mono text-[10px] uppercase text-muted-foreground">
                    Triage Status
                  </label>
                  <select
                    id="pg-alert-status"
                    value={selected.status}
                    disabled={busy}
                    onChange={(e) => handleStatusChange(selected.alert_id, e.target.value as SecurityAlertStatus)}
                    className="w-full h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
                  >
                    {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 pt-1">
                {selected.incident_id ? (
                  <Button asChild size="sm">
                    <Link to={`/respond/incidents?id=${encodeURIComponent(selected.incident_id)}`}>
                      Open Linked Incident ({selected.incident_id}) <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </Link>
                  </Button>
                ) : (
                  canPromote && (
                    <Button size="sm" disabled={busy} onClick={() => handlePromote(selected.alert_id)}>
                      <ShieldPlus className="h-3.5 w-3.5 mr-1.5" /> Promote to Incident
                    </Button>
                  )
                )}
                {selected.source_ip && (
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(selected.source_ip)}`}>
                      Investigate Source IP in TRACE
                    </Link>
                  </Button>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </PageContainer>
  );
}
