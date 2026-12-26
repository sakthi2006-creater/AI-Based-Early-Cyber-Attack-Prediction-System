from __future__ import annotations

import io
import os
from datetime import datetime, timezone
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from pypdf import PdfReader
from sqlalchemy import select
from sqlalchemy.engine import make_url

from app.core.auth import hash_password
from app.core.config import Settings, get_settings
from app.core.rbac import READ_ONLY_ANALYST, SECURITY_ADMIN, SECURITY_ANALYST
from app.db.base import Base
from app.db.models import Role, User
from app.db.session import dispose_engines, get_engine, get_session_factory
from app.main import create_app
from app.reporting.pdf_exporter import MAX_PDF_TABLE_ROWS, render_pdf_bytes
from app.reporting.schemas import ReportMetric, ReportPreviewResponse, ReportSection
from app.reporting.timezone import bucket_key, resolve_timezone, to_utc_bounds


def _login(client: TestClient, email: str, password: str) -> dict[str, str]:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"X-CSRF-Token": r.json()["csrf_token"]}


def test_dst_transitions_america_new_york() -> None:
    _, ny = resolve_timezone("America/New_York")

    # Spring-forward: 2026-03-08 has only 23 local hours (02:00 EST -> 03:00 EDT skipped)
    sf_start, sf_end = to_utc_bounds("2026-03-08", "2026-03-08", ny)
    assert sf_start == datetime(2026, 3, 8, 5, 0, tzinfo=timezone.utc)
    assert sf_end == datetime(2026, 3, 9, 4, 0, tzinfo=timezone.utc)
    assert (sf_end - sf_start).total_seconds() / 3600 == 23

    # Fall-back: 2026-11-01 has 25 local hours (01:00 occurs twice: EDT and EST)
    fb_start, fb_end = to_utc_bounds("2026-11-01", "2026-11-01", ny)
    assert fb_start == datetime(2026, 11, 1, 4, 0, tzinfo=timezone.utc)
    assert fb_end == datetime(2026, 11, 2, 5, 0, tzinfo=timezone.utc)
    assert (fb_end - fb_start).total_seconds() / 3600 == 25

    # Repeated 01:30 local hour maps cleanly into the same local day/hour bucket
    first_0130 = datetime(2026, 11, 1, 5, 30, tzinfo=timezone.utc)  # 01:30 EDT
    second_0130 = datetime(2026, 11, 1, 6, 30, tzinfo=timezone.utc)  # 01:30 EST
    assert bucket_key(first_0130, ny, "hour") == "2026-11-01 01:00"
    assert bucket_key(second_0130, ny, "hour") == "2026-11-01 01:00"
    assert bucket_key(first_0130, ny, "day") == "2026-11-01"
    assert bucket_key(second_0130, ny, "day") == "2026-11-01"
    assert bucket_key(datetime(2026, 12, 31, 23, 0, tzinfo=timezone.utc), ny, "month") == "2026-12"
    assert bucket_key(datetime(2026, 12, 31, 23, 0, tzinfo=timezone.utc), ny, "week").startswith("2026-W")


def test_pdf_multipage_headers_numbering_and_empty_report() -> None:
    cols = ["alert_id", "source_ip", "dest_ip", "severity", "notes"]
    rows = [
        {
            "alert_id": f"ALT-{i:04d}",
            "source_ip": "198.51.100.42",
            "dest_ip": "10.0.0.8",
            "severity": "high",
            "notes": f"Long observation note #{i} — repeating table header & Unicode check: café",
        }
        for i in range(MAX_PDF_TABLE_ROWS)
    ]
    report = ReportPreviewResponse(
        report_id="RPT-MULTIPAGE-TEST",
        category="security-overview",
        title="Multi-Page Security Overview Report",
        generated_at="2026-12-25 20:00:00 Asia/Kolkata",
        reporting_timezone="Asia/Kolkata",
        date_range_label="2026-12-01 → 2026-12-31 (Asia/Kolkata)",
        filters_applied={"severity": "high"},
        provenance="POSTGRESQL PERSISTED",
        sections=[ReportSection(heading="Summary", metrics=[ReportMetric(label="Unique Alerts", value=str(len(rows)))])],
        columns=cols,
        rows=rows,
        total_rows=len(rows),
        limit=MAX_PDF_TABLE_ROWS,
        offset=0,
        limitations=["Not an official compliance audit, legal attestation, or production certification document."],
        unavailable_metrics=["MTTD / MTTR (INSUFFICIENT DATA)"],
    )

    pdf_bytes = render_pdf_bytes(report)
    reader = PdfReader(io.BytesIO(pdf_bytes))
    num_pages = len(reader.pages)
    assert num_pages >= 2, f"Expected multi-page PDF, got {num_pages}"

    page1_text = " ".join((reader.pages[0].extract_text() or "").split())
    page2_text = " ".join((reader.pages[1].extract_text() or "").split())
    last_text = " ".join((reader.pages[-1].extract_text() or "").split())

    assert "Multi-Page Security Overview Report" in page1_text
    assert "RPT-MULTIPAGE-TEST" in page1_text
    assert "POSTGRESQL PERSISTED" in page1_text
    assert f"Page 1 of {num_pages}" in page1_text
    assert f"Page 2 of {num_pages}" in page2_text
    assert f"Page {num_pages} of {num_pages}" in last_text
    # Repeated table headers on page 2
    assert "alert_id" in page2_text and "source_ip" in page2_text
    assert "Not an official compliance audit" in last_text

    # Empty report PDF renders cleanly
    empty_report = report.model_copy(update={"report_id": "RPT-EMPTY", "rows": [], "total_rows": 0})
    empty_reader = PdfReader(io.BytesIO(render_pdf_bytes(empty_report)))
    assert len(empty_reader.pages) == 1
    assert "No persisted records matched" in (empty_reader.pages[0].extract_text() or "")


def test_postgres_phase15_multi_user_report_and_analytics_isolation() -> None:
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
                (SECURITY_ANALYST, "iso-a@example.org"),
                (SECURITY_ANALYST, "iso-b@example.org"),
                (SECURITY_ADMIN, "iso-admin@example.org"),
                (READ_ONLY_ANALYST, "iso-ro@example.org"),
            ]:
                db.add(User(
                    email=email,
                    display_name=email,
                    password_hash=hash_password("IsoStrongPass!2026"),
                    is_active=True,
                    role_id=roles[role_name].id,
                ))
            db.commit()

        client = TestClient(create_app(settings_override=settings))

        # User A uploads & evaluates CSV containing 198.51.100.10
        h_a = _login(client, "iso-a@example.org", "IsoStrongPass!2026")
        csv_a = (
            "timestamp,source_ip,dest_ip,source_port,dest_port,protocol,duration_sec,bytes_in,bytes_out\n"
            "2026-12-25T10:00:00Z,198.51.100.10,10.0.0.1,50001,4444,TCP,10.0,100,20000\n"
        ).encode("utf-8")
        up_a = client.post("/api/v1/ingestion/upload", files={"file": ("a.csv", csv_a, "text/csv")}, headers=h_a)
        assert up_a.status_code == 201
        assert client.post(f"/api/v1/alerts/evaluate-batch/{up_a.json()['batch_id']}", headers=h_a).status_code == 200
        client.post("/api/v1/auth/logout", headers=h_a)

        # User B uploads & evaluates CSV containing 203.0.113.20
        h_b = _login(client, "iso-b@example.org", "IsoStrongPass!2026")
        csv_b = (
            "timestamp,source_ip,dest_ip,source_port,dest_port,protocol,duration_sec,bytes_in,bytes_out\n"
            "2026-12-25T10:00:00Z,203.0.113.20,10.0.0.2,50002,4444,TCP,10.0,100,20000\n"
        ).encode("utf-8")
        up_b = client.post("/api/v1/ingestion/upload", files={"file": ("b.csv", csv_b, "text/csv")}, headers=h_b)
        assert up_b.status_code == 201
        assert client.post(f"/api/v1/alerts/evaluate-batch/{up_b.json()['batch_id']}", headers=h_b).status_code == 200

        # User B sees ONLY 203.0.113.20 across preview, CSV, PDF, and analytics
        pr_b = client.post("/api/v1/reports/preview", json={"category": "security-overview", "timezone": "UTC"}, headers=h_b).json()
        assert pr_b["total_rows"] == 1
        assert pr_b["rows"][0]["source_ip"] == "203.0.113.20"
        csv_b_res = client.post("/api/v1/reports/export/csv", json={"category": "security-overview", "timezone": "UTC"}, headers=h_b)
        assert "203.0.113.20" in csv_b_res.text and "198.51.100.10" not in csv_b_res.text
        pdf_b_res = client.post("/api/v1/reports/export/pdf", json={"category": "security-overview", "timezone": "UTC"}, headers=h_b)
        pdf_b_text = "".join(p.extract_text() or "" for p in PdfReader(io.BytesIO(pdf_b_res.content)).pages)
        assert "203.0.113.20" in pdf_b_text and "198.51.100.10" not in pdf_b_text
        ov_b = client.get("/api/v1/analytics/overview?timezone=UTC").json()
        assert ov_b["counts"]["unique_alerts"] == 1
        assert ov_b["counts"]["network_flows"] == 1
        client.post("/api/v1/auth/logout", headers=h_b)

        # User A sees ONLY 198.51.100.10
        h_a = _login(client, "iso-a@example.org", "IsoStrongPass!2026")
        pr_a = client.post("/api/v1/reports/preview", json={"category": "security-overview", "timezone": "UTC"}, headers=h_a).json()
        assert pr_a["total_rows"] == 1
        assert pr_a["rows"][0]["source_ip"] == "198.51.100.10"
        client.post("/api/v1/auth/logout", headers=h_a)

        # Security Admin sees BOTH alerts and BOTH flows
        h_ad = _login(client, "iso-admin@example.org", "IsoStrongPass!2026")
        ov_ad = client.get("/api/v1/analytics/overview?timezone=UTC").json()
        assert ov_ad["counts"]["unique_alerts"] == 2
        assert ov_ad["counts"]["network_flows"] == 2
        client.post("/api/v1/auth/logout", headers=h_ad)

        # Read-only analyst gets 200 on read and 403 on export
        h_ro = _login(client, "iso-ro@example.org", "IsoStrongPass!2026")
        assert client.get("/api/v1/reports").status_code == 200
        assert client.get("/api/v1/analytics/overview?timezone=UTC").status_code == 200
        assert client.post("/api/v1/reports/export/csv", json={"category": "security-overview"}, headers=h_ro).status_code == 403
        assert client.post("/api/v1/reports/export/pdf", json={"category": "security-overview"}, headers=h_ro).status_code == 403
    finally:
        dispose_engines()
        get_settings.cache_clear()
        os.environ.pop("DATABASE_URL", None)
