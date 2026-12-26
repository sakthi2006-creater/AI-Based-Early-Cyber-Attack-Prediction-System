from __future__ import annotations

import json

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, require_permission
from app.db.models import AuditLog
from app.db.session import get_db
from app.schemas.phase10 import AuditLogResponse, PaginatedAuditResponse

router = APIRouter(prefix="/audit", tags=["Audit Logs"])


@router.get("", response_model=PaginatedAuditResponse, summary="Read append-only server-side audit logs (audit:read)")
def list_audit_logs(
    action_type: str | None = Query(default=None, max_length=80),
    outcome: str | None = Query(default=None, max_length=24),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _auth: AuthContext = Depends(require_permission("audit:read")),
    db: Session = Depends(get_db),
) -> PaginatedAuditResponse:
    """Append-only audit trail. No PUT/PATCH/DELETE endpoints are exposed by policy."""
    base = select(AuditLog)
    count_stmt = select(func.count(AuditLog.id))
    if action_type:
        base = base.where(AuditLog.action_type == action_type)
        count_stmt = count_stmt.where(AuditLog.action_type == action_type)
    if outcome:
        base = base.where(AuditLog.outcome == outcome)
        count_stmt = count_stmt.where(AuditLog.outcome == outcome)

    total = int(db.execute(count_stmt).scalar_one())
    rows = db.execute(base.order_by(AuditLog.timestamp.desc()).offset(offset).limit(limit)).scalars().all()
    return PaginatedAuditResponse(
        total=total,
        limit=limit,
        offset=offset,
        items=[
            AuditLogResponse(
                id=r.id,
                timestamp=r.timestamp,
                actor_id=r.actor_id,
                actor_email=r.actor_email,
                action_type=r.action_type,
                entity_type=r.entity_type,
                entity_id=r.entity_id,
                outcome=r.outcome,
                request_id=r.request_id,
                metadata=json.loads(r.metadata_json or "{}"),
            )
            for r in rows
        ],
    )
