import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckSquare, ShieldAlert, XCircle } from "lucide-react";
import { useAuth } from "@/app/providers/authState";
import {
  createApproval,
  decideApproval,
  fetchApprovals,
  fetchIncidents,
  type PersistedApproval,
  type PersistedIncident,
} from "@/services/api/operations";
import { EmptyState, PageContainer } from "@/components/foundation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const CATEGORIES = [
  "IP Blocking Review",
  "Endpoint Isolation Review",
  "Account Access Restriction Review",
  "Escalate to Security Admin",
  "Additional Investigation",
  "Manual Network Policy Review",
];

export function BackendApprovalsPanel() {
  const { user, hasPermission } = useAuth();
  const canSubmit = hasPermission("approvals:submit");
  const canReview = hasPermission("approvals:review");
  const [searchParams] = useSearchParams();

  const [incidents, setIncidents] = React.useState<PersistedIncident[]>([]);
  const [approvals, setApprovals] = React.useState<PersistedApproval[]>([]);
  const [incidentRef, setIncidentRef] = React.useState(searchParams.get("incidentId") ?? "");
  const [category, setCategory] = React.useState(CATEGORIES[0]);
  const [description, setDescription] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [evidenceSummary, setEvidenceSummary] = React.useState("");
  const [notesById, setNotesById] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const [incList, appList] = await Promise.all([fetchIncidents(), fetchApprovals()]);
      setIncidents(incList);
      setApprovals(appList);
      setIncidentRef((prev) => prev || incList[0]?.incident_id || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load approval requests.");
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incidentRef || !description.trim() || !reason.trim()) {
      setError("Incident, description, and justification reason are required.");
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const reqId = `APR-${Date.now().toString(36).toUpperCase()}`;
      await createApproval({
        request_id: reqId,
        incident_ref: incidentRef,
        category,
        description: description.trim(),
        reason: reason.trim(),
        evidence_summary: evidenceSummary.trim(),
      });
      setDescription("");
      setReason("");
      setEvidenceSummary("");
      setNotice(`Submitted approval request ${reqId} (workflow only — no network action executed).`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit approval request.");
    }
  };

  const handleDecision = async (reqId: string, decision: "Approved" | "Rejected") => {
    const note = (notesById[reqId] ?? "").trim();
    if (decision === "Rejected" && !note) {
      setError("A reviewer note is required when rejecting an approval request.");
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await decideApproval(reqId, decision, note);
      setNotice(`Request ${reqId} marked ${decision} (workflow only — no network action executed).`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record decision.");
    }
  };

  return (
    <PageContainer>
      <section className="rounded-lg border border-border bg-card px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              04 RESPOND / Action Approval
            </span>
            <Badge variant="success" className="font-mono text-[10px]">
              POSTGRESQL PERSISTED
            </Badge>
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground mt-1">
            Action Approval Queue
          </h1>
          <p className="text-xs text-muted-foreground">
            Human-in-the-loop defensive review persisted in PostgreSQL and audited.
          </p>
        </div>
      </section>

      <div role="note" className="rounded-lg border border-cs-red/45 bg-cs-crimson/15 px-4 py-3 text-xs text-cs-red flex items-start gap-2.5 font-mono">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong>APPROVAL WORKFLOW ONLY — NO NETWORK ACTION EXECUTED.</strong> Approving a request records a workflow decision only; it does NOT block IPs, isolate endpoints, modify firewalls, or disable accounts.
        </span>
      </div>

      {error && <div role="alert" className="rounded-lg border border-cs-red/40 bg-cs-red/10 px-4 py-2 text-xs text-cs-red font-mono">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-cs-mint/40 bg-cs-mint/10 px-4 py-2 text-xs text-cs-mint font-mono">{notice}</div>}

      {canSubmit && (
        <form onSubmit={handleSubmit} className="rounded-lg border border-border bg-card p-5 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">Submit Proposed Action</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select value={incidentRef} onChange={(e) => setIncidentRef(e.target.value)} aria-label="Related incident" className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono">
              <option value="">Select incident...</option>
              {incidents.map((i) => <option key={i.incident_id} value={i.incident_id}>{i.incident_id} — {i.title}</option>)}
            </select>
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Action category" className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono">
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Proposed action description *" className="h-9 text-xs bg-surface-sunken" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Justification reason *" className="min-h-[60px] text-xs bg-surface-sunken resize-none" />
            <Textarea value={evidenceSummary} onChange={(e) => setEvidenceSummary(e.target.value)} placeholder="Supporting evidence references (optional)" className="min-h-[60px] text-xs bg-surface-sunken resize-none" />
          </div>
          <Button type="submit" size="sm" disabled={!incidentRef}>Submit for Human Review</Button>
        </form>
      )}

      {approvals.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-6">
          <EmptyState icon={CheckSquare} title="No persisted approval requests" description="Submit a proposed action linked to an incident above." compact />
        </div>
      ) : (
        <div className="space-y-3">
          {approvals.map((req) => {
            const isSelf = req.requested_by && user?.id && req.requested_by === user.id && user.role !== "super_admin";
            return (
              <article key={req.request_id} className="rounded-lg border border-border bg-card p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-mono text-xs text-cs-electric font-semibold">{req.request_id}</span>
                      <Badge variant={req.status === "Approved" ? "success" : req.status === "Rejected" ? "destructive" : "warning"} className="font-mono text-[10px]">
                        {req.status}
                      </Badge>
                      <Link to={`/respond/incidents?id=${encodeURIComponent(req.incident_ref)}`} className="font-mono text-[10px] text-cs-electric hover:underline">
                        {req.incident_ref}
                      </Link>
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">{req.description}</h3>
                    <p className="text-xs text-muted-foreground">{req.reason}</p>
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground">{req.created_at}</span>
                </div>

                {req.status === "Pending Review" && canReview && !isSelf ? (
                  <div className="border-t border-border pt-3 space-y-2">
                    <Textarea
                      value={notesById[req.request_id] ?? ""}
                      onChange={(e) => setNotesById((p) => ({ ...p, [req.request_id]: e.target.value }))}
                      placeholder="Reviewer notes (required for rejection)..."
                      aria-label={`Reviewer notes for ${req.request_id}`}
                      className="min-h-[54px] text-xs font-mono bg-surface-sunken resize-none"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => handleDecision(req.request_id, "Approved")}>
                        <CheckSquare className="h-3.5 w-3.5 mr-1.5" /> Approve (Workflow Only)
                      </Button>
                      <Button size="sm" variant="outline" className="border-cs-red/40 text-cs-red hover:bg-cs-crimson/15" onClick={() => handleDecision(req.request_id, "Rejected")}>
                        <XCircle className="h-3.5 w-3.5 mr-1.5" /> Reject Request
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded border border-border bg-surface-sunken px-3 py-2 text-xs font-mono text-muted-foreground">
                    Status: <strong className="text-foreground">{req.status}</strong> (No network action executed)
                    {req.reviewer_notes ? ` · Note: ${req.reviewer_notes}` : ""}
                    {req.status === "Pending Review" && isSelf ? " · Self-review disabled" : ""}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}
