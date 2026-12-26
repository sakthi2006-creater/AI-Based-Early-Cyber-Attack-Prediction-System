import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SocMetricItem {
  label: string;
  value: string | number;
  detail?: string;
  tone?: "blue" | "red" | "amber" | "mint" | "neutral";
  icon?: LucideIcon;
}

const TONE_CLASSES: Record<NonNullable<SocMetricItem["tone"]>, string> = {
  blue: "border-t-cs-blue text-cs-electric",
  red: "border-t-cs-red text-cs-red",
  amber: "border-t-cs-amber text-cs-amber",
  mint: "border-t-cs-mint text-cs-mint",
  neutral: "border-t-border text-foreground",
};

/**
 * Reusable Enterprise SOC Metric Strip with crisp semantic top accent hairlines.
 */
export function SocMetricRail({ items, className }: { items: SocMetricItem[]; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5", className)}>
      {items.map((item) => {
        const tone = item.tone ?? "neutral";
        const Icon = item.icon;
        return (
          <div
            key={item.label}
            className={cn(
              "surface-panel border-t-2 px-3.5 py-2.5 transition-colors hover:bg-surface-elevated/60",
              TONE_CLASSES[tone].split(" ")[0],
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground truncate">
                {item.label}
              </span>
              {Icon && <Icon className={cn("h-3.5 w-3.5 shrink-0 opacity-80", TONE_CLASSES[tone].split(" ")[1])} aria-hidden="true" />}
            </div>
            <div className={cn("text-lg font-bold tracking-tight telemetry-num mt-0.5", TONE_CLASSES[tone].split(" ")[1])}>
              {item.value}
            </div>
            {item.detail && (
              <div className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground/80 truncate mt-0.5">
                {item.detail}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
