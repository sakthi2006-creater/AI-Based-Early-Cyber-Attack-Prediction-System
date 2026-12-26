import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import type { NavItem, ZoneConfig } from "@/app/navigation/registry";
import { PageContainer } from "@/components/foundation";
import { WorkspaceHeader } from "@/components/layout/WorkspaceHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface WorkspacePlaceholderProps {
  zone: ZoneConfig;
  item: NavItem;
}

export function WorkspacePlaceholder({ zone, item }: WorkspacePlaceholderProps) {
  const Icon = item.icon;
  const zoneOverviewRoute = zone.defaultRoute;
  const isAlreadyZoneDefault = item.route === zoneOverviewRoute;

  return (
    <div>
      <WorkspaceHeader zone={zone} item={item} />
      <PageContainer>
        <div className="rounded-lg border border-border bg-card p-6 sm:p-8 max-w-3xl">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-cs-blue/35 bg-cs-blue/12 text-cs-electric shrink-0">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-mono text-xs text-muted-foreground">
                  {zone.code} {zone.label} • {item.route}
                </p>
                <h2 className="text-lg font-semibold text-foreground">{item.name}</h2>
              </div>
            </div>
            <Badge variant="outline" className="font-mono text-xs text-cs-amber border-cs-amber/40 bg-cs-amber/10">
              {item.scheduledPhase ?? "Scheduled Phase"}
            </Badge>
          </div>

          <div className="space-y-3 text-sm text-muted-foreground border-t border-border pt-4">
            <p className="text-foreground font-medium">{item.description}</p>
            <p>
              Workspace foundation – detailed functionality is scheduled for its designated implementation phase.
              No simulated metrics or fabricated telemetry are displayed on this route.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {!isAlreadyZoneDefault && (
              <Button asChild variant="default" size="sm">
                <Link to={zoneOverviewRoute}>
                  <Compass className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                  Back to {zone.label} Overview
                </Link>
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <Link to="/watch/overview">
                <ArrowLeft className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                Return to Command Overview
              </Link>
            </Button>
          </div>
        </div>
      </PageContainer>
    </div>
  );
}
