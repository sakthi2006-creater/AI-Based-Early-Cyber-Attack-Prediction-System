import * as React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Radio } from "lucide-react";
import type { SecurityEvent } from "@/types/overview";
import { EmptyState, SeverityBadge } from "@/components/foundation";
import { cn } from "@/lib/utils";

interface LiveEventStreamPanelProps {
  events: SecurityEvent[];
  selectedNodeId: string | null;
  onSelectEvent: (event: SecurityEvent) => void;
}

const SEVERITY_FILTERS = ["all", "critical", "high", "medium", "low"] as const;
type SeverityFilter = (typeof SEVERITY_FILTERS)[number];

export function LiveEventStreamPanel({ events, selectedNodeId, onSelectEvent }: LiveEventStreamPanelProps) {
  const [filter, setFilter] = React.useState<SeverityFilter>("all");

  const filtered = React.useMemo(
    () => events.filter((e) => filter === "all" || e.severity === filter),
    [events, filter],
  );

  return (
    <section aria-label="Operational Security Event Stream" className="rounded-lg border border-border bg-card flex flex-col h-full">
      <div className="border-b border-border px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-1.5">
            <Radio className="h-3.5 w-3.5 text-cs-electric" aria-hidden="true" />
            Security Event Feed (Demo)
          </h2>
          <p className="font-mono text-[10px] text-muted-foreground mt-0.5">
            Select any event to highlight its host on the Network Intelligence Field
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
                filter === s ? "bg-cs-blue/20 text-cs-electric font-semibold" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto flex-1">
        {filtered.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No events match severity" description="Select another filter to inspect demo events." compact />
          </div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-sunken/70 text-left">
                {["Time", "Source → Target", "Proto", "Severity", "Event", ""].map((h, i) => (
                  <th key={i} scope="col" className="px-3 py-2 font-mono text-[10px] uppercase text-muted-foreground whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filtered.map((evt) => {
                const active = selectedNodeId === evt.sourceNodeId;
                return (
                  <tr
                    key={evt.id}
                    onClick={() => onSelectEvent(evt)}
                    className={cn(
                      "cursor-pointer transition-colors hover:bg-surface-elevated/60",
                      active && "bg-cs-blue/10",
                    )}
                  >
                    <td className="px-3 py-2.5 font-mono text-[10px] text-muted-foreground whitespace-nowrap telemetry-num">
                      {evt.timestamp.slice(0, 8)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">
                      <span className="text-cs-electric">{evt.sourceIP}</span>
                      <span className="text-muted-foreground"> → </span>
                      <span className="text-foreground">{evt.targetIP}</span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">
                      {evt.protocol}:{evt.port}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <SeverityBadge level={evt.severity} showIcon={false} className="px-2 py-0 text-[10px]" />
                    </td>
                    <td className="px-3 py-2.5 text-foreground max-w-[200px] truncate">{evt.title}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <Link
                        to={evt.route}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-0.5 font-mono text-[10px] text-cs-electric hover:underline"
                      >
                        Trace <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
