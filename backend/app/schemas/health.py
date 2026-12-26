from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

DependencyState = Literal["healthy", "degraded", "not_connected", "unavailable"]


class ComponentStatus(BaseModel):
    name: str
    status: DependencyState
    detail: str
    scheduled_phase: str | None = None


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: str
    version: str
    environment: Literal["development", "test", "production"]
    timestamp: datetime
    note: str = "FastAPI application process is reachable. Check /health/ready for platform dependencies."


class ReadinessResponse(BaseModel):
    api_status: Literal["ok"]
    platform_ready: bool = False
    environment: Literal["development", "test", "production"]
    timestamp: datetime
    components: list[ComponentStatus] = Field(default_factory=list)
