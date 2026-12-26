import { NavLink } from "react-router-dom";
import { PRIMARY_ZONES, type ZoneId } from "@/app/navigation/registry";
import { cn } from "@/lib/utils";

interface ZoneNavigationProps {
  activeZoneId: ZoneId;
}

export function ZoneNavigation({ activeZoneId }: ZoneNavigationProps) {
  return (
    <nav aria-label="Mission Control Zones" className="hidden lg:flex items-center gap-1 shrink-0">
      {PRIMARY_ZONES.map((zone) => {
        const isActive = zone.id === activeZoneId;
        return (
          <NavLink
            key={zone.id}
            to={zone.defaultRoute}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "group relative flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold tracking-wider transition-colors",
              isActive
                ? "bg-cs-blue/15 text-cs-electric border border-cs-blue/45"
                : "text-muted-foreground border border-transparent hover:bg-surface-elevated hover:text-foreground",
            )}
          >
            <span
              className={cn(
                "font-mono text-[10px] tabular-nums",
                isActive ? "text-cs-blue" : "text-muted-foreground/70 group-hover:text-muted-foreground",
              )}
            >
              {zone.code}
            </span>
            <span>{zone.label}</span>
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute inset-x-2 -bottom-[9px] h-[2px] rounded-full bg-cs-blue"
              />
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
