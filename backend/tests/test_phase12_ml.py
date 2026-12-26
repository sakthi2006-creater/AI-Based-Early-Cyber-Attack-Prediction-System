from __future__ import annotations

import math
import os
from pathlib import Path
from types import SimpleNamespace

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
from app.ml.features import FEATURE_COLUMNS, extract_flow_features


def test_feature_extraction_is_deterministic_and_excludes_ids():
    flow = SimpleNamespace(
        source_port=54321,
        dest_port=443,
        duration_sec=2.5,
        bytes_in=1000,
        bytes_out=500,
        packets_in=10,
        packets_out=5,
        protocol="TCP",
    )
    vec1 = extract_flow_features(flow)  # type: ignore[arg-type]
    vec2 = extract_flow_features(flow)  # type: ignore[arg-type]
    assert vec1 == vec2
    assert len(vec1) == len(FEATURE_COLUMNS)
    assert vec1[7] == 1500.0  # total_bytes
    assert vec1[10] == 1.0  # is_tcp

    # Missing optional numeric fields stay NaN (no silent defaults before imputer)
    missing = SimpleNamespace(
        source_port=None, dest_port=None, duration_sec=None,
        bytes_in=None, bytes_out=None, packets_in=None, packets_out=None, protocol="UDP",
    )
    mvec = extract_flow_features(missing)  # type: ignore[arg-type]
    assert math.isnan(mvec[0]) and math.isnan(mvec[2]) and mvec[11] == 1.0


def test_postgres_ml_training_registry_activation_inference_and_rbac(tmp_path: Path):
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
        ml_artifact_dir=str(tmp_path / "artifacts"),
        ml_min_training_samples=10,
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
                (SECURITY_ADMIN, "ml-admin@example.org"),
                (SECURITY_ANALYST, "ml-analyst@example.org"),
                (READ_ONLY_ANALYST, "ml-ro@example.org"),
            ]:
                db.add(User(
                    email=email,
                    display_name=role_name,
                    password_hash=hash_password("MlStrongPass!2026"),
                    is_active=True,
                    role_id=roles[role_name].id,
                ))
            db.commit()

        client = TestClient(create_app(settings_override=settings))

        # Login analyst
        an = client.post("/api/v1/auth/login", json={"email": "ml-analyst@example.org", "password": "MlStrongPass!2026"}).json()
        an_h = {"X-CSRF-Token": an["csrf_token"]}

        # Readiness on empty DB reports insufficient data & no labels
        r0 = client.get("/api/v1/ml/dataset/readiness").json()
        assert r0["flow_count"] == 0
        assert r0["labels_available"] is False
        assert r0["isolation_forest_ready"] is False
        assert "NO LABELED TRAINING DATA AVAILABLE" in r0["label_status"]

        # Training on empty DB fails honestly (400)
        assert client.post("/api/v1/ml/train/isolation-forest", json={}, headers=an_h).status_code == 400
        # Supervised training without labels fails honestly (400)
        sup = client.post("/api/v1/ml/train/supervised", headers=an_h)
        assert sup.status_code == 400
        assert sup.json()["error_code"] == "NO_LABELED_TRAINING_DATA"

        # Ingest 15 deterministic synthetic flows via real Phase 11 CSV pipeline
        rows = ["source_ip,dest_ip,source_port,dest_port,protocol,timestamp,duration_sec,bytes_in,bytes_out,packets_in,packets_out,direction"]
        for i in range(14):
            rows.append(f"10.0.1.{i+1},10.0.2.10,{50000+i},443,TCP,2026-12-25T10:{i:02d}:00Z,{1.0+i*0.1:.2f},{1000+i*50},{500+i*20},10,5,internal")
        # 1 clear extreme outlier flow for Isolation Forest
        rows.append("192.0.2.250,10.0.2.10,44444,22,TCP,2026-12-25T10:30:00Z,300.0,50,9500000,1,5000,inbound")
        csv_bytes = "\n".join(rows).encode("utf-8")

        up = client.post("/api/v1/ingestion/upload", files={"file": ("ml_synth.csv", csv_bytes, "text/csv")}, headers=an_h)
        assert up.status_code == 201, up.text
        batch_id = up.json()["batch_id"]

        # Dataset readiness now true
        r1 = client.get("/api/v1/ml/dataset/readiness").json()
        assert r1["flow_count"] == 15
        assert r1["isolation_forest_ready"] is True

        # Predict before any model is active -> 404 NO_ACTIVE_MODEL
        assert client.post("/api/v1/ml/predict", json={"protocol": "TCP", "dest_port": 443}, headers=an_h).status_code == 404

        # Train genuine sklearn Isolation Forest
        trained = client.post(
            "/api/v1/ml/train/isolation-forest",
            json={"n_estimators": 50, "contamination": 0.1, "random_state": 42, "batch_id": batch_id},
            headers=an_h,
        )
        assert trained.status_code == 201, trained.text
        m = trained.json()
        assert m["algorithm"] == "isolation_forest"
        assert m["version"] == "v1.0.0"
        assert m["is_active"] is False
        assert len(m["artifact_checksum"]) == 64
        assert m["evaluation"]["evaluated_flows"] == 15
        assert "accuracy" not in m["evaluation"]  # No fabricated supervised metrics!

        # Analyst cannot activate models (403)
        assert client.post(f"/api/v1/ml/models/{m['model_id']}/activate", headers=an_h).status_code == 403
        client.post("/api/v1/auth/logout", headers=an_h)

        # Read-only analyst cannot train or predict (403)
        ro = client.post("/api/v1/auth/login", json={"email": "ml-ro@example.org", "password": "MlStrongPass!2026"}).json()
        ro_h = {"X-CSRF-Token": ro["csrf_token"]}
        assert client.get("/api/v1/ml/models").status_code == 200
        assert client.post("/api/v1/ml/train/isolation-forest", json={}, headers=ro_h).status_code == 403
        assert client.post("/api/v1/ml/predict", json={"protocol": "TCP"}, headers=ro_h).status_code == 403
        client.post("/api/v1/auth/logout", headers=ro_h)

        # Security Admin activates model
        sa = client.post("/api/v1/auth/login", json={"email": "ml-admin@example.org", "password": "MlStrongPass!2026"}).json()
        sa_h = {"X-CSRF-Token": sa["csrf_token"]}
        act = client.post(f"/api/v1/ml/models/{m['model_id']}/activate", headers=sa_h)
        assert act.status_code == 200
        assert act.json()["is_active"] is True

        # Single prediction on extreme outlier returns real ANOMALOUS output
        pred = client.post(
            "/api/v1/ml/predict",
            json={"source_port": 44444, "dest_port": 22, "protocol": "TCP", "duration_sec": 300.0, "bytes_in": 50, "bytes_out": 9500000, "packets_in": 1, "packets_out": 5000},
            headers=sa_h,
        )
        assert pred.status_code == 200, pred.text
        assert pred.json()["prediction_label"] == "ANOMALOUS"
        assert pred.json()["raw_score"] < 0

        # Batch inference persists predictions in PostgreSQL
        bpred = client.post("/api/v1/ml/predict/batch", json={"batch_id": batch_id, "limit": 50}, headers=sa_h)
        assert bpred.status_code == 200
        assert bpred.json()["evaluated_count"] == 15
        assert bpred.json()["anomalous_count"] >= 1

        # Audit logs contain ml.model_trained and ml.model_activated
        audit = client.get("/api/v1/audit?limit=50").json()["items"]
        actions = {i["action_type"] for i in audit}
        assert "ml.model_trained" in actions
        assert "ml.model_activated" in actions
    finally:
        dispose_engines()
        get_settings.cache_clear()
        os.environ.pop("DATABASE_URL", None)
