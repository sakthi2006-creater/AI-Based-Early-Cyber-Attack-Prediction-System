import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { ThreatCategoryItem } from "@/types/overview";
import { SeverityBadge } from "@/components/foundation";
import { cn } from "@/lib/utils";

interface ThreatDistributionProps {
  categories: ThreatCategoryItem[];
}

const SEVERITY_BAR: Record<ThreatCategoryItem["severity"], string> = {
  critical: "bg-cs-red",
  high: "bg-cs-red/85",
  medium: "bg-cs-amber",
  low: "bg-cs-blue",
};

export function ThreatDistribution({ categories }: ThreatDistributionProps) {
  const total = categories.reduce((sum, c) => sum + c.count, 0);
  const max = Math.max(...categories.map((c) => c.count), 1);

  return (
    <section aria-label="Threat Distribution" className="rounded-lg border border-border bg-card p-4 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
            Threat Distribution
          </h2>
          <p className="font-mono text-[11px] text-muted-foreground">
            {total} demo indicators by detection category
          </p>
        </div>
        <Link
          to="/detect/classification"
          className="inline-flex items-center gap-1 font-mono text-[11px] text-cs-electric hover:text-cs-blue hover:underline shrink-0"
        >
          View all
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>

      {/* Full-label responsive distribution bars — zero truncation at any viewport width */}
      <div className="space-y-3" role="list" aria-label="Detection category counts">
        {categories.map((entry) => {
          const widthPct = Math.max(6, Math.round((entry.count / max) * 100));
          const sharePct = total > 0 ? Math.round((entry.count / total) * 100) : 0;
          return (
            <Link
              key={entry.id}
              to={entry.route}
              role="listitem"
              className="group block rounded-md px-1 py-1 -mx-1 hover:bg-surface-elevated/60 transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <span className="text-xs font-medium text-foreground group-hover:text-cs-electric transition-colors">
                  {entry.category}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <SeverityBadge level={entry.severity} showIcon={false} className="px-2 py-0 text-[10px]" />
                  <span className="font-mono text-xs font-semibold text-foreground telemetry-num">
                    {entry.count}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground telemetry-num w-8 text-right">
                    {sharePct}%
                  </span>
                </div>
              </div>
              <div className="h-2 w-full rounded-full bg-surface-sunken border border-border/80 overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-all", SEVERITY_BAR[entry.severity])}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </Link>
          );
        })}
      </div>

      <p className="text-[11px] font-mono text-muted-foreground border-t border-border pt-2.5">
        Rule-based & demo heuristic indicators only — not trained ML predictions.
      </p>
    </section>
  );
}
