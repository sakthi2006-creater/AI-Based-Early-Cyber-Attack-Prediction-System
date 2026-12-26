import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingStateProps {
  label?: string;
  description?: string;
  compact?: boolean;
  className?: string;
}

export function LoadingState({
  label = "Loading telemetry...",
  description,
  compact = false,
  className,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center text-center rounded-lg border border-border bg-card/60",
        compact ? "py-6 px-4" : "py-12 px-6",
        className,
      )}
    >
      <Loader2 className="h-6 w-6 animate-spin text-primary mb-2.5" aria-hidden="true" />
      <p className="text-sm font-medium text-foreground">{label}</p>
      {description && <p className="mt-1 text-xs text-muted-foreground max-w-sm">{description}</p>}
    </div>
  );
}
