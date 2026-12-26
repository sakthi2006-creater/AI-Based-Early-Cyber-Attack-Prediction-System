import { Link } from "react-router-dom";
import { ShieldAlert, ShieldCheck, Search } from "lucide-react";
import type { OverviewMetricsSummary, OverviewPosture } from "@/types/overview";
import { DemoDataBadge } from "@/components/foundation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface CommandCenterHeaderProps {
  posture: OverviewPosture;
  metrics: OverviewMetricsSummary;
  backendHealth?: string;
  telemetryState?: string;
  onOpenSearch: () => void;
}

const postureStyles: Record<OverviewPosture["level"], { text: string; bg: string }> = {
  Nominal: { text: "text-cs-mint", bg: "bg-cs-mint/12" },
  Guarded: { text: "text-cs-electric", bg: "bg-cs-blue/15" },
  Elevated: { text: "text-cs-amber", bg: "bg-cs-amber/12" },
  Critical: { text: "text-cs-red", bg: "bg-cs-crimson/18" },
};

export function CommandCenterHeader({
  posture,
  metrics,
  backendHealth,
  telemetryState,
  onOpenSearch,
}: CommandCenterHeaderProps) {
  const style = postureStyles[posture.level];
  const Icon = posture.level === "Nominal" ? ShieldCheck : ShieldAlert;

  return (
    <section
      aria-label="Security Posture"
      className="pb-5 border-b border-border/60 flex flex-col xl:flex-row xl:items-end justify-between gap-6"
    >
      {/* Left: Confident Page Identity */}
      <div className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", style.bg, style.text)}>
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {posture.level} posture
          </span>
          <DemoDataBadge description="Deterministic RFC 5737 / RFC 1918 demonstration records. No real packet capture or backend telemetry is connected." />
        </div>
        <h1 className="type-page-title">Cyber Defense Command Center</h1>
        <p className="text-[14px] text-muted-foreground max-w-2xl">
          Interactive network intelligence and early threat posture across monitored zones.
          <span className="ml-2 font-mono text-[12px] text-muted-foreground/85">
            Snapshot {posture.lastUpdated}
          </span>
        </p>
      </div>

      {/* Right: Open Typographic Operational Summary (no repeated KPI cards) */}
      <div className="flex flex-wrap items-end gap-x-7 gap-y-3 shrink-0">
        <Link to="/trace/explorer" className="group">
          <div className="text-xs text-muted-foreground group-hover:text-foreground transition-colors">Total flows</div>
          <div className="type-metric text-cs-electric mt-1">{metrics.totalFlows.toLocaleString()}</div>
        </Link>
        <Link to="/detect/anomalies" className="group">
          <div className="text-xs text-muted-foreground group-hover:text-foreground transition-colors">Anomalies</div>
          <div className="type-metric text-cs-amber mt-1">{metrics.detectedAnomalies}</div>
        </Link>
        <Link to="/detect/classification" className="group">
          <div className="text-xs text-muted-foreground group-hover:text-foreground transition-colors">Critical</div>
          <div className="type-metric text-cs-red mt-1">{metrics.criticalThreats}</div>
        </Link>
        <Link to="/respond/incidents" className="group">
          <div className="text-xs text-muted-foreground group-hover:text-foreground transition-colors">Incidents</div>
          <div className="type-metric text-cs-mint mt-1">{metrics.activeIncidents}</div>
        </Link>

        {(backendHealth || telemetryState) && (
          <div className="hidden 2xl:flex flex-col gap-1 pl-6 border-l border-border/60 text-xs">
            {backendHealth && (
              <span className="text-muted-foreground">
                API: <strong className={backendHealth === "healthy" ? "text-cs-mint font-medium" : "text-cs-amber font-medium"}>{backendHealth}</strong>
              </span>
            )}
            {telemetryState && (
              <span className="text-muted-foreground">
                Telemetry: <strong className={telemetryState === "TELEMETRY RECEIVED" ? "text-cs-mint font-medium" : "text-cs-amber font-medium"}>{telemetryState === "TELEMETRY RECEIVED" ? "Active" : "Awaiting"}</strong>
              </span>
            )}
          </div>
        )}

        <Button
          variant="outline"
          size="sm"
          onClick={onOpenSearch}
          className="h-9 gap-2 border-border/80 bg-surface-sunken text-[13px] text-muted-foreground hover:text-foreground hidden sm:inline-flex"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          Command
        </Button>
      </div>
    </section>
  );
}
