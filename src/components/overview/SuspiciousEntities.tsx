import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { SuspiciousEntity } from "@/types/overview";
import { SeverityBadge } from "@/components/foundation";
import { cn } from "@/lib/utils";

interface SuspiciousEntitiesProps {
  entities: SuspiciousEntity[];
  selectedNodeId: string | null;
  onSelectEntity: (nodeId: string) => void;
}

export function SuspiciousEntities({ entities, selectedNodeId, onSelectEntity }: SuspiciousEntitiesProps) {
  return (
    <section aria-label="Suspicious Entities" className="rounded-lg border border-border bg-card flex flex-col">
      <div className="border-b border-border px-4 py-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
            Suspicious Entities
          </h2>
          <p className="font-mono text-[11px] text-muted-foreground">
            Hosts flagged in demo dataset
          </p>
        </div>
        <Link
          to="/trace/ip-investigation"
          className="inline-flex items-center gap-1 font-mono text-[11px] text-cs-electric hover:text-cs-blue hover:underline shrink-0"
        >
          TRACE
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>

      <div className="divide-y divide-border/70">
        {entities.map((entity) => {
          const isSelected = selectedNodeId === entity.nodeId;
          return (
            <div
              key={entity.nodeId}
              className={cn(
                "px-4 py-3 flex items-center justify-between gap-3 transition-colors hover:bg-surface-elevated/60",
                isSelected && "bg-cs-blue/8 border-l-2 border-l-cs-blue",
              )}
            >
              <button
                type="button"
                onClick={() => onSelectEntity(entity.nodeId)}
                className="flex-1 min-w-0 text-left"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-foreground">{entity.label}</span>
                  <SeverityBadge level={entity.status === "critical" ? "critical" : "suspicious"} showIcon={false} />
                </div>
                <p className="font-mono text-[11px] text-cs-electric mt-0.5">{entity.ip}</p>
                <p className="text-[11px] text-muted-foreground truncate mt-0.5">{entity.topIndicator}</p>
              </button>
              <div className="text-right shrink-0">
                <p className={cn("font-mono text-sm font-semibold telemetry-num", entity.status === "critical" ? "text-cs-red" : "text-cs-amber")}>
                  {entity.score.toFixed(2)}
                </p>
                <Link
                  to={entity.route}
                  className="font-mono text-[10px] text-muted-foreground hover:text-cs-electric"
                >
                  Inspect →
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
