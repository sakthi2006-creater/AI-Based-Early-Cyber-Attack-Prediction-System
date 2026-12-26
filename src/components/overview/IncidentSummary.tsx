import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { IncidentBucket } from "@/types/overview";
import { cn } from "@/lib/utils";

interface IncidentSummaryProps {
  incidents: IncidentBucket[];
}

const TONE_STYLES: Record<IncidentBucket["tone"], { text: string; bar: string }> = {
  coral: { text: "text-cs-red", bar: "bg-cs-red" },
  amber: { text: "text-cs-amber", bar: "bg-cs-amber" },
  teal: { text: "text-cs-electric", bar: "bg-cs-blue" },
  green: { text: "text-cs-mint", bar: "bg-cs-mint" },
};

export function IncidentSummary({ incidents }: IncidentSummaryProps) {
  const total = incidents.reduce((sum, i) => sum + i.count, 0);

  return (
    <section aria-label="Incident Summary" className="rounded-lg border border-border bg-card p-4 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
            Incident Summary
          </h2>
          <p className="font-mono text-[11px] text-muted-foreground">
            {total} demo incident records across lifecycle states
          </p>
        </div>
        <Link
          to="/respond/incidents"
          className="inline-flex items-center gap-1 font-mono text-[11px] text-cs-electric hover:text-cs-blue hover:underline shrink-0"
        >
          RESPOND
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>

      {/* Stacked proportion bar */}
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-sunken border border-border">
        {incidents.map((bucket) => {
          const pct = total > 0 ? (bucket.count / total) * 100 : 0;
          return (
            <div
              key={bucket.status}
              className={TONE_STYLES[bucket.tone].bar}
              style={{ width: `${pct}%` }}
              title={`${bucket.status}: ${bucket.count}`}
            />
          );
        })}
      </div>

      {/* Lifecycle breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {incidents.map((bucket) => (
          <Link
            key={bucket.status}
            to={bucket.route}
            className="rounded-md border border-border bg-surface-sunken px-3 py-2.5 hover:border-cs-blue/50 transition-colors"
          >
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              {bucket.status}
            </p>
            <p className={cn("text-xl font-semibold telemetry-num mt-0.5", TONE_STYLES[bucket.tone].text)}>
              {bucket.count}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
