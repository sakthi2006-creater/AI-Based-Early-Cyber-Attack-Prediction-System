import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface DemoDataBadgeProps {
  label?: string;
  description?: string;
  className?: string;
}

export function DemoDataBadge({
  label = "DEMO DATA",
  description = "Simulated client-side telemetry & heuristic scoring. Connect an authorized backend source for live monitoring.",
  className,
}: DemoDataBadgeProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          role="note"
          aria-label={`${label}: ${description}`}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md border border-cs-amber/40 bg-cs-amber/10 px-2.5 py-1 font-mono text-[11px] font-medium tracking-wider text-cs-amber cursor-help",
            className,
          )}
        >
          <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-xs border-border bg-card text-card-foreground text-xs">
        <p>{description}</p>
      </TooltipContent>
    </Tooltip>
  );
}
