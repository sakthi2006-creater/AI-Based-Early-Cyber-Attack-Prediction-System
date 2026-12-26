import { useNavigate } from "react-router-dom";
import { Radio } from "lucide-react";
import { useMissionControl } from "@/app/providers/missionControlState";
import { useTelemetry } from "@/app/providers/telemetryState";
import { SeverityBadge } from "@/components/foundation";

export function GlobalEventStrip() {
  const { globalEvents, status } = useMissionControl();
  const { sourceState } = useTelemetry();
  const navigate = useNavigate();

  return (
    <div
      role="region"
      aria-label="Global Security Event Strip"
      className={globalEvents.length > 0 ? "border-b border-border/60 bg-card/65" : "border-b border-border/40 bg-background/60"}
    >
      <div className="mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-between gap-4 text-[13px]">
        <div className="flex items-center gap-2.5 min-w-0">
          <Radio className="h-3.5 w-3.5 text-cs-electric/80 shrink-0" aria-hidden="true" />
          {globalEvents.length === 0 ? (
            <span className="text-xs text-muted-foreground truncate">
              {status.telemetryConnection === "connected"
                ? "Connected — awaiting incoming security events"
                : "Event stream: Not connected — awaiting authorized WebSocket telemetry"}
            </span>
          ) : (
            <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
              {globalEvents.slice(0, 3).map((evt) => (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => evt.route && navigate(evt.route)}
                  className="inline-flex items-center gap-2 rounded-md px-2 py-0.5 hover:bg-surface-elevated transition-colors shrink-0"
                >
                  <SeverityBadge level={evt.severity} showIcon={false} />
                  <span className="text-xs font-medium text-foreground truncate max-w-[260px]">{evt.title}</span>
                  <span className="font-mono text-[11px] text-muted-foreground">{evt.timestamp}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
          <span
            className={`h-1.5 w-1.5 rounded-full ${sourceState === "TELEMETRY RECEIVED" ? "bg-cs-mint" : "bg-cs-amber"}`}
            aria-hidden="true"
          />
          {status.environmentMode === "demo" ? "Demo workspace active" : sourceState}
        </span>
      </div>
    </div>
  );
}
