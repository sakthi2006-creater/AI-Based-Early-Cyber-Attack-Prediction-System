# CYBERSHIELD AI 2.0 — Navigation Specification

> **Source of Truth:** `src/app/navigation/registry.ts`

## 1. Primary Operational Zones

| Code | Zone | Default Route | Purpose |
|---|---|---|---|
| `01` | **WATCH** | `/watch/overview` | Real-time network visibility, topology, and traffic streams |
| `02` | **DETECT** | `/detect/overview` | AI/ML anomaly detection, classification, and model laboratory |
| `03` | **TRACE** | `/trace/explorer` | Forensic flow search, IP dossiers, timelines, and evidence |
| `04` | **RESPOND** | `/respond/incidents` | Incident cases, playbooks, human approvals, and alert triage |
| `05` | **INSIGHTS** | `/insights/intelligence` | Threat intelligence, reports, model metrics, and analytics |

Administration (`ADM`) is accessible via `UserMenu` and `GlobalCommandPalette` without cluttering the 5-zone primary bar.

## 2. Responsive Behavior
- **Desktop (`>= 768px`):** Horizontal `ZoneNavigation` in header + `ContextNavigation` sub-bar.
- **Tablet:** Compact horizontal spacing with scrollable `ContextNavigation`.
- **Mobile (`< 768px`):** `MobileZoneDrawer` (`Sheet` overlay) with `min-h-[44px]` touch targets grouping all 5 zones + Administration, while keeping `ContextNavigation` accessible.

## 3. Keyboard & Accessibility
- `Ctrl+K` (Windows/Linux) or `Cmd+K` (macOS) toggles `GlobalCommandPalette`.
- `Escape` closes the palette; `↑`/`↓` and `Enter` navigate directly to any registered route.
- Active zone links set `aria-current="page"`.
