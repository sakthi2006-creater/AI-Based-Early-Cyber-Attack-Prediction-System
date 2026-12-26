# CYBERSHIELD AI 2.0 — Cyber Defense Command Center Specification

> **Route:** `/watch/overview`  
> **Redesign Completed:** Post-Phase 5 Visual Redesign  
> **Source Files:** `src/pages/watch/CommandOverviewPage.tsx`, `src/components/overview/*`

## 1. Visual Architecture (Non-SaaS Operations Center)
1. **Security Command Header (`CommandCenterHeader.tsx`):** Compact single-row defense bar with `CYBER DEFENSE COMMAND CENTER`, posture pill (`ELEVATED`), `DEMO DATA` / `DEMO FIXTURE` provenance, inline micro-telemetry links (`FLOWS`, `ANOM`, `CRIT`, `INC`) replacing oversized KPI cards, and quick `Command` palette trigger.
2. **Centerpiece — Network Intelligence Field (`NetworkIntelligenceMap.tsx` + `NetworkEntityDetails.tsx`):**
   - Dominant `xl:col-span-8 2xl:col-span-9` interactive SVG topology canvas (`480px` tall on desktop, expandable to full width via toolbar toggle).
   - 4 architectural zone lanes (`01 • External`, `02 • Perimeter`, `03 • DMZ / Core`, `04 • Restricted`).
   - Directional SVG arrow markers (`marker-end`) in Signal Blue (`#4E79FF`), Warning Amber (`#E8B45B`), and Threat Red (`#F05C6C`).
   - Connected-neighbor & path highlighting on selection, zoom/pan/reset, host/IP search, status filter chips, and keyboard-accessible selection.
3. **Situation Deck (`ThreatSituationPanel.tsx` + `LiveEventStreamPanel.tsx`):**
   - Left (`5 cols`): Full-label indicator category bars + compact 4-state Incident Lifecycle strip (`Open`, `Investigating`, `Contained`, `Resolved`).
   - Right (`7 cols`): Severity-filterable operational event feed; clicking any event highlights and selects its source host on the Network Intelligence Field.
4. **Telemetry & Infrastructure Row (`TrafficAnalytics.tsx` + `InfrastructureStatusPanel.tsx`):**
   - Left (`7 cols`): `1H` / `6H` / `24H` / `7D` inbound/outbound flow trends & protocol breakdown.
   - Right (`5 cols`): `DEMO INFRASTRUCTURE` group counts derived directly from `snapshot.nodes` + flagged endpoints linking to `TRACE`.

## 2. Data Integrity
All sections consume the single coherent deterministic fixture `getDemoOverviewSnapshot()` (RFC 5737 / RFC 1918 IPs). No fake live monitoring, firewall blocking, or trained ML metrics are shown.
