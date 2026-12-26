from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas.health import HealthResponse, ReadinessResponse
from app.services.health_service import build_health_response, build_readiness_response

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse, summary="Backend application health check")
async def get_health(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Return FastAPI process health only. Use `/health/ready` for dependency states."""
    return build_health_response(settings)


@router.get("/health/ready", response_model=ReadinessResponse, summary="Platform readiness check")
async def get_readiness(settings: Settings = Depends(get_settings)) -> ReadinessResponse:
    """Honestly report which downstream platform dependencies are connected."""
    return build_readiness_response(settings)
