from __future__ import annotations

import json
import uuid

from fastapi import APIRouter, Depends, Request, WebSocket, WebSocketDisconnect
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.auth import AuthContext, hash_session_token, require_permission
from app.core.config import Settings, get_settings
from app.core.rbac import role_has_permission
from app.db.base import utc_now
from app.db.models import IngestionBatch, MLModelVersion, MLPrediction, NetworkFlow, TelemetrySensor, User, UserSession
from app.db.session import get_db, get_session_factory
from app.ingestion.validators import parse_ip, parse_optional_float, parse_optional_int, parse_port, parse_protocol
from app.services.correlation_service import record_security_alert
from app.telemetry.manager import telemetry_manager
from app.telemetry.rule_evaluator import evaluate_flow_rules
from app.telemetry.schemas import (
    RegisterSensorRequest,
    SensorRegisteredResponse,
    SensorResponse,
    TelemetryEnvelope,
    TelemetryStatusResponse,
)
from app.telemetry.sensor_service import register_sensor, revoke_sensor, verify_sensor_credentials

router = APIRouter(prefix="/telemetry", tags=["Real-Time Telemetry"])

MAX_WS_MESSAGE_BYTES = 32768


def _sensor_to_response(s: TelemetrySensor) -> SensorResponse:
    return SensorResponse(
        sensor_id=s.sensor_id,
        name=s.name,
        source_type=s.source_type,
        status=s.status,
        allowed_event_types=json.loads(s.allowed_event_types_json or "[]"),
        last_seen_at=s.last_seen_at,
        revoked_at=s.revoked_at,
        created_at=s.created_at,
    )


@router.get("/status", response_model=TelemetryStatusResponse, summary="Honest live telemetry hub status")
def get_telemetry_status(
    _auth: AuthContext = Depends(require_permission("telemetry:read")),
) -> TelemetryStatusResponse:
    sensor_ids = telemetry_manager.connected_sensor_ids
    count = len(sensor_ids)
    return TelemetryStatusResponse(
        state="CONNECTED" if count > 0 else "NO_SOURCE",
        connected_sensors=count,
        active_browsers=telemetry_manager.browser_count,
        sensor_ids=sensor_ids,
        note=(
            f"{count} authorized sensor(s) connected."
            if count > 0
            else "NO TELEMETRY SOURCE CONNECTED — WebSocket hub is active and awaiting an authorized sensor."
        ),
    )


@router.get("/sensors", response_model=list[SensorResponse], summary="List registered telemetry sensors")
def list_sensors(
    _auth: AuthContext = Depends(require_permission("telemetry:read")),
    db: Session = Depends(get_db),
) -> list[SensorResponse]:
    rows = db.execute(select(TelemetrySensor).order_by(TelemetrySensor.created_at.desc())).scalars().all()
    return [_sensor_to_response(s) for s in rows]


@router.post("/sensors", response_model=SensorRegisteredResponse, status_code=201, summary="Register authorized sensor (telemetry:manage)")
def create_sensor(
    payload: RegisterSensorRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("telemetry:manage")),
    db: Session = Depends(get_db),
) -> SensorRegisteredResponse:
    sensor, raw_token = register_sensor(
        db,
        payload=payload,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        request_id=getattr(request.state, "request_id", None),
    )
    base = _sensor_to_response(sensor)
    return SensorRegisteredResponse(**base.model_dump(), sensor_token=raw_token)


@router.post("/sensors/{sensor_id}/revoke", response_model=SensorResponse, summary="Revoke telemetry sensor (telemetry:manage)")
def revoke_sensor_endpoint(
    sensor_id: str,
    request: Request,
    auth: AuthContext = Depends(require_permission("telemetry:manage")),
    db: Session = Depends(get_db),
) -> SensorResponse:
    sensor = revoke_sensor(
        db,
        sensor_id=sensor_id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        request_id=getattr(request.state, "request_id", None),
    )
    return _sensor_to_response(sensor)


@router.websocket("/ws")
async def browser_telemetry_ws(ws: WebSocket) -> None:
    """Authenticated browser WebSocket stream. Validates Origin, HttpOnly session cookie, and telemetry:read."""
    settings = get_settings()
    origin = ws.headers.get("origin")
    if origin and origin not in settings.cors_origins:
        await ws.close(code=1008, reason="Origin not allowed")
        return

    raw_cookie = ws.cookies.get(settings.session_cookie_name)
    if not raw_cookie:
        await ws.close(code=1008, reason="Authentication required")
        return

    factory = get_session_factory(settings)
    if factory is None:
        await ws.close(code=1011, reason="Database not configured")
        return

    token_hash = hash_session_token(raw_cookie)
    with factory() as db:
        session = db.execute(
            select(UserSession)
            .options(joinedload(UserSession.user).joinedload(User.role))
            .where(UserSession.token_hash == token_hash)
        ).scalar_one_or_none()
        if session is None or session.revoked_at is not None:
            await ws.close(code=1008, reason="Invalid session")
            return
        role_name = session.user.role.name
        user_id = session.user.id
        if not role_has_permission(role_name, "telemetry:read"):
            await ws.close(code=1008, reason="Forbidden")
            return

    registered = await telemetry_manager.register_browser(ws, user_id)
    if not registered:
        await ws.close(code=1013, reason="Connection limit reached")
        return

    await ws.accept()
    try:
        # Immediately send honest current source status
        sensor_ids = telemetry_manager.connected_sensor_ids
        await ws.send_json({
            "schema_version": "1.0",
            "event_id": f"STS-{uuid.uuid4().hex[:8].upper()}",
            "category": "sensor.heartbeat",
            "sensor_id": "hub",
            "source_type": "collector",
            "timestamp": utc_now().isoformat(),
            "provenance": "telemetry_hub",
            "payload": {
                "state": "CONNECTED" if sensor_ids else "NO_SOURCE",
                "connected_sensors": len(sensor_ids),
                "sensor_ids": sensor_ids,
            },
        })
        while True:
            # Keep alive; ignore arbitrary client payloads
            await ws.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        await telemetry_manager.unregister_browser(ws)


@router.websocket("/sensors/ws")
async def sensor_telemetry_ws(ws: WebSocket) -> None:
    """Authenticated sensor-to-backend WebSocket stream using X-Sensor-ID & X-Sensor-Token headers."""
    settings: Settings = get_settings()
    sensor_id = ws.headers.get("x-sensor-id", "").strip()
    sensor_token = ws.headers.get("x-sensor-token", "").strip()

    factory = get_session_factory(settings)
    if factory is None:
        await ws.close(code=1011, reason="Database not configured")
        return

    with factory() as db:
        sensor = verify_sensor_credentials(db, sensor_id, sensor_token)
        if sensor is None:
            await ws.close(code=1008, reason="Unauthorized sensor")
            return
        source_type = sensor.source_type
        allowed_types = set(json.loads(sensor.allowed_event_types_json or "[]"))
        sensor.status = "connected"
        sensor.last_seen_at = utc_now()
        db.commit()

    ok = await telemetry_manager.register_sensor(sensor_id, ws)
    if not ok:
        await ws.close(code=1013, reason="Sensor connection limit reached")
        return

    await ws.accept()
    await telemetry_manager.broadcast_to_browsers({
        "schema_version": "1.0",
        "event_id": f"EVT-{uuid.uuid4().hex[:8].upper()}",
        "category": "sensor.connected",
        "sensor_id": sensor_id,
        "source_type": source_type,
        "timestamp": utc_now().isoformat(),
        "provenance": "live_sensor",
        "payload": {"status": "connected"},
    })

    try:
        while True:
            raw = await ws.receive_text()
            if len(raw.encode("utf-8")) > MAX_WS_MESSAGE_BYTES:
                await ws.send_json({"error": "MESSAGE_TOO_LARGE"})
                continue
            try:
                env = TelemetryEnvelope.model_validate_json(raw)
            except ValidationError:
                await ws.send_json({"error": "INVALID_SCHEMA"})
                continue

            if env.sensor_id != sensor_id:
                await ws.send_json({"error": "SENSOR_ID_MISMATCH"})
                continue
            if env.category not in {"sensor.heartbeat"} and env.category not in allowed_types:
                await ws.send_json({"error": "EVENT_TYPE_NOT_ALLOWED"})
                continue
            if telemetry_manager.is_duplicate(env.event_id):
                await ws.send_json({"status": "duplicate_ignored", "event_id": env.event_id})
                continue

            now = utc_now()
            env.received_at = now
            persisted_flow_id: str | None = None
            rule_finding_msg: dict | None = None
            ml_pred_msg: dict | None = None
            alert_msgs: list[dict] = []
            with factory() as db:
                row = db.execute(select(TelemetrySensor).where(TelemetrySensor.sensor_id == sensor_id)).scalar_one_or_none()
                if row is None or row.revoked_at is not None:
                    await ws.close(code=1008, reason="Sensor revoked")
                    return
                row.last_seen_at = now

                # Persist valid network.flow telemetry into canonical Phase 11 network_flows table
                if env.category == "network.flow":
                    flow_id = f"TEL-{env.event_id}"[:80]
                    existing_flow = db.execute(select(NetworkFlow).where(NetworkFlow.flow_id == flow_id)).scalar_one_or_none()
                    if existing_flow is None:
                        try:
                            src_ip = parse_ip(env.payload.get("source_ip"))
                            dst_ip = parse_ip(env.payload.get("dest_ip"))
                            proto = parse_protocol(env.payload.get("protocol"))
                            batch_id = f"LIVE-{sensor_id}"
                            live_batch = db.execute(select(IngestionBatch).where(IngestionBatch.batch_id == batch_id)).scalar_one_or_none()
                            if live_batch is None:
                                live_batch = IngestionBatch(
                                    batch_id=batch_id,
                                    filename=f"{sensor_id}_live_stream",
                                    file_format=source_type,
                                    file_size_bytes=0,
                                    sha256_checksum=hash_session_token(batch_id),
                                    uploaded_by=row.created_by,
                                    status="Completed",
                                    parser_version="telemetry-1.0",
                                )
                                db.add(live_batch)
                                db.flush()
                            nf = NetworkFlow(
                                flow_id=flow_id,
                                batch_pk=live_batch.id,
                                source_record_id=env.event_id,
                                source_ip=src_ip,
                                dest_ip=dst_ip,
                                source_port=parse_port(env.payload.get("source_port")),
                                dest_port=parse_port(env.payload.get("dest_port")),
                                protocol=proto,
                                timestamp=env.timestamp,
                                duration_sec=parse_optional_float(env.payload.get("duration_sec")),
                                bytes_in=parse_optional_int(env.payload.get("bytes_in")),
                                bytes_out=parse_optional_int(env.payload.get("bytes_out")),
                                packets_in=parse_optional_int(env.payload.get("packets_in")),
                                packets_out=parse_optional_int(env.payload.get("packets_out")),
                                direction=str(env.payload.get("direction", "unknown"))[:16],
                                source_format=source_type,
                                provenance=f"live_sensor:{source_type}",
                                metadata_json=json.dumps({"sensor_id": sensor_id}),
                            )
                            db.add(nf)
                            live_batch.total_records += 1
                            live_batch.accepted_records += 1
                            persisted_flow_id = flow_id

                            # Evaluate deterministic Phase 5 baseline rules (separate from ML & upstream alerts)
                            packet_size = parse_optional_int(env.payload.get("packet_size"))
                            rule_result = evaluate_flow_rules(
                                flow_id=flow_id,
                                source_ip=src_ip,
                                dest_ip=dst_ip,
                                dest_port=nf.dest_port,
                                protocol=nf.protocol,
                                direction=nf.direction,
                                duration_sec=nf.duration_sec,
                                bytes_in=nf.bytes_in,
                                bytes_out=nf.bytes_out,
                                packet_size=packet_size,
                            )
                            if rule_result["status"] in {"RULE_FINDING", "INSUFFICIENT DATA"}:
                                rule_finding_msg = {
                                    "schema_version": "1.0",
                                    "event_id": f"RUL-{env.event_id}"[:80],
                                    "category": "detection.rule",
                                    "sensor_id": sensor_id,
                                    "source_type": source_type,
                                    "timestamp": now.isoformat(),
                                    "provenance": "rule_based_baseline",
                                    "payload": rule_result,
                                }
                            if rule_result["status"] == "RULE_FINDING":
                                rule_alert_out = record_security_alert(
                                    db,
                                    source_kind="rule_based_baseline",
                                    title=f"Rule finding ({', '.join(rule_result['triggered_rule_ids'])})",
                                    description=rule_result["explanation"],
                                    severity=rule_result["severity"],
                                    source_ip=src_ip,
                                    dest_ip=dst_ip,
                                    dest_port=nf.dest_port,
                                    protocol=nf.protocol,
                                    provenance="rule_based_baseline",
                                    observed_at=env.timestamp,
                                    rule_ids=rule_result["triggered_rule_ids"],
                                    flow_id=flow_id,
                                    event_id=env.event_id,
                                    evidence={"triggered_rules": rule_result["triggered_rules"]},
                                    owner_id=row.created_by,
                                )
                                if rule_alert_out.event_type in {"created", "updated"}:
                                    al = rule_alert_out.alert
                                    alert_msgs.append({
                                        "schema_version": "1.0",
                                        "event_id": f"ALE-{al.alert_id}-{al.occurrence_count}"[:80],
                                        "category": "alert.created" if rule_alert_out.event_type == "created" else "alert.updated",
                                        "sensor_id": sensor_id,
                                        "source_type": source_type,
                                        "timestamp": now.isoformat(),
                                        "provenance": al.provenance,
                                        "payload": {
                                            "alert_id": al.alert_id,
                                            "correlation_group_id": al.correlation_group_id,
                                            "source_kind": al.source_kind,
                                            "source_ip": al.source_ip,
                                            "dest_ip": al.dest_ip,
                                            "severity": al.severity,
                                            "status": al.status,
                                            "occurrence_count": al.occurrence_count,
                                            "flow_id": al.flow_id,
                                            "title": al.title,
                                        },
                                    })

                            # Run active ML model inference ONLY if an active compatible model exists
                            try:
                                from app.ml.inference_service import predict_single_flow
                                from app.ml.schemas import InferenceFlowInput

                                pred = predict_single_flow(
                                    db,
                                    InferenceFlowInput(
                                        flow_id=flow_id,
                                        source_port=nf.source_port,
                                        dest_port=nf.dest_port,
                                        protocol=nf.protocol,
                                        duration_sec=nf.duration_sec,
                                        bytes_in=nf.bytes_in,
                                        bytes_out=nf.bytes_out,
                                        packets_in=nf.packets_in,
                                        packets_out=nf.packets_out,
                                    ),
                                    settings,
                                )
                                active_model = db.execute(
                                    select(MLModelVersion).where(MLModelVersion.model_id == pred.model_id)
                                ).scalar_one_or_none()
                                if active_model is not None:
                                    existing_pred = db.execute(
                                        select(MLPrediction).where(
                                            MLPrediction.model_pk == active_model.id,
                                            MLPrediction.flow_id == flow_id,
                                        )
                                    ).scalar_one_or_none()
                                    if existing_pred is None:
                                        existing_pred = MLPrediction(
                                            prediction_id=f"PRD-{uuid.uuid4().hex[:10].upper()}",
                                            model_pk=active_model.id,
                                            flow_id=flow_id,
                                            prediction_label=pred.prediction_label,
                                            raw_score=pred.raw_score,
                                            threshold=pred.threshold,
                                            feature_schema_version=pred.feature_schema_version,
                                            provenance="ml_isolation_forest",
                                        )
                                        db.add(existing_pred)
                                        db.flush()
                                    pred_payload = pred.model_dump(mode="json")
                                    pred_payload["prediction_id"] = existing_pred.prediction_id
                                    if pred.prediction_label == "ANOMALOUS":
                                        ml_alert_out = record_security_alert(
                                            db,
                                            source_kind="ml_isolation_forest",
                                            title=f"ML Anomaly ({pred.model_id} v{pred.model_version})",
                                            description=(
                                                f"Isolation Forest flagged {flow_id} as ANOMALOUS "
                                                f"(raw_score={pred.raw_score}). Not a calibrated attack probability."
                                            ),
                                            severity="medium",
                                            source_ip=src_ip,
                                            dest_ip=dst_ip,
                                            dest_port=nf.dest_port,
                                            protocol=nf.protocol,
                                            provenance="ml_isolation_forest",
                                            observed_at=env.timestamp,
                                            flow_id=flow_id,
                                            event_id=env.event_id,
                                            prediction_id=existing_pred.prediction_id,
                                            model_id=pred.model_id,
                                            evidence={"model_id": pred.model_id, "raw_score": pred.raw_score},
                                            owner_id=row.created_by,
                                        )
                                        if ml_alert_out.event_type in {"created", "updated"}:
                                            al = ml_alert_out.alert
                                            alert_msgs.append({
                                                "schema_version": "1.0",
                                                "event_id": f"ALE-{al.alert_id}-{al.occurrence_count}"[:80],
                                                "category": "alert.created" if ml_alert_out.event_type == "created" else "alert.updated",
                                                "sensor_id": sensor_id,
                                                "source_type": source_type,
                                                "timestamp": now.isoformat(),
                                                "provenance": al.provenance,
                                                "payload": {
                                                    "alert_id": al.alert_id,
                                                    "correlation_group_id": al.correlation_group_id,
                                                    "source_kind": al.source_kind,
                                                    "source_ip": al.source_ip,
                                                    "dest_ip": al.dest_ip,
                                                    "severity": al.severity,
                                                    "status": al.status,
                                                    "occurrence_count": al.occurrence_count,
                                                    "flow_id": al.flow_id,
                                                    "title": al.title,
                                                },
                                            })
                                else:
                                    pred_payload = pred.model_dump(mode="json")

                                ml_pred_msg = {
                                    "schema_version": "1.0",
                                    "event_id": f"MLP-{env.event_id}"[:80],
                                    "category": "ml.prediction",
                                    "sensor_id": sensor_id,
                                    "source_type": source_type,
                                    "timestamp": now.isoformat(),
                                    "provenance": "ml_isolation_forest",
                                    "payload": pred_payload,
                                }
                            except Exception:
                                # No active model or incompatible schema — omit honestly, never fabricate
                                ml_pred_msg = None
                        except ValueError:
                            # Invalid flow payload fields: broadcast warning without faking persistence
                            pass
                db.commit()

            out_msg = env.model_dump(mode="json")
            if persisted_flow_id:
                out_msg["payload"] = {**out_msg["payload"], "flow_id": persisted_flow_id, "persisted": True}
            await telemetry_manager.broadcast_to_browsers(out_msg)
            if rule_finding_msg:
                await telemetry_manager.broadcast_to_browsers(rule_finding_msg)
            if ml_pred_msg:
                await telemetry_manager.broadcast_to_browsers(ml_pred_msg)
            for am in alert_msgs:
                await telemetry_manager.broadcast_to_browsers(am)
            await ws.send_json({"status": "accepted", "event_id": env.event_id, "persisted_flow_id": persisted_flow_id})
    except WebSocketDisconnect:
        pass
    finally:
        await telemetry_manager.unregister_sensor(sensor_id)
        with factory() as db:
            row = db.execute(select(TelemetrySensor).where(TelemetrySensor.sensor_id == sensor_id)).scalar_one_or_none()
            if row is not None and row.revoked_at is None:
                row.status = "disconnected"
                db.commit()
        await telemetry_manager.broadcast_to_browsers({
            "schema_version": "1.0",
            "event_id": f"EVT-{uuid.uuid4().hex[:8].upper()}",
            "category": "sensor.disconnected",
            "sensor_id": sensor_id,
            "source_type": source_type,
            "timestamp": utc_now().isoformat(),
            "provenance": "live_sensor",
            "payload": {"status": "disconnected"},
        })
