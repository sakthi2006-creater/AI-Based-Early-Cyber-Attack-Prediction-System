import { Link } from "react-router-dom";
import { AlertTriangle, Clock, Info, Zap } from "lucide-react";
import type { SecurityEvent } from "@/types/overview";
import { cn } from "@/lib/utils";

interface ThreatActivityPanelProps {
  events: SecurityEvent[];
  onSelectEvent: (evt: SecurityEvent) => void;
}

/**
 * Reference-matched right-side Threat Activity panel.
 * Displays real snapshot/session security events with crisp left-accent severity cards.
 */
export function ThreatActivityPanel({ events, onSelectEvent }: ThreatActivityPanelProps) {
  const visible = events.slice(0, 4);

  return (
    <section
      aria-label="Threat Activity"
      className="rounded-xl border border-[#223452] bg-[#0C1628]/95 flex flex-col h-full overflow-hidden"
    >
      <div className="px-5 py-3.5 border-b border-[#1A2B45] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Zap className="h-5 w-5 text-[#4E79FF] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-[18px] font-semibold tracking-tight text-[#EDF2FA] truncate">
              Threat Activity
            </h2>
            <p className="text-[12px] text-[#A3ADC0] truncate">
              Latest security events from your network
            </p>
          </div>
        </div>
        <Link
          to="/respond/alerts"
          className="text-[12px] font-semibold text-[#7695FF] hover:underline shrink-0"
        >
          View All →
        </Link>
      </div>

      <div className="p-3.5 space-y-3 flex-1 overflow-y-auto">
        {visible.length === 0 ? (
          <div className="text-center py-10 px-4 text-[13px] text-[#A3ADC0]">
            No security events recorded yet.
          </div>
        ) : (
          visible.map((evt) => {
            const isCrit = evt.severity === "critical" || evt.severity === "high";
            const isWarn = evt.severity === "medium";
            const Icon = isCrit || isWarn ? AlertTriangle : Info;
            return (
              <button
                key={evt.id}
                type="button"
                onClick={() => onSelectEvent(evt)}
                className={cn(
                  "w-full text-left rounded-lg border border-l-[3px] p-3.5 transition-colors",
                  isCrit
                    ? "bg-[#221420]/80 border-[#4A2030] border-l-[#F05C6C] hover:bg-[#2C1828]"
                    : isWarn
                      ? "bg-[#241E15]/80 border-[#4B3A20] border-l-[#E8B45B] hover:bg-[#2E261A]"
                      : "bg-[#111E33]/90 border-[#22385C] border-l-[#4E79FF] hover:bg-[#172844]",
                )}
              >
                <div className="flex items-start gap-3">
                  <Icon
                    className={cn(
                      "h-4.5 w-4.5 mt-0.5 shrink-0",
                      isCrit ? "text-[#F05C6C]" : isWarn ? "text-[#E8B45B]" : "text-[#7695FF]",
                    )}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[14px] font-semibold text-[#EDF2FA] leading-snug line-clamp-1">
                        {evt.title}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-medium shrink-0",
                          isCrit
                            ? "bg-[#F05C6C]/20 text-[#FF8C98]"
                            : isWarn
                              ? "bg-[#E8B45B]/20 text-[#F2C97D]"
                              : "bg-[#4E79FF]/20 text-[#9CB3FF]",
                        )}
                      >
                        {isCrit ? "Critical" : isWarn ? "Warning" : "Info"}
                      </span>
                    </div>
                    <div className="text-[12px] text-[#B8C4D9] font-mono truncate">
                      Source: {evt.sourceIP} → {evt.targetIP}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-[#94A3BD]">
                      <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="tabular-nums">{evt.timestamp}</span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
