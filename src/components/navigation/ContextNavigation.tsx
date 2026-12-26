import { NavLink } from "react-router-dom";
import type { ZoneConfig } from "@/app/navigation/registry";
import { cn } from "@/lib/utils";

interface ContextNavigationProps {
  zone: ZoneConfig;
}

export function ContextNavigation({ zone }: ContextNavigationProps) {
  return (
    <div className="lg:hidden border-b border-border/60 bg-surface-sunken/75">
      <div className="mx-auto max-w-[1680px] px-3 sm:px-5">
        <nav
          aria-label={`${zone.label} Workspace Navigation`}
          className="flex items-center gap-1.5 overflow-x-auto py-2 no-scrollbar"
        >
          <span className="hidden sm:inline-flex items-center gap-1.5 pr-3 mr-1 border-r border-border/60 text-xs font-medium text-muted-foreground shrink-0">
            <span className="text-cs-electric font-mono">{zone.code}</span>
            <span>{zone.label}</span>
          </span>
          {zone.items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.id}
                to={item.route}
                end={item.route === "/administration"}
                className={({ isActive }) =>
                  cn(
                    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors shrink-0",
                    isActive
                      ? "bg-cs-blue/15 text-cs-electric"
                      : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
                  )
                }
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
