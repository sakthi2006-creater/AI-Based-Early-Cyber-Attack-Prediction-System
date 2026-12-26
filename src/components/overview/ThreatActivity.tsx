import * as React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Clock } from "lucide-react";
import type { SecurityEvent } from "@/types/overview";
import { EmptyState, SeverityBadge } from "@/components/foundation";
import { cn } from "@/lib/utils";

interface ThreatActivityProps {
  events: SecurityEvent[];
  selectedNodeId: string | null;
  onSelectEvent: (event: SecurityEvent) => void;
}

const SEVERITY_FILTERS = ["all", "critical", "high", "medium", "low"] as const;
type SeverityFilter = (typeof SEVERITY_FILTERS)[number];

export function ThreatActivity({ events, selectedNodeId, onSelectEvent }: ThreatActivityProps) {
  const [filter, setFilter] = React.useState<SeverityFilter>("all");

  const filtered = React.useMemo(() => {
    return events.filter((e) => filter === "all" || e.severity === filter);
  }, [events, filter]);

  return (
    <section aria-label="Threat Activity" className="rounded-lg border border-border bg-card flex flex-col">
      <div className="border-b border-border px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
            Threat Activity
          </h2>
          <p className="font-mono text-[11px] text-muted-foreground">
            Recent demo security events • Click an event to focus its source host
          </p>
        </div>

        <div className="flex items-center rounded-md border border-border bg-surface-sunken p-0.5">
          {SEVERITY_FILTERS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={cn(
                "rounded px-2 py-1 font-mono text-[10px] uppercase transition-colors",
                filter === s
                  ? "bg-cs-blue/20 text-cs-electric font-semibold"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-border/70 max-h-[360px] overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={Clock}
              title="No matching events"
              description="Adjust the severity filter to view other demo security events."
              compact
            />
          </div>
        ) : (
          filtered.map((evt) => {
            const isHighlighted = selectedNodeId !== null && evt.sourceNodeId === selectedNodeId;
            return (
              <div
                key={evt.id}
                className={cn(
                  "px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors hover:bg-surface-elevated/60",
                  isHighlighted && "bg-cs-blue/8 border-l-2 border-l-cs-blue",
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelectEvent(evt)}
                  className="flex-1 text-left min-w-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded"
                >
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <SeverityBadge level={evt.severity} showIcon={false} />
                    <span className="font-mono text-[10px] text-muted-foreground telemetry-num">
                      {evt.timestamp}
                    </span>
                    <span className="rounded border border-border bg-surface-sunken px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                      {evt.detectorType}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-foreground truncate">{evt.title}</p>
                  <p className="font-mono text-[11px] text-muted-foreground mt-0.5 truncate">
                    <span className="text-cs-electric">{evt.sourceIP}</span> → {evt.targetIP} • {evt.protocol}:{evt.port} •{" "}
                    <span className="text-foreground/80">{evt.status}</span>
                  </p>
                </button>
                <Link
                  to={evt.route}
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-cs-electric hover:text-cs-blue hover:underline shrink-0"
                >
                  Investigate
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
