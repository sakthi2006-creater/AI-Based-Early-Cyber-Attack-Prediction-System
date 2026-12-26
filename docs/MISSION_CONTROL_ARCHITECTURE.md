# CYBERSHIELD AI 2.0 — Mission Control Architecture

> **Phase:** Phase 2 – Mission Control Application Shell & Routing Architecture

## 1. Shell Composition

`MissionControlShell` (`src/components/layout/MissionControlShell.tsx`) provides a full-width operational workspace without a conventional left sidebar:

1. **Primary Header:**
   - Mobile drawer trigger (`MobileZoneDrawer`) on `< md` viewports.
   - Brand identity (`CYBERSHIELD AI 2.0`) linking to `/watch/overview`.
   - Horizontal 5-zone Mission Control selector (`ZoneNavigation`: `01 WATCH`, `02 DETECT`, `03 TRACE`, `04 RESPOND`, `05 INSIGHTS`).
   - Global search trigger (`Ctrl+K` / `Cmd+K` → `GlobalCommandPalette`).
   - Honest system & telemetry health (`SystemStatusIndicator` + `DemoDataBadge`).
   - `NotificationCenter` popover (typed `NotificationItem[]` contract; honest empty state when disconnected).
   - `UserMenu` dropdown (links to `/administration`, `/administration/settings`, `/administration/audit-logs`; explicitly shows `Unauthenticated Session` until Phase 10 auth).
2. **Contextual Zone Bar (`ContextNavigation`):**
   - Renders sub-routes belonging strictly to the active zone, horizontally scrollable on narrow viewports.
3. **Global Event Strip (`GlobalEventStrip`):**
   - Compact operational strip (`role="region"`) ready for Phase 13 WebSocket events; displays honest `Not connected — awaiting authorized WebSocket telemetry (Phase 13)` when disconnected.
4. **Main Workspace (`<main>`):**
   - Wraps `<Outlet />` in `<React.Suspense>` with `LoadingState` fallback for lazy-loaded routes.

## 2. State & Provider Contracts (`MissionControlContext`)

`src/app/providers/MissionControlContext.tsx` centralizes:
- `SystemStatusSnapshot`: separates `appStatus` (`ready` | `processing`), `environmentMode` (`demo` | `production`), `telemetryConnection` (`connected` | `disconnected` | `not_configured`), and `backendHealth` (`healthy` | `degraded` | `unavailable`).
- `NotificationItem[]` & `GlobalEventItem[]`: typed arrays defaulting to `[]` until backend/WebSocket integration.
- Global `Ctrl+K` / `Cmd+K` keyboard listener for `GlobalCommandPalette`.
