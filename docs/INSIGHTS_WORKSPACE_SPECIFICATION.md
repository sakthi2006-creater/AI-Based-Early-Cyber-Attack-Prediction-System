# CYBERSHIELD AI 2.0 — INSIGHTS & Administration Specification (Phase 8)

## Overview

Phase 8 completes the **INSIGHTS** operational zone (`05 INSIGHTS`) and the **Administration** foundation routes, using the approved **Midnight Navy + Signal Blue + Threat Red** visual identity and the single shared `NetworkSessionProvider` state.

## Routes Implemented

| Zone | Route | Component | Status |
|---|---|---|---|
| INSIGHTS | `/insights/intelligence` | `ThreatIntelligencePage` | `active-demo` |
| INSIGHTS | `/insights/reports` | `SecurityReportsPage` | `active-demo` |
| INSIGHTS | `/insights/model-performance` | `ModelPerformancePage` | `active-demo` |
| INSIGHTS | `/insights/analytics` | `AnalyticsPage` | `active-demo` |
| ADMINISTRATION | `/administration` | `UserProfilePage` | `active-demo` |
| ADMINISTRATION | `/administration/settings` | `SystemSettingsPage` | `active-demo` |
| ADMINISTRATION | `/administration/audit-logs` | `AuditLogsPage` | `active-demo` |

## Data Integrity & Provenance Rules

- **Threat Intelligence (`/insights/intelligence`):**
  - Locally observed IPv4 indicators are derived strictly from session `flows`, `detections`, and `incidents`.
  - Analysts can add validated local indicators (`ipv4`, `domain`, `sha256`).
  - Displays `INSUFFICIENT DATA — External feeds not connected`; no external reputation, geolocation, or feed lookups are performed or fabricated.
  - Deep-links IPv4 indicators to `/trace/ip-investigation?ip=` and `/trace/explorer?ip=`.
- **Security Reports (`/insights/reports`):**
  - Supports 7 categories: Security Overview, Detection Activity, Incident Summary, Alert Triage, Network Traffic, Investigation & Evidence, and Response Workflow.
  - Computed directly from `NetworkSessionContext` with zero fabricated counts or MTTD/MTTR values.
  - Explicitly labelled `DEMO / SESSION REPORT` with listed limitations. Supports JSON, CSV, and `window.print()`.
- **Model Performance (`/insights/model-performance`):**
  - Displays `NO TRAINED MODEL AVAILABLE` and `MODEL EVALUATION NOT CONNECTED`.
  - Renders 8 planned evaluation metric placeholders (`—`) with zero fabricated accuracy/F1/ROC-AUC percentages.
  - Links directly to `/detect/ml-lab` (Phase 12 target for genuine scikit-learn models).
- **Analytics (`/insights/analytics`):**
  - Recharts bar visualizations for Detection Severity, Protocol Distribution, and Incident Lifecycle, plus Alert Triage & Approval summaries and CSV export.
  - Zero `Math.random()` usage; includes drill-down links to DETECT, WATCH, and RESPOND.
- **Administration (`/administration`, `/administration/settings`, `/administration/audit-logs`):**
  - **User Profile:** Explicitly labelled `UNAUTHENTICATED DEMO SESSION` with editable local display alias only (RBAC/Auth scheduled for Phase 10).
  - **System Settings:** Session-only UI preferences (density, default landing workspace, demo notices, browser notifications) with Reset to Defaults and read-only configuration status. No secrets or keys are stored.
  - **Audit Logs:** Explicitly labelled `SESSION ACTIVITY ONLY`, aggregating incident activity history and approval request decisions. Immutable server-side audit logging is scheduled for Phase 10.
