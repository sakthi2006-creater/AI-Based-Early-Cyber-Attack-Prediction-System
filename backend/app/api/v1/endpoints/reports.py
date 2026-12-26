from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, require_permission
from app.db.session import get_db
from app.reporting.csv_exporter import render_csv_bytes, sanitize_filename
from app.reporting.pdf_exporter import render_pdf_bytes
from app.reporting.report_service import (
    REPORT_CATEGORIES,
    build_report,
    compute_analytics_distributions,
    compute_analytics_network,
    compute_analytics_overview,
    compute_analytics_trends,
)
from app.reporting.schemas import Granularity, ReportCategoryMeta, ReportPreviewResponse, ReportRequest
from app.services.audit_service import record_audit_event

router = APIRouter(tags=["Reports & Analytics"])


@router.get("/reports", response_model=list[ReportCategoryMeta], summary="List available report categories")
def list_report_categories(
    _auth: AuthContext = Depends(require_permission("reports:read")),
) -> list[ReportCategoryMeta]:
    return REPORT_CATEGORIES


@router.post("/reports/preview", response_model=ReportPreviewResponse, summary="Generate PostgreSQL-backed report preview")
def preview_report(
    payload: ReportRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("reports:read")),
    db: Session = Depends(get_db),
) -> ReportPreviewResponse:
    report = build_report(db, auth, payload)
    record_audit_event(
        db,
        action_type="report.previewed",
        entity_type="report",
        entity_id=report.report_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
        metadata={"category": report.category, "timezone": report.reporting_timezone, "total_rows": report.total_rows},
    )
    return report


@router.post("/reports/export/csv", summary="Export report as safe UTF-8 CSV")
def export_report_csv(
    payload: ReportRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("reports:export")),
    db: Session = Depends(get_db),
) -> Response:
    export_req = payload.model_copy(update={"limit": 2000, "offset": 0})
    report = build_report(db, auth, export_req)
    data = render_csv_bytes(report.columns, report.rows)
    filename = sanitize_filename(f"cybershield-{report.category}-{report.reporting_timezone}", "csv")
    record_audit_event(
        db,
        action_type="report.exported_csv",
        entity_type="report",
        entity_id=report.report_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
        metadata={"category": report.category, "timezone": report.reporting_timezone, "row_count": len(report.rows)},
    )
    return Response(
        content=data,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/reports/export/pdf", summary="Export report as professional multi-page PDF")
def export_report_pdf(
    payload: ReportRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("reports:export")),
    db: Session = Depends(get_db),
) -> Response:
    export_req = payload.model_copy(update={"limit": 200, "offset": 0})
    report = build_report(db, auth, export_req)
    data = render_pdf_bytes(report)
    filename = sanitize_filename(f"cybershield-{report.category}-{report.reporting_timezone}", "pdf")
    record_audit_event(
        db,
        action_type="report.exported_pdf",
        entity_type="report",
        entity_id=report.report_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
        metadata={"category": report.category, "timezone": report.reporting_timezone, "row_count": len(report.rows)},
    )
    return Response(
        content=data,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/analytics/overview", summary="PostgreSQL-backed analytics overview counts")
def analytics_overview(
    timezone: str = Query(default="UTC"),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
    severity: str | None = Query(default=None),
    source_kind: str | None = Query(default=None),
    protocol: str | None = Query(default=None),
    auth: AuthContext = Depends(require_permission("analytics:read")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return compute_analytics_overview(
        db,
        auth,
        tz_name=timezone,
        start_date=start_date,
        end_date=end_date,
        severity=severity,
        source_kind=source_kind,
        protocol=protocol,
    )


@router.get("/analytics/trends", summary="Timezone-aware analytics time-series trends")
def analytics_trends(
    timezone: str = Query(default="UTC"),
    granularity: Granularity = Query(default="day"),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
    auth: AuthContext = Depends(require_permission("analytics:read")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return compute_analytics_trends(
        db,
        auth,
        tz_name=timezone,
        granularity=granularity,
        start_date=start_date,
        end_date=end_date,
    )


@router.get("/analytics/distributions", summary="PostgreSQL-backed security distributions")
def analytics_distributions(
    timezone: str = Query(default="UTC"),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
    severity: str | None = Query(default=None),
    source_kind: str | None = Query(default=None),
    auth: AuthContext = Depends(require_permission("analytics:read")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return compute_analytics_distributions(
        db,
        auth,
        tz_name=timezone,
        start_date=start_date,
        end_date=end_date,
        severity=severity,
        source_kind=source_kind,
    )


@router.get("/analytics/network", summary="PostgreSQL-backed network protocol & volume analytics")
def analytics_network(
    timezone: str = Query(default="UTC"),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
    protocol: str | None = Query(default=None),
    auth: AuthContext = Depends(require_permission("analytics:read")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return compute_analytics_network(
        db,
        auth,
        tz_name=timezone,
        start_date=start_date,
        end_date=end_date,
        protocol=protocol,
    )
