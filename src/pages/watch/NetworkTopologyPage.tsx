import * as React from "react";
import { getDemoOverviewSnapshot } from "@/services/overviewData";
import { MissionControlContext } from "@/app/providers/missionControlState";
import { useTelemetry } from "@/app/providers/telemetryState";
import type { NodeStatus, NodeType } from "@/types/overview";
import { DemoDataBadge, StatusIndicator } from "@/components/foundation";
import { SystemHealthStrip } from "@/components/overview/SystemHealthStrip";
import { TopologyCanvas25D } from "@/components/topology/TopologyCanvas25D";
import { SelectedEntityInspector } from "@/components/topology/SelectedEntityInspector";
import { NetworkActivityTimeline } from "@/components/topology/NetworkActivityTimeline";
import { cn } from "@/lib/utils";

export default function NetworkTopologyPage() {
  const snapshot = React.useMemo(() => getDemoOverviewSnapshot(), []);
  const mc = React.useContext(MissionControlContext);
  const status = mc?.status ?? { appStatus: "ready", backendHealth: "offline" };
  const { sourceState } = useTelemetry();

  const [searchQuery, setSearchQuery] = React.useState("");
  const [zoneFilter, setZoneFilter] = React.useState("all");
  const [severityFilter, setSeverityFilter] = React.useState<"all" | NodeStatus>("all");
  const [typeFilter, setTypeFilter] = React.useState<"all" | NodeType>("all");
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>("gw-edge-01");
  const [selectedEdgeId, setSelectedEdgeId] = React.useState<string | null>(null);
  const [expanded, setExpanded] = React.useState(false);

  const allZones = React.useMemo(
    () => Array.from(new Set(snapshot.nodes.map((n) => n.zone))),
    [snapshot.nodes],
  );

  const visibleNodes = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return snapshot.nodes.filter((n) => {
      if (typeFilter !== "all" && n.type !== typeFilter) return false;
      if (zoneFilter !== "all" && n.zone !== zoneFilter) return false;
      if (severityFilter !== "all" && n.status !== severityFilter) return false;
      if (q && !`${n.label} ${n.ip} ${n.zone} ${n.type}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [snapshot.nodes, searchQuery, zoneFilter, severityFilter, typeFilter]);

  const visibleNodeIds = React.useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);

  const visibleEdges = React.useMemo(
    () =>
      snapshot.edges.filter((e) => visibleNodeIds.has(e.sourceId) && visibleNodeIds.has(e.targetId)),
    [snapshot.edges, visibleNodeIds],
  );

  const selectedNode = React.useMemo(
    () => snapshot.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [snapshot.nodes, selectedNodeId],
  );

  const selectedEdge = React.useMemo(
    () => snapshot.edges.find((e) => e.id === selectedEdgeId) ?? null,
    [snapshot.edges, selectedEdgeId],
  );

  const handleSelectNode = React.useCallback((id: string) => {
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
  }, []);

  const handleSelectEdge = React.useCallback((id: string) => {
    setSelectedEdgeId(id);
    setSelectedNodeId(null);
  }, []);

  const handleResetAll = React.useCallback(() => {
    setSearchQuery("");
    setZoneFilter("all");
    setSeverityFilter("all");
    setTypeFilter("all");
    setSelectedNodeId("gw-edge-01");
    setSelectedEdgeId(null);
  }, []);

  return (
    <div className="mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-6 py-4 space-y-4">
      {/* Shared System Health Strip */}
      <SystemHealthStrip
        appStatus={status.appStatus}
        backendHealth={status.backendHealth}
        telemetryState={sourceState}
        mlStatusLabel="ML: Rule baseline active"
      />

      {/* Compact Provenance Strip (keeps test label DEMO GRAPH honest) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="sr-only">Interactive Network Topology</h1>
          <DemoDataBadge description="Interactive 2.5D demo topology using deterministic fixtures. No active network discovery or scanning is performed." />
          <StatusIndicator state="demo" label="DEMO GRAPH" pulse={false} />
        </div>
        <span className="text-[12px] text-[#A3ADC0]">
          Showing <strong className="text-[#EDF2FA]">{visibleNodes.length}</strong> of {snapshot.nodes.length} observed entities
        </span>
      </div>

      {/* Main Split Workspace: ~72% Canvas / ~28% Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className={cn("min-w-0", expanded ? "xl:col-span-12" : "xl:col-span-9")}>
          <TopologyCanvas25D
            nodes={visibleNodes}
            edges={visibleEdges}
            allZones={allZones}
            selectedNodeId={selectedNodeId}
            selectedEdgeId={selectedEdgeId}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            zoneFilter={zoneFilter}
            onZoneFilterChange={setZoneFilter}
            severityFilter={severityFilter}
            onSeverityFilterChange={setSeverityFilter}
            typeFilter={typeFilter}
            onTypeFilterChange={setTypeFilter}
            onSelectNode={handleSelectNode}
            onSelectEdge={handleSelectEdge}
            onResetAll={handleResetAll}
            expanded={expanded}
            onToggleExpand={() => setExpanded((v) => !v)}
          />
        </div>

        {!expanded && (
          <div className="xl:col-span-3 min-w-0">
            <SelectedEntityInspector
              node={selectedNode}
              edge={selectedEdge}
              nodes={snapshot.nodes}
              edges={snapshot.edges}
              events={snapshot.events}
              onClose={() => {
                setSelectedNodeId(null);
                setSelectedEdgeId(null);
              }}
            />
          </div>
        )}
      </div>

      {/* Full-Width Network Activity Timeline */}
      <NetworkActivityTimeline
        events={snapshot.events}
        onSelectSourceNode={handleSelectNode}
      />
    </div>
  );
}
