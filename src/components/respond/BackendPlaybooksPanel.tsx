import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, ListChecks, PlayCircle } from "lucide-react";
import { useAuth } from "@/app/providers/authState";
import { RESPONSE_PLAYBOOKS } from "@/services/respond/playbooksCatalog";
import {
  createPlaybookSession,
  fetchIncidents,
  fetchPlaybookSessions,
  updatePlaybookSession,
  type PersistedIncident,
  type PersistedPlaybookSession,
} from "@/services/api/operations";
import { PageContainer, SeverityBadge } from "@/components/foundation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export function BackendPlaybooksPanel() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission("playbooks:write");
  const [searchParams] = useSearchParams();

  const [incidents, setIncidents] = React.useState<PersistedIncident[]>([]);
  const [sessions, setSessions] = React.useState<PersistedPlaybookSession[]>([]);
  const [selectedPlaybookId, setSelectedPlaybookId] = React.useState(RESPONSE_PLAYBOOKS[0].playbookId);
  const [targetIncidentId, setTargetIncidentId] = React.useState(searchParams.get("incidentId") ?? "");
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const [incList, sessList] = await Promise.all([fetchIncidents(), fetchPlaybookSessions()]);
      setIncidents(incList);
      setSessions(sessList);
      setTargetIncidentId((prev) => prev || incList[0]?.incident_id || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load playbook sessions.");
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const playbook = RESPONSE_PLAYBOOKS.find((pb) => pb.playbookId === selectedPlaybookId) ?? RESPONSE_PLAYBOOKS[0];
  const activeSession = sessions.find(
    (s) => s.playbook_id === playbook.playbookId && s.incident_ref === targetIncidentId,
  );

  const handleStart = async () => {
    if (!targetIncidentId) return;
    setError(null);
    try {
      await createPlaybookSession({
        session_id: `PBS-${Date.now().toString(36).toUpperCase()}`,
        playbook_id: playbook.playbookId,
        incident_ref: targetIncidentId,
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start playbook session.");
    }
  };

  const handleToggleStep = async (sess: PersistedPlaybookSession, stepId: string) => {
    const exists = sess.completed_steps.includes(stepId);
    const nextSteps = exists
      ? sess.completed_steps.filter((id) => id !== stepId)
      : [...sess.completed_steps, stepId];
    const nextStatus = nextSteps.length >= playbook.checklist.length ? "Completed" : "Active";
    try {
      const updated = await updatePlaybookSession(sess.session_id, {
        completed_steps: nextSteps,
        status: nextStatus,
      });
      setSessions((prev) => prev.map((s) => (s.session_id === sess.session_id ? updated : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update checklist step.");
    }
  };

  const handleSaveNotes = async (sess: PersistedPlaybookSession, notes: string) => {
    try {
      const updated = await updatePlaybookSession(sess.session_id, { notes });
      setSessions((prev) => prev.map((s) => (s.session_id === sess.session_id ? updated : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save playbook notes.");
    }
  };

  return (
    <PageContainer>
      <section className="rounded-lg border border-border bg-card px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              04 RESPOND / Response Playbooks
            </span>
            <Badge variant="success" className="font-mono text-[10px]">
              POSTGRESQL PERSISTED
            </Badge>
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground mt-1">
            Response Playbooks
          </h1>
          <p className="text-xs text-muted-foreground">
            Guided analyst procedures linked to PostgreSQL incidents. No automated scripts or containment commands are executed.
          </p>
        </div>
      </section>

      <div className="rounded-lg border border-cs-amber/35 bg-cs-amber/10 px-4 py-2.5 text-xs text-cs-amber flex items-start gap-2">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <span>Playbooks are <strong>guided human procedures only</strong> — checking a step does not execute a network action.</span>
      </div>

      {error && <div role="alert" className="rounded-lg border border-cs-red/40 bg-cs-red/10 px-4 py-2 text-xs text-cs-red font-mono">{error}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-4 space-y-2">
          {RESPONSE_PLAYBOOKS.map((pb) => (
            <button
              key={pb.playbookId}
              type="button"
              onClick={() => setSelectedPlaybookId(pb.playbookId)}
              className={cn(
                "w-full text-left rounded-lg border p-3.5 transition-colors hover:bg-surface-elevated/60",
                playbook.playbookId === pb.playbookId ? "border-cs-blue/50 bg-cs-blue/12" : "border-border bg-card",
              )}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-mono text-[10px] text-muted-foreground">{pb.playbookId}</span>
                <SeverityBadge level={pb.severity} showIcon={false} className="px-2 py-0 text-[10px]" />
              </div>
              <p className="text-xs font-semibold text-foreground">{pb.name}</p>
            </button>
          ))}
        </div>

        <section className="xl:col-span-8 rounded-lg border border-border bg-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ListChecks className="h-4 w-4 text-cs-electric" />
              <h2 className="text-sm font-semibold text-foreground">{playbook.name}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={targetIncidentId}
                onChange={(e) => setTargetIncidentId(e.target.value)}
                aria-label="Select incident for playbook"
                className="h-8 rounded border border-input bg-surface-sunken px-2.5 text-xs font-mono"
              >
                <option value="">Select incident...</option>
                {incidents.map((inc) => <option key={inc.incident_id} value={inc.incident_id}>{inc.incident_id}</option>)}
              </select>
              {!activeSession && canWrite && (
                <Button size="sm" disabled={!targetIncidentId} onClick={handleStart} className="h-8">
                  <PlayCircle className="h-3.5 w-3.5 mr-1.5" /> Start Workflow
                </Button>
              )}
            </div>
          </div>

          {activeSession ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <Link to={`/respond/incidents?id=${encodeURIComponent(activeSession.incident_ref)}`} className="text-cs-electric hover:underline">
                  {activeSession.incident_ref}
                </Link>
                <Badge variant={activeSession.status === "Completed" ? "success" : "info"} className="font-mono text-[10px]">
                  {activeSession.status} ({activeSession.completed_steps.length}/{playbook.checklist.length})
                </Badge>
              </div>
              <ul className="space-y-2">
                {playbook.checklist.map((item) => {
                  const checked = activeSession.completed_steps.includes(item.id);
                  return (
                    <li key={item.id} className="flex items-start gap-2.5 text-xs">
                      <input
                        type="checkbox"
                        id={`${activeSession.session_id}-${item.id}`}
                        checked={checked}
                        disabled={!canWrite}
                        onChange={() => handleToggleStep(activeSession, item.id)}
                        className="mt-0.5"
                      />
                      <label htmlFor={`${activeSession.session_id}-${item.id}`} className={cn("cursor-pointer", checked && "line-through text-muted-foreground")}>
                        {item.step}
                      </label>
                    </li>
                  );
                })}
              </ul>
              <Textarea
                defaultValue={activeSession.notes}
                onBlur={(e) => canWrite && handleSaveNotes(activeSession, e.target.value)}
                disabled={!canWrite}
                placeholder="Analyst notes (saved on blur)..."
                aria-label="Playbook session notes"
                className="min-h-[60px] text-xs font-mono bg-surface-sunken resize-none"
              />
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Select a persisted incident and click Start Workflow to track checklist steps.</p>
          )}
        </section>
      </div>
    </PageContainer>
  );
}
