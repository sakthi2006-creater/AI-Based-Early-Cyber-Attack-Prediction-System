from __future__ import annotations

import os
from datetime import datetime, timezone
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
from app.db.base import Base
from app.db.models import Role, User
from app.db.session import dispose_engines, get_engine, get_session_factory
from app.main import create_app
from app.reporting.csv_exporter import escape_csv_cell, sanitize_filename
from app.reporting.timezone import bucket_key, resolve_timezone, to_utc_bounds


def _login(client: TestClient, email: str, password: str) -> dict[str, str]:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"X-CSRF-Token": r.json()["csrf_token"]}


def test_rate_limit_429_preserves_cors_header_for_allowed_origin() -> None:
    app = create_app(settings_override=Settings(app_env="test", rate_limit_requests_per_minute=2))
    client = TestClient(app)
    origin = "http://localhost:8080"
    assert client.get("/api/v1/health", headers={"Origin": origin}).status_code == 200
    assert client.get("/api/v1/health", headers={"Origin": origin}).status_code == 200
    blocked = client.get("/api/v1/health", headers={"Origin": origin})
    assert blocked.status_code == 429
    assert blocked.headers.get("access-control-allow-origin") == origin


def test_csv_formula_injection_and_filename_sanitization() -> None:
    assert escape_csv_cell("=CMD|' /C calc'!A0") == "'=CMD|' /C calc'!A0"
    assert escape_csv_cell("+SUM(A1:A2)") == "'+SUM(A1:A2)"
    assert escape_csv_cell("@malicious") == "'@malicious"
    assert escape_csv_cell("-42") == "-42"
    assert escape_csv_cell(-12.5) == "-12.5"
    assert sanitize_filename("../../evil/name:1", "csv").endswith(".csv")
    assert "/" not in sanitize_filename("../../evil/name:1", "csv")


def test_timezone_bounds_and_bucketing() -> None:
    _, ist = resolve_timezone("Asia/Kolkata")
    # 2026-12-31 19:00 UTC is 2027-01-01 00:30 IST (year/month/day rollover!)
    ts_utc = datetime(2026, 12, 31, 19, 0, tzinfo=timezone.utc)
    assert bucket_key(ts_utc, timezone.utc, "day") == "2026-12-31"
    assert bucket_key(ts_utc, ist, "day") == "2027-01-01"
    assert bucket_key(ts_utc, ist, "month") == "2027-01"

    start_utc, end_utc = to_utc_bounds("2027-01-01", "2027-01-01", ist)
    assert start_utc is not None and end_utc is not None
    # 2027-01-01 00:00 IST == 2026-12-31 18:30 UTC
    assert start_utc == datetime(2026, 12, 31, 18, 30, tzinfo=timezone.utc)
    assert end_utc == datetime(2027, 1, 1, 18, 30, tzinfo=timezone.utc)


def test_postgres_phase15_reports_analytics_csv_pdf_rbac_and_audit() -> None:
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
                (SECURITY_ADMIN, "p15-admin@example.org"),
                (SECURITY_ANALYST, "p15-analyst@example.org"),
                (READ_ONLY_ANALYST, "p15-ro@example.org"),
            ]:
                db.add(User(
                    email=email,
                    display_name=role_name,
                    password_hash=hash_password("P15StrongPass!2026"),
                    is_active=True,
                    role_id=roles[role_name].id,
                ))
            db.commit()

        client = TestClient(create_app(settings_override=settings))
        assert client.get("/api/v1/reports").status_code == 401
        assert client.get("/api/v1/analytics/overview").status_code == 401

        # Seed realistic persisted records via Phase 11 & 14 APIs
        h_an = _login(client, "p15-analyst@example.org", "P15StrongPass!2026")
        csv_bytes = (
            "timestamp,source_ip,dest_ip,source_port,dest_port,protocol,duration_sec,bytes_in,bytes_out\n"
            "2026-12-25T19:00:00Z,198.51.100.55,10.0.0.9,50001,4444,TCP,10.0,100,20000\n"
            "2026-12-25T19:15:00Z,10.0.0.2,10.0.0.3,50003,443,TCP,1.2,500,600\n"
        ).encode("utf-8")
        up = client.post("/api/v1/ingestion/upload", files={"file": ("p15.csv", csv_bytes, "text/csv")}, headers=h_an)
        assert up.status_code == 201
        batch_id = up.json()["batch_id"]
        assert client.post(f"/api/v1/alerts/evaluate-batch/{batch_id}", headers=h_an).status_code == 200
        alert_id = client.get("/api/v1/alerts").json()["items"][0]["alert_id"]
        inc_id = client.post(f"/api/v1/alerts/{alert_id}/promote", headers=h_an).json()["incident_id"]
        client.post(
            "/api/v1/evidence",
            json={
                "evidence_id": "EVD-P15-01",
                "item_type": "detection",
                "record_id": alert_id,
                "provenance": "rule_based_baseline",
                "note": "=CMD|' /C test'!A0",
                "incident_ref": inc_id,
            },
            headers=h_an,
        )

        # Invalid timezone -> 400
        assert client.get("/api/v1/analytics/overview?timezone=Mars/Olympus").status_code == 400

        # Analytics endpoints with Asia/Kolkata timezone (2026-12-25 19:00 UTC -> 2026-12-26 00:30 IST!)
        ov = client.get("/api/v1/analytics/overview?timezone=Asia/Kolkata&start_date=2026-12-26&end_date=2026-12-26").json()
        assert ov["counts"]["unique_alerts"] == 1
        assert ov["counts"]["network_flows"] == 2
        trends = client.get("/api/v1/analytics/trends?timezone=Asia/Kolkata&granularity=day").json()
        by_bucket = {pt["bucket"]: pt for pt in trends["series"]}
        assert "2026-12-26" in by_bucket
        assert by_bucket["2026-12-26"]["alerts"] == 1
        assert by_bucket["2026-12-26"]["flows"] == 2
        dist = client.get("/api/v1/analytics/distributions?timezone=Asia/Kolkata").json()
        assert dist["provenance"] == "POSTGRESQL PERSISTED"
        net = client.get("/api/v1/analytics/network?timezone=Asia/Kolkata").json()
        assert net["total_flows"] == 2

        # All 7 report categories preview cleanly
        cats = client.get("/api/v1/reports").json()
        assert len(cats) == 7
        for cat in cats:
            pr = client.post("/api/v1/reports/preview", json={"category": cat["id"], "timezone": "Asia/Kolkata"}, headers=h_an)
            assert pr.status_code == 200, pr.text
            assert pr.json()["provenance"] == "POSTGRESQL PERSISTED"

        # CSV export neutralizes formula injection in evidence note
        csv_res = client.post(
            "/api/v1/reports/export/csv",
            json={"category": "investigation-evidence", "timezone": "Asia/Kolkata"},
            headers=h_an,
        )
        assert csv_res.status_code == 200
        assert "text/csv" in csv_res.headers["content-type"]
        assert "attachment;" in csv_res.headers["content-disposition"]
        assert "'=CMD|' /C test'!A0" in csv_res.text

        # PDF export returns valid PDF binary
        pdf_res = client.post(
            "/api/v1/reports/export/pdf",
            json={"category": "security-overview", "timezone": "Asia/Kolkata"},
            headers=h_an,
        )
        assert pdf_res.status_code == 200
        assert pdf_res.headers["content-type"] == "application/pdf"
        assert pdf_res.content.startswith(b"%PDF-")
        assert len(pdf_res.content) > 1000
        client.post("/api/v1/auth/logout", headers=h_an)

        # Read-only analyst can read reports/analytics but CANNOT export (403)
        h_ro = _login(client, "p15-ro@example.org", "P15StrongPass!2026")
        assert client.get("/api/v1/reports").status_code == 200
        assert client.post("/api/v1/reports/export/csv", json={"category": "security-overview"}, headers=h_ro).status_code == 403
        assert client.post("/api/v1/reports/export/pdf", json={"category": "security-overview"}, headers=h_ro).status_code == 403
        client.post("/api/v1/auth/logout", headers=h_ro)

        # Admin audit logs contain report preview & export entries
        _login(client, "p15-admin@example.org", "P15StrongPass!2026")
        actions = {i["action_type"] for i in client.get("/api/v1/audit?limit=100").json()["items"]}
        assert "report.previewed" in actions
        assert "report.exported_csv" in actions
        assert "report.exported_pdf" in actions
    finally:
        dispose_engines()
        get_settings.cache_clear()
        os.environ.pop("DATABASE_URL", None)
