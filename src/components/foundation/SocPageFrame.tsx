import * as React from "react";
import { MissionControlContext } from "@/app/providers/missionControlState";
import { useTelemetry } from "@/app/providers/telemetryState";
import { SystemHealthStrip } from "@/components/overview/SystemHealthStrip";
import { cn } from "@/lib/utils";

interface SocPageFrameProps {
  children: React.ReactNode;
  className?: string;
  hideHealthStrip?: boolean;
}

/**
 * Shared Enterprise SOC page container matching approved Pages 01–05.
 * Safely reads MissionControlContext so standalone unit tests render cleanly.
 */
export function SocPageFrame({ children, className, hideHealthStrip = false }: SocPageFrameProps) {
  const mc = React.useContext(MissionControlContext);
  const status = mc?.status ?? { appStatus: "ready", backendHealth: "offline" };
  const { sourceState } = useTelemetry();

  return (
    <div className={cn("mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-6 py-4 space-y-4 soc-page-enter", className)}>
      {!hideHealthStrip && (
        <SystemHealthStrip
          appStatus={status.appStatus}
          backendHealth={status.backendHealth}
          telemetryState={sourceState}
          mlStatusLabel="ML: Rule baseline active"
        />
      )}
      {children}
    </div>
  );
}
