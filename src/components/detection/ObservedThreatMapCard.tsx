import * as React from "react";
import { Link } from "react-router-dom";
import { Globe, Network, ShieldAlert, Target } from "lucide-react";
import type { DetectionRecord } from "@/types/detection";

interface ObservedThreatMapCardProps {
  detections: DetectionRecord[];
  onSelectIp?: (ip: string) => void;
}

/**
 * Honest observed IP relationship view — explicitly discloses that no geo-IP source is connected.
 * Never fabricates world-map hotspots or country attributions.
 */
export function ObservedThreatMapCard({ detections, onSelectIp }: ObservedThreatMapCardProps) {
  const flagged = React.useMemo(() => detections.filter((d) => d.ruleScore > 0), [detections]);

  const { sources, targets, uniqueRules, pairs } = React.useMemo(() => {
    const srcSet = new Set<string>();
    const dstSet = new Set<string>();
    const ruleSet = new Set<string>();
    const pairMap = new Map<string, { src: string; dst: string; count: number; high: boolean }>();

    for (const d of flagged) {
      srcSet.add(d.sourceIP);
      dstSet.add(d.destIP);
      d.triggeredRuleIds.forEach((r) => ruleSet.add(r));
      const key = `${d.sourceIP}->${d.destIP}`;
      const existing = pairMap.get(key);
      const isHigh = d.severity === "high" || d.severity === "critical";
      if (existing) {
        existing.count += 1;
        existing.high = existing.high || isHigh;
      } else {
        pairMap.set(key, { src: d.sourceIP, dst: d.destIP, count: 1, high: isHigh });
      }
    }

    return {
      sources: Array.from(srcSet),
      targets: Array.from(dstSet),
      uniqueRules: ruleSet.size,
      pairs: Array.from(pairMap.values()).slice(0, 6),
    };
  }, [flagged]);

  return (
    <section
      aria-label="Observed Threat Activity"
      className="rounded-xl border border-[#223656] bg-[#0B172C]/95 p-5 flex flex-col gap-4 h-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="h-4.5 w-4.5 text-[#5BC0EB] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold tracking-tight text-[#EDF2FA] truncate">
              Observed Threat Relationships
            </h2>
            <p className="text-[11px] text-[#E8B45B] truncate">
              No geo-IP source connected — showing observed IP relationships
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center flex-1">
        {/* Left: Observed Source -> Target Relationship SVG */}
        <div className="sm:col-span-8 rounded-lg border border-[#1A2D4A] bg-[#071122] p-2 overflow-hidden">
          {pairs.length === 0 ? (
            <div className="h-[190px] flex items-center justify-center text-[13px] text-[#A3ADC0] text-center px-4">
              No flagged IP relationships observed in the current dataset.
            </div>
          ) : (
            <svg viewBox="0 0 380 195" className="w-full h-[195px]" role="img" aria-label="Observed source to destination IP relationships">
              <defs>
                <pattern id="obs-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <circle cx="1" cy="1" r="0.7" fill="#1C3154" />
                </pattern>
              </defs>
              <rect width="380" height="195" fill="url(#obs-grid)" />
              <text x="58" y="18" textAnchor="middle" className="text-[9.5px] font-semibold fill-[#8FA0BC] tracking-wider">SOURCES</text>
              <text x="320" y="18" textAnchor="middle" className="text-[9.5px] font-semibold fill-[#8FA0BC] tracking-wider">TARGETS</text>

              {pairs.map((pair, idx) => {
                const y = 38 + idx * 27;
                const color = pair.high ? "#F05C6C" : "#E8B45B";
                return (
                  <g key={`${pair.src}-${pair.dst}`}>
                    <path
                      d={`M 108 ${y} C 180 ${y}, 200 ${y}, 270 ${y}`}
                      fill="none"
                      stroke={color}
                      strokeWidth="1.8"
                      strokeDasharray="5 4"
                      opacity="0.85"
                    />
                    <circle cx="108" cy={y} r="3.5" fill={color} />
                    <circle cx="270" cy={y} r="3.5" fill="#7695FF" />
                    <text
                      x="100"
                      y={y + 3.5}
                      textAnchor="end"
                      className="font-mono text-[9.5px] fill-[#EDF2FA] cursor-pointer hover:fill-[#7695FF]"
                      onClick={() => onSelectIp?.(pair.src)}
                    >
                      {pair.src}
                    </text>
                    <text
                      x="278"
                      y={y + 3.5}
                      textAnchor="start"
                      className="font-mono text-[9.5px] fill-[#A3ADC0]"
                    >
                      {pair.dst}
                    </text>
                    <rect x="176" y={y - 8} width="26" height="15" rx="4" fill="#0B172C" stroke={color} strokeOpacity="0.6" />
                    <text x="189" y={y + 3} textAnchor="middle" className="font-mono text-[9px] fill-[#EDF2FA]">
                      ×{pair.count}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {/* Right: Actual Observed Counts */}
        <div className="sm:col-span-4 space-y-2.5 text-[12px]">
          <div className="rounded-lg bg-[#081326] border border-[#1A2D4A] px-3 py-2.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[#A3ADC0]"><Network className="h-3.5 w-3.5 text-[#5BC0EB]" />Source IPs</span>
            <strong className="text-[15px] text-[#EDF2FA] telemetry-num">{sources.length}</strong>
          </div>
          <div className="rounded-lg bg-[#081326] border border-[#1A2D4A] px-3 py-2.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[#A3ADC0]"><Target className="h-3.5 w-3.5 text-[#7695FF]" />Target Assets</span>
            <strong className="text-[15px] text-[#EDF2FA] telemetry-num">{targets.length}</strong>
          </div>
          <div className="rounded-lg bg-[#081326] border border-[#1A2D4A] px-3 py-2.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[#A3ADC0]"><ShieldAlert className="h-3.5 w-3.5 text-[#E8B45B]" />Rules Fired</span>
            <strong className="text-[15px] text-[#E8B45B] telemetry-num">{uniqueRules}</strong>
          </div>
          {sources[0] && (
            <Link
              to={`/trace/ip-investigation?ip=${encodeURIComponent(sources[0])}`}
              className="block text-center text-[12px] font-medium text-[#7695FF] hover:underline pt-1"
            >
              Inspect top source →
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
