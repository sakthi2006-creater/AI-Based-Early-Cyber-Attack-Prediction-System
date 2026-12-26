import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, ListChecks, PlayCircle } from "lucide-react";
import { RESPONSE_PLAYBOOKS } from "@/services/respond/playbooksCatalog";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import { useOptionalAuth } from "@/app/providers/authState";
import { BackendPlaybooksPanel } from "@/components/respond/BackendPlaybooksPanel";
import { SearchField, SeverityBadge } from "@/components/foundation";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export default function ResponsePlaybooksPage() {
  const { isAuthenticated } = useOptionalAuth();
  if (isAuthenticated) {
    return <BackendPlaybooksPanel />;
  }
  return <DemoResponsePlaybooksPage />;
}

function DemoResponsePlaybooksPage() {
  const { incidents, playbookSessions, startPlaybookForIncident, togglePlaybookStep, updatePlaybookNote } = useNetworkSession();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = React.useState("");
  const [selectedPlaybookId, setSelectedPlaybookId] = React.useState(RESPONSE_PLAYBOOKS[0].playbookId);
  const [targetIncidentId, setTargetIncidentId] = React.useState(searchParams.get("incidentId") ?? incidents[0]?.incidentId ?? "");

  const filteredPlaybooks = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return RESPONSE_PLAYBOOKS.filter(
      (pb) => !q || `${pb.playbookId} ${pb.name} ${pb.category} ${pb.purpose}`.toLowerCase().includes(q),
    );
  }, [search]);

  const playbook =
    filteredPlaybooks.find((pb) => pb.playbookId === selectedPlaybookId) ??
    filteredPlaybooks[0] ??
    RESPONSE_PLAYBOOKS[0];

  const activeSession = playbookSessions.find(
    (s) => s.playbookId === playbook.playbookId && s.incidentId === targetIncidentId,
  );

  return (
    <SocPageFrame>
      <section className="pb-4 border-b border-[#1C314D] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              04 RESPOND / Response Playbooks
            </span>
            <Badge variant="warning" className="text-[10px] font-mono">
              Guided Procedures — Session-Only
            </Badge>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Response Playbooks</h1>
          <p className="text-xs text-muted-foreground max-w-2xl">
            Structured human investigation runbooks. Playbooks do not execute scripts, firewall commands, or automated containment.
          </p>
        </div>
        <div className="text-right shrink-0 rounded-lg border border-[#1C314D] bg-[#0B1728]/90 px-4 py-2">
          <div className="font-mono text-[10px] uppercase text-muted-foreground">Active workflows</div>
          <div className="text-2xl font-semibold telemetry-num text-cs-electric leading-tight">{playbookSessions.length}</div>
        </div>
      </section>

      <div className="rounded-lg border border-cs-amber/35 bg-cs-amber/10 px-4 py-2.5 text-xs text-cs-amber flex items-start gap-2">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          Playbooks are <strong>guided human procedures only</strong> — no firewall rules, host isolation, or disruptive actions are executed automatically. Progress resets on browser refresh.
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Runbook Index */}
        <div className="xl:col-span-4 space-y-3">
          <SearchField value={search} onChange={setSearch} placeholder="Search playbooks..." className="h-9 text-[13px]" />
          <div className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 divide-y divide-[#1C314D]/60 overflow-hidden">
            {filteredPlaybooks.map((pb) => (
              <button
                key={pb.playbookId}
                type="button"
                onClick={() => setSelectedPlaybookId(pb.playbookId)}
                className={cn(
                  "w-full text-left px-4 py-3.5 transition-colors hover:bg-surface-elevated/50",
                  playbook.playbookId === pb.playbookId && "bg-cs-blue/12 border-l-2 border-l-cs-blue",
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-mono text-[11px] text-muted-foreground">{pb.playbookId}</span>
                  <SeverityBadge level={pb.severity} showIcon={false} className="px-2 py-0 text-[10px]" />
                </div>
                <p className="text-[14px] font-semibold text-foreground">{pb.name}</p>
                <p className="text-[13px] text-muted-foreground line-clamp-2 mt-0.5">{pb.purpose}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Detail & Interactive Checklist */}
        <section aria-label="Playbook Detail" className="xl:col-span-8 rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-cs-electric font-semibold">{playbook.playbookId}</span>
                <SeverityBadge level={playbook.severity} />
              </div>
              <h2 className="text-base font-semibold text-foreground mt-1">{playbook.name}</h2>
              <p className="text-xs text-muted-foreground mt-0.5">{playbook.purpose}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="rounded-md border border-border bg-surface-sunken p-3 space-y-1.5">
              <p className="font-mono text-[10px] uppercase text-muted-foreground">Trigger Conditions</p>
              <ul className="list-disc pl-4 space-y-1 text-foreground/90">
                {playbook.triggerConditions.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            </div>
            <div className="rounded-md border border-border bg-surface-sunken p-3 space-y-1.5">
              <p className="font-mono text-[10px] uppercase text-muted-foreground">Recommended Defensive Actions</p>
              <ul className="list-disc pl-4 space-y-1 text-foreground/90">
                {playbook.recommendedActions.map((a, i) => <li key={i}>{a}</li>)}
              </ul>
            </div>
          </div>

          {/* Start / Track Session */}
          <div className="rounded-md border border-cs-blue/35 bg-surface-sunken p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-cs-electric" aria-hidden="true" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Incident Playbook Checklist
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={targetIncidentId}
                  onChange={(e) => setTargetIncidentId(e.target.value)}
                  aria-label="Select incident for playbook"
                  className="h-8 rounded border border-input bg-card px-2.5 text-xs font-mono text-foreground"
                >
                  {incidents.map((inc) => (
                    <option key={inc.incidentId} value={inc.incidentId}>{inc.incidentId}</option>
                  ))}
                </select>
                {!activeSession && (
                  <Button
                    size="sm"
                    disabled={!targetIncidentId}
                    onClick={() => startPlaybookForIncident(playbook.playbookId, targetIncidentId)}
                    className="h-8"
                  >
                    <PlayCircle className="h-3.5 w-3.5 mr-1.5" /> Start Workflow
                  </Button>
                )}
              </div>
            </div>

            {activeSession ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-muted-foreground">
                    Linked Incident:{" "}
                    <Link to={`/respond/incidents?id=${encodeURIComponent(activeSession.incidentId)}`} className="text-cs-electric hover:underline">
                      {activeSession.incidentId}
                    </Link>
                  </span>
                  <Badge variant={activeSession.status === "Completed" ? "success" : "info"} className="font-mono text-[10px]">
                    {activeSession.status} ({activeSession.completedStepIds.length}/{playbook.checklist.length})
                  </Badge>
                </div>

                <ul className="space-y-2">
                  {playbook.checklist.map((item) => {
                    const checked = activeSession.completedStepIds.includes(item.id);
                    return (
                      <li key={item.id} className="flex items-start gap-2.5 text-xs">
                        <input
                          type="checkbox"
                          id={`${activeSession.sessionId}-${item.id}`}
                          checked={checked}
                          onChange={() => togglePlaybookStep(activeSession.sessionId, item.id, playbook.checklist.length)}
                          className="mt-0.5"
                        />
                        <label
                          htmlFor={`${activeSession.sessionId}-${item.id}`}
                          className={cn("cursor-pointer", checked ? "line-through text-muted-foreground" : "text-foreground")}
                        >
                          {item.step}
                        </label>
                      </li>
                    );
                  })}
                </ul>

                <Textarea
                  value={activeSession.notes}
                  onChange={(e) => updatePlaybookNote(activeSession.sessionId, e.target.value)}
                  placeholder="Record session analyst notes for this playbook..."
                  aria-label="Playbook session notes"
                  className="min-h-[64px] text-xs font-mono bg-card resize-none"
                />
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Select an incident and click <strong className="text-foreground">Start Workflow</strong> to track manual checklist steps.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-muted-foreground border-t border-border pt-3">
            <p><strong className="text-foreground">Approval Requirements:</strong> {playbook.approvalRequirements}</p>
            <p><strong className="text-foreground">Escalation Guidance:</strong> {playbook.escalationGuidance}</p>
            <p className="md:col-span-2"><strong className="text-foreground">Completion Criteria:</strong> {playbook.completionCriteria}</p>
          </div>
        </section>
      </div>
    </SocPageFrame>
  );
}
