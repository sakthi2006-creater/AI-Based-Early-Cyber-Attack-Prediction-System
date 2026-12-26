import * as React from "react";
import { NavLink } from "react-router-dom";
import { Menu, Shield } from "lucide-react";
import { ADMINISTRATION_ZONE, PRIMARY_ZONES, type ZoneId } from "@/app/navigation/registry";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface MobileZoneDrawerProps {
  activeZoneId: ZoneId;
}

export function MobileZoneDrawer({ activeZoneId }: MobileZoneDrawerProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="lg:hidden h-9 w-9 shrink-0 border-border bg-surface-sunken"
          aria-label="Open Mission Control navigation"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" aria-describedby={undefined} className="w-[300px] sm:w-[340px] border-border bg-background p-0 flex flex-col">
        <SheetHeader className="border-b border-border px-4 py-3 text-left">
          <SheetTitle className="flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground">
            <Shield className="h-4 w-4 text-cs-blue" aria-hidden="true" />
            <span>CYBERSHIELD AI 2.0</span>
          </SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {[...PRIMARY_ZONES, ADMINISTRATION_ZONE].map((zone) => {
            const isZoneActive = zone.id === activeZoneId;
            return (
              <div key={zone.id} className="space-y-1.5">
                <div className="flex items-center gap-2 px-2">
                  <span className={cn("font-mono text-[10px]", isZoneActive ? "text-cs-electric" : "text-muted-foreground")}>
                    {zone.code}
                  </span>
                  <span
                    className={cn(
                      "text-[11px] font-semibold tracking-wider uppercase",
                      isZoneActive ? "text-cs-electric" : "text-muted-foreground",
                    )}
                  >
                    {zone.label}
                  </span>
                </div>
                <div className="space-y-0.5">
                  {zone.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.id}
                        to={item.route}
                        end={item.route === "/administration"}
                        onClick={() => setOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            "flex items-center gap-2.5 rounded-md px-3 min-h-[44px] text-xs font-medium transition-colors",
                            isActive
                              ? "bg-cs-blue/15 text-cs-electric border border-cs-blue/40"
                              : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground",
                          )
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{item.name}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}
