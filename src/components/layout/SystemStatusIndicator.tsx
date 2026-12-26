import { Activity, Database, Radio, Server } from "lucide-react";
import { useMissionControl } from "@/app/providers/missionControlState";
import { useTelemetry } from "@/app/providers/telemetryState";
import { StatusIndicator, type ConnectionState } from "@/components/foundation";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function SystemStatusIndicator() {
  const { status } = useMissionControl();
  const { sourceState } = useTelemetry();

  const telemetryState: ConnectionState =
    status.telemetryConnection === "connected"
      ? "live"
      : status.telemetryConnection === "disconnected"
        ? "disconnected"
        : "paused";

  const telemetryLabel =
    status.telemetryConnection === "connected"
      ? "TELEMETRY LIVE"
      : status.telemetryConnection === "disconnected"
        ? "SOURCE OFFLINE"
        : "NO SOURCE";

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Inspect system health and telemetry status"
          className="hidden sm:flex items-center gap-2.5 rounded-lg bg-surface-sunken/85 hover:bg-surface-elevated/80 px-3 h-9 text-xs transition-colors shrink-0 border border-border/50"
        >
          <StatusIndicator
            state={status.appStatus === "ready" ? "healthy" : "degraded"}
            label={status.appStatus === "ready" ? "APP READY" : "PROCESSING"}
            pulse={false}
          />
          <span className="hidden xl:inline-block h-3.5 w-px bg-border/70" aria-hidden="true" />
          <span className="hidden xl:inline-flex">
            <StatusIndicator state={telemetryState} label={telemetryLabel} pulse={telemetryState === "live"} />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-80 border-border bg-card p-0 shadow-2xl">
        <div className="px-4 py-3 border-b border-border/60">
          <h3 className="text-sm font-semibold text-foreground">System & Telemetry Health</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Live service readiness reported by the local runtime.
          </p>
        </div>
        <div className="divide-y divide-border/50 px-4 py-1 text-[13px]">
          <div className="flex items-center justify-between py-2.5">
            <span className="flex items-center gap-2 text-muted-foreground">
              <Activity className="h-3.5 w-3.5 text-cs-mint" aria-hidden="true" />
              Application Shell
            </span>
            <span className="font-medium capitalize text-cs-mint">{status.appStatus}</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="flex items-center gap-2 text-muted-foreground">
              <Server className="h-3.5 w-3.5 text-cs-electric" aria-hidden="true" />
              Backend API
            </span>
            <span className="font-medium capitalize text-foreground">{status.backendHealth}</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="flex items-center gap-2 text-muted-foreground">
              <Database className="h-3.5 w-3.5 text-cs-electric" aria-hidden="true" />
              Environment Mode
            </span>
            <span className="rounded bg-cs-amber/12 px-2 py-0.5 text-xs font-medium text-cs-amber uppercase">
              {status.environmentMode}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5 gap-2">
            <span className="flex items-center gap-2 text-muted-foreground shrink-0">
              <Radio className="h-3.5 w-3.5 text-cs-amber" aria-hidden="true" />
              Telemetry Stream
            </span>
            <span className="text-xs font-medium text-cs-amber text-right">{sourceState}</span>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
