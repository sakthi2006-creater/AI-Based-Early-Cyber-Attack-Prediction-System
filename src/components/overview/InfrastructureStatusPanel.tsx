import { Link } from "react-router-dom";
import { ArrowRight, Database, Globe, Monitor, Radio, Router, Server } from "lucide-react";
import type { NetworkNode, NodeType, SuspiciousEntity } from "@/types/overview";
import { Badge } from "@/components/ui/badge";
import { SeverityBadge } from "@/components/foundation";
import { cn } from "@/lib/utils";

interface InfrastructureStatusPanelProps {
  nodes: NetworkNode[];
  suspiciousEntities: SuspiciousEntity[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
}

const GROUPS: Array<{ type: NodeType; label: string; Icon: typeof Server }> = [
  { type: "gateway", label: "Gateways", Icon: Router },
  { type: "server", label: "Servers", Icon: Server },
  { type: "workstation", label: "Workstations", Icon: Monitor },
  { type: "database", label: "Databases", Icon: Database },
  { type: "sensor", label: "Sensors", Icon: Radio },
  { type: "external", label: "External", Icon: Globe },
];

export function InfrastructureStatusPanel({
  nodes,
  suspiciousEntities,
  selectedNodeId,
  onSelectNode,
}: InfrastructureStatusPanelProps) {
  return (
    <section aria-label="Infrastructure Status and Attack Surface" className="rounded-lg border border-border bg-card flex flex-col h-full">
      <div className="border-b border-border px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Infrastructure & Attack Surface
            </h2>
            <Badge variant="warning" className="font-mono text-[10px]">
              DEMO INFRASTRUCTURE
            </Badge>
          </div>
          <p className="font-mono text-[10px] text-muted-foreground mt-0.5">
            Derived strictly from the {nodes.length} fixture nodes — no live sensors connected
          </p>
        </div>
        <Link to="/watch/topology" className="inline-flex items-center gap-1 font-mono text-[11px] text-cs-electric hover:underline shrink-0">
          Topology <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>

      {/* Infrastructure Group Grid */}
      <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 border-b border-border">
        {GROUPS.map(({ type, label, Icon }) => {
          const members = nodes.filter((n) => n.type === type);
          const flagged = members.filter((n) => n.status !== "normal").length;
          return (
            <div key={type} className="rounded-md border border-border bg-surface-sunken px-3 py-2.5">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="font-mono text-[10px] uppercase">{label}</span>
                <Icon className="h-3.5 w-3.5 text-cs-electric" aria-hidden="true" />
              </div>
              <div className="flex items-baseline justify-between mt-1 font-mono">
                <span className="text-lg font-semibold text-foreground telemetry-num">{members.length}</span>
                <span className={cn("text-[10px]", flagged > 0 ? "text-cs-red" : "text-cs-mint")}>
                  {flagged > 0 ? `${flagged} flagged` : "nominal"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Flagged / Monitored Entities */}
      <div className="divide-y divide-border/60 flex-1">
        {suspiciousEntities.map((entity) => {
          const active = selectedNodeId === entity.nodeId;
          return (
            <div
              key={entity.nodeId}
              className={cn(
                "px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-surface-elevated/60 transition-colors",
                active && "bg-cs-blue/10 border-l-2 border-l-cs-blue",
              )}
            >
              <button type="button" onClick={() => onSelectNode(entity.nodeId)} className="text-left min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-foreground">{entity.label}</span>
                  <SeverityBadge level={entity.status === "critical" ? "critical" : "suspicious"} showIcon={false} className="px-2 py-0 text-[10px]" />
                </div>
                <p className="font-mono text-[10px] text-cs-electric mt-0.5 truncate">
                  {entity.ip} • {entity.topIndicator}
                </p>
              </button>
              <Link to={entity.route} className="font-mono text-[10px] text-muted-foreground hover:text-cs-electric shrink-0">
                TRACE →
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}
