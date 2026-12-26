import { AlertOctagon, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = "Unable to load data",
  message,
  onRetry,
  retryLabel = "Retry",
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-cs-red/40 bg-cs-crimson/15 p-4",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <AlertOctagon className="h-5 w-5 text-cs-red shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="shrink-0 border-cs-red/40 hover:bg-cs-crimson/20">
          <RotateCcw className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
