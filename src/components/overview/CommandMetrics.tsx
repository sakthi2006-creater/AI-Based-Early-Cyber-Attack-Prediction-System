import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import type { OverviewMetricsSummary } from "@/types/overview";
import { cn } from "@/lib/utils";

interface CommandMetricsProps {
  metrics: OverviewMetricsSummary;
}

export function CommandMetrics({ metrics }: CommandMetricsProps) {
  const items = [
    {
      label: "Total Network Flows",
      value: metrics.totalFlows.toLocaleString(),
      meta: metrics.flowsDeltaLabel,
      tone: "text-cs-electric",
      accent: "bg-cs-blue",
      to: "/trace/explorer",
    },
    {
      label: "Detected Anomalies",
      value: metrics.detectedAnomalies.toLocaleString(),
      meta: metrics.anomaliesDeltaLabel,
      tone: "text-cs-amber",
      accent: "bg-cs-amber",
      to: "/detect/anomalies",
    },
    {
      label: "Critical Threats",
      value: metrics.criticalThreats.toLocaleString(),
      meta: "Events requiring triage",
      tone: "text-cs-red",
      accent: "bg-cs-red",
      to: "/detect/classification",
    },
    {
      label: "Active Incidents",
      value: metrics.activeIncidents.toLocaleString(),
      meta: "Open & investigating",
      tone: "text-cs-mint",
      accent: "bg-cs-mint",
      to: "/respond/incidents",
    },
  ];

  return (
    <section
      aria-label="Key Security Metrics"
      className="rounded-lg border border-border bg-card overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border"
    >
      {items.map((item, idx) => (
        <Link
          key={item.label}
          to={item.to}
          className={cn(
            "group relative flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-surface-elevated/80 focus-visible:z-10",
            idx >= 2 && "sm:border-t lg:border-t-0 border-border",
          )}
        >
          <span aria-hidden="true" className={cn("absolute left-0 inset-y-2.5 w-[3px] rounded-r", item.accent)} />
          <div className="min-w-0 pl-1.5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{item.label}</p>
            <div className="flex items-baseline gap-2.5 mt-1">
              <span className={cn("text-2xl font-semibold tracking-tight telemetry-num", item.tone)}>
                {item.value}
              </span>
              <span className="text-[11px] text-muted-foreground truncate">{item.meta}</span>
            </div>
          </div>
          <ArrowUpRight
            className="h-4 w-4 text-muted-foreground/60 group-hover:text-cs-electric shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      ))}
    </section>
  );
}
