# CYBERSHIELD AI 2.0 — DETECT Workspace Specification

> **Phase:** Phase 5 – DETECT Workspace Implementation  
> **Routes:** `/detect/overview`, `/detect/anomalies`, `/detect/classification`, `/detect/ml-lab`

## 1. Workspaces
- **`/detect/overview` (`DetectOverviewPage`):** Analytical detection status, single-source summary strip, migrated & strictly validated `ManualAnalysisForm`, recent screening results, and explainable `DetectionDetailsPanel`.
- **`/detect/anomalies` (`AnomalyQueuePage`):** Multi-filter triage queue (`severity`, `status`, `protocol`, `flagged only`, `search`) with session-only review transitions (`New`, `Reviewing`, `Confirmed Indicator`, `False Positive`) and investigation notes.
- **`/detect/classification` (`AttackClassificationPage`):** Evidence-based category cards distinguishing `INDICATOR_FOUND`, `NO_INDICATOR`, and `INSUFFICIENT_TELEMETRY` (SQLi, Brute-force, DNS abuse).
- **`/detect/ml-lab` (`MlLaboratoryPage`):** Local CSV schema & missing-value inspection, planned model catalog (`Isolation Forest`, `Random Forest`, `Gradient Boosting`), disabled training trigger, and honest `NOT YET TRAINED` evaluation grid.

## 2. Shared Session Integration (`NetworkSessionProvider`)
- Connects demo flows, WATCH CSV imports (`TrafficStreamsPage`), and manual entries (`ManualAnalysisForm`) inside in-memory React context.
- Clearly marked as **session-only** — refreshing the browser resets imported flows, manual entries, and analyst review notes until PostgreSQL persistence (Phase 10).
