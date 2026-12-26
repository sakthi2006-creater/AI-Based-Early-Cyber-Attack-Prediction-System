from __future__ import annotations

import hashlib
import json
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Literal

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import AppError
from app.db.base import utc_now
from app.db.models import (
    AlertOccurrence,
    ImportedNetworkEvent,
    Incident,
    IncidentActivity,
    IngestionBatch,
    MLModelVersion,
    MLPrediction,
    NetworkFlow,
    SecurityAlert,
)
from app.services.audit_service import record_audit_event
from app.telemetry.rule_evaluator import evaluate_flow_rules

AlertSourceKind = Literal["rule_based_baseline", "ml_isolation_forest", "suricata_eve"]
VALID_ALERT_STATUSES = frozenset({"New", "Acknowledged", "In Progress", "Resolved", "False Positive", "Promoted"})
SEVERITY_RANK = {"normal": 0, "low": 1, "medium": 2, "high": 3, "critical": 4}


def _canonical_sha256(parts: dict[str, Any]) -> str:
    payload = json.dumps(parts, sort_keys=True, separators=(",", ":"), default=str)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def _utc_bucket_hour(ts: datetime) -> str:
    aware = ts if ts.tzinfo is not None else ts.replace(tzinfo=timezone.utc)
    return aware.astimezone(timezone.utc).strftime("%Y-%m-%dT%H")


def build_source_occurrence_key(
    *,
    source_kind: AlertSourceKind,
    source_event_id: str | None,
    flow_id: str | None,
    prediction_id: str | None,
    rule_ids: list[str],
    owner_id: str | None,
) -> str:
    """Deterministic event-level idempotency key. Same source observation always hashes identically."""
    return _canonical_sha256({
        "kind": source_kind,
        "owner": owner_id or "",
        "event_id": source_event_id or "",
        "flow_id": flow_id or "",
        "prediction_id": prediction_id or "",
        "rules": sorted(set(rule_ids)),
    })


def build_dedup_key(
    *,
    source_kind: AlertSourceKind,
    source_ip: str | None,
    dest_ip: str | None,
    dest_port: int | None,
    protocol: str | None,
    rule_ids: list[str],
    model_id: str | None,
    owner_id: str | None,
    observed_at: datetime,
) -> str:
    """Pattern-level deduplication key scoped per owner & UTC hour bucket."""
    return _canonical_sha256({
        "kind": source_kind,
        "owner": owner_id or "",
        "src": source_ip or "",
        "dst": dest_ip or "",
        "port": dest_port if dest_port is not None else -1,
        "proto": (protocol or "").upper(),
        "rules": sorted(set(rule_ids)),
        "model": model_id or "",
        "bucket": _utc_bucket_hour(observed_at),
    })


def build_correlation_group_id(
    *,
    source_ip: str | None,
    dest_ip: str | None,
    owner_id: str | None,
    observed_at: datetime,
) -> str:
    """Deterministic correlation group identifier for RELATED SECURITY OBSERVATIONS."""
    digest = _canonical_sha256({
        "owner": owner_id or "",
        "src": source_ip or "",
        "dst": dest_ip or "",
        "bucket": _utc_bucket_hour(observed_at),
    })
    return f"CORR-{digest[:12].upper()}"


@dataclass
class AlertRecordOutcome:
    alert: SecurityAlert
    event_type: Literal["created", "updated", "duplicate"]


def record_security_alert(
    db: Session,
    *,
    source_kind: AlertSourceKind,
    title: str,
    description: str,
    severity: str,
    source_ip: str | None,
    dest_ip: str | None,
    dest_port: int | None,
    protocol: str | None,
    provenance: str,
    observed_at: datetime,
    rule_ids: list[str] | None = None,
    flow_id: str | None = None,
    event_id: str | None = None,
    prediction_id: str | None = None,
    model_id: str | None = None,
    evidence: dict[str, Any] | None = None,
    owner_id: str | None = None,
    actor_id: str | None = None,
    actor_email: str | None = None,
    request_id: str | None = None,
) -> AlertRecordOutcome:
    """Idempotently records a security alert using event-level occurrence deduplication and pattern correlation."""
    rules_sorted = sorted(set(rule_ids or []))
    sev = severity.lower() if severity.lower() in SEVERITY_RANK else "medium"
    obs = observed_at if observed_at.tzinfo is not None else observed_at.replace(tzinfo=timezone.utc)

    occ_key = build_source_occurrence_key(
        source_kind=source_kind,
        source_event_id=event_id,
        flow_id=flow_id,
        prediction_id=prediction_id,
        rule_ids=rules_sorted,
        owner_id=owner_id,
    )

    existing_occ = db.execute(
        select(AlertOccurrence).where(AlertOccurrence.source_occurrence_key == occ_key)
    ).scalar_one_or_none()
    if existing_occ is not None:
        alert = db.execute(
            select(SecurityAlert).where(SecurityAlert.id == existing_occ.alert_pk)
        ).scalar_one()
        return AlertRecordOutcome(alert=alert, event_type="duplicate")

    dedup_key = build_dedup_key(
        source_kind=source_kind,
        source_ip=source_ip,
        dest_ip=dest_ip,
        dest_port=dest_port,
        protocol=protocol,
        rule_ids=rules_sorted,
        model_id=model_id,
        owner_id=owner_id,
        observed_at=obs,
    )
    corr_group = build_correlation_group_id(
        source_ip=source_ip,
        dest_ip=dest_ip,
        owner_id=owner_id,
        observed_at=obs,
    )

    existing_alert = db.execute(
        select(SecurityAlert).where(SecurityAlert.dedup_key == dedup_key)
    ).scalar_one_or_none()

    if existing_alert is not None:
        try:
            with db.begin_nested():
                db.add(AlertOccurrence(
                    alert_pk=existing_alert.id,
                    source_occurrence_key=occ_key,
                    source_event_id=event_id,
                    flow_id=flow_id,
                    prediction_id=prediction_id,
                    observed_at=obs,
                ))
                db.flush()
        except IntegrityError:
            return AlertRecordOutcome(alert=existing_alert, event_type="duplicate")

        existing_alert.occurrence_count += 1
        if obs < existing_alert.first_seen_at:
            existing_alert.first_seen_at = obs
        if obs > existing_alert.last_seen_at:
            existing_alert.last_seen_at = obs
        if SEVERITY_RANK.get(sev, 0) > SEVERITY_RANK.get(existing_alert.severity, 0):
            existing_alert.severity = sev
        existing_alert.updated_at = utc_now()
        record_audit_event(
            db,
            action_type="alert.correlated",
            entity_type="security_alert",
            entity_id=existing_alert.alert_id,
            actor_id=actor_id,
            actor_email=actor_email,
            outcome="success",
            request_id=request_id,
            metadata={
                "source_kind": source_kind,
                "correlation_group_id": existing_alert.correlation_group_id,
                "occurrence_count": existing_alert.occurrence_count,
                "flow_id": flow_id,
                "event_id": event_id,
            },
        )
        db.flush()
        return AlertRecordOutcome(alert=existing_alert, event_type="updated")

    alert_id = f"ALT-{uuid.uuid4().hex[:10].upper()}"
    new_alert = SecurityAlert(
        alert_id=alert_id,
        dedup_key=dedup_key,
        correlation_group_id=corr_group,
        source_kind=source_kind,
        flow_id=flow_id,
        event_id=event_id,
        prediction_id=prediction_id,
        rule_ids_json=json.dumps(rules_sorted),
        title=title.strip()[:200],
        description=description.strip(),
        severity=sev,
        status="New",
        source_ip=source_ip,
        dest_ip=dest_ip,
        dest_port=dest_port,
        protocol=(protocol or "").upper()[:16] or None,
        occurrence_count=1,
        first_seen_at=obs,
        last_seen_at=obs,
        provenance=provenance[:64],
        evidence_json=json.dumps(evidence or {}, default=str),
        owner_id=owner_id,
    )
    try:
        with db.begin_nested():
            db.add(new_alert)
            db.flush()
            db.add(AlertOccurrence(
                alert_pk=new_alert.id,
                source_occurrence_key=occ_key,
                source_event_id=event_id,
                flow_id=flow_id,
                prediction_id=prediction_id,
                observed_at=obs,
            ))
            db.flush()
    except IntegrityError:
        raced = db.execute(select(SecurityAlert).where(SecurityAlert.dedup_key == dedup_key)).scalar_one_or_none()
        if raced is not None:
            return AlertRecordOutcome(alert=raced, event_type="duplicate")
        raise

    record_audit_event(
        db,
        action_type="alert.created",
        entity_type="security_alert",
        entity_id=new_alert.alert_id,
        actor_id=actor_id,
        actor_email=actor_email,
        outcome="success",
        request_id=request_id,
        metadata={
            "source_kind": source_kind,
            "severity": sev,
            "correlation_group_id": corr_group,
            "flow_id": flow_id,
            "event_id": event_id,
            "prediction_id": prediction_id,
        },
    )
    db.flush()
    return AlertRecordOutcome(alert=new_alert, event_type="created")


def promote_alert_to_incident(
    db: Session,
    *,
    alert_id: str,
    actor_id: str,
    actor_email: str,
    request_id: str | None = None,
) -> tuple[SecurityAlert, Incident, bool]:
    """Promotes a security alert to a persistent Incident idempotently (row-locked transaction).

    Returns (alert, incident, created_new).
    """
    alert = db.execute(
        select(SecurityAlert).where(SecurityAlert.alert_id == alert_id).with_for_update()
    ).scalar_one_or_none()
    if alert is None:
        raise AppError("NOT_FOUND", f"Alert '{alert_id}' not found.", status_code=404)

    if alert.incident_pk is not None:
        existing_inc = db.execute(select(Incident).where(Incident.id == alert.incident_pk)).scalar_one_or_none()
        if existing_inc is not None:
            return alert, existing_inc, False

    inc_id = f"INC-{alert.alert_id.replace('ALT-', '')}"
    existing_by_id = db.execute(select(Incident).where(Incident.incident_id == inc_id)).scalar_one_or_none()
    if existing_by_id is not None:
        alert.incident_pk = existing_by_id.id
        alert.status = "Promoted"
        db.flush()
        return alert, existing_by_id, False

    related_ips = sorted({ip for ip in [alert.source_ip, alert.dest_ip] if ip})
    detection_refs = [ref for ref in [alert.alert_id, alert.flow_id, alert.prediction_id, alert.event_id] if ref]
    rule_ids = json.loads(alert.rule_ids_json or "[]")

    incident = Incident(
        incident_id=inc_id,
        title=alert.title[:200],
        description=(
            f"{alert.description}\n\n"
            f"Promoted from {alert.alert_id} (source: {alert.source_kind}, provenance: {alert.provenance}, "
            f"correlation group: {alert.correlation_group_id}, occurrences: {alert.occurrence_count}"
            f"{', rules: ' + ', '.join(rule_ids) if rule_ids else ''}).\n"
            f"Note: RELATED SECURITY OBSERVATION — analyst verification required."
        ),
        severity=alert.severity,
        status="Open",
        related_ips_json=json.dumps(related_ips),
        detection_ids_json=json.dumps(detection_refs),
        created_by=actor_id,
    )
    db.add(incident)
    db.flush()

    db.add(IncidentActivity(
        incident_pk=incident.id,
        actor_id=actor_id,
        action="Promoted from security alert",
        detail=f"Linked {alert.alert_id} ({alert.source_kind}, {alert.occurrence_count} occurrence(s)).",
    ))

    alert.incident_pk = incident.id
    alert.status = "Promoted"
    alert.updated_at = utc_now()

    record_audit_event(
        db,
        action_type="alert.promoted",
        entity_type="security_alert",
        entity_id=alert.alert_id,
        actor_id=actor_id,
        actor_email=actor_email,
        outcome="success",
        request_id=request_id,
        metadata={"incident_id": incident.incident_id, "correlation_group_id": alert.correlation_group_id},
    )
    record_audit_event(
        db,
        action_type="incident.created",
        entity_type="incident",
        entity_id=incident.incident_id,
        actor_id=actor_id,
        actor_email=actor_email,
        outcome="success",
        request_id=request_id,
        metadata={"promoted_from_alert": alert.alert_id, "severity": incident.severity},
    )
    db.flush()
    return alert, incident, True


def evaluate_ingestion_batch(
    db: Session,
    *,
    batch: IngestionBatch,
    settings: Settings,
    actor_id: str,
    actor_email: str,
    request_id: str | None = None,
) -> dict[str, Any]:
    """Evaluates persisted flows and Suricata alerts in a Phase 11 batch into deduplicated SecurityAlerts."""
    flows = db.execute(select(NetworkFlow).where(NetworkFlow.batch_pk == batch.id)).scalars().all()
    events = db.execute(select(ImportedNetworkEvent).where(ImportedNetworkEvent.batch_pk == batch.id)).scalars().all()

    created = 0
    updated = 0
    duplicates = 0
    skipped = 0
    ml_status = "ML MODEL NOT AVAILABLE"

    active_model = db.execute(
        select(MLModelVersion).where(MLModelVersion.algorithm == "isolation_forest", MLModelVersion.is_active.is_(True))
    ).scalar_one_or_none()
    if active_model is not None:
        ml_status = f"ACTIVE ({active_model.model_id})"

    # 1. Evaluate flows against deterministic Phase 5 rules
    for f in flows:
        res = evaluate_flow_rules(
            flow_id=f.flow_id,
            source_ip=f.source_ip,
            dest_ip=f.dest_ip,
            dest_port=f.dest_port,
            protocol=f.protocol,
            direction=f.direction,
            duration_sec=f.duration_sec,
            bytes_in=f.bytes_in,
            bytes_out=f.bytes_out,
        )
        if res["status"] == "RULE_FINDING":
            outcome = record_security_alert(
                db,
                source_kind="rule_based_baseline",
                title=f"Rule finding ({', '.join(res['triggered_rule_ids'])})",
                description=res["explanation"],
                severity=res["severity"],
                source_ip=f.source_ip,
                dest_ip=f.dest_ip,
                dest_port=f.dest_port,
                protocol=f.protocol,
                provenance="rule_based_baseline",
                observed_at=f.timestamp,
                rule_ids=res["triggered_rule_ids"],
                flow_id=f.flow_id,
                event_id=f.source_record_id or f.flow_id,
                evidence={"triggered_rules": res["triggered_rules"], "rule_score": res["rule_score"]},
                owner_id=batch.uploaded_by,
                actor_id=actor_id,
                actor_email=actor_email,
                request_id=request_id,
            )
            if outcome.event_type == "created":
                created += 1
            elif outcome.event_type == "updated":
                updated += 1
            else:
                duplicates += 1
        else:
            skipped += 1

    # 2. If active compatible ML model exists, convert ANOMALOUS predictions to alerts
    if active_model is not None and flows:
        try:
            from app.ml.inference_service import run_batch_inference

            batch_pred = run_batch_inference(db, batch_id=batch.batch_id, limit=500, settings=settings)
            flow_map = {f.flow_id: f for f in flows}
            for p in batch_pred.predictions:
                if p.prediction_label != "ANOMALOUS":
                    continue
                fl = flow_map.get(p.flow_id)
                outcome = record_security_alert(
                    db,
                    source_kind="ml_isolation_forest",
                    title=f"ML Anomaly ({p.model_id} v{p.model_version})",
                    description=(
                        f"Unsupervised Isolation Forest flagged flow {p.flow_id} as ANOMALOUS "
                        f"(raw_score={p.raw_score}, threshold={p.threshold}). Not a calibrated attack probability."
                    ),
                    severity="medium",
                    source_ip=fl.source_ip if fl else None,
                    dest_ip=fl.dest_ip if fl else None,
                    dest_port=fl.dest_port if fl else None,
                    protocol=fl.protocol if fl else None,
                    provenance="ml_isolation_forest",
                    observed_at=fl.timestamp if fl else utc_now(),
                    flow_id=p.flow_id,
                    prediction_id=p.prediction_id,
                    model_id=p.model_id,
                    evidence={
                        "model_id": p.model_id,
                        "model_version": p.model_version,
                        "raw_score": p.raw_score,
                        "threshold": p.threshold,
                        "feature_schema_version": p.feature_schema_version,
                    },
                    owner_id=batch.uploaded_by,
                    actor_id=actor_id,
                    actor_email=actor_email,
                    request_id=request_id,
                )
                if outcome.event_type == "created":
                    created += 1
                elif outcome.event_type == "updated":
                    updated += 1
                else:
                    duplicates += 1
        except AppError:
            ml_status = "ML MODEL UNAVAILABLE OR INCOMPATIBLE"

    # 3. Convert imported Suricata upstream alerts (never reinterpreted as confirmed attacks)
    for ev in events:
        if ev.source_format != "suricata_eve" or ev.event_type != "alert":
            skipped += 1
            continue
        sig = ev.rule_signature or "Suricata upstream alert"
        sig_id = ev.rule_signature_id or "unknown"
        outcome = record_security_alert(
            db,
            source_kind="suricata_eve",
            title=f"Suricata Alert [{sig_id}]: {sig}"[:200],
            description=f"Imported upstream Suricata EVE alert (signature_id={sig_id}). Requires analyst verification.",
            severity="medium",
            source_ip=ev.source_ip,
            dest_ip=ev.dest_ip,
            dest_port=ev.dest_port,
            protocol=ev.protocol,
            provenance="suricata_eve",
            observed_at=ev.timestamp,
            rule_ids=[f"SID-{sig_id}"],
            event_id=ev.event_id,
            evidence={"signature_id": ev.rule_signature_id, "signature": ev.rule_signature},
            owner_id=batch.uploaded_by,
            actor_id=actor_id,
            actor_email=actor_email,
            request_id=request_id,
        )
        if outcome.event_type == "created":
            created += 1
        elif outcome.event_type == "updated":
            updated += 1
        else:
            duplicates += 1

    record_audit_event(
        db,
        action_type="alert.batch_evaluated",
        entity_type="ingestion_batch",
        entity_id=batch.batch_id,
        actor_id=actor_id,
        actor_email=actor_email,
        outcome="success",
        request_id=request_id,
        metadata={
            "flows_evaluated": len(flows),
            "events_evaluated": len(events),
            "created": created,
            "updated": updated,
            "duplicates": duplicates,
            "skipped": skipped,
            "ml_status": ml_status,
        },
    )
    db.flush()
    return {
        "batch_id": batch.batch_id,
        "flows_evaluated": len(flows),
        "events_evaluated": len(events),
        "alerts_created": created,
        "alerts_updated": updated,
        "duplicates_suppressed": duplicates,
        "skipped": skipped,
        "ml_status": ml_status,
    }
