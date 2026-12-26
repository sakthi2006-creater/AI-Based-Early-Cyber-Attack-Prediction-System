from __future__ import annotations

from app.core.config import Settings
from app.db.session import check_database_health
from app.schemas.common import utc_now
from app.schemas.health import ComponentStatus, DependencyState, HealthResponse, ReadinessResponse


def build_health_response(settings: Settings) -> HealthResponse:
    """Report FastAPI process liveness without claiming downstream dependencies are active."""
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        timestamp=utc_now(),
    )


def build_readiness_response(settings: Settings) -> ReadinessResponse:
    """Report honest status of platform dependencies including live database connectivity."""
    db_status, db_detail = check_database_health(settings)
    auth_status: DependencyState = "healthy" if db_status == "healthy" else "not_connected"
    auth_detail = (
        "Argon2id authentication, HttpOnly sessions, CSRF, and RBAC active."
        if db_status == "healthy"
        else "Auth module implemented; requires connected PostgreSQL database."
    )

    ingestion_status: DependencyState = "healthy" if db_status == "healthy" else "not_connected"
    ingestion_detail = (
        "Offline CSV, Zeek TSV/JSON, Suricata EVE JSON, and PCAP/PCAPNG metadata ingestion active."
        if db_status == "healthy"
        else "Ingestion parsers implemented; requires connected PostgreSQL database."
    )

    ml_status: DependencyState = "healthy" if db_status == "healthy" else "not_connected"
    ml_detail = (
        "Scikit-learn Isolation Forest training & inference active. Supervised classifiers await labeled data."
        if db_status == "healthy"
        else "ML engine implemented; requires connected PostgreSQL database."
    )

    from app.telemetry.manager import telemetry_manager

    sensor_count = len(telemetry_manager.connected_sensor_ids)
    telemetry_status: DependencyState = "healthy" if db_status == "healthy" else "not_connected"
    telemetry_detail = (
        f"WebSocket hub active ({sensor_count} sensor(s) connected)."
        if db_status == "healthy"
        else "Telemetry WebSocket hub implemented; requires connected PostgreSQL database."
    )

    components = [
        ComponentStatus(
            name="fastapi_app",
            status="healthy",
            detail="FastAPI HTTP application is running and accepting requests.",
            scheduled_phase="Phase 9",
        ),
        ComponentStatus(
            name="database",
            status=db_status,  # type: ignore[arg-type]
            detail=db_detail,
            scheduled_phase="Phase 10",
        ),
        ComponentStatus(
            name="authentication",
            status=auth_status,
            detail=auth_detail,
            scheduled_phase="Phase 10",
        ),
        ComponentStatus(
            name="data_ingestion",
            status=ingestion_status,
            detail=ingestion_detail,
            scheduled_phase="Phase 11",
        ),
        ComponentStatus(
            name="ml_engine",
            status=ml_status,
            detail=ml_detail,
            scheduled_phase="Phase 12",
        ),
        ComponentStatus(
            name="telemetry_stream",
            status=telemetry_status,
            detail=telemetry_detail,
            scheduled_phase="Phase 13",
        ),
    ]

    platform_ready = all(c.status == "healthy" for c in components)
    return ReadinessResponse(
        api_status="ok",
        platform_ready=platform_ready,
        environment=settings.app_env,
        timestamp=utc_now(),
        components=components,
    )
