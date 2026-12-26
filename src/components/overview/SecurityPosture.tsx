import { Clock, Database, ShieldAlert, ShieldCheck } from "lucide-react";
import type { OverviewPosture } from "@/types/overview";
import { DemoDataBadge, StatusIndicator } from "@/components/foundation";
import { cn } from "@/lib/utils";

interface SecurityPostureProps {
  posture: OverviewPosture;
}

const postureStyles: Record<OverviewPosture["level"], { border: string; text: string; bg: string }> = {
  Nominal: { border: "border-cs-mint/40", text: "text-cs-mint", bg: "bg-cs-mint/10" },
  Guarded: { border: "border-cs-blue/40", text: "text-cs-electric", bg: "bg-cs-blue/15" },
  Elevated: { border: "border-cs-amber/40", text: "text-cs-amber", bg: "bg-cs-amber/12" },
  Critical: { border: "border-cs-red/50", text: "text-cs-red", bg: "bg-cs-crimson/20" },
};

export function SecurityPosture({ posture }: SecurityPostureProps) {
  const style = postureStyles[posture.level];
  const Icon = posture.level === "Nominal" ? ShieldCheck : ShieldAlert;

  return (
    <section
      aria-label="Security Posture"
      className="rounded-lg border border-border bg-card px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <div className={cn("flex h-11 w-11 items-center justify-center rounded-lg border shrink-0", style.border, style.bg, style.text)}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Security Posture
            </span>
            <span className={cn("rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase", style.border, style.bg, style.text)}>
              {posture.level}
            </span>
            {posture.dataOrigin === "demo" && (
              <DemoDataBadge description="All topology nodes, flows, events, and incident counts on this Command Overview are deterministic demonstration records." />
            )}
          </div>
          <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground mt-1">
            Command Overview
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5 max-w-2xl">{posture.summary}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t lg:border-t-0 lg:border-l border-border pt-3 lg:pt-0 lg:pl-5 text-xs shrink-0">
        <div className="space-y-0.5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Data Origin</p>
          <StatusIndicator
            state={posture.dataOrigin === "live" ? "live" : posture.dataOrigin === "historical" ? "healthy" : "demo"}
            label={posture.dataOrigin === "live" ? "LIVE TELEMETRY" : posture.dataOrigin === "historical" ? "HISTORICAL" : "DEMO FIXTURE"}
            pulse={posture.dataOrigin === "live"}
          />
        </div>
        <div className="space-y-0.5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <Database className="h-3 w-3" aria-hidden="true" />
            Source
          </p>
          <p className="font-mono text-[11px] text-foreground">{posture.sourceLabel}</p>
        </div>
        <div className="space-y-0.5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" aria-hidden="true" />
            Snapshot
          </p>
          <p className="font-mono text-[11px] text-foreground telemetry-num">{posture.lastUpdated}</p>
        </div>
      </div>
    </section>
  );
}
