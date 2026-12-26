import * as React from "react";
import { Link } from "react-router-dom";
import { Crosshair, Filter, Maximize2, Minimize2, Minus, Network, Plus, X } from "lucide-react";
import type { NetworkEdge, NetworkNode, NodeStatus, SecurityEvent } from "@/types/overview";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ReferenceNetworkMapProps {
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  events: SecurityEvent[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  expanded?: boolean;
  onToggleExpand?: () => void;
}

const STATUS_FILTERS: Array<{ key: "all" | NodeStatus; label: string }> = [
  { key: "all", label: "All" },
  { key: "critical", label: "Critical" },
  { key: "suspicious", label: "Suspicious" },
  { key: "normal", label: "Healthy" },
];

/**
 * Curved directional bezier path between two SVG nodes.
 */
function curvePath(x1: number, y1: number, x2: number, y2: number, bend = 0.14): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const cx = mx - dy * bend;
  const cy = my + dx * bend;
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}

/**
 * Clean inline SVG vector icons representing real network asset roles.
 */
function NodeIcon({ type, status }: { type: NetworkNode["type"]; status: NodeStatus }) {
  const stroke =
    status === "critical" ? "#F05C6C" : status === "suspicious" ? "#E8B45B" : "#7695FF";
  const accent =
    status === "critical" ? "#F05C6C" : status === "suspicious" ? "#E8B45B" : "#55C6A1";

  if (type === "external") {
    return (
      <g>
        <circle r={24} fill="#0D2247" stroke="#4E79FF" strokeWidth={2} />
        <circle r={13} fill="none" stroke="#7695FF" strokeWidth={1.6} />
        <ellipse rx={6} ry={13} fill="none" stroke="#7695FF" strokeWidth={1.4} />
        <line x1={-13} y1={0} x2={13} y2={0} stroke="#7695FF" strokeWidth={1.4} />
        <line x1={-11} y1={-6.5} x2={11} y2={-6.5} stroke="#7695FF" strokeWidth={1.1} />
        <line x1={-11} y1={6.5} x2={11} y2={6.5} stroke="#7695FF" strokeWidth={1.1} />
      </g>
    );
  }
  if (type === "gateway") {
    return (
      <g>
        <rect x={-23} y={-19} width={46} height={38} rx={7} fill="#221822" stroke="#F05C6C" strokeWidth={2} />
        <rect x={-13} y={-10} width={26} height={20} rx={2} fill="none" stroke="#F05C6C" strokeWidth={1.5} />
        <line x1={-13} y1={-3} x2={13} y2={-3} stroke="#F05C6C" strokeWidth={1.3} />
        <line x1={-13} y1={4} x2={13} y2={4} stroke="#F05C6C" strokeWidth={1.3} />
        <line x1={0} y1={-10} x2={0} y2={-3} stroke="#F05C6C" strokeWidth={1.3} />
        <line x1={-6} y1={-3} x2={-6} y2={4} stroke="#F05C6C" strokeWidth={1.3} />
        <line x1={6} y1={-3} x2={6} y2={4} stroke="#F05C6C" strokeWidth={1.3} />
        <line x1={0} y1={4} x2={0} y2={10} stroke="#F05C6C" strokeWidth={1.3} />
      </g>
    );
  }
  if (type === "database") {
    return (
      <g>
        <circle r={32} fill="#0F2C63" fillOpacity={0.55} stroke="#4E79FF" strokeWidth={2.4} />
        <circle r={38} fill="none" stroke="#4E79FF" strokeWidth={1} strokeOpacity={0.35} />
        <ellipse cx={0} cy={-9} rx={12} ry={4.5} fill="#143D8C" stroke="#EDF2FA" strokeWidth={1.5} />
        <path d="M -12 -9 v 9 c 0 2.5 5.4 4.5 12 4.5 s 12 -2 12 -4.5 v -9" fill="#143D8C" stroke="#EDF2FA" strokeWidth={1.5} />
        <path d="M -12 0 v 9 c 0 2.5 5.4 4.5 12 4.5 s 12 -2 12 -4.5 v -9" fill="#143D8C" stroke="#EDF2FA" strokeWidth={1.5} />
      </g>
    );
  }
  return (
    <g>
      <rect
        x={-18}
        y={-15}
        width={36}
        height={30}
        rx={6}
        fill={status === "critical" ? "#261420" : "#101E34"}
        stroke={stroke}
        strokeWidth={1.8}
      />
      <line x1={-10} y1={-5} x2={10} y2={-5} stroke={stroke} strokeWidth={1.8} strokeLinecap="round" />
      <line x1={-10} y1={1} x2={10} y2={1} stroke={stroke} strokeWidth={1.8} strokeLinecap="round" />
      <line x1={-10} y1={7} x2={4} y2={7} stroke={stroke} strokeWidth={1.8} strokeLinecap="round" />
      <circle cx={15} cy={-12} r={4} fill={accent} stroke="#0B1220" strokeWidth={1.2} />
    </g>
  );
}

/**
 * Reference-matched interactive Network Intelligence Map.
 * Uses real overview snapshot nodes, edges, and events — zero static mock images.
 */
export function ReferenceNetworkMap({
  nodes,
  edges,
  events,
  selectedNodeId,
  onSelectNode,
  expanded = false,
  onToggleExpand,
}: ReferenceNetworkMapProps) {
  const [statusFilter, setStatusFilter] = React.useState<"all" | NodeStatus>("all");
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const dragRef = React.useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const nodeMap = React.useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const matchedIds = React.useMemo(() => {
    return new Set(
      nodes
        .filter((n) => statusFilter === "all" || n.status === statusFilter)
        .map((n) => n.id),
    );
  }, [nodes, statusFilter]);

  const selectedNode = React.useMemo(
    () => (selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null),
    [selectedNodeId, nodeMap],
  );

  const selectedNodeEvents = React.useMemo(
    () => (selectedNode ? events.filter((e) => selectedNode.associatedEventIds.includes(e.id)) : []),
    [selectedNode, events],
  );

  // Unique non-overlapping slot placement inside the 4 reference zone columns
  const placedNodes = React.useMemo(() => {
    const fixedById: Record<string, { x: number; y: number }> = {
      "ext-edge": { x: 108, y: 128 },
      "ext-dns": { x: 108, y: 244 },
      "gw-edge-01": { x: 292, y: 184 },
      "sensor-dmz": { x: 454, y: 92 },
      "srv-web-01": { x: 598, y: 92 },
      "srv-api-02": { x: 454, y: 204 },
      "dns-int-01": { x: 598, y: 204 },
      "db-prod-01": { x: 769, y: 118 },
      "ws-fin-14": { x: 769, y: 238 },
      "ws-eng-08": { x: 526, y: 280 },
    };
    const fallbackZoneCoords: Record<string, Array<{ x: number; y: number }>> = {
      External: [{ x: 108, y: 128 }, { x: 108, y: 244 }],
      Perimeter: [{ x: 292, y: 184 }],
      DMZ: [{ x: 454, y: 92 }, { x: 598, y: 92 }, { x: 454, y: 204 }],
      Core: [{ x: 598, y: 204 }, { x: 526, y: 280 }],
      Restricted: [{ x: 769, y: 118 }, { x: 769, y: 238 }],
    };
    const cursors: Record<string, number> = {};
    return nodes.map((n) => {
      if (fixedById[n.id]) {
        return { ...n, px: fixedById[n.id].x, py: fixedById[n.id].y };
      }
      const bucket = fallbackZoneCoords[n.zone] ? n.zone : "Core";
      const idx = cursors[bucket] ?? 0;
      cursors[bucket] = idx + 1;
      const list = fallbackZoneCoords[bucket];
      const pos = list[idx % list.length];
      return { ...n, px: pos.x, py: pos.y };
    });
  }, [nodes]);

  const posMap = React.useMemo(() => new Map(placedNodes.map((n) => [n.id, n])), [placedNodes]);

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

  return (
    <section
      aria-label="Network Intelligence Map"
      className="rounded-xl border border-[#223452] bg-[#0C1628]/95 flex flex-col overflow-hidden h-full"
    >
      {/* Header */}
      <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-[#1A2B45]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#162C52] border border-[#2D4B82] text-[#7695FF] shrink-0">
            <Network className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-[18px] font-semibold tracking-tight text-[#EDF2FA] truncate">
              Network Intelligence Map
            </h2>
            <p className="text-[12px] text-[#A3ADC0] truncate">
              Real-time network view · Zones · Flows · Alerts (Demo Fixture)
            </p>
          </div>
        </div>

        <div className="relative flex items-center gap-1.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setFiltersOpen((v) => !v)}
            className="h-8 gap-1.5 border-[#2A3F63] bg-[#11203A] hover:bg-[#192D50] text-[12px] text-[#EDF2FA]"
          >
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            Filters
          </Button>
          {filtersOpen && (
            <div className="absolute right-0 top-10 z-20 rounded-lg border border-[#2A3F63] bg-[#0E1B31] p-1.5 flex items-center gap-1 shadow-2xl">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(f.key);
                    setFiltersOpen(false);
                  }}
                  className={cn(
                    "rounded px-2.5 py-1 text-[12px] font-medium transition-colors",
                    statusFilter === f.key
                      ? "bg-[#1F4AB8] text-[#EDF2FA]"
                      : "text-[#A3ADC0] hover:text-[#EDF2FA] hover:bg-[#182946]",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handleReset}
            aria-label="Fit network map view"
            className="h-8 gap-1.5 border-[#2A3F63] bg-[#11203A] hover:bg-[#192D50] text-[12px] text-[#EDF2FA]"
          >
            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
            Fit
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom in network map"
            onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.15).toFixed(2))))}
            className="h-8 w-8 border-[#2A3F63] bg-[#11203A] hover:bg-[#192D50] text-[#EDF2FA]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom out network map"
            onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
            className="h-8 w-8 border-[#2A3F63] bg-[#11203A] hover:bg-[#192D50] text-[#EDF2FA]"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          {onToggleExpand && (
            <Button
              variant="outline"
              size="icon"
              aria-label={expanded ? "Exit expanded topology view" : "Expand topology view"}
              onClick={onToggleExpand}
              className="h-8 w-8 border-[#2A3F63] bg-[#11203A] hover:bg-[#192D50] text-[#EDF2FA]"
            >
              {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </Button>
          )}
        </div>
      </div>

      {/* Canvas Container */}
      <div className="relative flex-1 bg-[#081224] overflow-hidden sm:min-h-[380px] lg:min-h-[420px]">
        <svg
          viewBox="0 0 860 350"
          className="w-full h-auto sm:h-full sm:min-h-[380px] lg:min-h-[420px] cursor-grab active:cursor-grabbing select-none"
          role="img"
          aria-label="Interactive network topology graph"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <defs>
            <pattern id="ref-dot-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="0.8" fill="#1C3154" />
            </pattern>
            <marker id="ref-arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1 L 9 5 L 0 9 z" fill="#4E79FF" />
            </marker>
            <marker id="ref-arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1 L 9 5 L 0 9 z" fill="#E8B45B" />
            </marker>
            <marker id="ref-arrow-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1 L 9 5 L 0 9 z" fill="#F05C6C" />
            </marker>
          </defs>

          <rect width="860" height="350" fill="url(#ref-dot-grid)" />

          {/* Architectural Dashed Zone Boxes matching the reference */}
          <g pointerEvents="none">
            {/* INTERNET / EXTERNAL */}
            <rect x="20" y="34" width="176" height="288" rx="10" fill="#0E203C" fillOpacity="0.28" stroke="#2D5DA8" strokeDasharray="4 4" />
            <rect x="34" y="21" width="148" height="24" rx="5" fill="#102952" stroke="#3B73CC" />
            <text x="108" y="37" textAnchor="middle" className="text-[11px] font-semibold tracking-wider fill-[#94B8FF]">
              INTERNET / EXTERNAL
            </text>

            {/* PERIMETER */}
            <rect x="216" y="34" width="152" height="288" rx="10" fill="#0E203C" fillOpacity="0.22" stroke="#2D5DA8" strokeDasharray="4 4" />
            <rect x="242" y="21" width="100" height="24" rx="5" fill="#102952" stroke="#3B73CC" />
            <text x="292" y="37" textAnchor="middle" className="text-[11px] font-semibold tracking-wider fill-[#94B8FF]">
              PERIMETER
            </text>

            {/* DMZ / CORE */}
            <rect x="388" y="34" width="290" height="288" rx="10" fill="#0D2838" fillOpacity="0.28" stroke="#2C7A8C" strokeDasharray="4 4" />
            <rect x="478" y="21" width="110" height="24" rx="5" fill="#0F354A" stroke="#3FA3B8" />
            <text x="533" y="37" textAnchor="middle" className="text-[11px] font-semibold tracking-wider fill-[#8DE2F2]">
              DMZ / CORE
            </text>

            {/* RESTRICTED */}
            <rect x="698" y="34" width="142" height="288" rx="10" fill="#2A1220" fillOpacity="0.32" stroke="#A63547" strokeDasharray="4 4" />
            <rect x="719" y="21" width="100" height="24" rx="5" fill="#3D1727" stroke="#D84455" />
            <text x="769" y="37" textAnchor="middle" className="text-[11px] font-semibold tracking-wider fill-[#FF96A1]">
              RESTRICTED
            </text>
          </g>

          <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
            {/* Curved Directional Edges */}
            {edges.map((edge, idx) => {
              const src = posMap.get(edge.sourceId);
              const dst = posMap.get(edge.targetId);
              if (!src || !dst) return null;
              const isRelated =
                selectedNodeId === null || edge.sourceId === selectedNodeId || edge.targetId === selectedNodeId;
              const isVisible = matchedIds.has(edge.sourceId) || matchedIds.has(edge.targetId);
              const stroke =
                edge.status === "critical" ? "#F05C6C" : edge.status === "suspicious" ? "#E8B45B" : "#4E79FF";
              const marker =
                edge.status === "critical"
                  ? "url(#ref-arrow-red)"
                  : edge.status === "suspicious"
                    ? "url(#ref-arrow-amber)"
                    : "url(#ref-arrow-blue)";
              const bend = idx % 2 === 0 ? 0.14 : -0.14;
              return (
                <path
                  key={edge.id}
                  d={curvePath(src.px, src.py, dst.px, dst.py, bend)}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isRelated && edge.status !== "normal" ? 2.2 : 1.7}
                  strokeDasharray={edge.status === "normal" ? undefined : "6 4"}
                  markerEnd={marker}
                  opacity={!isVisible ? 0.12 : isRelated ? 0.92 : 0.25}
                />
              );
            })}

            {/* Nodes */}
            {placedNodes.map((node) => {
              const isSelected = selectedNodeId === node.id;
              const isMatched = matchedIds.has(node.id);
              return (
                <g
                  key={node.id}
                  data-map-interactive="true"
                  transform={`translate(${node.px} ${node.py})`}
                  opacity={isMatched ? 1 : 0.25}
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
                    <circle r={node.type === "database" ? 44 : 31} fill="none" stroke="#7695FF" strokeWidth={1.8} strokeDasharray="3 3" />
                  )}
                  <NodeIcon type={node.type} status={node.status} />
                  <text
                    y={node.type === "database" ? 50 : 34}
                    textAnchor="middle"
                    className="text-[11px] font-semibold fill-[#EDF2FA]"
                    pointerEvents="none"
                  >
                    {node.label}
                  </text>
                  <text
                    y={node.type === "database" ? 63 : 47}
                    textAnchor="middle"
                    className="font-mono text-[10px] fill-[#A3ADC0]"
                    pointerEvents="none"
                  >
                    {node.ip}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Floating Overlay Node Inspector Card (compact, bottom-right without hiding DMZ/Restricted nodes) */}
        {selectedNode && (
          <aside
            aria-label="Selected Network Node Inspector"
            className="hidden sm:block absolute bottom-12 right-3 z-10 w-[238px] rounded-xl border border-[#2C4268] bg-[#0B172B]/95 backdrop-blur-md p-3.5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#1D3050]">
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-[#EDF2FA] truncate">
                  {selectedNode.label} <span className="font-mono font-normal text-[#A3ADC0]">({selectedNode.ip})</span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close node inspector"
                onClick={() => onSelectNode(null)}
                className="text-[#8FA0BC] hover:text-[#EDF2FA] transition-colors shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="py-2.5 space-y-1.5 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="text-[#A3ADC0]">Zone</span>
                <span className="text-[#EDF2FA] font-medium">{selectedNode.zone}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A3ADC0]">Status</span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-medium",
                    selectedNode.status === "critical"
                      ? "bg-[#F05C6C]/15 text-[#F05C6C]"
                      : selectedNode.status === "suspicious"
                        ? "bg-[#E8B45B]/15 text-[#E8B45B]"
                        : "bg-[#55C6A1]/15 text-[#55C6A1]",
                  )}
                >
                  {selectedNode.status === "critical"
                    ? "Critical Activity"
                    : selectedNode.status === "suspicious"
                      ? "Suspicious"
                      : "Healthy"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A3ADC0]">Alerts</span>
                <span className="font-semibold text-[#F05C6C] telemetry-num">
                  {selectedNodeEvents.length} linked
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A3ADC0]">Links</span>
                <span className="text-[#EDF2FA] telemetry-num">{selectedNode.connectionCount}</span>
              </div>
            </div>
            <div className="pt-2 border-t border-[#1D3050]">
              <Link
                to={`/trace/ip-investigation?ip=${encodeURIComponent(selectedNode.ip)}`}
                className="text-[12px] font-semibold text-[#7695FF] hover:text-[#9CB3FF] inline-flex items-center gap-1"
              >
                View Investigation →
              </Link>
            </div>
          </aside>
        )}

        {/* Legend Footer */}
        <div className="border-t border-[#1A2B45] bg-[#0B1527] px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#A3ADC0]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 bg-[#4E79FF] inline-block" /> Normal Flow
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 border-t-2 border-dashed border-[#E8B45B] inline-block" /> Suspicious
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 border-t-2 border-dashed border-[#F05C6C] inline-block" /> Critical
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#55C6A1]" /> Healthy
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F05C6C]" /> Alert
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#A3ADC0]">Zoom: {Math.round(zoom * 100)}%</span>
        </div>
      </div>
    </section>
  );
}
