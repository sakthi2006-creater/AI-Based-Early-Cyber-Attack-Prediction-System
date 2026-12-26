from __future__ import annotations

import json

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.auth import AuthContext, require_permission
from app.core.exceptions import AppError
from app.db.base import utc_now
from app.db.models import (
    ActionApprovalRequest,
    AlertTriage,
    AuditLog,
    EvidenceItem,
    Incident,
    IncidentActivity,
    MLPrediction,
    NetworkFlow,
    PlaybookSession,
    SecurityAlert,
)
from app.core.rbac import SUPER_ADMIN, role_has_permission
from app.db.session import get_db
from app.schemas.alerts import SecurityAlertResponse
from app.schemas.phase10 import (
    AlertTriageResponse,
    AlertTriageUpdateRequest,
    ApprovalCreateRequest,
    ApprovalDecisionRequest,
    ApprovalResponse,
    EvidenceCreateRequest,
    EvidenceResponse,
    IncidentActivityResponse,
    IncidentCreateRequest,
    IncidentResponse,
    IncidentUpdateRequest,
    PlaybookSessionCreateRequest,
    PlaybookSessionResponse,
    PlaybookSessionUpdateRequest,
)
from app.services.audit_service import record_audit_event

router = APIRouter(tags=["Operational Persistence"])


def _incident_to_response(inc: Incident) -> IncidentResponse:
    return IncidentResponse(
        incident_id=inc.incident_id,
        title=inc.title,
        description=inc.description,
        severity=inc.severity,  # type: ignore[arg-type]
        status=inc.status,  # type: ignore[arg-type]
        related_ips=json.loads(inc.related_ips_json or "[]"),
        detection_ids=json.loads(inc.detection_ids_json or "[]"),
        created_at=inc.created_at,
        updated_at=inc.updated_at,
        activities=[
            IncidentActivityResponse(
                id=a.id,
                action=a.action,
                detail=a.detail,
                actor_id=a.actor_id,
                created_at=a.created_at,
            )
            for a in inc.activities
        ],
    )


# --- Incidents ---

@router.get("/incidents", response_model=list[IncidentResponse], summary="List persisted incidents")
def list_incidents(
    _auth: AuthContext = Depends(require_permission("incidents:read")),
    db: Session = Depends(get_db),
) -> list[IncidentResponse]:
    rows = db.execute(
        select(Incident).options(joinedload(Incident.activities)).order_by(Incident.updated_at.desc())
    ).unique().scalars().all()
    return [_incident_to_response(r) for r in rows]


@router.post("/incidents", response_model=IncidentResponse, status_code=201, summary="Create persisted incident")
def create_incident(
    payload: IncidentCreateRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("incidents:write")),
    db: Session = Depends(get_db),
) -> IncidentResponse:
    existing = db.execute(select(Incident).where(Incident.incident_id == payload.incident_id)).scalar_one_or_none()
    if existing is not None:
        raise AppError("DUPLICATE_INCIDENT", f"Incident '{payload.incident_id}' already exists.", status_code=409)

    inc = Incident(
        incident_id=payload.incident_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        severity=payload.severity,
        status=payload.status,
        related_ips_json=json.dumps(payload.related_ips),
        detection_ids_json=json.dumps(payload.detection_ids),
        created_by=auth.user.id,
    )
    db.add(inc)
    db.flush()

    db.add(IncidentActivity(
        incident_pk=inc.id,
        actor_id=auth.user.id,
        action="Incident created",
        detail=f"Created with status '{inc.status}' and severity '{inc.severity}'.",
    ))
    record_audit_event(
        db,
        action_type="incident.created",
        entity_type="incident",
        entity_id=inc.incident_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
        metadata={"severity": inc.severity, "status": inc.status},
    )
    db.flush()
    db.refresh(inc)
    return _incident_to_response(inc)


@router.patch("/incidents/{incident_id}", response_model=IncidentResponse, summary="Update persisted incident")
def update_incident(
    incident_id: str,
    payload: IncidentUpdateRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("incidents:write")),
    db: Session = Depends(get_db),
) -> IncidentResponse:
    inc = db.execute(
        select(Incident).options(joinedload(Incident.activities)).where(Incident.incident_id == incident_id)
    ).unique().scalar_one_or_none()
    if inc is None:
        raise AppError("NOT_FOUND", "Incident not found.", status_code=404)

    changes: list[str] = []
    if payload.title is not None and payload.title.strip() != inc.title:
        inc.title = payload.title.strip()
        changes.append("title updated")
    if payload.description is not None and payload.description.strip() != inc.description:
        inc.description = payload.description.strip()
        changes.append("description updated")
    if payload.status is not None and payload.status != inc.status:
        changes.append(f"status {inc.status} -> {payload.status}")
        inc.status = payload.status

    if changes:
        db.add(IncidentActivity(
            incident_pk=inc.id,
            actor_id=auth.user.id,
            action="Incident updated",
            detail=", ".join(changes),
        ))
        record_audit_event(
            db,
            action_type="incident.updated",
            entity_type="incident",
            entity_id=inc.incident_id,
            actor_id=auth.user.id,
            actor_email=auth.user.email,
            outcome="success",
            request_id=getattr(request.state, "request_id", None),
            metadata={"changes": changes},
        )
        db.flush()
        db.refresh(inc)
    return _incident_to_response(inc)


@router.get("/incidents/{incident_id}/dossier", summary="Unified incident investigation dossier")
def get_incident_dossier(
    incident_id: str,
    auth: AuthContext = Depends(require_permission("incidents:read")),
    db: Session = Depends(get_db),
) -> dict:
    inc = db.execute(
        select(Incident).options(joinedload(Incident.activities)).where(Incident.incident_id == incident_id)
    ).unique().scalar_one_or_none()
    if inc is None:
        raise AppError("NOT_FOUND", "Incident not found.", status_code=404)

    alerts = db.execute(
        select(SecurityAlert).where(SecurityAlert.incident_pk == inc.id).order_by(SecurityAlert.last_seen_at.desc()).limit(100)
    ).scalars().all()
    flow_ids = sorted({a.flow_id for a in alerts if a.flow_id})
    flows = (
        db.execute(select(NetworkFlow).where(NetworkFlow.flow_id.in_(flow_ids)).limit(100)).scalars().all()
        if flow_ids
        else []
    )
    predictions = (
        db.execute(select(MLPrediction).where(MLPrediction.flow_id.in_(flow_ids)).limit(100)).scalars().all()
        if flow_ids
        else []
    )
    evidence_rows = db.execute(
        select(EvidenceItem).where(EvidenceItem.incident_pk == inc.id).order_by(EvidenceItem.created_at.desc()).limit(100)
    ).scalars().all()
    approvals = db.execute(
        select(ActionApprovalRequest)
        .where((ActionApprovalRequest.incident_pk == inc.id) | (ActionApprovalRequest.incident_ref == inc.incident_id))
        .order_by(ActionApprovalRequest.created_at.desc())
        .limit(100)
    ).scalars().all()
    playbooks = db.execute(
        select(PlaybookSession).where(PlaybookSession.incident_ref == inc.incident_id).order_by(PlaybookSession.started_at.desc()).limit(50)
    ).scalars().all()

    audit_items: list[dict] = []
    if role_has_permission(auth.role_name, "audit:read"):
        entity_ids = [inc.incident_id, *[a.alert_id for a in alerts], *[e.evidence_id for e in evidence_rows], *[r.request_id for r in approvals]]
        audit_rows = db.execute(
            select(AuditLog).where(AuditLog.entity_id.in_(entity_ids)).order_by(AuditLog.timestamp.desc()).limit(100)
        ).scalars().all()
        audit_items = [
            {
                "id": ar.id,
                "timestamp": ar.timestamp.isoformat(),
                "actor_email": ar.actor_email,
                "action_type": ar.action_type,
                "entity_type": ar.entity_type,
                "entity_id": ar.entity_id,
                "outcome": ar.outcome,
            }
            for ar in audit_rows
        ]

    return {
        "incident": _incident_to_response(inc).model_dump(mode="json"),
        "alerts": [
            SecurityAlertResponse(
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
                incident_id=inc.incident_id,
                provenance=a.provenance,
                evidence=json.loads(a.evidence_json or "{}"),
                created_at=a.created_at,
                updated_at=a.updated_at,
            ).model_dump(mode="json")
            for a in alerts
        ],
        "flows": [
            {
                "flow_id": f.flow_id,
                "source_ip": f.source_ip,
                "dest_ip": f.dest_ip,
                "source_port": f.source_port,
                "dest_port": f.dest_port,
                "protocol": f.protocol,
                "timestamp": f.timestamp.isoformat(),
                "provenance": f.provenance,
            }
            for f in flows
        ],
        "ml_predictions": [
            {
                "prediction_id": p.prediction_id,
                "flow_id": p.flow_id,
                "prediction_label": p.prediction_label,
                "raw_score": p.raw_score,
                "threshold": p.threshold,
                "feature_schema_version": p.feature_schema_version,
                "provenance": p.provenance,
            }
            for p in predictions
        ],
        "evidence": [
            {
                "evidence_id": e.evidence_id,
                "item_type": e.item_type,
                "record_id": e.record_id,
                "source_ip": e.source_ip,
                "dest_ip": e.dest_ip,
                "provenance": e.provenance,
                "note": e.note,
                "incident_ref": inc.incident_id,
                "created_at": e.created_at.isoformat(),
            }
            for e in evidence_rows
        ],
        "approvals": [
            {
                "request_id": r.request_id,
                "incident_ref": r.incident_ref,
                "category": r.category,
                "description": r.description,
                "reason": r.reason,
                "status": r.status,
                "requested_by": r.requested_by,
                "reviewer_notes": r.reviewer_notes,
                "reviewed_at": r.reviewed_at.isoformat() if r.reviewed_at else None,
                "created_at": r.created_at.isoformat(),
            }
            for r in approvals
        ],
        "playbook_sessions": [
            {
                "session_id": s.session_id,
                "playbook_id": s.playbook_id,
                "incident_ref": s.incident_ref,
                "completed_steps": json.loads(s.completed_steps_json or "[]"),
                "notes": s.notes,
                "status": s.status,
                "started_at": s.started_at.isoformat(),
                "updated_at": s.updated_at.isoformat(),
            }
            for s in playbooks
        ],
        "audit_events": audit_items,
        "audit_restricted": not role_has_permission(auth.role_name, "audit:read"),
        "note": "RELATED SECURITY OBSERVATIONS — workflow dossier only; no automatic disruptive network actions executed.",
    }


# --- Evidence ---

@router.get("/evidence", response_model=list[EvidenceResponse], summary="List persisted evidence items")
def list_evidence(
    _auth: AuthContext = Depends(require_permission("evidence:read")),
    db: Session = Depends(get_db),
) -> list[EvidenceResponse]:
    rows = db.execute(select(EvidenceItem).order_by(EvidenceItem.created_at.desc())).scalars().all()
    inc_pks = {r.incident_pk for r in rows if r.incident_pk}
    inc_map: dict[str, str] = {}
    if inc_pks:
        for pk, pub_id in db.execute(select(Incident.id, Incident.incident_id).where(Incident.id.in_(inc_pks))).all():
            inc_map[pk] = pub_id
    return [
        EvidenceResponse(
            evidence_id=r.evidence_id,
            item_type=r.item_type,
            record_id=r.record_id,
            source_ip=r.source_ip,
            dest_ip=r.dest_ip,
            provenance=r.provenance,
            note=r.note,
            incident_ref=inc_map.get(r.incident_pk) if r.incident_pk else None,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.post("/evidence", response_model=EvidenceResponse, status_code=201, summary="Collect evidence item")
def create_evidence(
    payload: EvidenceCreateRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("evidence:write")),
    db: Session = Depends(get_db),
) -> EvidenceResponse:
    dup = db.execute(
        select(EvidenceItem).where(
            EvidenceItem.item_type == payload.item_type,
            EvidenceItem.record_id == payload.record_id,
        )
    ).scalar_one_or_none()
    if dup is not None:
        raise AppError("DUPLICATE_EVIDENCE", "This record is already collected as evidence.", status_code=409)

    linked_inc: Incident | None = None
    if payload.incident_ref:
        linked_inc = db.execute(select(Incident).where(Incident.incident_id == payload.incident_ref)).scalar_one_or_none()
        if linked_inc is None:
            raise AppError("NOT_FOUND", f"Incident '{payload.incident_ref}' not found.", status_code=404)

    item = EvidenceItem(
        evidence_id=payload.evidence_id,
        item_type=payload.item_type,
        record_id=payload.record_id,
        source_ip=payload.source_ip,
        dest_ip=payload.dest_ip,
        provenance=payload.provenance,
        note=payload.note.strip(),
        incident_pk=linked_inc.id if linked_inc else None,
        added_by=auth.user.id,
    )
    db.add(item)
    if linked_inc is not None:
        db.add(IncidentActivity(
            incident_pk=linked_inc.id,
            actor_id=auth.user.id,
            action="Evidence attached",
            detail=f"Attached {item.evidence_id} ({item.item_type}:{item.record_id}).",
        ))
    record_audit_event(
        db,
        action_type="evidence.added",
        entity_type="evidence",
        entity_id=item.evidence_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
        metadata={"item_type": item.item_type, "record_id": item.record_id, "incident_ref": payload.incident_ref},
    )
    db.flush()
    return EvidenceResponse(
        evidence_id=item.evidence_id,
        item_type=item.item_type,
        record_id=item.record_id,
        source_ip=item.source_ip,
        dest_ip=item.dest_ip,
        provenance=item.provenance,
        note=item.note,
        incident_ref=linked_inc.incident_id if linked_inc else None,
        created_at=item.created_at,
    )


@router.delete("/evidence/{evidence_id}", summary="Remove evidence item")
def delete_evidence(
    evidence_id: str,
    request: Request,
    auth: AuthContext = Depends(require_permission("evidence:write")),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    item = db.execute(select(EvidenceItem).where(EvidenceItem.evidence_id == evidence_id)).scalar_one_or_none()
    if item is None:
        raise AppError("NOT_FOUND", "Evidence item not found.", status_code=404)
    db.delete(item)
    record_audit_event(
        db,
        action_type="evidence.removed",
        entity_type="evidence",
        entity_id=evidence_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
    )
    return {"status": "deleted", "evidence_id": evidence_id}


# --- Alert Triage ---

@router.get("/alerts/triage", response_model=list[AlertTriageResponse], summary="List alert triage states")
def list_alert_triage(
    _auth: AuthContext = Depends(require_permission("alerts:read")),
    db: Session = Depends(get_db),
) -> list[AlertTriageResponse]:
    rows = db.execute(select(AlertTriage)).scalars().all()
    return [AlertTriageResponse(detection_id=r.detection_id, status=r.status, updated_at=r.updated_at) for r in rows]  # type: ignore[arg-type]


@router.put("/alerts/triage/{detection_id}", response_model=AlertTriageResponse, summary="Update alert triage state")
def update_alert_triage(
    detection_id: str,
    payload: AlertTriageUpdateRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("alerts:triage")),
    db: Session = Depends(get_db),
) -> AlertTriageResponse:
    row = db.execute(select(AlertTriage).where(AlertTriage.detection_id == detection_id)).scalar_one_or_none()
    if row is None:
        row = AlertTriage(detection_id=detection_id, status=payload.status, updated_by=auth.user.id)
        db.add(row)
    else:
        row.status = payload.status
        row.updated_by = auth.user.id
    record_audit_event(
        db,
        action_type="alert.triage_updated",
        entity_type="alert",
        entity_id=detection_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
        metadata={"status": payload.status},
    )
    db.flush()
    return AlertTriageResponse(detection_id=row.detection_id, status=row.status, updated_at=row.updated_at)  # type: ignore[arg-type]


# --- Action Approvals ---

@router.get("/approvals", response_model=list[ApprovalResponse], summary="List action approval requests")
def list_approvals(
    _auth: AuthContext = Depends(require_permission("approvals:read")),
    db: Session = Depends(get_db),
) -> list[ApprovalResponse]:
    rows = db.execute(select(ActionApprovalRequest).order_by(ActionApprovalRequest.created_at.desc())).scalars().all()
    return [
        ApprovalResponse(
            request_id=r.request_id,
            incident_ref=r.incident_ref,
            category=r.category,
            description=r.description,
            reason=r.reason,
            evidence_summary=r.evidence_summary,
            status=r.status,  # type: ignore[arg-type]
            requested_by=r.requested_by,
            reviewer_notes=r.reviewer_notes,
            reviewed_at=r.reviewed_at,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.post("/approvals", response_model=ApprovalResponse, status_code=201, summary="Submit approval request")
def create_approval(
    payload: ApprovalCreateRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("approvals:submit")),
    db: Session = Depends(get_db),
) -> ApprovalResponse:
    inc = db.execute(select(Incident).where(Incident.incident_id == payload.incident_ref)).scalar_one_or_none()
    req = ActionApprovalRequest(
        request_id=payload.request_id,
        incident_pk=inc.id if inc else None,
        incident_ref=payload.incident_ref,
        category=payload.category,
        description=payload.description.strip(),
        reason=payload.reason.strip(),
        evidence_summary=payload.evidence_summary.strip(),
        requested_by=auth.user.id,
        status="Pending Review",
    )
    db.add(req)
    record_audit_event(
        db,
        action_type="approval.submitted",
        entity_type="approval_request",
        entity_id=req.request_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
        metadata={"category": req.category, "incident_ref": req.incident_ref},
    )
    db.flush()
    return ApprovalResponse(
        request_id=req.request_id,
        incident_ref=req.incident_ref,
        category=req.category,
        description=req.description,
        reason=req.reason,
        evidence_summary=req.evidence_summary,
        status=req.status,  # type: ignore[arg-type]
        requested_by=req.requested_by,
        reviewer_notes=req.reviewer_notes,
        reviewed_at=req.reviewed_at,
        created_at=req.created_at,
    )


@router.post(
    "/approvals/{request_id}/decision",
    response_model=ApprovalResponse,
    summary="Review approval request (workflow only — no network action executed)",
)
def decide_approval(
    request_id: str,
    payload: ApprovalDecisionRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("approvals:review")),
    db: Session = Depends(get_db),
) -> ApprovalResponse:
    req = db.execute(select(ActionApprovalRequest).where(ActionApprovalRequest.request_id == request_id)).scalar_one_or_none()
    if req is None:
        raise AppError("NOT_FOUND", "Approval request not found.", status_code=404)
    if payload.decision == "Rejected" and not payload.reviewer_notes.strip():
        raise AppError("REASON_REQUIRED", "A reviewer note is required when rejecting an approval request.", status_code=400)
    if req.requested_by == auth.user.id and auth.role_name != SUPER_ADMIN:
        raise AppError("SELF_APPROVAL_DENIED", "Requesters cannot review their own approval request.", status_code=403)

    req.status = payload.decision
    req.reviewer_notes = payload.reviewer_notes.strip()
    req.reviewed_by = auth.user.id
    req.reviewed_at = utc_now()

    if req.incident_pk is not None:
        db.add(IncidentActivity(
            incident_pk=req.incident_pk,
            actor_id=auth.user.id,
            action=f"Approval {payload.decision.lower()}",
            detail=f"{req.request_id} ({req.category}) — workflow only; no network action executed.",
        ))

    record_audit_event(
        db,
        action_type=f"approval.{payload.decision.lower()}",
        entity_type="approval_request",
        entity_id=req.request_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
        metadata={"decision": payload.decision, "note": "Workflow only; no network action executed."},
    )
    db.flush()
    return ApprovalResponse(
        request_id=req.request_id,
        incident_ref=req.incident_ref,
        category=req.category,
        description=req.description,
        reason=req.reason,
        evidence_summary=req.evidence_summary,
        status=req.status,  # type: ignore[arg-type]
        requested_by=req.requested_by,
        reviewer_notes=req.reviewer_notes,
        reviewed_at=req.reviewed_at,
        created_at=req.created_at,
    )


# --- Playbook Sessions ---

@router.get("/playbooks/sessions", response_model=list[PlaybookSessionResponse], summary="List playbook sessions")
def list_playbook_sessions(
    _auth: AuthContext = Depends(require_permission("playbooks:read")),
    db: Session = Depends(get_db),
) -> list[PlaybookSessionResponse]:
    rows = db.execute(select(PlaybookSession).order_by(PlaybookSession.started_at.desc())).scalars().all()
    return [
        PlaybookSessionResponse(
            session_id=r.session_id,
            playbook_id=r.playbook_id,
            incident_ref=r.incident_ref,
            completed_steps=json.loads(r.completed_steps_json or "[]"),
            notes=r.notes,
            status=r.status,  # type: ignore[arg-type]
            started_at=r.started_at,
            updated_at=r.updated_at,
        )
        for r in rows
    ]


@router.post("/playbooks/sessions", response_model=PlaybookSessionResponse, status_code=201, summary="Start playbook session")
def create_playbook_session(
    payload: PlaybookSessionCreateRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("playbooks:write")),
    db: Session = Depends(get_db),
) -> PlaybookSessionResponse:
    sess = PlaybookSession(
        session_id=payload.session_id,
        playbook_id=payload.playbook_id,
        incident_ref=payload.incident_ref,
        started_by=auth.user.id,
        status="Active",
    )
    db.add(sess)
    record_audit_event(
        db,
        action_type="playbook.started",
        entity_type="playbook_session",
        entity_id=sess.session_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
        metadata={"playbook_id": sess.playbook_id, "incident_ref": sess.incident_ref},
    )
    db.flush()
    return PlaybookSessionResponse(
        session_id=sess.session_id,
        playbook_id=sess.playbook_id,
        incident_ref=sess.incident_ref,
        completed_steps=[],
        notes=sess.notes,
        status=sess.status,  # type: ignore[arg-type]
        started_at=sess.started_at,
        updated_at=sess.updated_at,
    )


@router.patch("/playbooks/sessions/{session_id}", response_model=PlaybookSessionResponse, summary="Update playbook progress")
def update_playbook_session(
    session_id: str,
    payload: PlaybookSessionUpdateRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("playbooks:write")),
    db: Session = Depends(get_db),
) -> PlaybookSessionResponse:
    sess = db.execute(select(PlaybookSession).where(PlaybookSession.session_id == session_id)).scalar_one_or_none()
    if sess is None:
        raise AppError("NOT_FOUND", "Playbook session not found.", status_code=404)

    if payload.completed_steps is not None:
        sess.completed_steps_json = json.dumps(payload.completed_steps)
    if payload.notes is not None:
        sess.notes = payload.notes
    if payload.status is not None:
        sess.status = payload.status

    record_audit_event(
        db,
        action_type="playbook.updated",
        entity_type="playbook_session",
        entity_id=sess.session_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
        metadata={"status": sess.status},
    )
    db.flush()
    return PlaybookSessionResponse(
        session_id=sess.session_id,
        playbook_id=sess.playbook_id,
        incident_ref=sess.incident_ref,
        completed_steps=json.loads(sess.completed_steps_json or "[]"),
        notes=sess.notes,
        status=sess.status,  # type: ignore[arg-type]
        started_at=sess.started_at,
        updated_at=sess.updated_at,
    )
