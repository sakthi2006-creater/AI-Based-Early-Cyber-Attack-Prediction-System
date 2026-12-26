# CYBERSHIELD AI 2.0 — WATCH Workspace Specification

> **Phase:** Phase 4 – WATCH Workspace Implementation  
> **Zones & Routes:** `/watch/overview` (Phase 3), `/watch/live-network`, `/watch/topology`, `/watch/traffic`

## 1. Implemented Workspaces
1. **Live Network (`/watch/live-network`)**: Deterministic flow stream (`DEMO STREAM` / `DEMO DATA`), pause/resume display toggle, summary strip, direction & protocol pills, multi-field filters (search, source IP, dest IP, protocol, severity, time range), pagination, CSV export, and contextual `NetworkEventInspector` linking to `TRACE`, `DETECT`, and `Network Topology`.
2. **Network Topology (`/watch/topology`)**: Dedicated full-width topology workspace **reusing** `NetworkIntelligenceMap` and `NetworkEntityDetails` with node-type filter chips (`All Types`, `Gateway`, `Servers`, `Workstations`, `Databases`, `Sensors`, `External`), node status counts, zoom/pan, search, status filters, and keyboard-accessible selection.
3. **Traffic Streams (`/watch/traffic`)**: Single-source-of-truth analytics where KPI cards, inbound/outbound `AreaChart`, protocol `BarChart`, direction totals, and sortable/searchable/paginated records table all derive from the exact same `baseEvents` array (`DEMO DATASET` filtered by `1H`/`6H`/`24H`/`7D` or `IMPORTED FILE / LOCAL SESSION` from `CsvImportPanel`).

## 2. Legacy Migration Notes
- Local CSV parsing logic from legacy `src/components/DataEntryPanel.tsx` has been upgraded and migrated into `src/services/network/csvImportService.ts` + `src/components/traffic/CsvImportPanel.tsx`.
- Legacy `src/pages/Index.tsx` and `src/components/DataEntryPanel.tsx` remain preserved on disk pending migration of manual entry analysis into **Phase 5 – DETECT**.
