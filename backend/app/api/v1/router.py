from __future__ import annotations

from fastapi import APIRouter

from app.api.v1.endpoints import alerts, audit, auth, health, ingestion, meta, ml, operations, reports, telemetry, uploads

api_v1_router = APIRouter()
api_v1_router.include_router(health.router)
api_v1_router.include_router(meta.router)
api_v1_router.include_router(uploads.router)
api_v1_router.include_router(auth.router)
api_v1_router.include_router(operations.router)
api_v1_router.include_router(audit.router)
api_v1_router.include_router(ingestion.router)
api_v1_router.include_router(ml.router)
api_v1_router.include_router(telemetry.router)
api_v1_router.include_router(alerts.router)
api_v1_router.include_router(reports.router)
