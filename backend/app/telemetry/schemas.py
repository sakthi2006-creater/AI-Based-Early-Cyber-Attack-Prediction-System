from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

SensorSourceType = Literal["zeek", "suricata", "collector"]
TelemetryCategory = Literal[
    "sensor.connected",
    "sensor.heartbeat",
    "sensor.disconnected",
    "network.flow",
    "network.event",
    "detection.rule",
    "ml.prediction",
    "alert.created",
    "alert.updated",
    "telemetry.warning",
]


class RegisterSensorRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    source_type: SensorSourceType
    allowed_event_types: list[str] = Field(default_factory=lambda: ["network.flow", "network.event"])


class SensorResponse(BaseModel):
    sensor_id: str
    name: str
    source_type: str
    status: str
    allowed_event_types: list[str]
    last_seen_at: datetime | None
    revoked_at: datetime | None
    created_at: datetime


class SensorRegisteredResponse(SensorResponse):
    """Returned ONCE on registration so the operator can configure the sensor securely."""

    sensor_token: str
    note: str = "Store this token securely. It is hashed with SHA-256 and cannot be retrieved again."


class TelemetryEnvelope(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    event_id: str = Field(min_length=1, max_length=80)
    category: TelemetryCategory
    sensor_id: str = Field(min_length=1, max_length=64)
    source_type: SensorSourceType
    timestamp: datetime
    received_at: datetime | None = None
    provenance: str = "live_sensor"
    payload: dict[str, Any] = Field(default_factory=dict)


class TelemetryStatusResponse(BaseModel):
    websocket_hub: Literal["active"] = "active"
    state: Literal["CONNECTED", "NO_SOURCE"]
    connected_sensors: int
    active_browsers: int
    sensor_ids: list[str]
    note: str
