from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.schemas.contracts import NetworkFlowContract


def _make_client(**overrides) -> TestClient:
    settings = Settings(app_env="test", **overrides)
    return TestClient(create_app(settings_override=settings))


def test_health_endpoint_returns_ok_and_headers():
    client = _make_client(app_version="0.11.0")
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["environment"] == "test"
    assert body["version"] == "0.11.0"
    assert res.headers["X-Content-Type-Options"] == "nosniff"
    assert res.headers["X-Frame-Options"] == "DENY"
    assert "X-Request-ID" in res.headers


def test_readiness_endpoint_reports_honest_dependency_state():
    client = _make_client(database_url="")
    res = client.get("/api/v1/health/ready")
    assert res.status_code == 200
    body = res.json()
    assert body["api_status"] == "ok"
    assert body["platform_ready"] is False
    states = {c["name"]: c["status"] for c in body["components"]}
    assert states["fastapi_app"] == "healthy"
    assert states["database"] == "not_connected"
    assert states["authentication"] == "not_connected"
    assert states["ml_engine"] == "not_connected"
    assert states["telemetry_stream"] == "not_connected"


def test_meta_contracts_endpoint():
    client = _make_client(database_url="")
    res = client.get("/api/v1/meta/contracts")
    assert res.status_code == 200
    body = res.json()
    assert body["api_version"] == "v1"
    assert body["persistence_connected"] is False
    assert body["auth_enabled"] is False
    assert "GET /api/v1/health" in body["implemented_endpoints"]


def test_unknown_route_returns_standard_error_envelope():
    client = _make_client()
    res = client.get("/api/v1/does-not-exist")
    assert res.status_code == 404
    body = res.json()
    assert body["error_code"] == "NOT_FOUND"
    assert "message" in body
    assert "request_id" in body


def test_production_config_validation_rejects_wildcard_cors_and_debug():
    with pytest.raises(ValueError, match="Wildcard"):
        Settings(app_env="production", allowed_origins="*")

    with pytest.raises(ValueError, match="DEBUG"):
        Settings(app_env="production", debug=True, allowed_origins="https://cybershield.example.com")

    valid_prod = Settings(
        app_env="production",
        debug=False,
        session_cookie_secure=True,
        allowed_origins="https://cybershield.example.com",
    )
    assert valid_prod.cors_origins == ["https://cybershield.example.com"]

    with pytest.raises(ValueError, match="SESSION_COOKIE_SECURE"):
        Settings(app_env="production", debug=False, session_cookie_secure=False, allowed_origins="https://cybershield.example.com")


def test_cors_allows_configured_origin_and_blocks_unknown_origin():
    client = _make_client(allowed_origins="http://localhost:8080")
    ok = client.options(
        "/api/v1/health",
        headers={"Origin": "http://localhost:8080", "Access-Control-Request-Method": "GET"},
    )
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:8080"

    blocked = client.options(
        "/api/v1/health",
        headers={"Origin": "https://evil.example.com", "Access-Control-Request-Method": "GET"},
    )
    assert blocked.headers.get("access-control-allow-origin") is None


def test_upload_validation_endpoint_accepts_valid_and_rejects_bad_inputs():
    client = _make_client(max_upload_size_bytes=1024 * 1024)

    ok = client.post("/api/v1/uploads/validate", json={"filename": "sample_flows.csv", "size_bytes": 2048})
    assert ok.status_code == 200
    assert ok.json()["valid"] is True
    assert ok.json()["extension"] == ".csv"
    assert ok.json()["ingestion_status"] == "validation_only"

    traversal = client.post("/api/v1/uploads/validate", json={"filename": "../secret.csv", "size_bytes": 100})
    assert traversal.status_code == 400
    assert traversal.json()["error_code"] == "INVALID_FILENAME"

    bad_ext = client.post("/api/v1/uploads/validate", json={"filename": "payload.exe", "size_bytes": 100})
    assert bad_ext.status_code == 415
    assert bad_ext.json()["error_code"] == "UNSUPPORTED_FILE_TYPE"

    too_big = client.post("/api/v1/uploads/validate", json={"filename": "huge.pcap", "size_bytes": 5 * 1024 * 1024})
    assert too_big.status_code == 413
    assert too_big.json()["error_code"] == "FILE_TOO_LARGE"


def test_rate_limiting_enforces_429_when_limit_exceeded():
    client = _make_client(rate_limit_requests_per_minute=3)
    assert client.get("/api/v1/health").status_code == 200
    assert client.get("/api/v1/health").status_code == 200
    assert client.get("/api/v1/health").status_code == 200
    limited = client.get("/api/v1/health")
    assert limited.status_code == 429
    assert limited.json()["error_code"] == "RATE_LIMIT_EXCEEDED"


def test_network_flow_contract_validates_ip_addresses():
    valid = NetworkFlowContract(
        id="flw-1",
        timestamp="2026-12-21T10:00:00Z",
        source_ip="192.0.2.10",
        dest_ip="10.0.0.5",
        dest_port=443,
        protocol="TCP",
        duration_sec=1.5,
        bytes_in=512,
        bytes_out=1024,
        direction="inbound",
        severity="normal",
        data_source="api",
    )
    assert valid.source_ip == "192.0.2.10"

    with pytest.raises(ValueError, match="IPv4 or IPv6"):
        NetworkFlowContract(
            id="flw-bad",
            timestamp="2026-12-21T10:00:00Z",
            source_ip="not-an-ip",
            dest_ip="10.0.0.5",
            dest_port=443,
            protocol="TCP",
            duration_sec=1.5,
            bytes_in=512,
            bytes_out=1024,
            direction="inbound",
            severity="normal",
            data_source="api",
        )


def test_openapi_schema_generates_cleanly():
    client = _make_client()
    res = client.get("/openapi.json")
    assert res.status_code == 200
    schema = res.json()
    assert "/api/v1/health" in schema["paths"]
    assert "/api/v1/health/ready" in schema["paths"]
    assert "/api/v1/meta/contracts" in schema["paths"]
    assert "/api/v1/uploads/validate" in schema["paths"]
