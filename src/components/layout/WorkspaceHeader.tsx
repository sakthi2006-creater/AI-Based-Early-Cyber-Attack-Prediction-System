import * as React from "react";
import type { NavItem, ZoneConfig } from "@/app/navigation/registry";
import { Badge } from "@/components/ui/badge";

interface WorkspaceHeaderProps {
  zone: ZoneConfig;
  item: NavItem;
  actions?: React.ReactNode;
}

export function WorkspaceHeader({ zone, item, actions }: WorkspaceHeaderProps) {
  const Icon = item.icon;

  return (
    <div className="border-b border-border/80 bg-card/40">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-md border border-cs-blue/35 bg-cs-blue/12 text-cs-electric shrink-0">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-muted-foreground">
              <span>{zone.code}</span>
              <span>{zone.label}</span>
              <span aria-hidden="true">/</span>
              <span className="text-foreground">{item.name}</span>
            </div>
            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground truncate">
              {item.name}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Badge variant={item.status === "active-demo" ? "warning" : "info"} className="font-mono text-[10px]">
            {item.status === "active-demo" ? "DEMO WORKSPACE" : `FOUNDATION • ${item.scheduledPhase ?? "SCHEDULED"}`}
          </Badge>
          {actions}
        </div>
      </div>
    </div>
  );
}
