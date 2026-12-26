import { cn } from "@/lib/utils";

export type ConnectionState = "live" | "paused" | "disconnected" | "demo" | "degraded" | "healthy";

interface StatusIndicatorProps {
  state: ConnectionState;
  label?: string;
  className?: string;
  pulse?: boolean;
}

const stateStyles: Record<ConnectionState, { dot: string; text: string; defaultLabel: string }> = {
  live: { dot: "bg-cs-mint", text: "text-cs-mint", defaultLabel: "LIVE" },
  healthy: { dot: "bg-cs-mint", text: "text-cs-mint", defaultLabel: "HEALTHY" },
  demo: { dot: "bg-cs-electric", text: "text-cs-electric", defaultLabel: "DEMO" },
  paused: { dot: "bg-cs-amber", text: "text-cs-amber", defaultLabel: "PAUSED" },
  degraded: { dot: "bg-cs-amber", text: "text-cs-amber", defaultLabel: "DEGRADED" },
  disconnected: { dot: "bg-cs-red", text: "text-cs-red", defaultLabel: "DISCONNECTED" },
};

export function StatusIndicator({ state, label, className, pulse = true }: StatusIndicatorProps) {
  const cfg = stateStyles[state];
  const shouldPulse = pulse && (state === "live" || state === "degraded");

  return (
    <span
      role="status"
      aria-live="polite"
      className={cn("inline-flex items-center gap-2 font-mono text-xs tracking-wide", cfg.text, className)}
    >
      <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
        {shouldPulse && (
          <span className={cn("absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping", cfg.dot)} />
        )}
        <span className={cn("relative inline-flex h-2 w-2 rounded-full", cfg.dot)} />
      </span>
      <span>{label ?? cfg.defaultLabel}</span>
    </span>
  );
}
