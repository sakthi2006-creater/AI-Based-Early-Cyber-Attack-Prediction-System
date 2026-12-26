import * as React from "react";
import { Link } from "react-router-dom";
import { ArrowDownLeft, ArrowUpRight, Check, Clock, Copy, Crosshair, Network, ShieldAlert, X } from "lucide-react";
import type { NetworkEdge, NetworkNode, SecurityEvent } from "@/types/overview";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SelectedEntityInspectorProps {
  node: NetworkNode | null;
  edge: NetworkEdge | null;
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  events: SecurityEvent[];
  onClose: () => void;
}

function HeroEntityIllustration({ type, status }: { type: NetworkNode["type"]; status: NetworkNode["status"] }) {
  const accent = status === "critical" ? "#F05C6C" : status === "suspicious" ? "#E8B45B" : "#4E79FF";
  return (
    <div className="rounded-xl bg-[#071326] border border-[#1B3152] py-4 flex items-center justify-center">
      <svg viewBox="0 0 140 88" className="w-[140px] h-[88px]" aria-hidden="true">
        <defs>
          <radialGradient id="insp-halo" cx="50%" cy="62%" r="45%">
            <stop offset="0%" stopColor={accent} stopOpacity="0.4" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="70" cy="64" rx="52" ry="18" fill="url(#insp-halo)" />
        <ellipse cx="70" cy="68" rx="44" ry="12" fill="none" stroke={accent} strokeOpacity="0.45" strokeWidth="1.2" />
        <ellipse cx="70" cy="68" rx="30" ry="8" fill="none" stroke="#7EC8FF" strokeOpacity="0.55" strokeWidth="1" />
        <g transform="translate(70, 42)">
          {type === "gateway" ? (
            <>
              <polygon points="0,-24 24,-12 0,0 -24,-12" fill="#E34B5D" stroke="#FF9AA6" strokeWidth="1.2" />
              <polygon points="-24,-12 0,0 0,22 -24,10" fill="#9E2538" stroke="#F05C6C" strokeWidth="1.2" />
              <polygon points="24,-12 0,0 0,22 24,10" fill="#731827" stroke="#F05C6C" strokeWidth="1.2" />
            </>
          ) : type === "database" ? (
            <>
              <path d="M -22 -12 v 24 c 0 6 10 10 22 10 s 22 -4 22 -10 v -24" fill="#103069" stroke="#66A8FF" strokeWidth="1.5" />
              <ellipse cx="0" cy="-12" rx="22" ry="8" fill="#1E54BA" stroke="#9DC4FF" strokeWidth="1.5" />
              <ellipse cx="0" cy="-1" rx="22" ry="7" fill="none" stroke="#66A8FF" strokeWidth="1.2" />
              <ellipse cx="0" cy="10" rx="22" ry="7" fill="none" stroke="#66A8FF" strokeWidth="1.2" />
            </>
          ) : (
            <>
              <polygon points="0,-24 26,-11 0,2 -26,-11" fill="#1E4EA8" stroke="#7EC8FF" strokeWidth="1.3" />
              <polygon points="-26,-11 0,2 0,22 -26,9" fill="#0F2C63" stroke={accent} strokeWidth="1.3" />
              <polygon points="26,-11 0,2 0,22 26,9" fill="#0A1E46" stroke={accent} strokeWidth="1.3" />
              <line x1="-18" y1="-2" x2="-6" y2="4" stroke="#9DC4FF" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="-18" y1="6" x2="-6" y2="12" stroke="#9DC4FF" strokeWidth="1.8" strokeLinecap="round" />
            </>
          )}
        </g>
      </svg>
    </div>
  );
}

/**
 * Right-side Selected Entity Inspector matching the Network Topology reference.
 * Preserves `aside[aria-label="Selected Host Details"]`.
 */
export function SelectedEntityInspector({
  node,
  edge,
  nodes,
  edges,
  events,
  onClose,
}: SelectedEntityInspectorProps) {
  const [copied, setCopied] = React.useState(false);

  const handleCopyIp = async (ip: string) => {
    try {
      await navigator.clipboard.writeText(ip);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  if (edge && !node) {
    const src = nodes.find((n) => n.id === edge.sourceId);
    const dst = nodes.find((n) => n.id === edge.targetId);
    return (
      <aside
        aria-label="Selected Host Details"
        className="rounded-xl border border-[#223656] bg-[#0B172C]/95 p-5 flex flex-col gap-4 h-full"
      >
        <div className="flex items-center justify-between border-b border-[#1A2D4A] pb-3">
          <span className="text-[16px] font-semibold text-[#EDF2FA] flex items-center gap-2">
            <Network className="h-4.5 w-4.5 text-[#4E79FF]" aria-hidden="true" />
            Selected Connection
          </span>
          <button type="button" onClick={onClose} aria-label="Close inspector" className="text-[#8FA0BC] hover:text-[#EDF2FA]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-2.5 text-[13px]">
          <div className="flex justify-between"><span className="text-[#8FA0BC]">Source</span><span className="font-mono text-[#7695FF]">{src?.label ?? edge.sourceId}</span></div>
          <div className="flex justify-between"><span className="text-[#8FA0BC]">Destination</span><span className="font-mono text-[#EDF2FA]">{dst?.label ?? edge.targetId}</span></div>
          <div className="flex justify-between"><span className="text-[#8FA0BC]">Protocol</span><span className="font-mono text-[#EDF2FA]">{edge.protocol}:{edge.port}</span></div>
          <div className="flex justify-between"><span className="text-[#8FA0BC]">Volume</span><span className="font-mono text-[#EDF2FA]">{edge.volumeMB} MB</span></div>
          <div className="flex justify-between"><span className="text-[#8FA0BC]">State</span><span className="capitalize font-medium text-[#EDF2FA]">{edge.status}</span></div>
        </div>
        {edge.flaggedReason && (
          <p className="rounded-lg border border-[#E8B45B]/35 bg-[#E8B45B]/10 p-3 text-[12px] text-[#E8B45B]">
            {edge.flaggedReason}
          </p>
        )}
        {src && (
          <Button asChild className="mt-auto bg-[#1D4ED8] hover:bg-[#2563EB] text-[#EDF2FA]">
            <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(src.ip)}`}>
              <Crosshair className="h-4 w-4 mr-2" aria-hidden="true" />
              Open IP Investigation →
            </Link>
          </Button>
        )}
      </aside>
    );
  }

  if (!node) {
    return (
      <aside
        aria-label="Selected Host Details"
        className="rounded-xl border border-[#223656] bg-[#0B172C]/95 p-6 flex flex-col items-center justify-center text-center h-full min-h-[340px]"
      >
        <div className="h-12 w-12 rounded-xl bg-[#112445] flex items-center justify-center text-[#7695FF] mb-3">
          <Network className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-[16px] font-semibold text-[#EDF2FA]">Select an entity</h2>
        <p className="text-[13px] text-[#A3ADC0] mt-1 max-w-[220px]">
          Click any node or connection on the topology canvas to inspect observed metadata and linked alerts.
        </p>
      </aside>
    );
  }

  const linkedEvents = events.filter((e) => node.associatedEventIds.includes(e.id));
  const inboundLinks = edges.filter((e) => e.targetId === node.id).length;
  const outboundLinks = edges.filter((e) => e.sourceId === node.id).length;
  const lastSeen = linkedEvents[0]?.timestamp ?? "Unavailable";

  return (
    <aside
      aria-label="Selected Host Details"
      className="rounded-xl border border-[#223656] bg-[#0B172C]/95 p-5 flex flex-col gap-4 h-full"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[16px] font-semibold text-[#EDF2FA] flex items-center gap-2">
          <Network className="h-4.5 w-4.5 text-[#4E79FF]" aria-hidden="true" />
          Selected Entity
        </span>
        <button type="button" onClick={onClose} aria-label="Close inspector" className="text-[#8FA0BC] hover:text-[#EDF2FA]">
          <X className="h-4 w-4" />
        </button>
      </div>

      <HeroEntityIllustration type={node.type} status={node.status} />

      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[20px] font-bold tracking-tight text-[#EDF2FA] truncate">{node.label}</h2>
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold shrink-0",
            node.status === "critical"
              ? "bg-[#F05C6C]/20 text-[#FF8C98]"
              : node.status === "suspicious"
                ? "bg-[#E8B45B]/20 text-[#F2C97D]"
                : "bg-[#55C6A1]/18 text-[#55C6A1]",
          )}
        >
          {node.status === "critical" ? "High Risk" : node.status === "suspicious" ? "Suspicious" : "Healthy"}
        </span>
      </div>

      <div className="divide-y divide-[#172842] text-[13px]">
        <div className="py-2 flex items-center justify-between gap-2">
          <span className="text-[#8FA0BC]">IP Address</span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[#EDF2FA]">
            {node.ip}
            <button
              type="button"
              onClick={() => handleCopyIp(node.ip)}
              aria-label="Copy IP address"
              className="text-[#8FA0BC] hover:text-[#EDF2FA]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#55C6A1]" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </span>
        </div>
        <div className="py-2 flex items-center justify-between gap-2">
          <span className="text-[#8FA0BC]">Zone</span>
          <span className="text-[#EDF2FA] font-medium">{node.zone}</span>
        </div>
        <div className="py-2 flex items-center justify-between gap-2">
          <span className="text-[#8FA0BC]">Type</span>
          <span className="text-[#EDF2FA] capitalize">{node.type}</span>
        </div>
        <div className="py-2 flex items-center justify-between gap-2">
          <span className="text-[#8FA0BC]">Status</span>
          <span className="inline-flex items-center gap-1.5 text-[#55C6A1] font-medium">
            <span className="h-2 w-2 rounded-full bg-[#55C6A1]" />
            Observed
          </span>
        </div>
      </div>

      {/* Observed Connections Box */}
      <div className="rounded-lg border border-[#1A2D4A] bg-[#081326] p-3">
        <div className="text-[11px] font-medium text-[#8FA0BC] mb-2">Observed Connections</div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="text-[11px] text-[#8FA0BC] flex items-center gap-1">
              <ArrowDownLeft className="h-3 w-3 text-[#55C6A1]" aria-hidden="true" />
              Inbound
            </div>
            <div className="text-[18px] font-bold text-[#EDF2FA] telemetry-num mt-0.5">
              {inboundLinks} <span className="text-[11px] font-normal text-[#8FA0BC]">({node.bytesInMB} MB)</span>
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#8FA0BC] flex items-center gap-1">
              <ArrowUpRight className="h-3 w-3 text-[#7695FF]" aria-hidden="true" />
              Outbound
            </div>
            <div className="text-[18px] font-bold text-[#EDF2FA] telemetry-num mt-0.5">
              {outboundLinks} <span className="text-[11px] font-normal text-[#8FA0BC]">({node.bytesOutMB} MB)</span>
            </div>
          </div>
        </div>
        <div className="mt-2 pt-2 border-t border-[#162742] flex items-center gap-1.5 text-[11px] text-[#A3ADC0]">
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span className="truncate">Last Observed: {lastSeen}</span>
        </div>
      </div>

      {/* Associated Alerts */}
      <div className="space-y-2">
        <div className="text-[12px] font-semibold text-[#EDF2FA] flex items-center gap-1.5">
          <ShieldAlert className="h-3.5 w-3.5 text-[#E8B45B]" aria-hidden="true" />
          Associated Alerts ({linkedEvents.length})
        </div>
        {linkedEvents.length === 0 ? (
          <p className="text-[12px] text-[#8FA0BC]">No linked alerts in the current snapshot.</p>
        ) : (
          <div className="space-y-1.5">
            {linkedEvents.slice(0, 3).map((evt) => (
              <div
                key={evt.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-[#0F1E36] px-3 py-2 text-[12px]"
              >
                <span className="truncate text-[#EDF2FA]">{evt.title}</span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[10px] font-semibold capitalize shrink-0",
                    evt.severity === "critical" || evt.severity === "high"
                      ? "bg-[#F05C6C]/20 text-[#FF8C98]"
                      : "bg-[#E8B45B]/20 text-[#F2C97D]",
                  )}
                >
                  {evt.severity}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <Button
        asChild
        className="mt-auto w-full h-10 bg-gradient-to-r from-[#1A4FD6] to-[#2563EB] hover:from-[#2159E6] hover:to-[#3B82F6] text-[#EDF2FA] font-semibold"
      >
        <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(node.ip)}`}>
          <Crosshair className="h-4 w-4 mr-2" aria-hidden="true" />
          Open IP Investigation →
        </Link>
      </Button>
    </aside>
  );
}
