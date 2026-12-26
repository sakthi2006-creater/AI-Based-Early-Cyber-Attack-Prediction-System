import * as React from "react";
import { Link } from "react-router-dom";
import { Activity, AlertTriangle, ArrowRight, Info, ShieldAlert } from "lucide-react";
import type { SecurityEvent } from "@/types/overview";
import { cn } from "@/lib/utils";

interface NetworkActivityTimelineProps {
  events: SecurityEvent[];
  onSelectSourceNode: (nodeId: string) => void;
}

type TimelineFilter = "all" | "critical" | "medium" | "low";

/**
 * Full-width horizontal Network Activity Timeline matching Page 03 reference.
 * Uses actual snapshot events — never fabricates attacks.
 */
export function NetworkActivityTimeline({ events, onSelectSourceNode }: NetworkActivityTimelineProps) {
  const [filter, setFilter] = React.useState<TimelineFilter>("all");
  const [selectedId, setSelectedId] = React.useState<string | null>(events[0]?.id ?? null);

  const filtered = React.useMemo(() => {
    if (filter === "all") return events;
    if (filter === "critical") return events.filter((e) => e.severity === "critical" || e.severity === "high");
    return events.filter((e) => e.severity === filter);
  }, [events, filter]);

  const selected = filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? null;

  return (
    <section
      aria-label="Network Activity Timeline"
      className="rounded-xl border border-[#223656] bg-[#0B172C]/95 p-5 space-y-4 overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Activity className="h-5 w-5 text-[#4E79FF] shrink-0" aria-hidden="true" />
          <h2 className="text-[18px] font-semibold tracking-tight text-[#EDF2FA]">
            Network Activity Timeline{" "}
            <span className="text-[13px] font-normal text-[#A3ADC0]">(Snapshot Events)</span>
          </h2>
        </div>

        <div role="group" aria-label="Filter timeline severity" className="flex items-center rounded-lg border border-[#223656] bg-[#071122] p-0.5">
          {(["all", "critical", "medium", "low"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={filter === k}
              onClick={() => setFilter(k)}
              className={cn(
                "rounded-md px-3 py-1 text-[12px] font-medium capitalize transition-colors",
                filter === k ? "bg-[#1A44A8] text-[#EDF2FA]" : "text-[#9FB0CA] hover:text-[#EDF2FA]",
              )}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      {/* Horizontal Luminous Event Track */}
      {filtered.length === 0 ? (
        <div className="py-8 text-center text-[13px] text-[#A3ADC0]">
          No observed events match the selected filter.
        </div>
      ) : (
        <div className="overflow-x-auto pb-2 no-scrollbar">
          <div className="relative min-w-[680px] pt-2 pb-4 px-2">
            {/* Ambient baseline curve line */}
            <div className="absolute left-4 right-4 bottom-8 h-[2px] bg-gradient-to-r from-[#1E3A8A] via-[#4E79FF] to-[#D84455]/75 rounded-full" aria-hidden="true" />
            <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(filtered.length, 6)}, minmax(150px, 1fr))` }}>
              {filtered.slice(0, 6).map((evt) => {
                const isCrit = evt.severity === "critical" || evt.severity === "high";
                const isWarn = evt.severity === "medium";
                const isSel = selected?.id === evt.id;
                const Icon = isCrit ? ShieldAlert : isWarn ? AlertTriangle : Info;
                return (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(evt.id);
                      onSelectSourceNode(evt.sourceNodeId);
                    }}
                    className="group relative flex flex-col items-center text-left focus:outline-none"
                  >
                    <div
                      className={cn(
                        "w-full rounded-lg border px-3 py-2.5 transition-all",
                        isCrit
                          ? "border-[#F05C6C]/60 bg-[#26121F]/90 hover:bg-[#33182A]"
                          : isWarn
                            ? "border-[#E8B45B]/55 bg-[#241D12]/90 hover:bg-[#302719]"
                            : "border-[#4E79FF]/50 bg-[#0E203C]/90 hover:bg-[#142D54]",
                        isSel && "ring-2 ring-[#7695FF]/70 -translate-y-0.5",
                      )}
                    >
                      <div className="flex items-start gap-2">
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0 mt-0.5",
                            isCrit ? "text-[#F05C6C]" : isWarn ? "text-[#E8B45B]" : "text-[#7695FF]",
                          )}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="text-[12px] font-semibold text-[#EDF2FA] truncate">{evt.title}</div>
                          <div className="font-mono text-[11px] text-[#A3ADC0] mt-0.5">{evt.timestamp.slice(11, 19) || evt.timestamp}</div>
                        </div>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "mt-3.5 h-3 w-3 rounded-full border-2 border-[#0B172C] relative z-10",
                        isCrit ? "bg-[#F05C6C]" : isWarn ? "bg-[#E8B45B]" : "bg-[#4E79FF]",
                        isSel && "scale-125",
                      )}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Selected Event Strip */}
      {selected && (
        <div className="rounded-lg border border-[#1A2D4A] bg-[#081326] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]">
          <div className="min-w-0">
            <span className="font-semibold text-[#EDF2FA]">{selected.title}</span>
            <span className="mx-2 text-[#4B6184]">·</span>
            <span className="font-mono text-[12px] text-[#7695FF]">{selected.sourceIP}</span>
            <span className="mx-1.5 text-[#8FA0BC]">→</span>
            <span className="font-mono text-[12px] text-[#EDF2FA]">{selected.targetIP}</span>
            <span className="mx-2 text-[#4B6184]">·</span>
            <span className="text-[12px] text-[#A3ADC0]">{selected.protocol}:{selected.port} · {selected.status}</span>
          </div>
          <Link
            to={`/trace/ip-investigation?ip=${encodeURIComponent(selected.sourceIP)}`}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#7695FF] hover:underline shrink-0"
          >
            Investigate Source <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}
    </section>
  );
}
