from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.db.session import check_database_health
from app.schemas.contracts import ApiContractsMetaResponse

router = APIRouter(tags=["Metadata"])


@router.get("/meta/contracts", response_model=ApiContractsMetaResponse, summary="API capability & contract metadata")
async def get_contracts_meta(settings: Settings = Depends(get_settings)) -> ApiContractsMetaResponse:
    """Expose versioned API status without claiming unimplemented capabilities are active."""
    prefix = settings.api_v1_prefix
    db_status, _ = check_database_health(settings)
    db_connected = db_status == "healthy"
    return ApiContractsMetaResponse(
        api_version="v1",
        app_version=settings.app_version,
        environment=settings.app_env,
        persistence_connected=db_connected,
        auth_enabled=db_connected,
        implemented_endpoints=[
            f"GET {prefix}/health",
            f"GET {prefix}/health/ready",
            f"GET {prefix}/meta/contracts",
            f"POST {prefix}/uploads/validate",
            f"POST {prefix}/auth/login",
            f"POST {prefix}/auth/logout",
            f"GET {prefix}/auth/me",
            f"GET/PUT {prefix}/auth/preferences",
            f"GET/POST {prefix}/auth/users",
            f"PATCH {prefix}/auth/users/{{user_id}}/role",
            f"GET/POST {prefix}/incidents",
            f"PATCH {prefix}/incidents/{{incident_id}}",
            f"GET/POST {prefix}/evidence",
            f"DELETE {prefix}/evidence/{{evidence_id}}",
            f"GET/PUT {prefix}/alerts/triage",
            f"GET/POST {prefix}/approvals",
            f"POST {prefix}/approvals/{{request_id}}/decision",
            f"GET/POST {prefix}/playbooks/sessions",
            f"PATCH {prefix}/playbooks/sessions/{{session_id}}",
            f"GET {prefix}/audit",
            f"POST {prefix}/ingestion/upload",
            f"GET {prefix}/ingestion/summary",
            f"GET {prefix}/ingestion/batches",
            f"GET {prefix}/ingestion/batches/{{batch_id}}",
            f"GET {prefix}/ingestion/flows",
            f"GET {prefix}/ingestion/events",
            f"GET {prefix}/ml/dataset/readiness",
            f"POST {prefix}/ml/train/isolation-forest",
            f"POST {prefix}/ml/train/supervised",
            f"GET {prefix}/ml/runs",
            f"GET {prefix}/ml/models",
            f"POST {prefix}/ml/models/{{model_id}}/activate",
            f"POST {prefix}/ml/predict",
            f"POST {prefix}/ml/predict/batch",
            f"GET {prefix}/telemetry/status",
            f"GET/POST {prefix}/telemetry/sensors",
            f"POST {prefix}/telemetry/sensors/{{sensor_id}}/revoke",
            f"WS {prefix}/telemetry/ws",
            f"WS {prefix}/telemetry/sensors/ws",
        ],
        planned_integrations={},
    )
