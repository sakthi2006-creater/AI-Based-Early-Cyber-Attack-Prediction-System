import * as React from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock, Shield } from "lucide-react";
import { ADMINISTRATION_ZONE, PRIMARY_ZONES, type ZoneId } from "@/app/navigation/registry";
import { cn } from "@/lib/utils";

interface SocSidebarProps {
  activeZoneId: ZoneId;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

function SidebarClock() {
  const [now, setNow] = React.useState(() => new Date());

  React.useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timeLabel = now.toLocaleTimeString(undefined, {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const tzLabel =
    Intl.DateTimeFormat(undefined, { timeZoneName: "short" })
      .formatToParts(now)
      .find((p) => p.type === "timeZoneName")?.value ?? "LOCAL";

  return (
    <div className="mx-3 mb-3 rounded-xl border border-[#1E3252] bg-[#0B172A]/90 px-3.5 py-2.5 shrink-0">
      <div className="flex items-center gap-2 text-[11px] text-[#A3ADC0]">
        <Clock className="h-3.5 w-3.5 text-[#7695FF] shrink-0" aria-hidden="true" />
        <span className="truncate">{dateLabel}</span>
      </div>
      <div className="mt-1 flex items-baseline gap-1.5 font-mono">
        <span className="text-[19px] font-semibold tracking-tight text-[#EDF2FA] tabular-nums">{timeLabel}</span>
        <span className="text-[11px] font-medium text-[#7695FF]">{tzLabel}</span>
      </div>
    </div>
  );
}

/**
 * Reference-matched CYBERSHIELD AI 2.0 Left Navigation Sidebar (#081321).
 * Preserves `nav[aria-label="Mission Control Zones"]` and `01 WATCH`..`05 INSIGHTS`
 * accessible link names with `aria-current="page"`.
 */
export function SocSidebar({ activeZoneId, collapsed, onToggleCollapse }: SocSidebarProps) {
  const location = useLocation();
  const [openGroups, setOpenGroups] = React.useState<Record<string, boolean>>(() => ({
    [activeZoneId]: true,
    administration: false,
  }));

  React.useEffect(() => {
    setOpenGroups((prev) => ({ ...prev, [activeZoneId]: true }));
  }, [activeZoneId]);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside
      aria-label="Enterprise SOC Sidebar"
      className={cn(
        "hidden lg:flex flex-col shrink-0 border-r border-[#1A2B45] bg-[#081321] transition-[width] duration-200 ease-out sticky top-0 h-screen z-40",
        collapsed ? "w-[72px]" : "w-[244px]",
      )}
    >
      {/* Brand Lockup */}
      <div
        className={cn(
          "h-16 flex items-center justify-between px-4 shrink-0 border-b border-[#14233A]",
          collapsed && "justify-center px-2",
        )}
      >
        <Link to="/watch/overview" className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#4E79FF]/25 to-[#1E3A8A]/40 border border-[#4E79FF]/50 shrink-0">
            <Shield className="h-5 w-5 text-[#7695FF]" aria-hidden="true" />
          </div>
          {!collapsed && (
            <div className="leading-[1.1] min-w-0">
              <div className="text-[15px] font-bold tracking-[0.02em] text-[#EDF2FA] whitespace-nowrap">
                CYBERSHIELD
              </div>
              <div className="text-[12px] font-semibold tracking-[0.14em] text-[#7695FF] mt-0.5">
                AI 2.0
              </div>
            </div>
          )}
        </Link>
        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            className="h-7 w-7 rounded-lg flex items-center justify-center text-[#A3ADC0] hover:text-[#EDF2FA] hover:bg-[#14243D] transition-colors shrink-0"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Primary Five-Zone Navigation */}
      <div className="flex-1 overflow-y-auto py-3 px-2.5 space-y-1">
        <nav aria-label="Mission Control Zones" className="space-y-1">
          {PRIMARY_ZONES.map((zone) => {
            const isZoneActive = zone.id === activeZoneId;
            const isExpanded = !collapsed && !!openGroups[zone.id];
            const ZoneIcon = zone.items[0].icon;

            return (
              <div key={zone.id} className="pb-1 border-b border-[#132238]/80 last:border-b-0">
                <div className="flex items-center">
                  <NavLink
                    to={zone.defaultRoute}
                    aria-current={isZoneActive ? "page" : undefined}
                    title={collapsed ? `${zone.code} ${zone.label}` : undefined}
                    className={cn(
                      "group flex-1 flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-[14px] font-semibold tracking-wide transition-colors min-w-0",
                      collapsed && "justify-center px-0",
                      isZoneActive ? "text-[#7695FF]" : "text-[#A3ADC0] hover:text-[#EDF2FA] hover:bg-[#101F36]",
                    )}
                  >
                    <ZoneIcon
                      className={cn(
                        "h-[17px] w-[17px] shrink-0",
                        isZoneActive ? "text-[#4E79FF]" : "text-[#8FA0BC] group-hover:text-[#EDF2FA]",
                      )}
                      aria-hidden="true"
                    />
                    {!collapsed && (
                      <span className="truncate">
                        <span className="sr-only">{zone.code} </span>
                        {zone.label}
                      </span>
                    )}
                  </NavLink>
                  {!collapsed && (
                    <button
                      type="button"
                      onClick={() => toggleGroup(zone.id)}
                      aria-label={`Toggle ${zone.label} navigation`}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-[#7D8FA9] hover:text-[#EDF2FA] hover:bg-[#101F36] transition-colors shrink-0"
                    >
                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                  )}
                </div>

                {isExpanded && (
                  <div className="mt-0.5 space-y-0.5 pl-1 pb-1.5">
                    {zone.items.map((item) => {
                      const ItemIcon = item.icon;
                      const isItemActive =
                        location.pathname === item.route || location.pathname.startsWith(`${item.route}/`);
                      return (
                        <Link
                          key={item.id}
                          to={item.route}
                          className={cn(
                            "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[14px] font-medium transition-all truncate",
                            isItemActive
                              ? "bg-gradient-to-r from-[#1A43A8] to-[#132E73] text-[#EDF2FA] border border-[#4E79FF]/50 shadow-[inset_2px_0_0_#7695FF]"
                              : "text-[#B6C2D6] border border-transparent hover:bg-[#101F36] hover:text-[#EDF2FA]",
                          )}
                        >
                          <ItemIcon
                            className={cn("h-4 w-4 shrink-0", isItemActive ? "text-[#EDF2FA]" : "text-[#8396B5]")}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Administration Group */}
        <div className="pt-2 border-t border-[#1A2B45]">
          {!collapsed ? (
            <>
              <button
                type="button"
                onClick={() => toggleGroup("administration")}
                className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[14px] font-medium text-[#A3ADC0] hover:text-[#EDF2FA] hover:bg-[#101F36] transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {React.createElement(ADMINISTRATION_ZONE.items[1].icon, {
                    className: "h-[17px] w-[17px] text-[#8FA0BC] shrink-0",
                    "aria-hidden": true,
                  })}
                  <span className="truncate">Administration</span>
                </span>
                {openGroups.administration ? (
                  <ChevronUp className="h-4 w-4 text-[#7D8FA9]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#7D8FA9]" />
                )}
              </button>
              {openGroups.administration && (
                <div className="mt-0.5 space-y-0.5 pl-2 pb-1">
                  {ADMINISTRATION_ZONE.items.map((item) => {
                    const Icon = item.icon;
                    const isActive =
                      item.route === "/administration"
                        ? location.pathname === "/administration"
                        : location.pathname.startsWith(item.route);
                    return (
                      <Link
                        key={item.id}
                        to={item.route}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
                          isActive
                            ? "bg-[#163682] text-[#EDF2FA]"
                            : "text-[#A3ADC0] hover:bg-[#101F36] hover:text-[#EDF2FA]",
                        )}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.name}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <Link
              to="/administration/settings"
              title="Administration"
              className="flex items-center justify-center rounded-lg py-2 text-[#A3ADC0] hover:text-[#EDF2FA] hover:bg-[#101F36] transition-colors"
            >
              {React.createElement(ADMINISTRATION_ZONE.items[1].icon, { className: "h-4 w-4", "aria-hidden": true })}
            </Link>
          )}
        </div>
      </div>

      {/* Expand Toggle when Collapsed */}
      {collapsed && (
        <div className="p-2 border-t border-[#1A2B45] flex justify-center shrink-0">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#A3ADC0] hover:text-[#EDF2FA] hover:bg-[#14243D] transition-colors"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Reference Bottom Live Clock Panel */}
      {!collapsed && <SidebarClock />}
    </aside>
  );
}
