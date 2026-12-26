import * as React from "react";
import { getDemoOverviewSnapshot } from "@/services/overviewData";
import { getDemoNetworkEvents } from "@/services/network";
import { useMissionControl } from "@/app/providers/missionControlState";
import { useTelemetry } from "@/app/providers/telemetryState";
import type { SecurityEvent } from "@/types/overview";
import { SystemHealthStrip, OperationalMetricsBar } from "@/components/overview/SystemHealthStrip";
import { ReferenceNetworkMap } from "@/components/overview/ReferenceNetworkMap";
import { ThreatActivityPanel } from "@/components/overview/ThreatActivityPanel";
import { TrafficActivityCard } from "@/components/overview/TrafficActivityCard";
import { RecentFlowsTable } from "@/components/overview/RecentFlowsTable";
import { cn } from "@/lib/utils";

export default function CommandOverviewPage() {
  const snapshot = React.useMemo(() => getDemoOverviewSnapshot(), []);
  const demoFlows = React.useMemo(() => getDemoNetworkEvents(), []);
  const { status } = useMissionControl();
  const { sourceState } = useTelemetry();

  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(null);
  const [mapExpanded, setMapExpanded] = React.useState(false);

  const resolvedSelectedNodeId = selectedNodeId && snapshot.nodes.some((n) => n.id === selectedNodeId)
    ? selectedNodeId
    : null;

  const handleSelectEvent = React.useCallback((evt: SecurityEvent) => {
    setSelectedNodeId(evt.sourceNodeId);
  }, []);

  const connectedSensors = sourceState === "TELEMETRY RECEIVED" ? 1 : 0;

  return (
    <div className="mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-6 py-4 space-y-4">
      {/* Row 1: Compact Horizontal System Health Strip */}
      <SystemHealthStrip
        appStatus={status.appStatus}
        backendHealth={status.backendHealth}
        telemetryState={sourceState}
        mlStatusLabel="ML: Rule baseline active"
      />

      {/* Row 2: Unified 4-Column Operational Metrics Bar */}
      <OperationalMetricsBar
        activeAlerts={snapshot.events.length}
        openIncidents={snapshot.metrics.activeIncidents}
        flowsAnalyzed={snapshot.metrics.totalFlows}
        connectedSensors={connectedSensors}
        flowsContext="demo fixture"
      />

      {/* Row 3: Dominant Network Intelligence Map (~70%) + Right Threat Activity (~30%) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className={cn("min-w-0", mapExpanded ? "xl:col-span-12" : "xl:col-span-8")}>
          <ReferenceNetworkMap
            nodes={snapshot.nodes}
            edges={snapshot.edges}
            events={snapshot.events}
            selectedNodeId={resolvedSelectedNodeId}
            onSelectNode={setSelectedNodeId}
            expanded={mapExpanded}
            onToggleExpand={() => setMapExpanded((v) => !v)}
          />
        </div>
        {!mapExpanded && (
          <div className="xl:col-span-4 min-w-0">
            <ThreatActivityPanel
              events={snapshot.events}
              onSelectEvent={handleSelectEvent}
            />
          </div>
        )}
      </div>

      {/* Row 4: Bottom Analytics — Traffic Activity (Left) + Recent Network Flows (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 min-w-0">
          <TrafficActivityCard traffic={snapshot.trafficByRange["24H"]} />
        </div>
        <div className="lg:col-span-6 min-w-0">
          <RecentFlowsTable flows={demoFlows} />
        </div>
      </div>
    </div>
  );
}
