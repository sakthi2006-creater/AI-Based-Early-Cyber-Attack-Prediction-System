from __future__ import annotations

import os
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import select, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import IntegrityError

from app.core.auth import hash_password
from app.core.config import Settings, get_settings
from app.core.rbac import READ_ONLY_ANALYST, SECURITY_ADMIN, SECURITY_ANALYST, SUPER_ADMIN
from app.db.models import Role, User
from app.db.session import dispose_engines, get_engine, get_session_factory
from app.main import create_app


def _get_postgres_test_url() -> str | None:
    """Derive dedicated cybershield_ai_test URL from configured DATABASE_URL without logging credentials."""
    raw = os.environ.get("TEST_DATABASE_URL", "").strip()
    if raw:
        return raw if raw.startswith("postgresql") else None
    get_settings.cache_clear()
    base_url = get_settings().database_url.strip()
    if not base_url.startswith("postgresql"):
        return None
    url = make_url(base_url)
    # Never run destructive downgrade/upgrade tests against the main dev database
    return url.set(database="cybershield_ai_test").render_as_string(hide_password=False)


@pytest.fixture()
def pg_env():
    test_url = _get_postgres_test_url()
    if not test_url:
        pytest.skip("PostgreSQL DATABASE_URL not configured; skipping real PostgreSQL integration tests.")

    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", test_url)

    # Fresh schema via Alembic on disposable cybershield_ai_test database
    from app.db.base import Base
    from app.db.session import get_engine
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

    factory = get_session_factory(settings)
    assert factory is not None
    with factory() as db:
        roles = {r.name: r for r in db.execute(select(Role)).scalars().all()}
        for role_name, email in [
            (SUPER_ADMIN, "pg-super@example.org"),
            (SECURITY_ADMIN, "pg-secadmin@example.org"),
            (SECURITY_ANALYST, "pg-analyst@example.org"),
            (READ_ONLY_ANALYST, "pg-readonly@example.org"),
        ]:
            db.add(User(
                email=email,
                display_name=f"PG {role_name}",
                password_hash=hash_password("PgStrongPass!2026"),
                is_active=True,
                role_id=roles[role_name].id,
            ))
        db.commit()

    app = create_app(settings_override=settings)
    client = TestClient(app)
    yield client, settings

    dispose_engines()
    get_settings.cache_clear()
    os.environ.pop("DATABASE_URL", None)


def _login(client: TestClient, email: str, password: str = "PgStrongPass!2026") -> dict:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()


def test_postgres_end_to_end_readiness_auth_rbac_persistence_and_audit(pg_env):
    client, settings = pg_env

    # 1. Confirm actual PostgreSQL database name & transaction rollback behavior
    engine = get_engine(settings)
    assert engine is not None
    with engine.connect() as conn:
        db_name = conn.execute(text("SELECT current_database()")).scalar_one()
        assert db_name == "cybershield_ai_test"

    factory = get_session_factory(settings)
    assert factory is not None
    with factory() as db:
        # Duplicate role name triggers IntegrityError and must roll back cleanly
        db.add(Role(name=SUPER_ADMIN, description="duplicate"))
        with pytest.raises(IntegrityError):
            db.flush()
        db.rollback()
        assert len(db.execute(select(Role)).scalars().all()) == 4

    # 2. Readiness reports honest PostgreSQL health
    ready = client.get("/api/v1/health/ready")
    assert ready.status_code == 200
    ready_body = ready.json()
    comp = {c["name"]: c["status"] for c in ready_body["components"]}
    assert comp["fastapi_app"] == "healthy"
    assert comp["database"] == "healthy"
    assert comp["authentication"] == "healthy"
    assert comp["data_ingestion"] == "healthy"
    assert comp["ml_engine"] == "healthy"
    assert comp["telemetry_stream"] == "healthy"
    assert ready_body["platform_ready"] is True

    # 3. Unauthenticated rejected with 401; bad login rejected with 401
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.post("/api/v1/auth/login", json={"email": "pg-analyst@example.org", "password": "wrong"}).status_code == 401

    # 4. Analyst full persistence workflow (Incident, Evidence, Alert Triage, Playbook, Approval submit, Preferences)
    an = _login(client, "pg-analyst@example.org")
    an_headers = {"X-CSRF-Token": an["csrf_token"]}

    # Verify HttpOnly cookie is set
    set_cookie = client.cookies.get(settings.session_cookie_name)
    assert set_cookie is not None

    # Incident create + update + retrieve
    inc = client.post("/api/v1/incidents", json={
        "incident_id": "INC-PG-001",
        "title": "PostgreSQL verification incident",
        "description": "End-to-end persistence check",
        "severity": "high",
        "related_ips": ["192.0.2.100"],
    }, headers=an_headers)
    assert inc.status_code == 201
    upd = client.patch("/api/v1/incidents/INC-PG-001", json={"status": "Investigating"}, headers=an_headers)
    assert upd.status_code == 200
    assert upd.json()["status"] == "Investigating"
    assert len(upd.json()["activities"]) >= 2

    # Evidence create + duplicate rejected (409)
    ev = client.post("/api/v1/evidence", json={
        "evidence_id": "EVD-PG-001",
        "item_type": "flow",
        "record_id": "flw-pg-001",
        "source_ip": "192.0.2.100",
        "dest_ip": "10.0.0.10",
        "provenance": "demo_fixture",
        "note": "Initial PG evidence note",
    }, headers=an_headers)
    assert ev.status_code == 201
    dup_ev = client.post("/api/v1/evidence", json={
        "evidence_id": "EVD-PG-002",
        "item_type": "flow",
        "record_id": "flw-pg-001",
        "provenance": "demo_fixture",
    }, headers=an_headers)
    assert dup_ev.status_code == 409

    # Alert triage persist
    triage = client.put("/api/v1/alerts/triage/DET-PG-001", json={"status": "Acknowledged"}, headers=an_headers)
    assert triage.status_code == 200
    assert triage.json()["status"] == "Acknowledged"

    # Playbook session persist
    pb = client.post("/api/v1/playbooks/sessions", json={
        "session_id": "PBS-PG-001",
        "playbook_id": "PB-SSH-001",
        "incident_ref": "INC-PG-001",
    }, headers=an_headers)
    assert pb.status_code == 201
    pb_upd = client.patch("/api/v1/playbooks/sessions/PBS-PG-001", json={
        "completed_steps": ["step-1"],
        "notes": "Step 1 verified in PG",
        "status": "Active",
    }, headers=an_headers)
    assert pb_upd.status_code == 200
    assert pb_upd.json()["completed_steps"] == ["step-1"]

    # Approval submit (analyst cannot decide -> 403)
    apr = client.post("/api/v1/approvals", json={
        "request_id": "APR-PG-001",
        "incident_ref": "INC-PG-001",
        "category": "IP Blocking Review",
        "description": "Review 192.0.2.100",
        "reason": "PG test approval workflow",
    }, headers=an_headers)
    assert apr.status_code == 201
    assert client.post("/api/v1/approvals/APR-PG-001/decision", json={"decision": "Approved"}, headers=an_headers).status_code == 403

    # User preferences persist across logout + login
    pref_save = client.put("/api/v1/auth/preferences", json={
        "density": "compact",
        "default_workspace": "/respond/incidents",
        "show_demo_notices": True,
        "desktop_notifications": False,
    }, headers=an_headers)
    assert pref_save.status_code == 200

    client.post("/api/v1/auth/logout", headers=an_headers)
    assert client.get("/api/v1/auth/me").status_code == 401

    an2 = _login(client, "pg-analyst@example.org")
    pref_get = client.get("/api/v1/auth/preferences")
    assert pref_get.status_code == 200
    assert pref_get.json()["density"] == "compact"
    assert pref_get.json()["default_workspace"] == "/respond/incidents"
    client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": an2["csrf_token"]})

    # 5. Read-Only analyst cannot mutate protected records
    ro = _login(client, "pg-readonly@example.org")
    ro_headers = {"X-CSRF-Token": ro["csrf_token"]}
    assert client.get("/api/v1/incidents").status_code == 200
    assert client.post("/api/v1/incidents", json={"incident_id": "INC-PG-NO", "title": "Denied", "severity": "low"}, headers=ro_headers).status_code == 403
    assert client.get("/api/v1/audit").status_code == 403
    client.post("/api/v1/auth/logout", headers=ro_headers)

    # 6. Security Admin approves request & inspects audit logs (cannot manage users -> 403)
    sa = _login(client, "pg-secadmin@example.org")
    sa_headers = {"X-CSRF-Token": sa["csrf_token"]}
    decision = client.post("/api/v1/approvals/APR-PG-001/decision", json={
        "decision": "Approved",
        "reviewer_notes": "Approved workflow only — no network action executed.",
    }, headers=sa_headers)
    assert decision.status_code == 200
    assert decision.json()["status"] == "Approved"
    assert client.get("/api/v1/auth/users").status_code == 403

    audit = client.get("/api/v1/audit?limit=100")
    assert audit.status_code == 200
    items = audit.json()["items"]
    actions = {i["action_type"] for i in items}
    for expected in [
        "auth.login_failed",
        "auth.login_success",
        "auth.logout",
        "incident.created",
        "incident.updated",
        "evidence.added",
        "alert.triage_updated",
        "playbook.started",
        "playbook.updated",
        "approval.submitted",
        "approval.approved",
    ]:
        assert expected in actions, f"Missing audit action: {expected}"
    assert "PgStrongPass" not in str(items)
    client.post("/api/v1/auth/logout", headers=sa_headers)

    # 7. Super Admin can list users
    su = _login(client, "pg-super@example.org")
    users = client.get("/api/v1/auth/users")
    assert users.status_code == 200
    assert len(users.json()) == 4
    client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": su["csrf_token"]})
