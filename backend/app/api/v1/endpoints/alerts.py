from __future__ import annotations

import json

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import desc, func, or_, select
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, require_permission
from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.rbac import role_has_permission
from app.db.base import utc_now
from app.db.models import Incident, IngestionBatch, SecurityAlert
from app.db.session import get_db
from app.schemas.alerts import (
    AlertPromoteResponse,
    AlertSourceKind,
    AlertUpdateRequest,
    BatchEvaluationResponse,
    PaginatedAlertsResponse,
    SecurityAlertResponse,
    SecurityAlertStatus,
)
from app.services.audit_service import record_audit_event
from app.services.correlation_service import (
    VALID_ALERT_STATUSES,
    evaluate_ingestion_batch,
    promote_alert_to_incident,
)

router = APIRouter(prefix="/alerts", tags=["Security Alerts & Correlation"])


def alert_to_response(a: SecurityAlert, db: Session) -> SecurityAlertResponse:
    inc_public_id: str | None = None
    if a.incident_pk:
        inc_public_id = db.execute(select(Incident.incident_id).where(Incident.id == a.incident_pk)).scalar_one_or_none()
    return SecurityAlertResponse(
        alert_id=a.alert_id,
        dedup_key=a.dedup_key,
        correlation_group_id=a.correlation_group_id,
        source_kind=a.source_kind,  # type: ignore[arg-type]
        flow_id=a.flow_id,
        event_id=a.event_id,
        prediction_id=a.prediction_id,
        rule_ids=json.loads(a.rule_ids_json or "[]"),
        title=a.title,
        description=a.description,
        severity=a.severity,  # type: ignore[arg-type]
        status=a.status,  # type: ignore[arg-type]
        source_ip=a.source_ip,
        dest_ip=a.dest_ip,
        dest_port=a.dest_port,
        protocol=a.protocol,
        occurrence_count=a.occurrence_count,
        first_seen_at=a.first_seen_at,
        last_seen_at=a.last_seen_at,
        incident_id=inc_public_id,
        provenance=a.provenance,
        evidence=json.loads(a.evidence_json or "{}"),
        created_at=a.created_at,
        updated_at=a.updated_at,
    )


def _check_alert_access(alert: SecurityAlert, auth: AuthContext) -> None:
    if role_has_permission(auth.role_name, "ingestion:manage"):
        return
    if alert.owner_id is not None and alert.owner_id != auth.user.id:
        raise AppError("FORBIDDEN", "You do not have permission to access this alert.", status_code=403)


@router.get("", response_model=PaginatedAlertsResponse, summary="List persisted correlated security alerts")
def list_alerts(
    status: SecurityAlertStatus | None = Query(default=None),
    severity: str | None = Query(default=None),
    source_kind: AlertSourceKind | None = Query(default=None),
    ip: str | None = Query(default=None),
    correlation_group_id: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    auth: AuthContext = Depends(require_permission("alerts:read")),
    db: Session = Depends(get_db),
) -> PaginatedAlertsResponse:
    stmt = select(SecurityAlert)
    count_stmt = select(func.count(SecurityAlert.id))

    if not role_has_permission(auth.role_name, "ingestion:manage"):
        scope = or_(SecurityAlert.owner_id.is_(None), SecurityAlert.owner_id == auth.user.id)
        stmt = stmt.where(scope)
        count_stmt = count_stmt.where(scope)

    if status:
        stmt = stmt.where(SecurityAlert.status == status)
        count_stmt = count_stmt.where(SecurityAlert.status == status)
    if severity:
        stmt = stmt.where(SecurityAlert.severity == severity.lower())
        count_stmt = count_stmt.where(SecurityAlert.severity == severity.lower())
    if source_kind:
        stmt = stmt.where(SecurityAlert.source_kind == source_kind)
        count_stmt = count_stmt.where(SecurityAlert.source_kind == source_kind)
    if correlation_group_id:
        stmt = stmt.where(SecurityAlert.correlation_group_id == correlation_group_id)
        count_stmt = count_stmt.where(SecurityAlert.correlation_group_id == correlation_group_id)
    if ip:
        clean_ip = ip.strip()
        ip_filter = or_(SecurityAlert.source_ip == clean_ip, SecurityAlert.dest_ip == clean_ip)
        stmt = stmt.where(ip_filter)
        count_stmt = count_stmt.where(ip_filter)

    total = int(db.execute(count_stmt).scalar_one() or 0)
    rows = db.execute(
        stmt.order_by(desc(SecurityAlert.last_seen_at)).offset(offset).limit(limit)
    ).scalars().all()

    return PaginatedAlertsResponse(
        total=total,
        limit=limit,
        offset=offset,
        items=[alert_to_response(r, db) for r in rows],
    )


@router.get("/{alert_id}", response_model=SecurityAlertResponse, summary="Retrieve single security alert detail")
def get_alert_detail(
    alert_id: str,
    auth: AuthContext = Depends(require_permission("alerts:read")),
    db: Session = Depends(get_db),
) -> SecurityAlertResponse:
    alert = db.execute(select(SecurityAlert).where(SecurityAlert.alert_id == alert_id)).scalar_one_or_none()
    if alert is None:
        raise AppError("NOT_FOUND", f"Alert '{alert_id}' not found.", status_code=404)
    _check_alert_access(alert, auth)
    return alert_to_response(alert, db)


@router.patch("/{alert_id}", response_model=SecurityAlertResponse, summary="Triage persisted security alert")
def update_alert_status(
    alert_id: str,
    payload: AlertUpdateRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("alerts:triage")),
    db: Session = Depends(get_db),
) -> SecurityAlertResponse:
    if payload.status not in VALID_ALERT_STATUSES:
        raise AppError("INVALID_STATUS", f"Unsupported alert status '{payload.status}'.", status_code=400)
    alert = db.execute(select(SecurityAlert).where(SecurityAlert.alert_id == alert_id)).scalar_one_or_none()
    if alert is None:
        raise AppError("NOT_FOUND", f"Alert '{alert_id}' not found.", status_code=404)
    _check_alert_access(alert, auth)

    prev = alert.status
    alert.status = payload.status
    alert.updated_at = utc_now()
    record_audit_event(
        db,
        action_type="alert.triaged",
        entity_type="security_alert",
        entity_id=alert.alert_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
        metadata={"previous_status": prev, "new_status": payload.status, "note": payload.note.strip()[:200]},
    )
    db.flush()
    return alert_to_response(alert, db)


@router.post("/{alert_id}/promote", response_model=AlertPromoteResponse, summary="Promote security alert to persistent Incident")
def promote_alert(
    alert_id: str,
    request: Request,
    auth: AuthContext = Depends(require_permission("incidents:write")),
    db: Session = Depends(get_db),
) -> AlertPromoteResponse:
    alert = db.execute(select(SecurityAlert).where(SecurityAlert.alert_id == alert_id)).scalar_one_or_none()
    if alert is None:
        raise AppError("NOT_FOUND", f"Alert '{alert_id}' not found.", status_code=404)
    _check_alert_access(alert, auth)

    alert, incident, created_new = promote_alert_to_incident(
        db,
        alert_id=alert_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        request_id=getattr(request.state, "request_id", None),
    )
    return AlertPromoteResponse(
        alert=alert_to_response(alert, db),
        incident_id=incident.incident_id,
        created_new=created_new,
    )


@router.post(
    "/evaluate-batch/{batch_id}",
    response_model=BatchEvaluationResponse,
    summary="Evaluate persisted Phase 11 ingestion batch into correlated security alerts",
)
def evaluate_batch_endpoint(
    batch_id: str,
    request: Request,
    auth: AuthContext = Depends(require_permission("alerts:triage")),
    db: Session = Depends(get_db),
) -> BatchEvaluationResponse:
    batch = db.execute(select(IngestionBatch).where(IngestionBatch.batch_id == batch_id)).scalar_one_or_none()
    if batch is None:
        raise AppError("NOT_FOUND", f"Ingestion batch '{batch_id}' not found.", status_code=404)
    if not role_has_permission(auth.role_name, "ingestion:manage") and batch.uploaded_by != auth.user.id:
        raise AppError("FORBIDDEN", "You do not have permission to evaluate this batch.", status_code=403)

    result = evaluate_ingestion_batch(
        db,
        batch=batch,
        settings=get_settings(),
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        request_id=getattr(request.state, "request_id", None),
    )
    return BatchEvaluationResponse(**result)
