import * as React from "react";
import {
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Scan,
  Search,
} from "lucide-react";
import type { NetworkEdge, NetworkNode, NodeStatus, NodeType } from "@/types/overview";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface TopologyCanvas25DProps {
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  allZones: string[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  zoneFilter: string;
  onZoneFilterChange: (z: string) => void;
  severityFilter: "all" | NodeStatus;
  onSeverityFilterChange: (s: "all" | NodeStatus) => void;
  typeFilter: "all" | NodeType;
  onTypeFilterChange: (t: "all" | NodeType) => void;
  onSelectNode: (id: string) => void;
  onSelectEdge: (id: string) => void;
  onResetAll: () => void;
  expanded: boolean;
  onToggleExpand: () => void;
}

const NODE_TYPE_OPTIONS: Array<{ key: "all" | NodeType; label: string }> = [
  { key: "all", label: "All Types" },
  { key: "gateway", label: "Gateway" },
  { key: "server", label: "Servers" },
  { key: "workstation", label: "Workstations" },
  { key: "database", label: "Databases" },
  { key: "sensor", label: "Sensors" },
  { key: "external", label: "External" },
];

function curvePath(x1: number, y1: number, x2: number, y2: number, bend = 0.14): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const cx = mx - dy * bend;
  const cy = my + dx * bend;
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/**
 * Distinct 2.5D isometric vector node graphics for each real infrastructure role.
 */
function IsometricNode({ type, status }: { type: NodeType; status: NodeStatus }) {
  const stroke = status === "critical" ? "#F05C6C" : status === "suspicious" ? "#E8B45B" : "#4E79FF";
  const led = status === "critical" ? "#F05C6C" : status === "suspicious" ? "#E8B45B" : "#55C6A1";

  if (type === "external") {
    return (
      <g>
        <ellipse cx="0" cy="22" rx="22" ry="6" fill="#0D254E" fillOpacity="0.6" />
        <path
          d="M -18 8 C -24 8 -26 -2 -18 -5 C -16 -16 -2 -19 6 -12 C 13 -14 21 -8 19 -1 C 25 1 23 11 16 11 Z"
          fill="url(#iso-cloud-fill)"
          stroke="#6FA3FF"
          strokeWidth="1.7"
        />
        <circle cx="17" cy="-11" r="4" fill={led} stroke="#071225" strokeWidth="1.2" />
      </g>
    );
  }
  if (type === "gateway") {
    return (
      <g>
        <ellipse cx="0" cy="24" rx="26" ry="7" fill="#4A1424" fillOpacity="0.55" />
        {/* Isometric Firewall Cube */}
        <polygon points="0,-24 22,-13 0,-2 -22,-13" fill="#E34B5D" stroke="#FF8C98" strokeWidth="1.2" />
        <polygon points="-22,-13 0,-2 0,20 -22,9" fill="#9E2538" stroke="#F05C6C" strokeWidth="1.2" />
        <polygon points="22,-13 0,-2 0,20 22,9" fill="#731827" stroke="#F05C6C" strokeWidth="1.2" />
        {/* Brick grid lines on front-left face */}
        <line x1="-22" y1="-5" x2="0" y2="6" stroke="#FFB3BC" strokeWidth="0.9" opacity="0.7" />
        <line x1="-22" y1="2" x2="0" y2="13" stroke="#FFB3BC" strokeWidth="0.9" opacity="0.7" />
        <line x1="-11" y1="-8" x2="-11" y2="0" stroke="#FFB3BC" strokeWidth="0.9" opacity="0.7" />
        <line x1="22" y1="-5" x2="0" y2="6" stroke="#F05C6C" strokeWidth="0.9" opacity="0.6" />
        <circle cx="20" cy="-16" r="4" fill={led} stroke="#071225" strokeWidth="1.2" />
      </g>
    );
  }
  if (type === "database") {
    return (
      <g>
        <ellipse cx="0" cy="24" rx="28" ry="8" fill="#123A82" fillOpacity="0.55" />
        <path d="M -20 -12 v 26 c 0 5 9 9 20 9 s 20 -4 20 -9 v -26" fill="#0F2D63" stroke="#5E9BFF" strokeWidth="1.5" />
        <ellipse cx="0" cy="-12" rx="20" ry="7" fill="#1E52B5" stroke="#85B6FF" strokeWidth="1.5" />
        <ellipse cx="0" cy="-2" rx="20" ry="6.5" fill="none" stroke="#5E9BFF" strokeWidth="1.2" opacity="0.8" />
        <ellipse cx="0" cy="7" rx="20" ry="6.5" fill="none" stroke="#5E9BFF" strokeWidth="1.2" opacity="0.8" />
        <circle cx="19" cy="-16" r="4" fill={led} stroke="#071225" strokeWidth="1.2" />
      </g>
    );
  }
  if (type === "sensor") {
    return (
      <g>
        <ellipse cx="0" cy="20" rx="22" ry="6" fill="#0E3B4D" fillOpacity="0.55" />
        <polygon points="0,-18 19,-9 0,0 -19,-9" fill="#165169" stroke="#5BC0EB" strokeWidth="1.4" strokeDasharray="3 2" />
        <polygon points="-19,-9 0,0 0,16 -19,7" fill="#0D3445" stroke="#5BC0EB" strokeWidth="1.3" strokeDasharray="3 2" />
        <polygon points="19,-9 0,0 0,16 19,7" fill="#082330" stroke="#5BC0EB" strokeWidth="1.3" strokeDasharray="3 2" />
        <circle cx="0" cy="-9" r="3" fill="#5BC0EB" />
        <circle cx="18" cy="-13" r="4" fill={led} stroke="#071225" strokeWidth="1.2" />
      </g>
    );
  }
  if (type === "workstation") {
    return (
      <g>
        <ellipse cx="0" cy="20" rx="22" ry="6" fill="#0F264A" fillOpacity="0.5" />
        <rect x="-17" y="-14" width="34" height="22" rx="3" fill="#0E1D36" stroke={stroke} strokeWidth="1.6" />
        <rect x="-13" y="-10" width="26" height="14" rx="1.5" fill="#163566" opacity="0.8" />
        <polygon points="-22,12 22,12 16,18 -16,18" fill="#1B2E4D" stroke={stroke} strokeWidth="1.2" />
        <circle cx="17" cy="-14" r="4" fill={led} stroke="#071225" strokeWidth="1.2" />
      </g>
    );
  }
  // Server rack cube (default)
  return (
    <g>
      <ellipse cx="0" cy="22" rx="23" ry="6.5" fill="#102952" fillOpacity="0.55" />
      <polygon points="0,-21 20,-12 0,-3 -20,-12" fill="#1F4A96" stroke={stroke} strokeWidth="1.3" />
      <polygon points="-20,-12 0,-3 0,18 -20,9" fill="#102752" stroke={stroke} strokeWidth="1.3" />
      <polygon points="20,-12 0,-3 0,18 20,9" fill="#0A1B3B" stroke={stroke} strokeWidth="1.3" />
      <line x1="-15" y1="-4" x2="-4" y2="1" stroke="#85B6FF" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="-15" y1="3" x2="-4" y2="8" stroke="#85B6FF" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="18" cy="-15" r="4" fill={led} stroke="#071225" strokeWidth="1.2" />
    </g>
  );
}

/**
 * Full-canvas animated 2.5D Network Topology visualization.
 * Renders ONLY real supplied nodes and edges — never fabricates entities.
 */
export function TopologyCanvas25D({
  nodes,
  edges,
  allZones,
  selectedNodeId,
  selectedEdgeId,
  searchQuery,
  onSearchChange,
  zoneFilter,
  onZoneFilterChange,
  severityFilter,
  onSeverityFilterChange,
  typeFilter,
  onTypeFilterChange,
  onSelectNode,
  onSelectEdge,
  onResetAll,
  expanded,
  onToggleExpand,
}: TopologyCanvas25DProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const dragRef = React.useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  // Non-overlapping deterministic placement inside the 4 architectural zones
  const placedNodes = React.useMemo(() => {
    const fixed: Record<string, { x: number; y: number }> = {
      "ext-edge": { x: 108, y: 152 },
      "ext-dns": { x: 108, y: 274 },
      "gw-edge-01": { x: 294, y: 210 },
      "sensor-dmz": { x: 472, y: 112 },
      "srv-web-01": { x: 618, y: 112 },
      "srv-api-02": { x: 472, y: 230 },
      "dns-int-01": { x: 618, y: 230 },
      "ws-eng-08": { x: 545, y: 286 },
      "db-prod-01": { x: 786, y: 152 },
      "ws-fin-14": { x: 786, y: 274 },
    };
    const fallback: Record<string, Array<{ x: number; y: number }>> = {
      External: [{ x: 108, y: 152 }, { x: 108, y: 274 }],
      Perimeter: [{ x: 294, y: 210 }],
      DMZ: [{ x: 472, y: 112 }, { x: 618, y: 112 }, { x: 472, y: 230 }],
      Core: [{ x: 618, y: 230 }, { x: 545, y: 286 }],
      Restricted: [{ x: 786, y: 152 }, { x: 786, y: 274 }],
    };
    const cur: Record<string, number> = {};
    return nodes.map((n) => {
      if (fixed[n.id]) return { ...n, px: fixed[n.id].x, py: fixed[n.id].y };
      const bucket = fallback[n.zone] ? n.zone : "Core";
      const i = cur[bucket] ?? 0;
      cur[bucket] = i + 1;
      const list = fallback[bucket];
      return { ...n, px: list[i % list.length].x, py: list[i % list.length].y };
    });
  }, [nodes]);

  const posMap = React.useMemo(() => new Map(placedNodes.map((n) => [n.id, n])), [placedNodes]);

  const neighborIds = React.useMemo(() => {
    const s = new Set<string>();
    if (!selectedNodeId) return s;
    s.add(selectedNodeId);
    for (const e of edges) {
      if (e.sourceId === selectedNodeId) s.add(e.targetId);
      if (e.targetId === selectedNodeId) s.add(e.sourceId);
    }
    return s;
  }, [edges, selectedNodeId]);

  const suspiciousEdges = edges.filter((e) => e.status === "suspicious").length;
  const criticalEdges = edges.filter((e) => e.status === "critical").length;
  const totalMB = nodes.reduce((acc, n) => acc + n.bytesInMB + n.bytesOutMB, 0);
  const throughputLabel =
    totalMB <= 0 ? "Unavailable" : totalMB >= 1024 ? `${(totalMB / 1024).toFixed(2)} GB` : `${totalMB.toFixed(1)} MB`;

  const handleResetView = () => {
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

  const bgParticles = [
    { x: 64, y: 44, d: "6s" },
    { x: 205, y: 92, d: "8s" },
    { x: 355, y: 48, d: "7s" },
    { x: 690, y: 58, d: "9s" },
    { x: 855, y: 310, d: "7.5s" },
    { x: 168, y: 355, d: "6.5s" },
  ];

  return (
    <section
      aria-label="Network Intelligence Map"
      className="rounded-xl border border-[#223656] bg-[#091529]/95 flex flex-col overflow-hidden h-full"
    >
      {/* Topology Toolbar */}
      <div className="px-4 py-3 border-b border-[#1A2D4A] flex flex-wrap items-center gap-2 bg-[#0B172C]">
        <div className="relative flex-1 min-w-[180px] max-w-[270px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8FA0BC]" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search entity (IP, Host, Service)…"
            aria-label="Search topology entity"
            className="h-8 w-full rounded-lg border border-[#283E62] bg-[#071122] pl-8 pr-3 text-[12px] text-[#EDF2FA] placeholder:text-[#7D8FA9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4E79FF]"
          />
        </div>

        <select
          value={zoneFilter}
          onChange={(e) => onZoneFilterChange(e.target.value)}
          aria-label="Filter topology by zone"
          className="h-8 rounded-lg border border-[#283E62] bg-[#071122] px-2.5 text-[12px] text-[#EDF2FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4E79FF]"
        >
          <option value="all">All Zones</option>
          {allZones.map((z) => (
            <option key={z} value={z}>{z}</option>
          ))}
        </select>

        <select
          value={severityFilter}
          onChange={(e) => onSeverityFilterChange(e.target.value as "all" | NodeStatus)}
          aria-label="Filter topology by severity"
          className="h-8 rounded-lg border border-[#283E62] bg-[#071122] px-2.5 text-[12px] text-[#EDF2FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4E79FF]"
        >
          <option value="all">All Severities</option>
          <option value="critical">Critical</option>
          <option value="suspicious">Suspicious</option>
          <option value="normal">Healthy</option>
        </select>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={handleResetView} className="h-8 gap-1.5 border-[#283E62] bg-[#0F203B] hover:bg-[#193055] text-[12px]">
            <Scan className="h-3.5 w-3.5" aria-hidden="true" />
            Fit View
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom out network map"
            onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
            className="h-8 w-8 border-[#283E62] bg-[#0F203B] hover:bg-[#193055]"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom in network map"
            onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
            className="h-8 w-8 border-[#283E62] bg-[#0F203B] hover:bg-[#193055]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              handleResetView();
              onResetAll();
            }}
            className="h-8 gap-1.5 border-[#283E62] bg-[#0F203B] hover:bg-[#193055] text-[12px]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Layout
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={expanded ? "Exit fullscreen topology" : "Expand fullscreen topology"}
            onClick={onToggleExpand}
            className="h-8 w-8 border-[#283E62] bg-[#0F203B] hover:bg-[#193055]"
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>

      {/* Compact Node Type Filter Pills */}
      <div
        role="group"
        aria-label="Filter topology by node type"
        className="px-4 py-2 border-b border-[#162742] bg-[#081326] flex flex-wrap items-center gap-1.5"
      >
        <span className="text-[11px] font-medium text-[#8FA0BC] mr-1.5">Type:</span>
        {NODE_TYPE_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            type="button"
            aria-pressed={typeFilter === opt.key}
            onClick={() => onTypeFilterChange(opt.key)}
            className={cn(
              "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
              typeFilter === opt.key
                ? "bg-[#1A44A8] text-[#EDF2FA]"
                : "text-[#9FB0CA] hover:text-[#EDF2FA] hover:bg-[#132542]",
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* 2.5D Animated SVG Canvas */}
      <div className="relative flex-1 bg-[#060E1F] overflow-hidden sm:min-h-[420px]">
        {nodes.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-[380px] text-center px-6">
            <p className="text-[15px] font-semibold text-[#EDF2FA]">No observed entities match current filters</p>
            <p className="text-[13px] text-[#A3ADC0] mt-1">Clear or adjust search, zone, severity, or node type filters.</p>
            <Button variant="outline" size="sm" onClick={onResetAll} className="mt-4">Reset Filters</Button>
          </div>
        ) : (
          <svg
            viewBox="0 0 890 390"
            className="w-full h-auto sm:h-full sm:min-h-[420px] cursor-grab active:cursor-grabbing select-none"
            role="img"
            aria-label="Interactive network topology graph"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
          >
            <defs>
              <pattern id="topo-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#132440" strokeWidth="0.9" />
              </pattern>
              <linearGradient id="iso-cloud-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3B82F6" />
                <stop offset="100%" stopColor="#12306E" />
              </linearGradient>
              <radialGradient id="zone-glow-blue" cx="50%" cy="20%" r="80%">
                <stop offset="0%" stopColor="#2D6BFF" stopOpacity="0.20" />
                <stop offset="100%" stopColor="#081428" stopOpacity="0.05" />
              </radialGradient>
              <radialGradient id="zone-glow-cyan" cx="50%" cy="20%" r="80%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#081428" stopOpacity="0.05" />
              </radialGradient>
              <radialGradient id="zone-glow-red" cx="50%" cy="20%" r="80%">
                <stop offset="0%" stopColor="#F05C6C" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#1E0C17" stopOpacity="0.08" />
              </radialGradient>
              <marker id="topo-arr-blue" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 9 5 L 0 9 z" fill="#4E79FF" />
              </marker>
              <marker id="topo-arr-amber" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 9 5 L 0 9 z" fill="#E8B45B" />
              </marker>
              <marker id="topo-arr-red" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 9 5 L 0 9 z" fill="#F05C6C" />
              </marker>
            </defs>

            <rect width="890" height="390" fill="url(#topo-grid)" />

            {/* Subtle Orbital Floor Ring behind DMZ/Core */}
            <ellipse cx="470" cy="340" rx="340" ry="38" fill="none" stroke="#2D6BFF" strokeOpacity="0.18" strokeWidth="1.4" />
            <ellipse cx="470" cy="340" rx="250" ry="26" fill="none" stroke="#38BDF8" strokeOpacity="0.22" strokeWidth="1.2" strokeDasharray="8 10" />

            {/* Subtle drifting background particles */}
            {bgParticles.map((pt, i) => (
              <circle key={i} cx={pt.x} cy={pt.y} r="1.6" fill="#6FA3FF" opacity="0.45">
                {!reducedMotion && (
                  <animate attributeName="opacity" values="0.2;0.75;0.2" dur={pt.d} repeatCount="indefinite" />
                )}
              </circle>
            ))}

            {/* 4 Translucent 2.5D Zone Capsules */}
            <g pointerEvents="none">
              <rect x="20" y="34" width="176" height="316" rx="22" fill="url(#zone-glow-blue)" stroke="#3B73CC" strokeOpacity="0.6" strokeWidth="1.4" />
              <rect x="36" y="20" width="144" height="26" rx="6" fill="#0F2954" stroke="#4B8BFF" />
              <text x="108" y="37" textAnchor="middle" className="text-[11px] font-semibold tracking-wider fill-[#9DC1FF]">
                INTERNET / EXTERNAL
              </text>

              <rect x="216" y="34" width="156" height="316" rx="22" fill="url(#zone-glow-blue)" stroke="#3B73CC" strokeOpacity="0.55" strokeWidth="1.4" />
              <rect x="242" y="20" width="104" height="26" rx="6" fill="#0F2954" stroke="#4B8BFF" />
              <text x="294" y="37" textAnchor="middle" className="text-[11px] font-semibold tracking-wider fill-[#9DC1FF]">
                PERIMETER
              </text>

              <rect x="392" y="34" width="306" height="316" rx="22" fill="url(#zone-glow-cyan)" stroke="#3FA3B8" strokeOpacity="0.6" strokeWidth="1.4" />
              <rect x="488" y="20" width="114" height="26" rx="6" fill="#0E344A" stroke="#46C1D6" />
              <text x="545" y="37" textAnchor="middle" className="text-[11px] font-semibold tracking-wider fill-[#96EBFA]">
                DMZ / CORE
              </text>

              <rect x="718" y="34" width="152" height="316" rx="22" fill="url(#zone-glow-red)" stroke="#D84455" strokeOpacity="0.65" strokeWidth="1.4" />
              <rect x="740" y="20" width="108" height="26" rx="6" fill="#3D1727" stroke="#F05C6C" />
              <text x="794" y="37" textAnchor="middle" className="text-[11px] font-semibold tracking-wider fill-[#FF96A1]">
                RESTRICTED
              </text>
            </g>

            {/* Interactive Zoom / Pan Group */}
            <g
              transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}
              style={{ transition: dragRef.current.active || reducedMotion ? "none" : "transform 220ms ease-out" }}
            >
              {/* Animated Directional Edges + Moving Packet Dots */}
              {edges.map((edge, idx) => {
                const src = posMap.get(edge.sourceId);
                const dst = posMap.get(edge.targetId);
                if (!src || !dst) return null;
                const d = curvePath(src.px, src.py, dst.px, dst.py, idx % 2 === 0 ? 0.14 : -0.14);
                const isSelected = selectedEdgeId === edge.id;
                const isRel =
                  selectedNodeId === null || edge.sourceId === selectedNodeId || edge.targetId === selectedNodeId;
                const stroke =
                  isSelected ? "#7695FF" : edge.status === "critical" ? "#F05C6C" : edge.status === "suspicious" ? "#E8B45B" : "#4E79FF";
                const marker =
                  edge.status === "critical" ? "url(#topo-arr-red)" : edge.status === "suspicious" ? "url(#topo-arr-amber)" : "url(#topo-arr-blue)";
                const pathId = `topo-path-${edge.id}`;
                const dur = edge.status === "critical" ? "2.6s" : edge.status === "suspicious" ? "3.6s" : "4.8s";

                return (
                  <g
                    key={edge.id}
                    data-map-interactive="true"
                    className="cursor-pointer"
                    opacity={isRel || isSelected ? 0.96 : 0.2}
                    onClick={() => onSelectEdge(edge.id)}
                  >
                    <path id={pathId} d={d} fill="none" stroke="transparent" strokeWidth="14" />
                    <path
                      d={d}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={isSelected ? 3 : isRel && edge.status !== "normal" ? 2.2 : 1.6}
                      strokeDasharray={edge.status === "normal" ? undefined : "6 5"}
                      markerEnd={marker}
                    >
                      {!reducedMotion && edge.status !== "normal" && (
                        <animate attributeName="stroke-dashoffset" from="22" to="0" dur={dur} repeatCount="indefinite" />
                      )}
                    </path>
                    {/* Animated Packet Dot */}
                    {!reducedMotion && isRel && (
                      <circle r={edge.status === "critical" ? 3.4 : 2.6} fill={edge.status === "normal" ? "#7EC8FF" : stroke}>
                        <animateMotion dur={dur} repeatCount="indefinite" path={d} />
                      </circle>
                    )}
                  </g>
                );
              })}

              {/* Isometric Entity Nodes */}
              {placedNodes.map((node) => {
                const isSelected = selectedNodeId === node.id;
                const isNeighbor = selectedNodeId === null || neighborIds.has(node.id);
                const pulseColor = node.status === "critical" ? "#F05C6C" : node.status === "suspicious" ? "#E8B45B" : "#4E79FF";

                return (
                  <g
                    key={node.id}
                    data-map-interactive="true"
                    transform={`translate(${node.px} ${node.py})`}
                    opacity={isNeighbor ? 1 : 0.28}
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
                    <title>{`${node.label} (${node.ip}) • ${node.zone} • ${node.status}`}</title>
                    {/* Animated Selection / Active Pulse Ring */}
                    {(isSelected || node.status === "critical") && (
                      <circle
                        r={isSelected ? 34 : 28}
                        fill="none"
                        stroke={pulseColor}
                        strokeWidth={isSelected ? 2 : 1.2}
                        strokeDasharray={isSelected ? "5 4" : undefined}
                        opacity={isSelected ? 0.95 : 0.55}
                      >
                        {!reducedMotion && (
                          <animate
                            attributeName="r"
                            values={isSelected ? "30;37;30" : "25;32;25"}
                            dur="2.4s"
                            repeatCount="indefinite"
                          />
                        )}
                      </circle>
                    )}
                    <IsometricNode type={node.type} status={node.status} />
                    <text y={36} textAnchor="middle" className="text-[11px] font-semibold fill-[#EDF2FA]" pointerEvents="none">
                      {node.label}
                    </text>
                    <text y={49} textAnchor="middle" className="font-mono text-[9.5px] fill-[#9FB0CA]" pointerEvents="none">
                      {node.ip}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        )}
      </div>

      {/* Embedded Network Summary Bar (5 metrics matching reference) */}
      <div className="border-t border-[#1A2D4A] bg-[#0B172B] px-4 py-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="min-w-0">
          <div className="text-[11px] text-[#8FA0BC]">Network Entities</div>
          <div className="text-[20px] font-bold text-[#EDF2FA] telemetry-num leading-tight mt-0.5">{nodes.length}</div>
        </div>
        <div className="min-w-0">
          <div className="text-[11px] text-[#8FA0BC]">Active Connections</div>
          <div className="text-[20px] font-bold text-[#5BC0EB] telemetry-num leading-tight mt-0.5">{edges.length}</div>
        </div>
        <div className="min-w-0">
          <div className="text-[11px] text-[#8FA0BC]">Suspicious Paths</div>
          <div className="text-[20px] font-bold text-[#E8B45B] telemetry-num leading-tight mt-0.5">{suspiciousEdges}</div>
        </div>
        <div className="min-w-0">
          <div className="text-[11px] text-[#8FA0BC]">Critical Paths</div>
          <div className="text-[20px] font-bold text-[#F05C6C] telemetry-num leading-tight mt-0.5">{criticalEdges}</div>
        </div>
        <div className="min-w-0">
          <div className="text-[11px] text-[#8FA0BC]">Data Throughput</div>
          <div className="text-[20px] font-bold text-[#7695FF] telemetry-num leading-tight mt-0.5">{throughputLabel}</div>
        </div>
      </div>

      {/* Legend Footer */}
      <div className="border-t border-[#162742] bg-[#081224] px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A3ADC0]">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3.5 bg-[#4E79FF]" />Normal Flow</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3.5 border-t-2 border-dashed border-[#E8B45B]" />Suspicious</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3.5 border-t-2 border-dashed border-[#F05C6C]" />Critical</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#55C6A1]" />Healthy</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#F05C6C]" />At-Risk</span>
        </div>
        <span className="font-mono">Zoom: {Math.round(zoom * 100)}%</span>
      </div>
    </section>
  );
}
