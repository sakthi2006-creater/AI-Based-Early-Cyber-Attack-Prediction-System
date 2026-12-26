import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Plus, RefreshCw } from "lucide-react";
import { useAuth } from "@/app/providers/authState";
import {
  createIncident,
  fetchIncidentDossier,
  fetchIncidents,
  updateIncident,
  type IncidentDossierResponse,
  type PersistedIncident,
  type PersistedIncidentStatus,
  type SeverityLevel,
} from "@/services/api/operations";
import { EmptyState, PageContainer, SeverityBadge } from "@/components/foundation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const STATUS_OPTIONS: PersistedIncidentStatus[] = ["Open", "Investigating", "Contained", "Resolved", "Closed"];

export function BackendIncidentDossierPanel() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission("incidents:write");
  const [searchParams] = useSearchParams();

  const [incidents, setIncidents] = React.useState<PersistedIncident[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(searchParams.get("id"));
  const [dossier, setDossier] = React.useState<IncidentDossierResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [showCreate, setShowCreate] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [desc, setDesc] = React.useState("");
  const [sev, setSev] = React.useState<SeverityLevel>("medium");

  const loadList = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchIncidents();
      setIncidents(list);
      setSelectedId((prev) => prev ?? list[0]?.incident_id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load persisted incidents.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadList();
  }, [loadList]);

  React.useEffect(() => {
    if (!selectedId) {
      setDossier(null);
      return;
    }
    let active = true;
    fetchIncidentDossier(selectedId)
      .then((res) => {
        if (active) setDossier(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load incident dossier.");
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setError(null);
    try {
      const incId = `INC-${Date.now().toString(36).toUpperCase()}`;
      const created = await createIncident({
        incident_id: incId,
        title: title.trim(),
        description: desc.trim(),
        severity: sev,
      });
      setTitle("");
      setDesc("");
      setShowCreate(false);
      await loadList();
      setSelectedId(created.incident_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create incident.");
    }
  };

  const handleStatusChange = async (status: PersistedIncidentStatus) => {
    if (!selectedId) return;
    setError(null);
    try {
      await updateIncident(selectedId, { status });
      await loadList();
      const refreshed = await fetchIncidentDossier(selectedId);
      setDossier(refreshed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update incident status.");
    }
  };

  return (
    <PageContainer>
      <section className="rounded-lg border border-border bg-card px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              04 RESPOND / Incident Cases & Dossier
            </span>
            <Badge variant="success" className="font-mono text-[10px]">
              POSTGRESQL PERSISTED
            </Badge>
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground mt-1">
            Incident Cases & Unified Dossier
          </h1>
          <p className="text-xs text-muted-foreground">
            Correlated security observations, evidence, playbooks, human approvals, and audit records persisted in PostgreSQL.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={loadList}><RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Refresh</Button>
          {canWrite && (
            <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
              <Plus className="h-3.5 w-3.5 mr-1.5" /> {showCreate ? "Cancel" : "New Incident"}
            </Button>
          )}
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-lg border border-cs-red/40 bg-cs-red/10 px-4 py-2.5 text-xs text-cs-red font-mono">
          {error}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-lg border border-cs-blue/40 bg-card p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Incident title *" className="sm:col-span-2 h-9 text-xs bg-surface-sunken" />
            <select value={sev} onChange={(e) => setSev(e.target.value as SeverityLevel)} className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono">
              {["critical", "high", "medium", "low"].map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
            </select>
          </div>
          <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Investigation description..." className="min-h-[60px] text-xs bg-surface-sunken resize-none" />
          <Button type="submit" size="sm">Create Incident</Button>
        </form>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-4 rounded-lg border border-border bg-card overflow-hidden">
          {loading ? (
            <p className="p-5 text-xs font-mono text-muted-foreground">Loading incidents...</p>
          ) : incidents.length === 0 ? (
            <div className="p-5">
              <EmptyState title="No persisted incidents" description="Promote an alert from Alert Center or create a manual incident." compact />
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {incidents.map((inc) => (
                <button
                  key={inc.incident_id}
                  type="button"
                  onClick={() => setSelectedId(inc.incident_id)}
                  className={cn("w-full text-left p-4 hover:bg-surface-elevated/60", selectedId === inc.incident_id && "bg-cs-blue/12 border-l-2 border-l-cs-blue")}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-[10px] text-cs-electric">{inc.incident_id}</span>
                    <Badge variant="outline" className="font-mono text-[10px]">{inc.status}</Badge>
                  </div>
                  <p className="text-xs font-semibold text-foreground">{inc.title}</p>
                  <p className="font-mono text-[10px] text-muted-foreground mt-1">{inc.related_ips.join(", ") || "No IPs"}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        <aside aria-label="Unified Incident Dossier" className="xl:col-span-8 rounded-lg border border-border bg-card p-5 space-y-4">
          {!dossier ? (
            <EmptyState title="Select an incident" description="Choose an incident to inspect its unified dossier." compact />
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-cs-electric font-semibold">{dossier.incident.incident_id}</span>
                    <SeverityBadge level={dossier.incident.severity} />
                  </div>
                  <h2 className="text-base font-semibold text-foreground mt-1">{dossier.incident.title}</h2>
                  <p className="text-xs text-muted-foreground whitespace-pre-line mt-1">{dossier.incident.description}</p>
                </div>
                {canWrite && (
                  <select
                    value={dossier.incident.status}
                    onChange={(e) => handleStatusChange(e.target.value as PersistedIncidentStatus)}
                    aria-label="Incident lifecycle status"
                    className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono"
                  >
                    {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm">
                  <Link to={`/respond/playbooks?incidentId=${encodeURIComponent(dossier.incident.incident_id)}`}>
                    Playbooks <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link to={`/respond/approvals?incidentId=${encodeURIComponent(dossier.incident.incident_id)}`}>
                    Action Approval
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link to={`/trace/evidence?incidentId=${encodeURIComponent(dossier.incident.incident_id)}`}>
                    Evidence Center
                  </Link>
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                <div className="rounded border border-border bg-surface-sunken p-3 space-y-1">
                  <p className="text-[10px] uppercase text-muted-foreground">Linked Alerts ({dossier.alerts.length})</p>
                  {dossier.alerts.length === 0 ? <p className="text-muted-foreground">None</p> : dossier.alerts.map((a) => (
                    <div key={a.alert_id} className="truncate">{a.alert_id} · {a.source_kind} · x{a.occurrence_count}</div>
                  ))}
                </div>
                <div className="rounded border border-border bg-surface-sunken p-3 space-y-1">
                  <p className="text-[10px] uppercase text-muted-foreground">Evidence ({dossier.evidence.length})</p>
                  {dossier.evidence.length === 0 ? <p className="text-muted-foreground">None</p> : dossier.evidence.map((e) => (
                    <div key={e.evidence_id} className="truncate">{e.evidence_id} · {e.item_type}:{e.record_id}</div>
                  ))}
                </div>
                <div className="rounded border border-border bg-surface-sunken p-3 space-y-1">
                  <p className="text-[10px] uppercase text-muted-foreground">Playbook Sessions ({dossier.playbook_sessions.length})</p>
                  {dossier.playbook_sessions.length === 0 ? <p className="text-muted-foreground">None</p> : dossier.playbook_sessions.map((p) => (
                    <div key={p.session_id} className="truncate">{p.playbook_id} · {p.status} ({p.completed_steps.length} steps)</div>
                  ))}
                </div>
                <div className="rounded border border-border bg-surface-sunken p-3 space-y-1">
                  <p className="text-[10px] uppercase text-muted-foreground">Approvals ({dossier.approvals.length})</p>
                  {dossier.approvals.length === 0 ? <p className="text-muted-foreground">None</p> : dossier.approvals.map((r) => (
                    <div key={r.request_id} className="truncate">{r.request_id} · {r.status} · {r.category}</div>
                  ))}
                </div>
              </div>

              <div className="rounded border border-border bg-surface-sunken p-3 space-y-1.5 text-[11px] font-mono">
                <p className="text-[10px] uppercase text-muted-foreground">Audit Timeline ({dossier.audit_restricted ? "restricted" : dossier.audit_events.length})</p>
                {dossier.audit_restricted ? (
                  <p className="text-muted-foreground">Requires audit:read permission.</p>
                ) : dossier.audit_events.length === 0 ? (
                  <p className="text-muted-foreground">No audit entries recorded yet.</p>
                ) : (
                  dossier.audit_events.slice(0, 12).map((ae) => (
                    <div key={ae.id} className="truncate">
                      {ae.timestamp.slice(0, 19)} · <span className="text-cs-electric">{ae.action_type}</span> · {ae.entity_id}
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </PageContainer>
  );
}
