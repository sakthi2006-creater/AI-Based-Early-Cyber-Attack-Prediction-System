import * as React from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Search, Shield } from "lucide-react";
import { getNavItemByPath, getZoneByPath } from "@/app/navigation/registry";
import { useMissionControl } from "@/app/providers/missionControlState";
import { LoadingState, PageContainer } from "@/components/foundation";
import { SocSidebar } from "@/components/navigation/SocSidebar";
import { ContextNavigation } from "@/components/navigation/ContextNavigation";
import { MobileZoneDrawer } from "@/components/navigation/MobileZoneDrawer";
import { GlobalCommandPalette } from "@/components/command/GlobalCommandPalette";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { UserMenu } from "@/components/layout/UserMenu";
import { GlobalEventStrip } from "@/components/layout/GlobalEventStrip";
import { Button } from "@/components/ui/button";

export function MissionControlShell() {
  const location = useLocation();
  const activeZone = getZoneByPath(location.pathname);
  const activeItem = getNavItemByPath(location.pathname);
  const { setCommandPaletteOpen } = useMissionControl();
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);

  const isCommandOverview = location.pathname === "/watch/overview" || location.pathname === "/";
  const headerTitle = isCommandOverview
    ? "Cyber Defense Command Center"
    : activeItem?.name ?? activeZone.label;
  const headerSubtitle = isCommandOverview
    ? "Network intelligence · Threat operations"
    : `${activeZone.label} workspace · ${activeZone.description ?? "Security operations"}`;

  return (
    <div className="min-h-screen flex bg-[#0B1220] text-[#EDF2FA]">
      {/* Reference-matched Left Navigation Sidebar (#081321) */}
      <SocSidebar
        activeZoneId={activeZone.id}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Global Top Command Header */}
        <header className="sticky top-0 z-30 border-b border-[#1E2E47] bg-[#0B1220]/95 backdrop-blur-md">
          <div className="mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-6 h-16 flex items-center justify-between gap-3">
            {/* Left: Mobile Drawer + Brand (mobile) + Vertical Blue Accent Title */}
            <div className="flex items-center gap-3 min-w-0">
              <MobileZoneDrawer activeZoneId={activeZone.id} />

              <Link to="/watch/overview" className="flex lg:hidden items-center gap-2 shrink-0">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#4E79FF]/50 bg-[#4E79FF]/15 shrink-0">
                  <Shield className="h-4 w-4 text-[#7695FF]" aria-hidden="true" />
                </div>
                <span className="text-sm font-bold tracking-tight text-[#EDF2FA] whitespace-nowrap">
                  CYBER<span className="text-[#7695FF]">SHIELD</span>
                </span>
              </Link>

              <div className="hidden lg:flex items-center gap-3 min-w-0">
                <span className="h-8 w-[3px] rounded-full bg-[#4E79FF] shrink-0" aria-hidden="true" />
                <div className="min-w-0 leading-tight">
                  <div className="text-[20px] xl:text-[22px] font-semibold tracking-[-0.02em] text-[#EDF2FA] truncate">
                    {headerTitle}
                  </div>
                  <div className="text-[12px] text-[#A3ADC0] truncate mt-0.5">{headerSubtitle}</div>
                </div>
              </div>
            </div>

            {/* Right: Search Command Bar, Bell, User Avatar & Role */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCommandPaletteOpen(true)}
                aria-label="Open global command palette"
                className="h-9 gap-2.5 rounded-full border-[#293851] bg-[#101C30] hover:bg-[#182844] text-[#A3ADC0] hover:text-[#EDF2FA] px-3 sm:px-4 sm:w-[230px] xl:w-[260px] justify-start shrink-0"
              >
                <Search className="h-3.5 w-3.5 shrink-0 text-[#8FA0BC]" aria-hidden="true" />
                <span className="hidden sm:inline text-[13px] truncate">Search anything… (Cmd + K)</span>
              </Button>

              <NotificationCenter />
              <UserMenu />
            </div>
          </div>

          {/* Mobile/Tablet Contextual Nav (hidden on desktop where sidebar renders active children) */}
          <ContextNavigation zone={activeZone} />
        </header>

        {/* Quiet Single-Line Telemetry Event Strip */}
        {!isCommandOverview && <GlobalEventStrip />}

        {/* Main Workspace */}
        <main className="flex-1 min-w-0">
          <React.Suspense
            fallback={
              <PageContainer>
                <LoadingState label="Loading workspace..." description="Preparing Mission Control module." />
              </PageContainer>
            }
          >
            <div key={location.pathname} className="soc-page-enter">
              <Outlet />
            </div>
          </React.Suspense>
        </main>
      </div>

      <GlobalCommandPalette />
    </div>
  );
}
