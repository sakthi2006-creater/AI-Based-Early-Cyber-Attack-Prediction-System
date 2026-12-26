from __future__ import annotations

import os
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.engine import make_url
from starlette.websockets import WebSocketDisconnect

from app.core.auth import hash_password
from app.core.config import Settings, get_settings
from app.core.rbac import READ_ONLY_ANALYST, SECURITY_ADMIN, SECURITY_ANALYST
from app.db.base import Base, utc_now
from app.db.models import Role, User
from app.db.session import dispose_engines, get_engine, get_session_factory
from app.main import create_app


def test_postgres_telemetry_sensors_auth_websocket_broadcast_and_revocation():
    get_settings.cache_clear()
    base_url = get_settings().database_url.strip()
    if not base_url.startswith("postgresql"):
        pytest.skip("PostgreSQL DATABASE_URL not configured.")

    test_url = make_url(base_url).set(database="cybershield_ai_test").render_as_string(hide_password=False)
    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", test_url)

    tmp_settings = Settings(app_env="test", database_url=test_url)
    Base.metadata.drop_all(bind=get_engine(tmp_settings))
    dispose_engines()
    command.stamp(alembic_cfg, "base")
    command.upgrade(alembic_cfg, "head")

    settings = Settings(
        app_env="test",
        database_url=test_url,
        session_cookie_secure=False,
        login_rate_limit_per_minute=50,
        rate_limit_requests_per_minute=500,
    )
    os.environ["DATABASE_URL"] = test_url
    get_settings.cache_clear()
    dispose_engines()

    try:
        factory = get_session_factory(settings)
        assert factory is not None
        with factory() as db:
            roles = {r.name: r for r in db.execute(select(Role)).scalars().all()}
            for role_name, email in [
                (SECURITY_ADMIN, "tel-admin@example.org"),
                (SECURITY_ANALYST, "tel-analyst@example.org"),
                (READ_ONLY_ANALYST, "tel-ro@example.org"),
            ]:
                db.add(User(
                    email=email,
                    display_name=role_name,
                    password_hash=hash_password("TelStrongPass!2026"),
                    is_active=True,
                    role_id=roles[role_name].id,
                ))
            db.commit()

        client = TestClient(create_app(settings_override=settings))

        # Unauthenticated status -> 401
        assert client.get("/api/v1/telemetry/status").status_code == 401

        # Analyst cannot register sensors (403)
        an = client.post("/api/v1/auth/login", json={"email": "tel-analyst@example.org", "password": "TelStrongPass!2026"}).json()
        assert client.post("/api/v1/telemetry/sensors", json={"name": "S1", "source_type": "zeek"}, headers={"X-CSRF-Token": an["csrf_token"]}).status_code == 403
        client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": an["csrf_token"]})

        # Unauthenticated browser WS rejected
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect("/api/v1/telemetry/ws"):
                pass

        # Security Admin registers sensor (token shown ONCE)
        sa = client.post("/api/v1/auth/login", json={"email": "tel-admin@example.org", "password": "TelStrongPass!2026"}).json()
        sa_h = {"X-CSRF-Token": sa["csrf_token"]}
        reg = client.post("/api/v1/telemetry/sensors", json={"name": "Core Zeek Sensor", "source_type": "zeek"}, headers=sa_h)
        assert reg.status_code == 201, reg.text
        sensor_id = reg.json()["sensor_id"]
        sensor_token = reg.json()["sensor_token"]
        assert len(sensor_token) >= 20

        # List sensors never exposes token or token_hash
        listed = client.get("/api/v1/telemetry/sensors").json()
        assert len(listed) == 1
        assert "sensor_token" not in listed[0]
        assert "token_hash" not in listed[0]

        # Honest status reports NO_SOURCE before any sensor connects
        st0 = client.get("/api/v1/telemetry/status").json()
        assert st0["state"] == "NO_SOURCE"
        assert st0["connected_sensors"] == 0

        # Bad sensor token rejected
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect("/api/v1/telemetry/sensors/ws", headers={"X-Sensor-ID": sensor_id, "X-Sensor-Token": "wrong"}):
                pass

        # Authenticated browser connects & receives sensor event broadcast
        with client.websocket_connect("/api/v1/telemetry/ws") as browser_ws:
            init_msg = browser_ws.receive_json()
            assert init_msg["payload"]["state"] == "NO_SOURCE"

            with client.websocket_connect(
                "/api/v1/telemetry/sensors/ws",
                headers={"X-Sensor-ID": sensor_id, "X-Sensor-Token": sensor_token},
            ) as sensor_ws:
                conn_msg = browser_ws.receive_json()
                assert conn_msg["category"] == "sensor.connected"
                assert conn_msg["sensor_id"] == sensor_id

                # Send valid event
                evt = {
                    "schema_version": "1.0",
                    "event_id": "EVT-QA-001",
                    "category": "network.flow",
                    "sensor_id": sensor_id,
                    "source_type": "zeek",
                    "timestamp": utc_now().isoformat(),
                    "payload": {"source_ip": "192.0.2.15", "dest_ip": "10.0.0.5", "protocol": "TCP"},
                }
                sensor_ws.send_json(evt)
                ack = sensor_ws.receive_json()
                assert ack["status"] == "accepted"
                assert ack["persisted_flow_id"] == "TEL-EVT-QA-001"

                live_msg = browser_ws.receive_json()
                assert live_msg["event_id"] == "EVT-QA-001"
                assert live_msg["category"] == "network.flow"
                assert live_msg["payload"]["persisted"] is True

                # Because optional fields are missing, honest rule engine reports INSUFFICIENT DATA
                rule_msg = browser_ws.receive_json()
                assert rule_msg["category"] == "detection.rule"
                assert rule_msg["provenance"] == "rule_based_baseline"
                assert rule_msg["payload"]["status"] == "INSUFFICIENT DATA"

                # Send high-risk port flow to verify genuine rule finding broadcast
                evt_rule = {
                    "schema_version": "1.0",
                    "event_id": "EVT-QA-002",
                    "category": "network.flow",
                    "sensor_id": sensor_id,
                    "source_type": "zeek",
                    "timestamp": utc_now().isoformat(),
                    "payload": {
                        "source_ip": "198.51.100.42",
                        "dest_ip": "10.0.0.8",
                        "dest_port": 4444,
                        "protocol": "TCP",
                        "bytes_in": 200,
                        "bytes_out": 25000,
                        "duration_sec": 12.5,
                    },
                }
                sensor_ws.send_json(evt_rule)
                ack2 = sensor_ws.receive_json()
                assert ack2["status"] == "accepted"
                assert ack2["persisted_flow_id"] == "TEL-EVT-QA-002"

                live_msg2 = browser_ws.receive_json()
                assert live_msg2["event_id"] == "EVT-QA-002"
                rule_msg2 = browser_ws.receive_json()
                assert rule_msg2["category"] == "detection.rule"
                assert rule_msg2["payload"]["status"] == "RULE_FINDING"
                assert "RB-PORT-001" in rule_msg2["payload"]["triggered_rule_ids"]
                assert "RB-EGR-004" in rule_msg2["payload"]["triggered_rule_ids"]

                # Phase 14 persists qualifying rule finding and broadcasts alert.created
                alert_msg2 = browser_ws.receive_json()
                assert alert_msg2["category"] == "alert.created"
                assert alert_msg2["payload"]["source_kind"] == "rule_based_baseline"

                # Confirm persisted flow is queryable via Phase 11 /api/v1/ingestion/flows
                persisted = client.get("/api/v1/ingestion/flows?ip=192.0.2.15").json()
                assert persisted["total"] == 1
                assert persisted["items"][0]["flow_id"] == "TEL-EVT-QA-001"
                assert persisted["items"][0]["provenance"] == "live_sensor:zeek"

                # Duplicate ignored
                sensor_ws.send_json(evt)
                dup_ack = sensor_ws.receive_json()
                assert dup_ack["status"] == "duplicate_ignored"

                # Invalid schema rejected
                sensor_ws.send_text('{"bad": true}')
                err_ack = sensor_ws.receive_json()
                assert err_ack["error"] == "INVALID_SCHEMA"

            disc_msg = browser_ws.receive_json()
            assert disc_msg["category"] == "sensor.disconnected"

        # Revoke sensor & verify reconnect rejected
        rev = client.post(f"/api/v1/telemetry/sensors/{sensor_id}/revoke", headers=sa_h)
        assert rev.status_code == 200
        assert rev.json()["status"] == "revoked"
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect("/api/v1/telemetry/sensors/ws", headers={"X-Sensor-ID": sensor_id, "X-Sensor-Token": sensor_token}):
                pass

        # Audit logs contain sensor registration & revocation
        audit = client.get("/api/v1/audit?limit=50").json()["items"]
        actions = {i["action_type"] for i in audit}
        assert "telemetry.sensor_registered" in actions
        assert "telemetry.sensor_revoked" in actions
        assert sensor_token not in str(audit)
    finally:
        dispose_engines()
        get_settings.cache_clear()
        os.environ.pop("DATABASE_URL", None)
