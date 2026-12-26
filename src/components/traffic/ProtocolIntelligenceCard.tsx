import * as React from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { PieChart as PieIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ProtocolSlice {
  protocol: string;
  flows: number;
  flagged: number;
}

interface ProtocolIntelligenceCardProps {
  data: ProtocolSlice[];
  activeProtocol: string;
  onSelectProtocol: (protocol: string) => void;
}

const SLICE_COLORS = ["#4E79FF", "#5BC0EB", "#55C6A1", "#E8B45B", "#F05C6C", "#7695FF"];

export function ProtocolIntelligenceCard({
  data,
  activeProtocol,
  onSelectProtocol,
}: ProtocolIntelligenceCardProps) {
  const total = data.reduce((sum, d) => sum + d.flows, 0);

  return (
    <section
      aria-label="Protocol Intelligence"
      className="rounded-xl border border-[#223656] bg-[#0B172C]/95 p-5 flex flex-col h-full"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <PieIcon className="h-4.5 w-4.5 text-[#5BC0EB] shrink-0" aria-hidden="true" />
          <h2 className="text-[17px] font-semibold tracking-tight text-[#EDF2FA] truncate">
            Protocol Intelligence
          </h2>
        </div>
        <span className="rounded-full border border-[#4E79FF]/40 bg-[#4E79FF]/12 px-2.5 py-0.5 text-[10px] font-semibold text-[#7695FF] shrink-0">
          DISTRIBUTION
        </span>
      </div>

      {data.length === 0 || total === 0 ? (
        <div className="flex-1 flex items-center justify-center text-[13px] text-[#A3ADC0] py-8 text-center">
          No protocol distribution available for the current filters.
        </div>
      ) : (
        <div className="flex-1 flex flex-col gap-4">
          {/* Animated Donut Chart */}
          <div className="relative h-[165px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="flows"
                  nameKey="protocol"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={72}
                  paddingAngle={2}
                  onClick={(entry: ProtocolSlice) => {
                    onSelectProtocol(activeProtocol === entry.protocol ? "all" : entry.protocol);
                  }}
                >
                  {data.map((entry, idx) => {
                    const isSelected = activeProtocol === "all" || activeProtocol === entry.protocol;
                    return (
                      <Cell
                        key={entry.protocol}
                        fill={SLICE_COLORS[idx % SLICE_COLORS.length]}
                        fillOpacity={isSelected ? 1 : 0.3}
                        stroke="#0B172C"
                        strokeWidth={2}
                        className="cursor-pointer outline-none"
                      />
                    );
                  })}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0D1A30",
                    border: "1px solid #2D456E",
                    borderRadius: "8px",
                    color: "#EDF2FA",
                    fontSize: "12px",
                  }}
                  formatter={(val: number, name: string) => [
                    `${val} flows (${Math.round((val / total) * 100)}%)`,
                    name,
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[22px] font-bold text-[#EDF2FA] telemetry-num leading-none">{total}</span>
              <span className="text-[10px] text-[#8FA0BC] mt-0.5 uppercase tracking-wider">flows</span>
            </div>
          </div>

          {/* Click-to-filter Legend Bars */}
          <div className="space-y-2">
            {data.slice(0, 5).map((item, idx) => {
              const pct = Math.round((item.flows / total) * 100);
              const color = SLICE_COLORS[idx % SLICE_COLORS.length];
              const isActive = activeProtocol === item.protocol;
              return (
                <button
                  key={item.protocol}
                  type="button"
                  onClick={() => onSelectProtocol(isActive ? "all" : item.protocol)}
                  className={cn(
                    "w-full text-left rounded-lg px-2 py-1.5 transition-colors hover:bg-[#132542]",
                    isActive && "bg-[#162E57] ring-1 ring-[#4E79FF]/55",
                  )}
                >
                  <div className="flex items-center justify-between text-[12px] mb-1">
                    <span className="font-mono font-semibold text-[#EDF2FA] flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                      {item.protocol}
                    </span>
                    <span className="font-mono text-[#A3ADC0] tabular-nums">
                      {item.flows} <span className="text-[#7D8FA9]">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#132440] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: color }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
