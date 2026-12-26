from __future__ import annotations

import os
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.engine import make_url

from app.core.auth import hash_password
from app.core.config import Settings, get_settings
from app.core.rbac import READ_ONLY_ANALYST, SECURITY_ADMIN, SECURITY_ANALYST
from app.db.base import Base, utc_now
from app.db.models import Role, User
from app.db.session import dispose_engines, get_engine, get_session_factory
from app.main import create_app


def _login(client: TestClient, email: str, password: str) -> dict[str, str]:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"X-CSRF-Token": r.json()["csrf_token"]}


def test_postgres_phase14_end_to_end_alert_correlation_incident_dossier_rbac_and_ws():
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

    # Verify migration 0006 downgrade -> upgrade roundtrip
    command.downgrade(alembic_cfg, "0005_phase13_telemetry_sensors")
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
                (SECURITY_ADMIN, "p14-admin@example.org"),
                (SECURITY_ANALYST, "p14-analyst@example.org"),
                (READ_ONLY_ANALYST, "p14-ro@example.org"),
            ]:
                db.add(User(
                    email=email,
                    display_name=role_name,
                    password_hash=hash_password("P14StrongPass!2026"),
                    is_active=True,
                    role_id=roles[role_name].id,
                ))
            db.commit()

        client = TestClient(create_app(settings_override=settings))

        # 1. Unauthenticated alerts access -> 401
        assert client.get("/api/v1/alerts").status_code == 401

        # 2. Analyst uploads CSV with 2 distinct high-risk flows matching same pattern + 1 benign flow
        h_an = _login(client, "p14-analyst@example.org", "P14StrongPass!2026")
        csv_bytes = (
            "timestamp,source_ip,dest_ip,source_port,dest_port,protocol,duration_sec,bytes_in,bytes_out\n"
            "2026-12-25T10:05:00Z,198.51.100.20,10.0.0.9,50001,4444,TCP,10.0,100,20000\n"
            "2026-12-25T10:15:00Z,198.51.100.20,10.0.0.9,50002,4444,TCP,11.0,120,22000\n"
            "2026-12-25T10:20:00Z,10.0.0.2,10.0.0.3,50003,443,TCP,1.2,500,600\n"
        ).encode("utf-8")
        up = client.post(
            "/api/v1/ingestion/upload",
            files={"file": ("p14_flows.csv", csv_bytes, "text/csv")},
            headers=h_an,
        )
        assert up.status_code == 201, up.text
        batch_id = up.json()["batch_id"]

        # 3. Evaluate batch -> 1 correlated alert with occurrence_count=2, NO ML alert (no active model)
        ev1 = client.post(f"/api/v1/alerts/evaluate-batch/{batch_id}", headers=h_an)
        assert ev1.status_code == 200, ev1.text
        j1 = ev1.json()
        assert j1["alerts_created"] == 1
        assert j1["alerts_updated"] == 1
        assert j1["duplicates_suppressed"] == 0
        assert "NOT AVAILABLE" in j1["ml_status"]

        # 4. Re-evaluate same batch -> idempotent (0 created, 0 updated, 2 duplicates suppressed)
        ev2 = client.post(f"/api/v1/alerts/evaluate-batch/{batch_id}", headers=h_an)
        assert ev2.status_code == 200, ev2.text
        j2 = ev2.json()
        assert j2["alerts_created"] == 0
        assert j2["alerts_updated"] == 0
        assert j2["duplicates_suppressed"] == 2

        # 5. Also upload Suricata EVE JSON with 1 upstream alert
        eve_bytes = (
            '{"timestamp":"2026-12-25T10:30:00Z","event_type":"alert","src_ip":"198.51.100.20","dest_ip":"10.0.0.9","src_port":51000,"dest_port":4444,"proto":"TCP","alert":{"signature_id":2009999,"signature":"ET TEST Suspicious Traffic","severity":2}}\n'
        ).encode("utf-8")
        up_eve = client.post(
            "/api/v1/ingestion/upload",
            files={"file": ("p14_eve.json", eve_bytes, "application/json")},
            headers=h_an,
        )
        assert up_eve.status_code == 201, up_eve.text
        ev_eve = client.post(f"/api/v1/alerts/evaluate-batch/{up_eve.json()['batch_id']}", headers=h_an)
        assert ev_eve.status_code == 200
        assert ev_eve.json()["alerts_created"] == 1

        # Verify distinct alerts share the same correlation_group_id (NOT merged into one score)
        all_alerts = client.get("/api/v1/alerts").json()
        assert all_alerts["total"] == 2
        groups = {a["correlation_group_id"] for a in all_alerts["items"]}
        assert len(groups) == 1
        kinds = {a["source_kind"] for a in all_alerts["items"]}
        assert kinds == {"rule_based_baseline", "suricata_eve"}
        rule_alert = next(a for a in all_alerts["items"] if a["source_kind"] == "rule_based_baseline")
        assert rule_alert["occurrence_count"] == 2

        # 6. Triage alert
        tri = client.patch(f"/api/v1/alerts/{rule_alert['alert_id']}", json={"status": "Acknowledged", "note": "Reviewing"}, headers=h_an)
        assert tri.status_code == 200
        assert tri.json()["status"] == "Acknowledged"

        # 7. Promote alert -> Incident (idempotent repeat)
        pr1 = client.post(f"/api/v1/alerts/{rule_alert['alert_id']}/promote", headers=h_an)
        assert pr1.status_code == 200, pr1.text
        assert pr1.json()["created_new"] is True
        inc_id = pr1.json()["incident_id"]

        pr2 = client.post(f"/api/v1/alerts/{rule_alert['alert_id']}/promote", headers=h_an)
        assert pr2.status_code == 200
        assert pr2.json()["created_new"] is False
        assert pr2.json()["incident_id"] == inc_id

        # 8. Attach evidence linked to incident
        evd = client.post(
            "/api/v1/evidence",
            json={
                "evidence_id": "EVD-P14-01",
                "item_type": "detection",
                "record_id": rule_alert["alert_id"],
                "provenance": "rule_based_baseline",
                "note": "Primary alert evidence",
                "incident_ref": inc_id,
            },
            headers=h_an,
        )
        assert evd.status_code == 201, evd.text
        assert evd.json()["incident_ref"] == inc_id

        # 9. Start playbook session & update checklist
        pb = client.post(
            "/api/v1/playbooks/sessions",
            json={"session_id": "PBS-P14-01", "playbook_id": "PB-PORTSCAN", "incident_ref": inc_id},
            headers=h_an,
        )
        assert pb.status_code == 201, pb.text
        pb_upd = client.patch(
            "/api/v1/playbooks/sessions/PBS-P14-01",
            json={"completed_steps": ["step-1"], "notes": "Checked owner"},
            headers=h_an,
        )
        assert pb_upd.status_code == 200
        assert pb_upd.json()["completed_steps"] == ["step-1"]

        # 10. Submit approval request; analyst CANNOT approve (403)
        apr = client.post(
            "/api/v1/approvals",
            json={
                "request_id": "APR-P14-01",
                "incident_ref": inc_id,
                "category": "IP Blocking Review",
                "description": "Review blocking 198.51.100.20",
                "reason": "Repeated high-risk egress rule hits",
            },
            headers=h_an,
        )
        assert apr.status_code == 201, apr.text
        assert client.post(
            "/api/v1/approvals/APR-P14-01/decision",
            json={"decision": "Approved", "reviewer_notes": "Attempt"},
            headers=h_an,
        ).status_code == 403

        # Analyst dossier restricts audit_events
        d_an = client.get(f"/api/v1/incidents/{inc_id}/dossier").json()
        assert d_an["audit_restricted"] is True
        assert len(d_an["alerts"]) == 1
        assert len(d_an["evidence"]) == 1
        assert len(d_an["playbook_sessions"]) == 1
        assert len(d_an["approvals"]) == 1
        client.post("/api/v1/auth/logout", headers=h_an)

        # 11. Read-only analyst cannot mutate
        h_ro = _login(client, "p14-ro@example.org", "P14StrongPass!2026")
        assert client.patch(f"/api/v1/alerts/{rule_alert['alert_id']}", json={"status": "Resolved"}, headers=h_ro).status_code == 403
        assert client.post(f"/api/v1/alerts/{rule_alert['alert_id']}/promote", headers=h_ro).status_code == 403
        client.post("/api/v1/auth/logout", headers=h_ro)

        # 12. Security Admin rejects without rationale (400), then rejects with rationale (200)
        h_sa = _login(client, "p14-admin@example.org", "P14StrongPass!2026")
        assert client.post(
            "/api/v1/approvals/APR-P14-01/decision",
            json={"decision": "Rejected", "reviewer_notes": "  "},
            headers=h_sa,
        ).status_code == 400
        dec = client.post(
            "/api/v1/approvals/APR-P14-01/decision",
            json={"decision": "Rejected", "reviewer_notes": "Need firewall owner confirmation"},
            headers=h_sa,
        )
        assert dec.status_code == 200
        assert dec.json()["status"] == "Rejected"

        # Security Admin dossier includes audit events
        d_sa = client.get(f"/api/v1/incidents/{inc_id}/dossier").json()
        assert d_sa["audit_restricted"] is False
        actions = {e["action_type"] for e in d_sa["audit_events"]}
        assert "alert.created" in actions
        assert "alert.promoted" in actions
        assert "incident.created" in actions
        assert "evidence.added" in actions
        assert "approval.rejected" in actions

        # 13. Live WS sensor event emits alert.created after commit
        reg = client.post("/api/v1/telemetry/sensors", json={"name": "P14 Sensor", "source_type": "zeek"}, headers=h_sa)
        assert reg.status_code == 201
        sensor_id = reg.json()["sensor_id"]
        sensor_token = reg.json()["sensor_token"]
        with client.websocket_connect("/api/v1/telemetry/ws") as bws:
            bws.receive_json()  # initial status
            with client.websocket_connect(
                "/api/v1/telemetry/sensors/ws",
                headers={"X-Sensor-ID": sensor_id, "X-Sensor-Token": sensor_token},
            ) as sws:
                bws.receive_json()  # sensor.connected
                sws.send_json({
                    "schema_version": "1.0",
                    "event_id": "P14-WS-001",
                    "category": "network.flow",
                    "sensor_id": sensor_id,
                    "source_type": "zeek",
                    "timestamp": utc_now().isoformat(),
                    "payload": {
                        "source_ip": "203.0.113.77",
                        "dest_ip": "10.0.0.12",
                        "dest_port": 31337,
                        "protocol": "TCP",
                        "bytes_in": 100,
                        "bytes_out": 15000,
                        "duration_sec": 5.0,
                    },
                })
                assert sws.receive_json()["status"] == "accepted"
                bws.receive_json()  # network.flow
                bws.receive_json()  # detection.rule
                alert_evt = bws.receive_json()
                assert alert_evt["category"] == "alert.created"
                assert alert_evt["payload"]["source_kind"] == "rule_based_baseline"
                assert alert_evt["payload"]["source_ip"] == "203.0.113.77"
    finally:
        dispose_engines()
        get_settings.cache_clear()
        os.environ.pop("DATABASE_URL", None)
