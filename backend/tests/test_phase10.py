from __future__ import annotations

import os
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.auth import hash_password, verify_password
from app.core.config import Settings
from app.core.rbac import READ_ONLY_ANALYST, SECURITY_ADMIN, SECURITY_ANALYST, SUPER_ADMIN
from app.db.models import Role, User
from app.db.session import dispose_engines, get_session_factory
from app.main import create_app


@pytest.fixture()
def phase10_env(tmp_path: Path):
    """Create a fresh migrated database via Alembic (SQLite for local CI when Postgres creds aren't configured)."""
    db_file = tmp_path / "test_phase10.db"
    db_url = f"sqlite:///{db_file.as_posix()}"

    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", db_url)

    command.upgrade(alembic_cfg, "head")

    settings = Settings(
        app_env="test",
        database_url=db_url,
        session_cookie_secure=False,
        login_rate_limit_per_minute=20,
        rate_limit_requests_per_minute=500,
    )
    os.environ["DATABASE_URL"] = db_url
    from app.core.config import get_settings
    get_settings.cache_clear()
    dispose_engines()

    factory = get_session_factory(settings)
    assert factory is not None
    with factory() as db:
        roles = {r.name: r for r in db.execute(select(Role)).scalars().all()}
        for name, email in [
            (SUPER_ADMIN, "super@example.org"),
            (SECURITY_ADMIN, "secadmin@example.org"),
            (SECURITY_ANALYST, "analyst@example.org"),
            (READ_ONLY_ANALYST, "readonly@example.org"),
        ]:
            db.add(User(
                email=email,
                display_name=name,
                password_hash=hash_password("StrongTestPass!2026"),
                is_active=True,
                role_id=roles[name].id,
            ))
        db.commit()

    app = create_app(settings_override=settings)
    client = TestClient(app)
    yield client, alembic_cfg, settings

    dispose_engines()
    get_settings.cache_clear()
    os.environ.pop("DATABASE_URL", None)


def _login(client: TestClient, email: str, password: str = "StrongTestPass!2026") -> dict:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()


def test_alembic_downgrade_and_upgrade_roundtrip(phase10_env):
    _client, alembic_cfg, _settings = phase10_env
    command.downgrade(alembic_cfg, "base")
    command.upgrade(alembic_cfg, "head")


def test_password_hashing_uses_argon2id():
    hashed = hash_password("MySecurePassphrase!99")
    assert hashed.startswith("$argon2id$")
    assert verify_password(hashed, "MySecurePassphrase!99") is True
    assert verify_password(hashed, "wrong-password") is False


def test_readiness_reports_database_healthy_when_connected(phase10_env):
    client, _cfg, _settings = phase10_env
    res = client.get("/api/v1/health/ready")
    assert res.status_code == 200
    body = res.json()
    states = {c["name"]: c["status"] for c in body["components"]}
    assert states["database"] == "healthy"
    assert states["authentication"] == "healthy"
    assert states["ml_engine"] == "healthy"
    assert states["telemetry_stream"] == "healthy"
    assert body["platform_ready"] is True


def test_unauthenticated_access_returns_401(phase10_env):
    client, _cfg, _settings = phase10_env
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/incidents").status_code == 401
    assert client.get("/api/v1/audit").status_code == 401


def test_login_logout_csrf_and_revocation(phase10_env):
    client, _cfg, _settings = phase10_env

    bad = client.post("/api/v1/auth/login", json={"email": "analyst@example.org", "password": "wrong"})
    assert bad.status_code == 401

    session = _login(client, "analyst@example.org")
    assert "password_hash" not in str(session)
    csrf = session["csrf_token"]

    me = client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["user"]["role"] == SECURITY_ANALYST

    # Mutation without CSRF header -> 403
    no_csrf = client.post("/api/v1/incidents", json={
        "incident_id": "INC-CSRF-1",
        "title": "No CSRF test",
        "severity": "medium",
    })
    assert no_csrf.status_code == 403
    assert no_csrf.json()["error_code"] == "CSRF_INVALID"

    # Logout revokes session
    out = client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": csrf})
    assert out.status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 401


def test_rbac_enforcement_across_roles(phase10_env):
    client, _cfg, _settings = phase10_env

    # Failed login generates auth.login_failed audit event in this isolated DB
    assert client.post("/api/v1/auth/login", json={"email": "analyst@example.org", "password": "wrong"}).status_code == 401

    # Read-only analyst cannot create incidents or read audit logs
    ro = _login(client, "readonly@example.org")
    ro_headers = {"X-CSRF-Token": ro["csrf_token"]}
    assert client.get("/api/v1/incidents").status_code == 200
    assert client.post("/api/v1/incidents", json={"incident_id": "INC-RO-1", "title": "Blocked", "severity": "low"}, headers=ro_headers).status_code == 403
    assert client.get("/api/v1/audit").status_code == 403
    assert client.get("/api/v1/auth/users").status_code == 403
    client.post("/api/v1/auth/logout", headers=ro_headers)

    # Analyst can create incident, evidence, submit approval — but cannot review approval or manage users
    an = _login(client, "analyst@example.org")
    an_headers = {"X-CSRF-Token": an["csrf_token"]}
    inc = client.post("/api/v1/incidents", json={
        "incident_id": "INC-P10-001",
        "title": "Persisted SSH investigation",
        "description": "Created during pytest",
        "severity": "high",
        "related_ips": ["192.0.2.50"],
    }, headers=an_headers)
    assert inc.status_code == 201

    apr = client.post("/api/v1/approvals", json={
        "request_id": "APR-P10-001",
        "incident_ref": "INC-P10-001",
        "category": "IP Blocking Review",
        "description": "Review 192.0.2.50",
        "reason": "Repeated SSH indicators",
    }, headers=an_headers)
    assert apr.status_code == 201

    # Analyst denied approval decision (403) and user management (403)
    assert client.post("/api/v1/approvals/APR-P10-001/decision", json={"decision": "Approved"}, headers=an_headers).status_code == 403
    assert client.get("/api/v1/auth/users").status_code == 403
    client.post("/api/v1/auth/logout", headers=an_headers)

    # Security admin can review approval & read audit logs, but cannot manage users
    sa = _login(client, "secadmin@example.org")
    sa_headers = {"X-CSRF-Token": sa["csrf_token"]}
    reject_no_reason = client.post("/api/v1/approvals/APR-P10-001/decision", json={"decision": "Rejected", "reviewer_notes": ""}, headers=sa_headers)
    assert reject_no_reason.status_code == 400

    approved = client.post("/api/v1/approvals/APR-P10-001/decision", json={"decision": "Approved", "reviewer_notes": "Reviewed workflow only."}, headers=sa_headers)
    assert approved.status_code == 200
    assert approved.json()["status"] == "Approved"

    assert client.get("/api/v1/auth/users").status_code == 403

    # Audit logs contain login + incident + approval events and expose no passwords
    audit = client.get("/api/v1/audit?limit=50")
    assert audit.status_code == 200
    items = audit.json()["items"]
    actions = {i["action_type"] for i in items}
    assert "auth.login_failed" in actions
    assert "auth.login_success" in actions
    assert "incident.created" in actions
    assert "approval.approved" in actions
    assert "StrongTestPass" not in str(items)

    # Audit endpoint is append-only (no PUT/PATCH/DELETE)
    assert client.delete("/api/v1/audit", headers=sa_headers).status_code == 405
    assert client.delete(f"/api/v1/audit/{items[0]['id']}", headers=sa_headers).status_code == 404
