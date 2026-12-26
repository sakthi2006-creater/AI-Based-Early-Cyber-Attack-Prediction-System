# CYBERSHIELD AI 2.0 — Reporting, Analytics & Export Architecture (Phase 15)

## Overview

Phase 15 upgrades the `INSIGHTS` workspace (`/insights/reports` and `/insights/analytics`) to genuine PostgreSQL-backed reporting, timezone-aware analytics, formula-safe CSV exports, and multi-page vector PDF exports via ReportLab.

No new database tables or Alembic migrations were required; all reports aggregate directly from existing canonical tables (`security_alerts`, `network_flows`, `incidents`, `evidence_items`, `action_approval_requests`, `playbook_sessions`, `ml_predictions`, `audit_logs`).

## Backend Architecture (`backend/app/reporting/`)

- `timezone.py`: IANA validation via Python `zoneinfo` (`tzdata 2026.6`), half-open `[start_utc, end_utc)` bounds conversion, local timestamp formatting, and `hour` / `day` / `week` / `month` bucketing in the requested reporting timezone.
- `schemas.py`: Pydantic v2 request/response contracts for all 7 report categories (`security-overview`, `detection-activity`, `incident-summary`, `alert-triage`, `network-traffic`, `investigation-evidence`, `response-workflow`).
- `csv_exporter.py`: UTF-8 CSV streaming with spreadsheet formula-injection neutralization (`'`, preserving legitimate numeric negatives like `-42`) and safe filename sanitization.
- `pdf_exporter.py`: Pure-Python in-memory ReportLab landscape A4 PDF generator (no temp files on disk) with CYBERSHIELD AI 2.0 header, metadata banner, summary metrics table, paginated records table with `repeatRows=1`, footer page numbering (`Page X of Y`), provenance, limitations, and unavailable metrics.
- `report_service.py`: Owner/admin-scoped PostgreSQL query builders returning honest `POSTGRESQL PERSISTED` provenance and explicit `unavailable_metrics` (`MTTD / MTTR`, `Financial impact`, `Blocked IP count`, `Supervised accuracy/F1`).

## REST API Endpoints (`/api/v1`)

| Method | Path | Permission | Audited Action |
|---|---|---|---|
| `GET` | `/reports` | `reports:read` | — |
| `POST` | `/reports/preview` | `reports:read` | `report.previewed` |
| `POST` | `/reports/export/csv` | `reports:export` | `report.exported_csv` |
| `POST` | `/reports/export/pdf` | `reports:export` | `report.exported_pdf` |
| `GET` | `/analytics/overview` | `analytics:read` | — |
| `GET` | `/analytics/trends` | `analytics:read` | — |
| `GET` | `/analytics/distributions` | `analytics:read` | — |
| `GET` | `/analytics/network` | `analytics:read` | — |

## Middleware Fix: CORS on Rate-Limited `429` Responses

In `backend/app/main.py`, Starlette executes middleware in LIFO order. `CORSMiddleware` was moved to be registered **last** (outermost) so allowed-origin requests continue to receive `Access-Control-Allow-Origin` and `expose_headers=["Content-Disposition", "X-Request-ID"]` even when `InMemoryRateLimitMiddleware` returns HTTP `429`.

Verified by regression test `test_rate_limit_429_preserves_cors_header_for_allowed_origin`.

## RBAC Matrix Additions

- `reports:read`: `super_admin`, `security_admin`, `security_analyst`, `read_only_analyst`
- `analytics:read`: `super_admin`, `security_admin`, `security_analyst`, `read_only_analyst`
- `reports:export`: `super_admin`, `security_admin`, `security_analyst` (**denied `403` for `read_only_analyst`**)

## Known Limitations

- Exports are bounded to `2000` rows per request (`200` rows rendered in PDF tables) to prevent unbounded memory consumption.
- `cybershield_ai` contains `0` labeled flows; supervised model accuracy/F1 metrics remain honestly unavailable.
- Deferred to **Phase 16**: Complete Security, Testing & QA (`FINAL_QA_REPORT.md`, `SECURITY_REVIEW.md`, `PERFORMANCE_REPORT.md`).

## Verification Status

See [PHASE15_FINAL_VERIFICATION_REPORT.md](PHASE15_FINAL_VERIFICATION_REPORT.md) (**Verdict: PASS**, `33/33` backend tests including `America/New_York` DST 23h/25h bounds, 10-page `pypdf` PDF inspection, and PostgreSQL multi-user data isolation).
