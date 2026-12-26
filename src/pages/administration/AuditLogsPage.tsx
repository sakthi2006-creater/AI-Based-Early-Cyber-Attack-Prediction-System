import * as React from "react";
import { GitBranch } from "lucide-react";
import { useAuth } from "@/app/providers/authState";
import { useNetworkSession } from "@/app/providers/networkSessionState";
import { fetchServerAuditLogs, type ServerAuditEntry } from "@/services/api/auth";
import { EmptyState } from "@/components/foundation";
import { SocPageFrame } from "@/components/foundation/SocPageFrame";
import { Badge } from "@/components/ui/badge";

export default function AuditLogsPage() {
  const { incidents, approvalRequests } = useNetworkSession();
  const { isAuthenticated, hasPermission } = useAuth();
  const [serverLogs, setServerLogs] = React.useState<ServerAuditEntry[]>([]);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const canReadServerAudit = isAuthenticated && hasPermission("audit:read");

  React.useEffect(() => {
    if (!canReadServerAudit) return;
    let active = true;
    fetchServerAuditLogs({ limit: 50 })
      .then((res) => {
        if (active) {
          setServerLogs(res.items);
          setServerError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setServerError(err instanceof Error ? err.message : "Failed to load server audit logs.");
        }
      });
    return () => {
      active = false;
    };
  }, [canReadServerAudit]);

  const sessionEntries = React.useMemo(() => {
    const incEntries = incidents.flatMap((inc) =>
      inc.activity.map((a) => ({
        id: a.id,
        timestamp: a.timestamp,
        scope: inc.incidentId,
        action: a.action,
        detail: a.detail,
      })),
    );
    const aprEntries = approvalRequests.map((r) => ({
      id: `aud-${r.requestId}`,
      timestamp: r.reviewedAt ?? r.createdAt,
      scope: r.requestId,
      action: `Approval ${r.status}`,
      detail: `${r.category} for ${r.incidentId} (No network action executed)`,
    }));
    return [...incEntries, ...aprEntries].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [incidents, approvalRequests]);

  return (
    <SocPageFrame>
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-cs-electric">
              ADM / Audit Logs
            </span>
            {canReadServerAudit ? (
              <Badge variant="success" className="font-mono text-[10px]">
                BACKEND PERSISTED (APPEND-ONLY)
              </Badge>
            ) : (
              <Badge variant="warning" className="font-mono text-[10px]">
                SESSION ACTIVITY ONLY
              </Badge>
            )}
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground mt-1">
            Audit Log Foundation
          </h1>
          <p className="text-xs text-muted-foreground">
            {canReadServerAudit
              ? "Showing server-side append-only audit events persisted via FastAPI + SQLAlchemy/PostgreSQL."
              : "Displays session-level incident and approval events. Sign in with audit:read permission to view persistent backend audit logs."}
          </p>
        </div>
      </section>

      {serverError && (
        <div role="alert" className="rounded-md border border-cs-red/40 bg-cs-red/10 px-4 py-2 text-xs text-cs-red">
          {serverError}
        </div>
      )}

      <div className="rounded-xl border border-[#1C314D] bg-[#0B1728]/90 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#1C314D] bg-[#081321]/70">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
            Chronological Audit Stream
          </h2>
          <Badge variant="outline" className="font-mono text-[10px] border-[#2E4F7D] text-cs-electric">
            APPEND-ONLY RECORDS
          </Badge>
        </div>
        {canReadServerAudit ? (
          serverLogs.length === 0 ? (
            <div className="p-8">
              <EmptyState icon={GitBranch} title="No backend audit events yet" description="Authenticated operations will be logged here." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono">
                <thead className="bg-surface-sunken border-b border-border text-left">
                  <tr>
                    {["Timestamp", "Actor", "Action", "Entity", "Outcome"].map((h) => (
                      <th key={h} scope="col" className="px-4 py-2.5 text-[10px] uppercase text-muted-foreground whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {serverLogs.map((e) => (
                    <tr key={e.id} className="hover:bg-surface-elevated/50">
                      <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">{e.timestamp}</td>
                      <td className="px-4 py-2.5 text-cs-electric whitespace-nowrap">{e.actor_email ?? "unauthenticated"}</td>
                      <td className="px-4 py-2.5 text-foreground whitespace-nowrap">{e.action_type}</td>
                      <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">{e.entity_type}{e.entity_id ? `:${e.entity_id}` : ""}</td>
                      <td className="px-4 py-2.5 text-foreground whitespace-nowrap">{e.outcome}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : sessionEntries.length === 0 ? (
          <div className="p-8">
            <EmptyState icon={GitBranch} title="No session activity recorded" description="Actions on incidents and approvals will appear here." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono">
              <thead className="bg-surface-sunken border-b border-border text-left">
                <tr>
                  {["Timestamp", "Reference", "Action", "Detail"].map((h) => (
                    <th key={h} scope="col" className="px-4 py-2.5 text-[10px] uppercase text-muted-foreground whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {sessionEntries.map((e) => (
                  <tr key={e.id} className="hover:bg-surface-elevated/50">
                    <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">{e.timestamp}</td>
                    <td className="px-4 py-2.5 text-cs-electric whitespace-nowrap">{e.scope}</td>
                    <td className="px-4 py-2.5 text-foreground whitespace-nowrap">{e.action}</td>
                    <td className="px-4 py-2.5 text-muted-foreground font-sans">{e.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SocPageFrame>
  );
}
