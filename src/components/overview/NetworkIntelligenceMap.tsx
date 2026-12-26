import * as React from "react";
import { Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import type { NetworkEdge, NetworkNode, NodeStatus } from "@/types/overview";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/foundation";
import { cn } from "@/lib/utils";

interface NetworkIntelligenceMapProps {
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onSelectEdge: (edgeId: string) => void;
  expanded?: boolean;
  onToggleExpand?: () => void;
  heightClassName?: string;
}

const NODE_COLORS: Record<NodeStatus, { stroke: string; fill: string; text: string }> = {
  normal: { stroke: "#55C6A1", fill: "#141F33", text: "#EDF2FA" },
  suspicious: { stroke: "#E8B45B", fill: "#282218", text: "#E8B45B" },
  critical: { stroke: "#F05C6C", fill: "#311622", text: "#F05C6C" },
};

const EDGE_COLORS: Record<NodeStatus, string> = {
  normal: "#4E79FF",
  suspicious: "#E8B45B",
  critical: "#F05C6C",
};

const STATUS_FILTERS: Array<{ key: "all" | NodeStatus; label: string }> = [
  { key: "all", label: "All" },
  { key: "critical", label: "Critical" },
  { key: "suspicious", label: "Suspicious" },
  { key: "normal", label: "Normal" },
];

export function NetworkIntelligenceMap({
  nodes,
  edges,
  selectedNodeId,
  selectedEdgeId,
  onSelectNode,
  onSelectEdge,
  expanded = false,
  onToggleExpand,
  heightClassName = "h-[360px] sm:h-[420px] lg:h-[470px]",
}: NetworkIntelligenceMapProps) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | NodeStatus>("all");
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const dragRef = React.useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const nodeMap = React.useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  // Connected neighbor IDs for selected-node path highlighting
  const neighborIds = React.useMemo(() => {
    const set = new Set<string>();
    if (!selectedNodeId) return set;
    set.add(selectedNodeId);
    for (const e of edges) {
      if (e.sourceId === selectedNodeId) set.add(e.targetId);
      if (e.targetId === selectedNodeId) set.add(e.sourceId);
    }
    return set;
  }, [edges, selectedNodeId]);

  const matchedNodeIds = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return new Set(
      nodes
        .filter((n) => {
          const matchesStatus = statusFilter === "all" || n.status === statusFilter;
          const matchesQuery =
            !q ||
            n.label.toLowerCase().includes(q) ||
            n.ip.includes(q) ||
            n.zone.toLowerCase().includes(q) ||
            n.type.toLowerCase().includes(q);
          return matchesStatus && matchesQuery;
        })
        .map((n) => n.id),
    );
  }, [nodes, search, statusFilter]);

  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest("[data-map-interactive='true']")) return;
    dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const renderNodeShape = (node: NetworkNode, color: string, fill: string, isSelected: boolean) => {
    const strokeWidth = isSelected ? 2.6 : 1.75;
    if (node.type === "gateway") {
      return (
        <polygon
          points="0,-21 19,-10.5 19,10.5 0,21 -19,10.5 -19,-10.5"
          fill={fill}
          stroke={color}
          strokeWidth={strokeWidth}
        />
      );
    }
    if (node.type === "database") {
      return <rect x={-19} y={-15} width={38} height={30} rx={8} fill={fill} stroke={color} strokeWidth={strokeWidth} />;
    }
    if (node.type === "external") {
      return <polygon points="0,-20 20,0 0,20 -20,0" fill={fill} stroke={color} strokeWidth={strokeWidth} />;
    }
    if (node.type === "sensor") {
      return (
        <rect
          x={-16}
          y={-16}
          width={32}
          height={32}
          rx={4}
          fill={fill}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray="4 2"
        />
      );
    }
    return <circle r={18} fill={fill} stroke={color} strokeWidth={strokeWidth} />;
  };

  return (
    <section aria-label="Network Intelligence Map" className="rounded-lg border border-border bg-card flex flex-col h-full">
      {/* Toolbar */}
      <div className="border-b border-border/60 px-5 py-3 flex flex-wrap items-center justify-between gap-3 bg-card/85">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-cs-blue shrink-0" aria-hidden="true" />
            <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
              Network Intelligence Field
            </h2>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Directional demo topology · Click any host or link to inspect paths and neighbors
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Filter host / IP..."
            className="h-8 w-40 text-xs"
          />
          <div className="flex items-center rounded-md border border-border bg-surface-sunken p-0.5">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                className={cn(
                  "rounded px-2 py-1 font-mono text-[10px] transition-colors",
                  statusFilter === f.key
                    ? "bg-cs-blue/20 text-cs-electric font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 border-border bg-surface-sunken hover:bg-surface-elevated"
              onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in network map"
            >
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 border-border bg-surface-sunken hover:bg-surface-elevated"
              onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out network map"
            >
              <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 border-border bg-surface-sunken hover:bg-surface-elevated"
              onClick={handleReset}
              aria-label="Reset network map view"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            {onToggleExpand && (
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 border-border bg-surface-sunken hover:bg-surface-elevated"
                onClick={onToggleExpand}
                aria-label={expanded ? "Exit expanded topology view" : "Expand topology view"}
              >
                {expanded ? (
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <div className="relative flex-1 bg-[#0B1220] overflow-hidden">
        <svg
          viewBox="0 0 760 410"
          className={cn("w-full cursor-grab active:cursor-grabbing select-none", heightClassName)}
          role="img"
          aria-label="Interactive network topology graph"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <defs>
            <pattern id="map-grid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#18243A" strokeWidth="1" />
            </pattern>
            <marker id="arrow-blue" viewBox="0 0 8 8" refX="21" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#4E79FF" />
            </marker>
            <marker id="arrow-amber" viewBox="0 0 8 8" refX="21" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#E8B45B" />
            </marker>
            <marker id="arrow-red" viewBox="0 0 8 8" refX="21" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#F05C6C" />
            </marker>
          </defs>

          <rect width="760" height="410" fill="url(#map-grid)" />

          {/* Architectural network zone lanes */}
          <g pointerEvents="none">
            <rect x="16" y="16" width="152" height="378" rx="6" fill="#141F33" fillOpacity="0.32" stroke="#293851" strokeOpacity="0.45" />
            <rect x="180" y="16" width="130" height="378" rx="6" fill="#141F33" fillOpacity="0.22" stroke="#293851" strokeOpacity="0.45" />
            <rect x="322" y="16" width="286" height="378" rx="6" fill="#141F33" fillOpacity="0.32" stroke="#293851" strokeOpacity="0.45" />
            <rect x="620" y="16" width="124" height="378" rx="6" fill="#141F33" fillOpacity="0.22" stroke="#293851" strokeOpacity="0.45" />

            <g className="font-mono text-[9px] fill-[#7D8BA6] uppercase tracking-widest">
              <text x="28" y="34">01 • External</text>
              <text x="192" y="34">02 • Perimeter</text>
              <text x="334" y="34">03 • DMZ / Core</text>
              <text x="632" y="34">04 • Restricted</text>
            </g>
          </g>

          <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
            {/* Directional Connection Edges */}
            {edges.map((edge) => {
              const src = nodeMap.get(edge.sourceId);
              const dst = nodeMap.get(edge.targetId);
              if (!src || !dst) return null;
              const isSelected = selectedEdgeId === edge.id;
              const isRelatedToSelectedNode =
                selectedNodeId !== null && (edge.sourceId === selectedNodeId || edge.targetId === selectedNodeId);
              const isDimmed =
                (!matchedNodeIds.has(edge.sourceId) && !matchedNodeIds.has(edge.targetId)) ||
                (selectedNodeId !== null && !isRelatedToSelectedNode && !isSelected);
              const stroke = isSelected ? "#7695FF" : EDGE_COLORS[edge.status];
              const marker =
                edge.status === "critical"
                  ? "url(#arrow-red)"
                  : edge.status === "suspicious"
                    ? "url(#arrow-amber)"
                    : "url(#arrow-blue)";
              const midX = (src.x + dst.x) / 2;
              const midY = (src.y + dst.y) / 2;

              return (
                <g
                  key={edge.id}
                  data-map-interactive="true"
                  className="cursor-pointer"
                  opacity={isDimmed ? 0.18 : isRelatedToSelectedNode || isSelected || edge.status !== "normal" ? 0.95 : 0.65}
                  onClick={() => onSelectEdge(edge.id)}
                >
                  <line x1={src.x} y1={src.y} x2={dst.x} y2={dst.y} stroke="transparent" strokeWidth={14} />
                  <line
                    x1={src.x}
                    y1={src.y}
                    x2={dst.x}
                    y2={dst.y}
                    stroke={stroke}
                    strokeWidth={isSelected ? 3 : isRelatedToSelectedNode ? 2.25 : edge.status === "normal" ? 1.4 : 2}
                    strokeDasharray={edge.status === "normal" ? undefined : "5 3"}
                    markerEnd={marker}
                  />
                  {(isSelected || isRelatedToSelectedNode) && (
                    <g pointerEvents="none">
                      <rect
                        x={midX - 24}
                        y={midY - 14}
                        width={48}
                        height={13}
                        rx={3}
                        fill="#0B1220"
                        fillOpacity="0.88"
                        stroke="#293851"
                      />
                      <text
                        x={midX}
                        y={midY - 4.5}
                        textAnchor="middle"
                        className="font-mono text-[8.5px] fill-[#EDF2FA]"
                      >
                        {edge.protocol}:{edge.port}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Nodes */}
            {nodes.map((node) => {
              const palette = NODE_COLORS[node.status];
              const isSelected = selectedNodeId === node.id;
              const isNeighbor = selectedNodeId === null || neighborIds.has(node.id);
              const isDimmed = !matchedNodeIds.has(node.id) || (selectedNodeId !== null && !isNeighbor);
              const shortTag =
                node.type === "gateway"
                  ? "GW"
                  : node.type === "database"
                    ? "DB"
                    : node.type === "sensor"
                      ? "SN"
                      : node.type === "external"
                        ? "EXT"
                        : node.type === "server"
                          ? "SRV"
                          : "WS";

              return (
                <g
                  key={node.id}
                  data-map-interactive="true"
                  transform={`translate(${node.x} ${node.y})`}
                  opacity={isDimmed ? 0.28 : 1}
                  className="cursor-pointer focus:outline-none"
                  role="button"
                  tabIndex={0}
                  aria-label={`${node.label} (${node.ip}), status ${node.status}`}
                  onClick={() => onSelectNode(node.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectNode(node.id);
                    }
                  }}
                >
                  {isSelected && (
                    <circle r={27} fill="none" stroke="#4E79FF" strokeWidth={1.75} strokeDasharray="3 3" />
                  )}
                  {renderNodeShape(node, isSelected ? "#7695FF" : palette.stroke, palette.fill, isSelected)}
                  <text
                    y={3.5}
                    textAnchor="middle"
                    className="font-mono text-[9px] font-semibold"
                    fill={palette.text}
                    pointerEvents="none"
                  >
                    {shortTag}
                  </text>
                  <text
                    y={33}
                    textAnchor="middle"
                    className="font-mono text-[9.5px] fill-[#EDF2FA]"
                    pointerEvents="none"
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Legend Footer */}
        <div className="border-t border-border bg-card/95 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-muted-foreground">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-cs-mint" /> Normal
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-cs-amber" /> Suspicious
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-cs-red" /> Critical Path
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-3 bg-cs-blue inline-block" /> Selected / Blue Link
            </span>
          </div>
          <span>Zoom: {Math.round(zoom * 100)}% • Drag background to pan</span>
        </div>
      </div>
    </section>
  );
}
