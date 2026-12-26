import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Plus, RotateCcw, ShieldCheck } from "lucide-react";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import { useOptionalAuth } from "@/app/providers/authState";
import { BackendIncidentDossierPanel } from "@/components/respond/BackendIncidentDossierPanel";
import { isValidIPv4 } from "@/services/network";
import type { IncidentStatus } from "@/types/respond";
import type { NetworkSeverity } from "@/types/network";
import { EmptyState, SearchField, SeverityBadge } from "@/components/foundation";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const STATUS_OPTIONS: IncidentStatus[] = ["Open", "Investigating", "Contained", "Resolved", "Closed"];
const SEVERITIES: NetworkSeverity[] = ["critical", "high", "medium", "low"];

export default function IncidentCasesPage() {
  const { isAuthenticated } = useOptionalAuth();
  if (isAuthenticated) {
    return <BackendIncidentDossierPanel />;
  }
  return <DemoIncidentCasesPage />;
}

function DemoIncidentCasesPage() {
  const {
    incidents,
    evidenceItems,
    createManualIncident,
    updateIncidentDetails,
    updateIncidentStatus,
    linkEvidenceToIncident,
  } = useNetworkSession();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | IncidentStatus>("all");
  const [severityFilter, setSeverityFilter] = React.useState<"all" | NetworkSeverity>("all");
  const [selectedId, setSelectedId] = React.useState<string | null>(searchParams.get("id") ?? incidents[0]?.incidentId ?? null);

  // Create form toggle
  const [showCreate, setShowCreate] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [newDesc, setNewDesc] = React.useState("");
  const [newSev, setNewSev] = React.useState<NetworkSeverity>("medium");
  const [newIp, setNewIp] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (statusFilter !== "all" && inc.status !== statusFilter) return false;
      if (severityFilter !== "all" && inc.severity !== severityFilter) return false;
      if (q && !`${inc.incidentId} ${inc.title} ${inc.relatedIPs.join(" ")}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [incidents, search, statusFilter, severityFilter]);

  const selected = filtered.find((i) => i.incidentId === selectedId) ?? filtered[0] ?? null;

  const [editTitle, setEditTitle] = React.useState(selected?.title ?? "");
  const [editDesc, setEditDesc] = React.useState(selected?.description ?? "");
  const [selectedEvd, setSelectedEvd] = React.useState("");

  React.useEffect(() => {
    setEditTitle(selected?.title ?? "");
    setEditDesc(selected?.description ?? "");
    setSelectedEvd("");
  }, [selected?.incidentId, selected?.title, selected?.description]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDesc.trim()) {
      setFormError("Incident title and description are required.");
      return;
    }
    if (newIp.trim() && !isValidIPv4(newIp.trim())) {
      setFormError("Optional related IP must be a valid IPv4 address.");
      return;
    }
    setFormError(null);
    const created = createManualIncident({
      title: newTitle,
      description: newDesc,
      severity: newSev,
      relatedIP: newIp.trim() || undefined,
    });
    setSelectedId(created.incidentId);
    setNewTitle("");
    setNewDesc("");
    setNewIp("");
    setShowCreate(false);
  };

  return (
    <SocPageFrame>
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              04 RESPOND / Incident Cases
            </span>
            <Badge variant="warning" className="font-mono text-[10px]">
              SESSION-ONLY CASES
            </Badge>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground mt-1">
            Incident Cases
          </h1>
          <p className="text-xs text-muted-foreground">
            Track incident lifecycle states, linked detections, evidence references, and session activity history. Changes are in-memory only.
          </p>
        </div>

        <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
          <Plus className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
          {showCreate ? "Cancel" : "New Manual Incident"}
        </Button>
      </section>

      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-lg border border-cs-blue/40 bg-card p-5 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
            Document Manual Incident (Session-Only)
          </h2>
          {formError && <p role="alert" className="text-xs text-cs-red">{formError}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Incident title *"
              aria-label="New incident title"
              className="sm:col-span-2 h-9 text-xs bg-surface-sunken"
            />
            <select
              value={newSev}
              onChange={(e) => setNewSev(e.target.value as NetworkSeverity)}
              aria-label="New incident severity"
              className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
            >
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>{s.toUpperCase()}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Textarea
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Investigation description *"
              aria-label="New incident description"
              className="sm:col-span-2 min-h-[70px] text-xs bg-surface-sunken resize-none"
            />
            <Input
              value={newIp}
              onChange={(e) => setNewIp(e.target.value)}
              placeholder="Related IPv4 (optional)"
              aria-label="New incident related IP"
              className="h-9 text-xs font-mono bg-surface-sunken"
            />
          </div>
          <Button type="submit" size="sm">Create Incident Case</Button>
        </form>
      )}

      {/* Filters */}
      <section className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-3.5 flex flex-wrap items-center gap-3">
        <SearchField value={search} onChange={setSearch} placeholder="Search ID, title, IP..." className="h-9 w-56 text-xs" />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "all" | IncidentStatus)}
          aria-label="Filter incidents by status"
          className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
        >
          <option value="all">All Statuses</option>
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as "all" | NetworkSeverity)}
          aria-label="Filter incidents by severity"
          className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
        >
          <option value="all">All Severities</option>
          {SEVERITIES.map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
        </select>
        <Button variant="ghost" size="sm" className="ml-auto text-xs text-muted-foreground" onClick={() => { setSearch(""); setStatusFilter("all"); setSeverityFilter("all"); }}>
          <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Reset
        </Button>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* List */}
        <div className="xl:col-span-5 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#1C314D] bg-[#081321]/70">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">Incident Cases</h2>
            <Badge variant="outline" className="font-mono text-[10px] border-[#E8B45B]/40 text-cs-amber">
              PRIORITY QUEUE · {filtered.length}
            </Badge>
          </div>
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={ShieldCheck} title="No incidents match" description="Adjust filters or create a manual incident." compact />
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {filtered.map((inc) => (
                <button
                  key={inc.incidentId}
                  type="button"
                  onClick={() => setSelectedId(inc.incidentId)}
                  className={cn(
                    "w-full text-left p-4 transition-colors hover:bg-surface-elevated/60",
                    selected?.incidentId === inc.incidentId && "bg-cs-blue/12 border-l-2 border-l-cs-blue",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-[10px] text-muted-foreground">{inc.incidentId}</span>
                    <div className="flex items-center gap-1.5">
                      <SeverityBadge level={inc.severity} showIcon={false} className="px-2 py-0 text-[10px]" />
                      <Badge variant="outline" className="font-mono text-[10px]">{inc.status}</Badge>
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-foreground">{inc.title}</p>
                  <p className="font-mono text-[10px] text-muted-foreground mt-1">
                    {inc.relatedIPs.join(", ") || "No IPs"} • {inc.detectionIds.length} detection(s) • {inc.evidenceIds.length} evidence
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Inspector */}
        <aside aria-label="Incident Case Inspector" className="xl:col-span-7 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-4">
          {!selected ? (
            <EmptyState title="Select an incident case" description="Choose an incident to inspect lifecycle, notes, evidence, and response links." compact />
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-mono text-xs text-cs-electric font-semibold">{selected.incidentId}</span>
                    <SeverityBadge level={selected.severity} />
                    <Badge variant="outline" className="font-mono text-[10px]">{selected.sourceOrigin}</Badge>
                  </div>
                  <p className="font-mono text-[10px] text-muted-foreground">
                    Created: {selected.createdAt} • Updated: {selected.updatedAt}
                  </p>
                </div>

                <select
                  value={selected.status}
                  onChange={(e) => updateIncidentStatus(selected.incidentId, e.target.value as IncidentStatus)}
                  aria-label="Incident lifecycle status"
                  className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
                >
                  {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              {/* Editable Details */}
              <div className="space-y-2.5">
                <label className="block font-mono text-[10px] uppercase text-muted-foreground">Title</label>
                <Input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  aria-label="Edit incident title"
                  className="h-9 text-xs bg-surface-sunken"
                />
                <label className="block font-mono text-[10px] uppercase text-muted-foreground">Investigation Description</label>
                <Textarea
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  aria-label="Edit incident description"
                  className="min-h-[80px] text-xs bg-surface-sunken resize-none"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!editTitle.trim() || !editDesc.trim()}
                  onClick={() => updateIncidentDetails(selected.incidentId, editTitle, editDesc)}
                >
                  Save Case Details (Session-Only)
                </Button>
              </div>

              {/* Linked References */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-border pt-3 text-xs">
                <div className="rounded-md border border-border bg-surface-sunken p-3 space-y-1">
                  <p className="font-mono text-[10px] uppercase text-muted-foreground">Related IPs & Detections</p>
                  <p className="font-mono text-[11px] text-cs-electric">
                    {selected.relatedIPs.length > 0 ? selected.relatedIPs.join(", ") : "None"}
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Detections: {selected.detectionIds.length > 0 ? selected.detectionIds.join(", ") : "None"}
                  </p>
                </div>

                <div className="rounded-md border border-border bg-surface-sunken p-3 space-y-2">
                  <p className="font-mono text-[10px] uppercase text-muted-foreground">
                    Linked Evidence ({selected.evidenceIds.length})
                  </p>
                  {evidenceItems.length > 0 ? (
                    <div className="flex gap-1.5">
                      <select
                        value={selectedEvd}
                        onChange={(e) => setSelectedEvd(e.target.value)}
                        aria-label="Link session evidence item"
                        className="flex-1 h-8 rounded border border-input bg-card px-2 text-[11px] font-mono text-foreground"
                      >
                        <option value="">Select evidence...</option>
                        {evidenceItems.map((e) => (
                          <option key={e.evidenceId} value={e.evidenceId}>{e.evidenceId}</option>
                        ))}
                      </select>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        disabled={!selectedEvd}
                        onClick={() => {
                          linkEvidenceToIncident(selected.incidentId, selectedEvd);
                          setSelectedEvd("");
                        }}
                      >
                        Link
                      </Button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-muted-foreground">No session evidence collected yet.</p>
                  )}
                </div>
              </div>

              {/* Navigation Links */}
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="default">
                  <Link to={`/respond/playbooks?incidentId=${encodeURIComponent(selected.incidentId)}`}>
                    Start Playbook <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link to={`/respond/approvals?incidentId=${encodeURIComponent(selected.incidentId)}`}>
                    Request Action Approval
                  </Link>
                </Button>
                {selected.relatedIPs[0] && (
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(selected.relatedIPs[0])}`}>
                      TRACE IP Dossier
                    </Link>
                  </Button>
                )}
              </div>

              {/* Session Activity History */}
              <div className="border-t border-border pt-3 space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Session Activity History
                </p>
                <ul className="space-y-1.5 max-h-40 overflow-y-auto text-[11px] font-mono">
                  {selected.activity.map((a) => (
                    <li key={a.id} className="rounded border border-border/70 bg-surface-sunken px-3 py-1.5">
                      <span className="text-muted-foreground">{a.timestamp}</span> —{" "}
                      <span className="text-foreground font-semibold">{a.action}</span>: {a.detail}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </aside>
      </div>
    </SocPageFrame>
  );
}
