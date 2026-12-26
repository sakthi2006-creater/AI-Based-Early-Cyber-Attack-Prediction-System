from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.db.base import utc_now
from app.db.models import TelemetrySensor
from app.telemetry.schemas import RegisterSensorRequest
from app.services.audit_service import record_audit_event


def _hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def register_sensor(
    db: Session,
    *,
    payload: RegisterSensorRequest,
    actor_id: str,
    actor_email: str,
    request_id: str | None,
) -> tuple[TelemetrySensor, str]:
    """Register an authorized telemetry sensor; return (sensor, raw_token_shown_once)."""
    sensor_id = f"SNS-{uuid.uuid4().hex[:8].upper()}"
    raw_token = secrets.token_urlsafe(32)
    sensor = TelemetrySensor(
        sensor_id=sensor_id,
        name=payload.name.strip(),
        source_type=payload.source_type,
        token_hash=_hash_token(raw_token),
        status="registered",
        allowed_event_types_json=json.dumps(payload.allowed_event_types),
        created_by=actor_id,
    )
    db.add(sensor)
    db.flush()

    record_audit_event(
        db,
        action_type="telemetry.sensor_registered",
        entity_type="telemetry_sensor",
        entity_id=sensor_id,
        actor_id=actor_id,
        actor_email=actor_email,
        outcome="success",
        request_id=request_id,
        metadata={"name": sensor.name, "source_type": sensor.source_type},
    )
    return sensor, raw_token


def verify_sensor_credentials(db: Session, sensor_id: str, raw_token: str) -> TelemetrySensor | None:
    if not sensor_id or not raw_token:
        return None
    sensor = db.execute(select(TelemetrySensor).where(TelemetrySensor.sensor_id == sensor_id)).scalar_one_or_none()
    if sensor is None or sensor.revoked_at is not None or sensor.status == "revoked":
        return None
    if not hmac.compare_digest(_hash_token(raw_token), sensor.token_hash):
        return None
    return sensor


def revoke_sensor(
    db: Session,
    *,
    sensor_id: str,
    actor_id: str,
    actor_email: str,
    request_id: str | None,
) -> TelemetrySensor:
    sensor = db.execute(select(TelemetrySensor).where(TelemetrySensor.sensor_id == sensor_id)).scalar_one_or_none()
    if sensor is None:
        raise AppError("NOT_FOUND", "Sensor not found.", status_code=404)
    sensor.status = "revoked"
    sensor.revoked_at = utc_now()
    record_audit_event(
        db,
        action_type="telemetry.sensor_revoked",
        entity_type="telemetry_sensor",
        entity_id=sensor.sensor_id,
        actor_id=actor_id,
        actor_email=actor_email,
        outcome="success",
        request_id=request_id,
    )
    db.flush()
    return sensor
