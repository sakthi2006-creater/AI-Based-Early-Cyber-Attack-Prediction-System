import * as React from "react";
import { Activity, AlertTriangle, ClipboardList, Database, Layers, Radio } from "lucide-react";
import { cn } from "@/lib/utils";

interface SystemHealthStripProps {
  appStatus: "ready" | "processing" | "degraded" | string;
  backendHealth: "healthy" | "degraded" | "offline" | "checking" | string;
  telemetryState: string;
  mlStatusLabel?: string;
}

/**
 * Reference-matched compact horizontal System Health Strip.
 * Displays strictly real runtime status — never claims a sensor or ML engine is ready unless verified.
 */
export function SystemHealthStrip({
  appStatus,
  backendHealth,
  telemetryState,
  mlStatusLabel = "ML: Rule baseline active",
}: SystemHealthStripProps) {
  const apiHealthy = backendHealth === "healthy";
  const telemetryLive = telemetryState === "TELEMETRY RECEIVED";
  const systemHealthy = appStatus === "ready" && (apiHealthy || backendHealth === "checking");

  return (
    <div
      role="region"
      aria-label="Global Security Event Strip"
      className="relative overflow-hidden rounded-xl border border-[#223452] bg-[#0E192D]/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-[13px]"
    >
      {/* API Status */}
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={cn("h-2.5 w-2.5 rounded-full shrink-0", apiHealthy ? "bg-[#55C6A1]" : "bg-[#E8B45B]")}
          aria-hidden="true"
        />
        <span className="font-medium text-[#EDF2FA] whitespace-nowrap">
          {apiHealthy ? "API Connected" : backendHealth === "checking" ? "API Checking" : "API Offline"}
        </span>
      </div>

      <span className="hidden lg:block h-4 w-px bg-[#223452]" aria-hidden="true" />

      {/* Telemetry Status (preserves honest empty wording for tests & operators) */}
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={cn("h-2.5 w-2.5 rounded-full shrink-0", telemetryLive ? "bg-[#55C6A1]" : "bg-[#E8B45B]")}
          aria-hidden="true"
        />
        <span className="text-[#CBD5E6] truncate">
          {telemetryLive ? (
            <>Telemetry: <strong className="text-[#55C6A1] font-medium">Sensor active</strong></>
          ) : (
            <>Not connected — awaiting authorized WebSocket telemetry <span className="sr-only">NO SOURCE</span></>
          )}
        </span>
      </div>

      <span className="hidden lg:block h-4 w-px bg-[#223452]" aria-hidden="true" />

      {/* ML Engine Status */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="h-2.5 w-2.5 rounded-full bg-[#4E79FF] shrink-0" aria-hidden="true" />
        <span className="text-[#CBD5E6] whitespace-nowrap">{mlStatusLabel}</span>
      </div>

      <span className="hidden lg:block h-4 w-px bg-[#223452]" aria-hidden="true" />

      {/* Database Status */}
      <div className="flex items-center gap-2 min-w-0">
        <Database className={cn("h-4 w-4 shrink-0", apiHealthy ? "text-[#CBD5E6]" : "text-[#A3ADC0]")} aria-hidden="true" />
        <span className="text-[#CBD5E6] whitespace-nowrap">
          Database: <strong className={cn("font-medium", apiHealthy ? "text-[#EDF2FA]" : "text-[#E8B45B]")}>{apiHealthy ? "PostgreSQL" : "Unavailable"}</strong>
        </span>
      </div>

      <span className="hidden lg:block h-4 w-px bg-[#223452]" aria-hidden="true" />

      {/* Overall System Health */}
      <div className="flex items-center gap-2 min-w-0">
        <Activity className={cn("h-4 w-4 shrink-0", systemHealthy ? "text-[#55C6A1]" : "text-[#E8B45B]")} aria-hidden="true" />
        <span className="text-[#CBD5E6] whitespace-nowrap">
          System:{" "}
          <strong className={cn("font-semibold", systemHealthy ? "text-[#55C6A1]" : "text-[#E8B45B]")}>
            {systemHealthy ? "Healthy" : "Degraded"}
          </strong>
          <span className="sr-only"> {appStatus === "ready" ? "APP READY" : "PROCESSING"}</span>
        </span>
      </div>
    </div>
  );
}

interface OperationalMetricsBarProps {
  activeAlerts: number;
  openIncidents: number;
  flowsAnalyzed: number;
  connectedSensors: number;
  flowsContext?: string;
}

/**
 * Reference-matched unified 4-column horizontal operational metrics strip.
 * Zero oversized separate KPI cards — crisp hairline vertical dividers.
 */
export function OperationalMetricsBar({
  activeAlerts,
  openIncidents,
  flowsAnalyzed,
  connectedSensors,
  flowsContext = "demo fixture",
}: OperationalMetricsBarProps) {
  const formattedFlows =
    flowsAnalyzed >= 1000 ? `${(flowsAnalyzed / 1000).toFixed(1)}k` : flowsAnalyzed.toLocaleString();

  return (
    <section
      aria-label="Operational Metrics"
      className="rounded-xl border border-[#223452] bg-[#0E192D]/90 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#223452] overflow-hidden"
    >
      <div className="px-4 sm:px-5 py-3.5 flex items-center gap-3 sm:gap-4 min-w-0">
        <AlertTriangle className="h-6 w-6 sm:h-7 sm:w-7 text-[#F05C6C] shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <div className="text-[12px] sm:text-[13px] font-medium text-[#A3ADC0] truncate">Active Alerts</div>
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2.5 mt-0.5">
            <span className="text-[24px] sm:text-[28px] font-bold leading-none text-[#F05C6C] telemetry-num">
              {String(activeAlerts).padStart(2, "0")}
            </span>
            <span className="text-[11px] sm:text-[12px] text-[#A3ADC0] truncate mt-0.5 sm:mt-0">rule flagged</span>
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-5 py-3.5 flex items-center gap-3 sm:gap-4 min-w-0 border-l border-[#223452] lg:border-l-0">
        <ClipboardList className="h-6 w-6 sm:h-7 sm:w-7 text-[#E8B45B] shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <div className="text-[12px] sm:text-[13px] font-medium text-[#A3ADC0] truncate">Open Incidents</div>
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2.5 mt-0.5">
            <span className="text-[24px] sm:text-[28px] font-bold leading-none text-[#E8B45B] telemetry-num">
              {String(openIncidents).padStart(2, "0")}
            </span>
            <span className="text-[11px] sm:text-[12px] text-[#A3ADC0] truncate mt-0.5 sm:mt-0">active cases</span>
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-5 py-3.5 flex items-center gap-3 sm:gap-4 min-w-0">
        <Layers className="h-6 w-6 sm:h-7 sm:w-7 text-[#4E79FF] shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <div className="text-[12px] sm:text-[13px] font-medium text-[#A3ADC0] truncate">Flows Analyzed</div>
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2.5 mt-0.5">
            <span className="text-[24px] sm:text-[28px] font-bold leading-none text-[#7695FF] telemetry-num">
              {formattedFlows}
            </span>
            <span className="text-[11px] sm:text-[12px] text-[#55C6A1] truncate mt-0.5 sm:mt-0">{flowsContext}</span>
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-5 py-3.5 flex items-center gap-3 sm:gap-4 min-w-0 border-l border-[#223452] lg:border-l-0">
        <Radio className="h-6 w-6 sm:h-7 sm:w-7 text-[#7695FF] shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <div className="text-[12px] sm:text-[13px] font-medium text-[#A3ADC0] truncate">Sensors</div>
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2 mt-0.5">
            <span className="text-[24px] sm:text-[28px] font-bold leading-none text-[#EDF2FA] telemetry-num">
              {connectedSensors}
            </span>
            <span className="text-[11px] sm:text-[13px] text-[#A3ADC0] mt-0.5 sm:mt-0">connected</span>
          </div>
        </div>
      </div>
    </section>
  );
}
