import { Link } from "react-router-dom";
import { ArrowRight, Activity } from "lucide-react";
import type { NetworkFlowEvent } from "@/types/network";
import { formatBytes } from "@/services/network";
import { EmptyState, SeverityBadge } from "@/components/foundation";
import { Button } from "@/components/ui/button";

interface NetworkEventInspectorProps {
  event: NetworkFlowEvent | null;
}

export function NetworkEventInspector({ event }: NetworkEventInspectorProps) {
  if (!event) {
    return (
      <aside aria-label="Network Event Inspector" className="rounded-lg border border-border bg-card p-4 flex items-center justify-center min-h-[260px]">
        <EmptyState
          icon={Activity}
          title="Select a network event"
          description="Choose any row in the event stream to inspect ports, bytes, direction, and provenance."
          compact
        />
      </aside>
    );
  }

  return (
    <aside aria-label="Network Event Inspector" className="rounded-lg border border-border bg-card p-4 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Event ID: {event.id}
          </p>
          <h3 className="text-sm font-semibold text-foreground mt-0.5 truncate">
            {event.protocol} : {event.destPort}
          </h3>
          <p className="font-mono text-[11px] text-muted-foreground telemetry-num">{event.timestamp}</p>
        </div>
        <SeverityBadge level={event.severity} />
      </div>

      <div className="rounded-md border border-border bg-surface-sunken p-3 space-y-2 font-mono text-xs">
        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">Source IP</span>
          <span className="text-cs-electric">
            {event.sourceIP}
            {event.sourcePort ? `:${event.sourcePort}` : ""}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">Dest IP</span>
          <span className="text-foreground">
            {event.destIP}:{event.destPort}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">Direction</span>
          <span className="uppercase text-foreground">{event.direction}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">Duration</span>
          <span className="text-foreground telemetry-num">{event.durationSec.toFixed(2)} s</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">Bytes In</span>
          <span className="text-cs-electric telemetry-num">{formatBytes(event.bytesIn)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">Bytes Out</span>
          <span className="text-cs-mint telemetry-num">{formatBytes(event.bytesOut)}</span>
        </div>
        {event.packetSize !== undefined && (
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Packet Size</span>
            <span className="text-foreground telemetry-num">{event.packetSize} B</span>
          </div>
        )}
      </div>

      <div className="space-y-1.5 text-xs border-t border-border pt-3">
        <div className="flex justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Data Source</span>
          <span className="font-mono text-[11px] text-cs-amber">{event.sourceLabel}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Detector</span>
          <span className="font-mono text-[11px] text-foreground">{event.detectorType ?? "None"}</span>
        </div>
        {event.classification && (
          <div className="rounded-md border border-cs-amber/35 bg-cs-amber/10 p-2.5 mt-2 text-cs-amber">
            <p className="font-mono text-[10px] uppercase tracking-wider mb-0.5">Indicator Classification</p>
            <p className="text-xs">{event.classification}</p>
          </div>
        )}
      </div>

      <div className="mt-auto grid grid-cols-1 gap-2 pt-2">
        <Button asChild size="sm" variant="default" className="w-full">
          <Link to="/trace/ip-investigation">
            Investigate IP in TRACE
            <ArrowRight className="h-3.5 w-3.5 ml-1.5" aria-hidden="true" />
          </Link>
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button asChild size="sm" variant="outline" className="border-border">
            <Link to="/detect/anomalies">Open DETECT</Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="border-border">
            <Link to="/watch/topology">View Topology</Link>
          </Button>
        </div>
      </div>
    </aside>
  );
}
