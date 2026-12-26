import { useState, useEffect, useCallback, useRef } from "react";
import { Shield, Activity, AlertTriangle, Zap, Database, Eye, Play, Pause } from "lucide-react";
import { ThreatLevel } from "@/components/ThreatLevel";
import { AlertsPanel } from "@/components/AlertsPanel";
import { TrafficChart, ProtocolChart } from "@/components/NetworkCharts";
import { NetworkTable } from "@/components/NetworkTable";
import { StatCard } from "@/components/StatCard";
import { AnomalyScoreChart } from "@/components/AnomalyScoreChart";
import { DataEntryPanel } from "@/components/DataEntryPanel";
import { AnalysisHistory } from "@/components/AnalysisHistory";
import { DemoDataBadge, PageContainer, StatusIndicator } from "@/components/foundation";
import { Button } from "@/components/ui/button";
import {
  generateNetworkLog,
  generateAlert,
  computeMetrics,
  generateTimeSeriesData,
  generateProtocolData,
  type NetworkLog,
  type Alert,
  type ThreatMetrics,
  type AnalysisRecord,
} from "@/lib/cyberEngine";

interface IndexProps {
  embedded?: boolean;
}

export default function Index({ embedded = false }: IndexProps) {
  const [logs, setLogs] = useState<NetworkLog[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [metrics, setMetrics] = useState<ThreatMetrics>({
    totalPackets: 0,
    anomaliesDetected: 0,
    threatLevel: "Low",
    activeConnections: 0,
    blockedIPs: 0,
    avgAnomalyScore: 0,
  });
  const [timeSeriesData] = useState(generateTimeSeriesData);
  const [protocolData] = useState(generateProtocolData);
  const [anomalyTimeline, setAnomalyTimeline] = useState<Array<{ time: string; score: number }>>([]);
  const [isRunning, setIsRunning] = useState(true);
  const [analysisHistory, setAnalysisHistory] = useState<AnalysisRecord[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval>>();

  const handleAnalysisComplete = useCallback((record: AnalysisRecord) => {
    setAnalysisHistory(prev => [record, ...prev].slice(0, 50));
  }, []);

  const ingestLog = useCallback(() => {
    const log = generateNetworkLog();
    setLogs(prev => {
      const updated = [log, ...prev].slice(0, 200);
      setMetrics(computeMetrics(updated));
      return updated;
    });

    const alert = generateAlert(log);
    if (alert) {
      setAlerts(prev => [alert, ...prev].slice(0, 50));
    }

    setAnomalyTimeline(prev => [
      ...prev.slice(-29),
      { time: new Date().toLocaleTimeString(), score: log.anomalyScore },
    ]);
  }, []);

  useEffect(() => {
    // Seed initial data
    for (let i = 0; i < 30; i++) ingestLog();
  }, [ingestLog]);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(ingestLog, 1500);
    }
    return () => clearInterval(intervalRef.current);
  }, [isRunning, ingestLog]);

  const handleAcknowledge = (id: string) => {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, acknowledged: true } : a));
  };

  return (
    <div className={embedded ? "" : "min-h-screen bg-background subtle-grid"}>
      {/* Header (omitted when embedded inside MissionControlShell) */}
      {!embedded && (
        <header className="border-b border-border bg-card/95 backdrop-blur-sm sticky top-0 z-50">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/30 bg-primary/10">
                <Shield className="h-5 w-5 text-primary" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
                  CYBER<span className="text-primary">SHIELD</span> AI{" "}
                  <span className="text-xs font-mono font-normal text-muted-foreground">2.0</span>
                </h1>
                <p className="text-xs text-muted-foreground font-mono">Early Attack Prediction System</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <DemoDataBadge />
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsRunning(!isRunning)}
                aria-pressed={!isRunning}
                className="border-primary/30 text-primary hover:bg-primary/10 hover:text-primary font-mono text-xs"
              >
                {isRunning ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                {isRunning ? "PAUSE" : "RESUME"}
              </Button>
              <StatusIndicator state={isRunning ? "demo" : "paused"} label={isRunning ? "SIMULATING" : "PAUSED"} />
            </div>
          </div>
        </header>
      )}

      <PageContainer>
        {embedded && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-2.5">
            <div className="flex items-center gap-2.5">
              <DemoDataBadge />
              <span className="text-xs font-mono text-muted-foreground">
                Command Overview (Phase 1 baseline preserved; Phase 3 redesign scheduled)
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsRunning(!isRunning)}
                aria-pressed={!isRunning}
                className="border-primary/30 text-primary hover:bg-primary/10 hover:text-primary font-mono text-xs"
              >
                {isRunning ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                {isRunning ? "PAUSE" : "RESUME"}
              </Button>
              <StatusIndicator state={isRunning ? "demo" : "paused"} label={isRunning ? "SIMULATING" : "PAUSED"} />
            </div>
          </div>
        )}
        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Packets" value={metrics.totalPackets} icon={Database} variant="blue" trend="Sample stream count" />
          <StatCard title="Anomalies" value={metrics.anomaliesDetected} icon={AlertTriangle} variant="red" trend={`${metrics.avgAnomalyScore} avg heuristic score`} />
          <StatCard title="Active Connections" value={metrics.activeConnections} icon={Activity} variant="green" trend="Simulated session count" />
          <StatCard title="Flagged IPs" value={metrics.blockedIPs} icon={Zap} variant="orange" trend="Pending analyst review" />
        </div>

        {/* Threat Level + Alerts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <ThreatLevel metrics={metrics} />
          <div className="lg:col-span-2">
            <AlertsPanel alerts={alerts} onAcknowledge={handleAcknowledge} />
          </div>
        </div>

        {/* Data Entry & History */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <DataEntryPanel onAnalysisComplete={handleAnalysisComplete} />
          <AnalysisHistory records={analysisHistory} />
        </div>

        {/* Anomaly Score Timeline */}
        <AnomalyScoreChart data={anomalyTimeline} />

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <TrafficChart data={timeSeriesData} />
          <ProtocolChart data={protocolData} />
        </div>

        {/* Network Logs Table */}
        <NetworkTable logs={logs} />

        {/* Footer */}
        <footer className="text-center py-6 border-t border-border">
          <div className="flex items-center justify-center gap-2 text-muted-foreground text-xs font-mono">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Simulated Heuristic Engine • Demo Telemetry Mode • {logs.length} sample logs processed</span>
          </div>
        </footer>
      </PageContainer>
    </div>
  );
}
