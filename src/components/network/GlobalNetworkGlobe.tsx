import * as React from "react";
import { Globe, Radio } from "lucide-react";
import type { NetworkFlowEvent } from "@/types/network";
import { cn } from "@/lib/utils";

interface GlobalNetworkGlobeProps {
  events: NetworkFlowEvent[];
  selectedId: string | null;
  onSelectEvent: (id: string) => void;
  sourceState: string;
  isPaused: boolean;
}

/**
 * Deterministic polar projection for real flow/telemetry events around the monitor globe.
 * Uses zero random numbers — positions derive strictly from index & event metadata.
 */
function nodePosition(idx: number, total: number) {
  const safeTotal = Math.max(total, 1);
  const angle = (idx / safeTotal) * Math.PI * 2 - Math.PI / 2;
  const ring = idx % 3 === 0 ? 52 : idx % 3 === 1 ? 82 : 108;
  return {
    cx: 280 + Math.cos(angle) * ring * 1.18,
    cy: 190 + Math.sin(angle) * ring * 0.72,
  };
}

/**
 * Reference-matched animated Global Network Monitor SVG.
 * Subtle orbital drift, directional telemetry arcs, and pulsing endpoint nodes.
 * Respects `prefers-reduced-motion` via Tailwind/CSS `motion-safe:`.
 */
export function GlobalNetworkGlobe({
  events,
  selectedId,
  onSelectEvent,
  sourceState,
  isPaused,
}: GlobalNetworkGlobeProps) {
  const visible = events.slice(0, 18);
  const isLive = sourceState === "TELEMETRY RECEIVED";

  return (
    <section
      aria-label="Global Network Monitor"
      className="rounded-xl border border-[#223452] bg-[#0B1527]/95 flex flex-col overflow-hidden h-full"
    >
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-[#1A2B45] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Globe className="h-5 w-5 text-[#4E79FF] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-[18px] font-semibold tracking-tight text-[#EDF2FA] truncate">
              Global Network Monitor
            </h2>
            <p className="text-[12px] text-[#A3ADC0] truncate">
              {isLive
                ? "Active authorized telemetry paths"
                : "No live sensor connected — visualizing deterministic demo flows"}
            </p>
          </div>
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold tracking-wide shrink-0",
            isLive
              ? "border-[#55C6A1]/50 bg-[#55C6A1]/12 text-[#55C6A1]"
              : isPaused
                ? "border-[#E8B45B]/50 bg-[#E8B45B]/12 text-[#E8B45B]"
                : "border-[#4E79FF]/45 bg-[#4E79FF]/12 text-[#7695FF]",
          )}
        >
          <Radio className={cn("h-3 w-3", isLive && !isPaused && "motion-safe:animate-pulse")} aria-hidden="true" />
          {isLive ? "LIVE TELEMETRY" : isPaused ? "PAUSED" : "AWAITING SENSOR"}
        </span>
      </div>

      {/* Animated Orbital SVG Canvas */}
      <div className="relative flex-1 bg-[#071021] overflow-hidden min-h-[340px] sm:min-h-[380px]">
        <svg
          viewBox="0 0 560 380"
          className="w-full h-full min-h-[340px] sm:min-h-[380px]"
          role="img"
          aria-label="Animated global network telemetry visualization"
        >
          <defs>
            <pattern id="live-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#14233C" strokeWidth="0.9" />
            </pattern>
            <radialGradient id="globe-core" cx="50%" cy="42%" r="55%">
              <stop offset="0%" stopColor="#3B7BFF" stopOpacity="0.68" />
              <stop offset="60%" stopColor="#12306E" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#071021" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="globe-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#4E79FF" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#4E79FF" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect width="560" height="380" fill="url(#live-grid)" />

          {/* Ambient glow behind globe */}
          <circle cx="280" cy="190" r="165" fill="url(#globe-halo)" />

          {/* Rotating outer meridian & dashed telemetry rings */}
          <g className={cn(!isPaused && "motion-safe:animate-[spin_38s_linear_infinite]")} style={{ transformOrigin: "280px 190px" }}>
            <circle cx="280" cy="190" r="126" fill="none" stroke="#2D5DA8" strokeWidth="1.2" strokeDasharray="6 8" opacity="0.7" />
          </g>
          <circle cx="280" cy="190" r="112" fill="none" stroke="#4E79FF" strokeWidth="1.6" opacity="0.75" />

          {/* Tilted orbital telemetry tracks */}
          <g transform="rotate(-14 280 190)">
            <ellipse cx="280" cy="190" rx="158" ry="52" fill="none" stroke="#4E79FF" strokeWidth="1.6" opacity="0.6" />
            <ellipse
              cx="280"
              cy="190"
              rx="158"
              ry="52"
              fill="none"
              stroke="#F05C6C"
              strokeWidth="2.2"
              strokeDasharray="90 360"
              strokeLinecap="round"
              opacity="0.88"
            >
              {!isPaused && (
                <animate attributeName="stroke-dashoffset" from="450" to="0" dur="7s" repeatCount="indefinite" />
              )}
            </ellipse>
          </g>

          <g transform="rotate(11 280 190)">
            <ellipse cx="280" cy="190" rx="146" ry="44" fill="none" stroke="#55C6A1" strokeWidth="1.3" opacity="0.5" />
            <ellipse
              cx="280"
              cy="190"
              rx="146"
              ry="44"
              fill="none"
              stroke="#7695FF"
              strokeWidth="2"
              strokeDasharray="70 320"
              strokeLinecap="round"
              opacity="0.85"
            >
              {!isPaused && (
                <animate attributeName="stroke-dashoffset" from="0" to="390" dur="9s" repeatCount="indefinite" />
              )}
            </ellipse>
          </g>

          {/* Core Globe Sphere */}
          <circle cx="280" cy="190" r="78" fill="url(#globe-core)" stroke="#4E79FF" strokeWidth="1.2" strokeOpacity="0.6" />
          <ellipse cx="280" cy="190" rx="36" ry="78" fill="none" stroke="#7695FF" strokeWidth="0.9" opacity="0.32" />
          <ellipse cx="280" cy="190" rx="78" ry="26" fill="none" stroke="#7695FF" strokeWidth="0.9" opacity="0.32" />

          {/* Connecting curved arcs between center & event nodes */}
          {visible.slice(0, 10).map((evt, idx) => {
            const p = nodePosition(idx, visible.length);
            const stroke =
              evt.severity === "critical" || evt.severity === "high"
                ? "#F05C6C"
                : evt.severity === "medium"
                  ? "#E8B45B"
                  : "#4E79FF";
            return (
              <path
                key={`arc-${evt.id}`}
                d={`M 280 190 Q ${(280 + p.cx) / 2} ${Math.min(190, p.cy) - 22} ${p.cx} ${p.cy}`}
                fill="none"
                stroke={stroke}
                strokeWidth="1.15"
                strokeDasharray="4 6"
                opacity="0.55"
              >
                {!isPaused && (
                  <animate attributeName="stroke-dashoffset" from="20" to="0" dur={`${3 + (idx % 4)}s`} repeatCount="indefinite" />
                )}
              </path>
            );
          })}

          {/* Interactive Endpoint Nodes derived from real visible events */}
          {visible.map((evt, idx) => {
            const { cx, cy } = nodePosition(idx, visible.length);
            const isSelected = evt.id === selectedId;
            const color =
              evt.severity === "critical" || evt.severity === "high"
                ? "#F05C6C"
                : evt.severity === "medium"
                  ? "#E8B45B"
                  : evt.direction === "outbound"
                    ? "#55C6A1"
                    : "#7695FF";
            return (
              <g
                key={evt.id}
                role="button"
                tabIndex={0}
                aria-label={`${evt.sourceIP} to ${evt.destIP}, ${evt.severity}`}
                className="cursor-pointer focus:outline-none"
                onClick={() => onSelectEvent(evt.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectEvent(evt.id);
                  }
                }}
              >
                <title>{`${evt.sourceIP} → ${evt.destIP} (${evt.protocol}:${evt.destPort})`}</title>
                {isSelected && (
                  <circle cx={cx} cy={cy} r="12" fill="none" stroke={color} strokeWidth="1.6" opacity="0.85" />
                )}
                <circle cx={cx} cy={cy} r={isSelected ? 6 : 4.5} fill={color} stroke="#EDF2FA" strokeWidth="1.2">
                  {!isPaused && (evt.severity === "critical" || evt.severity === "high" || isSelected) && (
                    <animate attributeName="opacity" values="1;0.45;1" dur="2.2s" repeatCount="indefinite" />
                  )}
                </circle>
              </g>
            );
          })}
        </svg>

        {/* Bottom inline legend */}
        <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A3ADC0] pointer-events-none">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#7695FF]" />Inbound</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#55C6A1]" />Outbound</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#E8B45B]" />Medium</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#F05C6C]" />High / Critical</span>
          </div>
          <span className="font-mono text-[11px]">{visible.length} plotted node(s)</span>
        </div>
      </div>
    </section>
  );
}
