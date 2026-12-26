import { AlertTriangle, CheckCircle2, Info, ShieldAlert, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type SeverityLevel =
  | "normal"
  | "low"
  | "medium"
  | "suspicious"
  | "high"
  | "high-risk"
  | "critical";

interface SeverityBadgeProps {
  level: SeverityLevel;
  label?: string;
  showIcon?: boolean;
  className?: string;
}

const severityMap: Record<
  SeverityLevel,
  { text: string; bg: string; border: string; defaultLabel: string; Icon: typeof Info }
> = {
  normal: {
    text: "text-cs-mint",
    bg: "bg-cs-mint/10",
    border: "border-cs-mint/35",
    defaultLabel: "Normal",
    Icon: CheckCircle2,
  },
  low: {
    text: "text-cs-electric",
    bg: "bg-cs-electric/10",
    border: "border-cs-electric/35",
    defaultLabel: "Low",
    Icon: Info,
  },
  medium: {
    text: "text-cs-amber",
    bg: "bg-cs-amber/10",
    border: "border-cs-amber/35",
    defaultLabel: "Medium",
    Icon: AlertTriangle,
  },
  suspicious: {
    text: "text-cs-amber",
    bg: "bg-cs-amber/10",
    border: "border-cs-amber/35",
    defaultLabel: "Suspicious",
    Icon: AlertTriangle,
  },
  high: {
    text: "text-cs-red",
    bg: "bg-cs-crimson/15",
    border: "border-cs-red/35",
    defaultLabel: "High",
    Icon: ShieldAlert,
  },
  "high-risk": {
    text: "text-cs-red",
    bg: "bg-cs-crimson/15",
    border: "border-cs-red/35",
    defaultLabel: "High Risk",
    Icon: XCircle,
  },
  critical: {
    text: "text-cs-red",
    bg: "bg-cs-crimson/20",
    border: "border-cs-red/50",
    defaultLabel: "Critical",
    Icon: XCircle,
  },
};

export function SeverityBadge({ level, label, showIcon = true, className }: SeverityBadgeProps) {
  const cfg = severityMap[level];
  const Icon = cfg.Icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tracking-wide",
        cfg.text,
        cfg.bg,
        cfg.border,
        className,
      )}
    >
      {showIcon && <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />}
      <span>{label ?? cfg.defaultLabel}</span>
    </span>
  );
}
