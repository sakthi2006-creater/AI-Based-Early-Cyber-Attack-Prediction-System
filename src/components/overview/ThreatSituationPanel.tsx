import { Link } from "react-router-dom";
import { ArrowRight, ShieldAlert } from "lucide-react";
import type { IncidentBucket, ThreatCategoryItem } from "@/types/overview";
import { SeverityBadge } from "@/components/foundation";
import { cn } from "@/lib/utils";

interface ThreatSituationPanelProps {
  categories: ThreatCategoryItem[];
  incidents: IncidentBucket[];
}

const SEVERITY_BAR: Record<ThreatCategoryItem["severity"], string> = {
  critical: "bg-cs-red",
  high: "bg-cs-red/85",
  medium: "bg-cs-amber",
  low: "bg-cs-blue",
};

const INCIDENT_TONES: Record<IncidentBucket["tone"], string> = {
  coral: "text-cs-red",
  amber: "text-cs-amber",
  teal: "text-cs-electric",
  green: "text-cs-mint",
};

export function ThreatSituationPanel({ categories, incidents }: ThreatSituationPanelProps) {
  const totalIndicators = categories.reduce((sum, c) => sum + c.count, 0);
  const max = Math.max(...categories.map((c) => c.count), 1);

  return (
    <section aria-label="Threat Situation Panel" className="rounded-lg border border-border bg-card flex flex-col h-full">
      <div className="border-b border-border px-4 py-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-cs-red" aria-hidden="true" />
            Threat Situation
          </h2>
          <p className="font-mono text-[10px] text-muted-foreground mt-0.5">
            {totalIndicators} rule-based & demo indicators (not confirmed attacks)
          </p>
        </div>
        <Link to="/detect/classification" className="inline-flex items-center gap-1 font-mono text-[11px] text-cs-electric hover:underline shrink-0">
          DETECT <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>

      {/* Category Breakdown — full labels, zero truncation */}
      <div className="p-4 space-y-2.5 flex-1">
        {categories.map((entry) => {
          const widthPct = Math.max(8, Math.round((entry.count / max) * 100));
          return (
            <Link
              key={entry.id}
              to={entry.route}
              className="group block rounded px-1.5 py-1 -mx-1.5 hover:bg-surface-elevated/60 transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <span className="text-xs font-medium text-foreground group-hover:text-cs-electric transition-colors">
                  {entry.category}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <SeverityBadge level={entry.severity} showIcon={false} className="px-2 py-0 text-[10px]" />
                  <span className="font-mono text-xs font-semibold text-foreground telemetry-num">{entry.count}</span>
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-surface-sunken border border-border/70 overflow-hidden">
                <div className={cn("h-full rounded-full", SEVERITY_BAR[entry.severity])} style={{ width: `${widthPct}%` }} />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Compact Incident Posture Strip */}
      <div className="border-t border-border bg-surface-sunken/70 px-4 py-3">
        <div className="flex items-center justify-between mb-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Incident Lifecycle</span>
          <Link to="/respond/incidents" className="font-mono text-[10px] text-cs-electric hover:underline">
            RESPOND →
          </Link>
        </div>
        <div className="grid grid-cols-4 gap-2 font-mono text-center">
          {incidents.map((b) => (
            <Link key={b.status} to={b.route} className="rounded border border-border/80 bg-card px-2 py-1.5 hover:border-cs-blue/50 transition-colors">
              <p className={cn("text-sm font-semibold telemetry-num", INCIDENT_TONES[b.tone])}>{b.count}</p>
              <p className="text-[9px] uppercase text-muted-foreground truncate">{b.status}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
