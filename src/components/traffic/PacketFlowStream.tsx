import * as React from "react";
import { ArrowRightLeft, Lock, Radio } from "lucide-react";
import { formatBytes } from "@/services/network";
import type { NetworkFlowEvent } from "@/types/network";
import { cn } from "@/lib/utils";

interface PacketFlowStreamProps {
  events: NetworkFlowEvent[];
  sourceState: string;
}

/**
 * Horizontal Packet Flow Intelligence visualization.
 * Derives lanes strictly from actual visible flow events and never simulates live sensor motion when disconnected.
 */
export function PacketFlowStream({ events, sourceState }: PacketFlowStreamProps) {
  const isLive = sourceState === "TELEMETRY RECEIVED";

  const lanes = React.useMemo(() => {
    const inbound = events.filter((e) => e.direction === "inbound");
    const outbound = events.filter((e) => e.direction === "outbound");
    const encrypted = events.filter((e) =>
      ["HTTPS", "TLS", "SSH", "IMAPS", "LDAPS"].includes(e.protocol.toUpperCase()),
    );

    const sumBytes = (list: NetworkFlowEvent[]) =>
      list.reduce((s, e) => s + e.bytesIn + e.bytesOut, 0);

    return [
      { id: "in", label: "Inbound Stream", flows: inbound.length, bytes: sumBytes(inbound), color: "#4E79FF", icon: ArrowRightLeft },
      { id: "out", label: "Outbound Stream", flows: outbound.length, bytes: sumBytes(outbound), color: "#55C6A1", icon: ArrowRightLeft },
      { id: "enc", label: "Encrypted (TLS/SSH)", flows: encrypted.length, bytes: sumBytes(encrypted), color: "#5BC0EB", icon: Lock },
    ];
  }, [events]);

  return (
    <section
      aria-label="Packet Flow Intelligence"
      className="rounded-xl border border-[#223656] bg-[#0B172C]/95 p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Radio className="h-4.5 w-4.5 text-[#4E79FF]" aria-hidden="true" />
          <h2 className="text-[17px] font-semibold tracking-tight text-[#EDF2FA]">
            Packet Flow Intelligence
          </h2>
        </div>
        <span
          className={cn(
            "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wider",
            isLive
              ? "border-[#55C6A1]/45 bg-[#55C6A1]/12 text-[#55C6A1]"
              : "border-[#E8B45B]/45 bg-[#E8B45B]/12 text-[#E8B45B]",
          )}
        >
          {isLive ? "LIVE STREAM" : "NO LIVE SOURCE · SNAPSHOT LANES"}
        </span>
      </div>

      <div className="space-y-2.5">
        {lanes.map((lane) => {
          const Icon = lane.icon;
          const pathId = `pkt-lane-${lane.id}`;
          return (
            <div
              key={lane.id}
              className="rounded-lg border border-[#1A2D4A] bg-[#071122] px-4 py-3 grid grid-cols-1 md:grid-cols-12 items-center gap-3"
            >
              <div className="md:col-span-3 flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" style={{ color: lane.color }} aria-hidden="true" />
                <span className="text-[13px] font-medium text-[#EDF2FA] truncate">{lane.label}</span>
              </div>

              <div className="md:col-span-6 relative h-7 flex items-center">
                <svg viewBox="0 0 420 24" className="w-full h-6" aria-hidden="true">
                  <path
                    id={pathId}
                    d="M 4 12 L 416 12"
                    fill="none"
                    stroke={lane.color}
                    strokeOpacity={lane.flows > 0 ? 0.55 : 0.18}
                    strokeWidth="2"
                    strokeDasharray="6 6"
                  >
                    {isLive && lane.flows > 0 && (
                      <animate attributeName="stroke-dashoffset" from="24" to="0" dur="1.8s" repeatCount="indefinite" />
                    )}
                  </path>
                  {isLive && lane.flows > 0 && (
                    <>
                      <circle r="3.5" fill={lane.color}>
                        <animateMotion dur="2.8s" repeatCount="indefinite" path="M 4 12 L 416 12" />
                      </circle>
                      <circle r="2.5" fill="#EDF2FA">
                        <animateMotion dur="2.8s" begin="1.4s" repeatCount="indefinite" path="M 4 12 L 416 12" />
                      </circle>
                    </>
                  )}
                </svg>
              </div>

              <div className="md:col-span-3 flex items-center md:justify-end gap-4 font-mono text-[12px] tabular-nums">
                <span className="text-[#A3ADC0]">{lane.flows} flows</span>
                <span className="font-semibold text-[#EDF2FA]">{formatBytes(lane.bytes)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
