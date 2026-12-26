import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckSquare, ShieldAlert, XCircle } from "lucide-react";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import { useOptionalAuth } from "@/app/providers/authState";
import { BackendApprovalsPanel } from "@/components/respond/BackendApprovalsPanel";
import type { ActionApprovalStatus, ActionCategory } from "@/types/respond";
import { EmptyState } from "@/components/foundation";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const CATEGORIES: ActionCategory[] = [
  "IP Blocking Review",
  "Endpoint Isolation Review",
  "Account Access Restriction Review",
  "Escalate to Security Admin",
  "Additional Investigation",
  "Manual Network Policy Review",
];

const STATUS_BADGE: Record<ActionApprovalStatus, "warning" | "success" | "destructive" | "outline"> = {
  "Pending Review": "warning",
  Approved: "success",
  Rejected: "destructive",
  Cancelled: "outline",
};

export default function ActionApprovalPage() {
  const { isAuthenticated } = useOptionalAuth();
  if (isAuthenticated) {
    return <BackendApprovalsPanel />;
  }
  return <DemoActionApprovalPage />;
}

function DemoActionApprovalPage() {
  const { incidents, approvalRequests, createApprovalRequest, reviewApprovalRequest } = useNetworkSession();
  const [searchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = React.useState<"all" | ActionApprovalStatus>("all");

  // Submission form
  const [incidentId, setIncidentId] = React.useState(searchParams.get("incidentId") ?? incidents[0]?.incidentId ?? "");
  const [category, setCategory] = React.useState<ActionCategory>("IP Blocking Review");
  const [description, setDescription] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [evidenceSummary, setEvidenceSummary] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);

  // Per-request review note
  const [reviewNotesById, setReviewNotesById] = React.useState<Record<string, string>>({});
  const [reviewErrorById, setReviewErrorById] = React.useState<Record<string, string>>({});

  const filtered = React.useMemo(
    () => approvalRequests.filter((r) => statusFilter === "all" || r.status === statusFilter),
    [approvalRequests, statusFilter],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!incidentId || !description.trim() || !reason.trim()) {
      setFormError("Incident, action description, and reason are required.");
      return;
    }
    setFormError(null);
    createApprovalRequest({ incidentId, category, description, reason, evidenceSummary });
    setDescription("");
    setReason("");
    setEvidenceSummary("");
  };

  const handleDecision = (requestId: string, decision: "Approved" | "Rejected") => {
    const note = (reviewNotesById[requestId] ?? "").trim();
    if (decision === "Rejected" && !note) {
      setReviewErrorById((prev) => ({ ...prev, [requestId]: "A reason is required when rejecting a request." }));
      return;
    }
    setReviewErrorById((prev) => {
      const next = { ...prev };
      delete next[requestId];
      return next;
    });
    reviewApprovalRequest(requestId, decision, note);
  };

  return (
    <SocPageFrame>
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              04 RESPOND / Action Approval
            </span>
            <Badge variant="warning" className="font-mono text-[10px]">
              HUMAN-IN-THE-LOOP WORKFLOW
            </Badge>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground mt-1">
            Action Approval Queue
          </h1>
          <p className="text-xs text-muted-foreground">
            Submit and review proposed defensive response requests. Decisions are recorded in the current demo session only.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "all" | ActionApprovalStatus)}
          aria-label="Filter approvals by status"
          className="h-9 rounded-md border border-[#1C314D] bg-[#0B1728] px-3 text-xs font-mono text-foreground"
        >
          <option value="all">All Statuses</option>
          <option value="Pending Review">Pending Review</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      </section>

      {/* Mandatory Safety Notice */}
      <div
        role="note"
        className="rounded-lg border border-cs-red/45 bg-cs-crimson/15 px-4 py-3 text-xs text-cs-red flex items-start gap-2.5 font-mono"
      >
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong>APPROVAL WORKFLOW ONLY — NO NETWORK ACTION EXECUTED.</strong> Approving a request records a workflow decision only; it does NOT block IPs, isolate endpoints, modify firewalls, or disable accounts.
        </span>
      </div>

      {/* Submit Proposed Action */}
      <form onSubmit={handleSubmit} className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-5 space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
          Submit Proposed Response Action
        </h2>
        {formError && <p role="alert" className="text-xs text-cs-red">{formError}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={incidentId}
            onChange={(e) => setIncidentId(e.target.value)}
            aria-label="Related incident"
            className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
          >
            {incidents.map((i) => <option key={i.incidentId} value={i.incidentId}>{i.incidentId} — {i.title}</option>)}
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ActionCategory)}
            aria-label="Action category"
            className="h-9 rounded-md border border-input bg-surface-sunken px-3 text-xs font-mono text-foreground"
          >
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Proposed action description *"
          aria-label="Proposed action description"
          className="h-9 text-xs bg-surface-sunken"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason / justification *"
            aria-label="Justification reason"
            className="min-h-[64px] text-xs bg-surface-sunken resize-none"
          />
          <Textarea
            value={evidenceSummary}
            onChange={(e) => setEvidenceSummary(e.target.value)}
            placeholder="Supporting evidence references (optional)"
            aria-label="Supporting evidence summary"
            className="min-h-[64px] text-xs bg-surface-sunken resize-none"
          />
        </div>
        <Button type="submit" size="sm">Submit for Human Review</Button>
      </form>

      {/* Requests Queue */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-8">
          <EmptyState icon={CheckSquare} title="No approval requests match" description="Submit a proposed action or change the status filter." />
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((req) => (
            <article key={req.requestId} className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-mono text-xs text-cs-electric font-semibold">{req.requestId}</span>
                    <Badge variant={STATUS_BADGE[req.status]} className="font-mono text-[10px]">
                      {req.status}
                    </Badge>
                    <Badge variant="outline" className="font-mono text-[10px]">{req.category}</Badge>
                    <Link to={`/respond/incidents?id=${encodeURIComponent(req.incidentId)}`} className="font-mono text-[10px] text-cs-electric hover:underline">
                      {req.incidentId}
                    </Link>
                  </div>
                  <h3 className="text-sm font-semibold text-foreground">{req.description}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{req.reason}</p>
                  {req.evidenceSummary && (
                    <p className="font-mono text-[11px] text-muted-foreground mt-1">Evidence: {req.evidenceSummary}</p>
                  )}
                </div>
                <span className="font-mono text-[10px] text-muted-foreground">{req.createdAt}</span>
              </div>

              <p className="font-mono text-[10px] text-muted-foreground">
                Requested by: {req.requestedBy}
                {req.reviewedAt ? ` • Reviewed: ${req.reviewedAt} by ${req.reviewedByLabel}` : ""}
              </p>

              {req.status === "Pending Review" ? (
                <div className="border-t border-border pt-3 space-y-2">
                  <Textarea
                    value={reviewNotesById[req.requestId] ?? ""}
                    onChange={(e) => setReviewNotesById((p) => ({ ...p, [req.requestId]: e.target.value }))}
                    placeholder="Reviewer notes (required for rejection)..."
                    aria-label={`Reviewer notes for ${req.requestId}`}
                    className="min-h-[58px] text-xs font-mono bg-surface-sunken resize-none"
                  />
                  {reviewErrorById[req.requestId] && (
                    <p role="alert" className="text-xs text-cs-red">{reviewErrorById[req.requestId]}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="default" onClick={() => handleDecision(req.requestId, "Approved")}>
                      <CheckSquare className="h-3.5 w-3.5 mr-1.5" /> Approve Request (Workflow Only)
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-cs-red/40 text-cs-red hover:bg-cs-crimson/15"
                      onClick={() => handleDecision(req.requestId, "Rejected")}
                    >
                      <XCircle className="h-3.5 w-3.5 mr-1.5" /> Reject Request
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded border border-border bg-surface-sunken px-3 py-2 text-xs font-mono text-muted-foreground">
                  Decision: <strong className="text-foreground">{req.status}</strong> (No network action executed)
                  {req.reviewerNotes ? ` • Note: ${req.reviewerNotes}` : ""}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </SocPageFrame>
  );
}
