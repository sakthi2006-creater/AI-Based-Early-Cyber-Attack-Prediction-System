import { Link } from "react-router-dom";
import { ArrowRight, Link2, Server } from "lucide-react";
import type { NetworkEdge, NetworkNode, SecurityEvent } from "@/types/overview";
import { EmptyState, SeverityBadge } from "@/components/foundation";
import { Button } from "@/components/ui/button";

interface NetworkEntityDetailsProps {
  node: NetworkNode | null;
  edge: NetworkEdge | null;
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  events: SecurityEvent[];
  onSelectNode: (nodeId: string) => void;
}

const STATUS_TO_SEVERITY = {
  normal: "normal",
  suspicious: "suspicious",
  critical: "critical",
} as const;

export function NetworkEntityDetails({
  node,
  edge,
  nodes,
  edges,
  events,
  onSelectNode,
}: NetworkEntityDetailsProps) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  if (edge) {
    const src = nodeMap.get(edge.sourceId);
    const dst = nodeMap.get(edge.targetId);
    return (
      <aside aria-label="Selected Connection Details" className="rounded-lg border border-border bg-card p-4 flex flex-col gap-4 h-full">
        <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Link2 className="h-3.5 w-3.5 text-cs-electric" aria-hidden="true" />
              Connection Link
            </p>
            <h3 className="text-sm font-semibold text-foreground mt-1">
              {edge.protocol} : {edge.port}
            </h3>
          </div>
          <SeverityBadge level={STATUS_TO_SEVERITY[edge.status]} />
        </div>

        <div className="space-y-3 text-xs">
          <div className="rounded-md border border-border bg-surface-sunken p-3 space-y-2 font-mono">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Source</span>
              <button
                type="button"
                onClick={() => src && onSelectNode(src.id)}
                className="text-cs-electric hover:underline"
              >
                {src?.label ?? edge.sourceId}
              </button>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Target</span>
              <button
                type="button"
                onClick={() => dst && onSelectNode(dst.id)}
                className="text-cs-electric hover:underline"
              >
                {dst?.label ?? edge.targetId}
              </button>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Volume</span>
              <span className="text-foreground telemetry-num">{edge.volumeMB.toFixed(1)} MB</span>
            </div>
          </div>

          {edge.flaggedReason ? (
            <div className="rounded-md border border-cs-amber/35 bg-cs-amber/10 p-3 text-xs text-cs-amber">
              <p className="font-mono text-[10px] uppercase tracking-wider mb-1">Demo Indicator</p>
              <p>{edge.flaggedReason}</p>
            </div>
          ) : (
            <p className="text-muted-foreground">No anomalous indicators flagged on this connection in demo fixture.</p>
          )}
        </div>

        <div className="mt-auto pt-2">
          <Button asChild variant="outline" size="sm" className="w-full border-border">
            <Link to="/trace/explorer">
              Inspect in Traffic Explorer
              <ArrowRight className="h-3.5 w-3.5 ml-1.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </aside>
    );
  }

  if (!node) {
    return (
      <aside aria-label="Entity Details" className="rounded-lg border border-border bg-card p-4 h-full flex items-center justify-center">
        <EmptyState
          icon={Server}
          title="Select a host or link"
          description="Click any node or connection edge on the Network Intelligence Map to inspect protocols, anomaly score, and related demo events."
          compact
        />
      </aside>
    );
  }

  const relatedEdges = edges.filter((e) => e.sourceId === node.id || e.targetId === node.id);
  const relatedEvents = events.filter((evt) => node.associatedEventIds.includes(evt.id));

  return (
    <aside aria-label="Selected Host Details" className="rounded-lg border border-border bg-card p-4 flex flex-col gap-4 h-full">
      <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            {node.zone} • {node.type}
          </p>
          <h3 className="text-sm font-semibold text-foreground truncate mt-0.5">{node.label}</h3>
          <p className="font-mono text-xs text-cs-electric">{node.ip}</p>
        </div>
        <SeverityBadge level={STATUS_TO_SEVERITY[node.status]} />
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-3 gap-2 text-center font-mono">
        <div className="rounded-md border border-border bg-surface-sunken p-2">
          <p className="text-sm font-semibold text-foreground telemetry-num">{node.anomalyScore.toFixed(2)}</p>
          <p className="text-[9px] text-muted-foreground uppercase">Demo Score</p>
        </div>
        <div className="rounded-md border border-border bg-surface-sunken p-2">
          <p className="text-sm font-semibold text-foreground telemetry-num">{node.connectionCount}</p>
          <p className="text-[9px] text-muted-foreground uppercase">Links</p>
        </div>
        <div className="rounded-md border border-border bg-surface-sunken p-2">
          <p className="text-sm font-semibold text-foreground telemetry-num">{node.bytesOutMB.toFixed(0)}M</p>
          <p className="text-[9px] text-muted-foreground uppercase">Outbound</p>
        </div>
      </div>

      {/* Protocols */}
      <div>
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">Protocols</p>
        <div className="flex flex-wrap gap-1.5">
          {node.protocols.map((p) => (
            <span key={p} className="rounded border border-border bg-surface-sunken px-2 py-0.5 font-mono text-[10px] text-foreground">
              {p}
            </span>
          ))}
        </div>
      </div>

      {/* Connected Entities */}
      <div>
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">
          Connected Entities ({relatedEdges.length})
        </p>
        <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
          {relatedEdges.map((e) => {
            const peerId = e.sourceId === node.id ? e.targetId : e.sourceId;
            const peer = nodeMap.get(peerId);
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => onSelectNode(peerId)}
                className="w-full flex items-center justify-between rounded border border-border/70 bg-surface-sunken/70 px-2.5 py-1.5 text-left font-mono text-[11px] hover:bg-surface-elevated transition-colors"
              >
                <span className="text-foreground truncate">{peer?.label ?? peerId}</span>
                <span className="text-muted-foreground shrink-0 ml-2">
                  {e.protocol}:{e.port}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Associated Events */}
      <div>
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">
          Associated Events ({relatedEvents.length})
        </p>
        {relatedEvents.length === 0 ? (
          <p className="text-xs text-muted-foreground">No demo security events associated with this host.</p>
        ) : (
          <div className="space-y-1.5">
            {relatedEvents.map((evt) => (
              <Link
                key={evt.id}
                to={evt.route}
                className="block rounded border border-border bg-surface-sunken px-2.5 py-1.5 hover:border-cs-blue/50 transition-colors"
              >
                <p className="text-xs text-foreground truncate">{evt.title}</p>
                <p className="font-mono text-[10px] text-muted-foreground">{evt.timestamp} • {evt.status}</p>
              </Link>
            ))}
          </div>
        )}
      </div>

      <p className="text-[11px] text-muted-foreground border-t border-border pt-2.5">{node.notes}</p>

      <div className="mt-auto">
        <Button asChild variant="default" size="sm" className="w-full">
          <Link to={`/trace/ip-investigation?ip=${encodeURIComponent(node.ip)}`}>
            Open IP Investigation
            <ArrowRight className="h-3.5 w-3.5 ml-1.5" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </aside>
  );
}
