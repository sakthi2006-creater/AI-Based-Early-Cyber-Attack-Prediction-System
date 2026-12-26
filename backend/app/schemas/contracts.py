from __future__ import annotations

from ipaddress import ip_address
from typing import Literal

from pydantic import BaseModel, Field, field_validator

SeverityLevel = Literal["normal", "low", "medium", "high", "critical"]
NetworkDirection = Literal["inbound", "outbound", "internal"]
NetworkSourceType = Literal["demo_fixture", "imported_csv", "api", "websocket"]
IncidentStatus = Literal["Open", "Investigating", "Contained", "Resolved", "Closed"]


def _validate_ip(value: str) -> str:
    try:
        return str(ip_address(value.strip()))
    except ValueError as exc:
        raise ValueError("Must be a valid IPv4 or IPv6 address") from exc


class NetworkFlowContract(BaseModel):
    """Canonical backend contract aligned with frontend NetworkFlowEvent."""

    id: str = Field(min_length=1, max_length=128)
    timestamp: str = Field(min_length=1, max_length=64)
    source_ip: str = Field(min_length=3, max_length=45)
    dest_ip: str = Field(min_length=3, max_length=45)
    source_port: int | None = Field(default=None, ge=0, le=65535)
    dest_port: int = Field(ge=0, le=65535)
    protocol: str = Field(min_length=1, max_length=16)
    duration_sec: float = Field(ge=0)
    bytes_in: int = Field(ge=0)
    bytes_out: int = Field(ge=0)
    direction: NetworkDirection
    severity: SeverityLevel
    data_source: NetworkSourceType

    @field_validator("source_ip", "dest_ip")
    @classmethod
    def check_ip(cls, value: str) -> str:
        return _validate_ip(value)


class DetectionRecordContract(BaseModel):
    """Canonical contract for rule-based or future ML detections."""

    detection_id: str = Field(min_length=1, max_length=128)
    source_record_id: str = Field(min_length=1, max_length=128)
    source_ip: str
    dest_ip: str
    protocol: str = Field(min_length=1, max_length=16)
    port: int = Field(ge=0, le=65535)
    score: float = Field(ge=0.0, le=1.0)
    severity: SeverityLevel
    detection_method: Literal["RULE-BASED BASELINE", "ML_MODEL"]
    triggered_rule_ids: list[str] = Field(default_factory=list)
    explanation: str = Field(min_length=1, max_length=2000)

    @field_validator("source_ip", "dest_ip")
    @classmethod
    def check_ip(cls, value: str) -> str:
        return _validate_ip(value)


class IncidentCaseContract(BaseModel):
    incident_id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=4000)
    severity: SeverityLevel
    status: IncidentStatus
    related_ips: list[str] = Field(default_factory=list)
    detection_ids: list[str] = Field(default_factory=list)

    @field_validator("related_ips")
    @classmethod
    def check_related_ips(cls, values: list[str]) -> list[str]:
        return [_validate_ip(v) for v in values]


class ThreatIndicatorContract(BaseModel):
    id: str = Field(min_length=1, max_length=128)
    value: str = Field(min_length=1, max_length=256)
    indicator_type: Literal["ipv4", "domain", "sha256"]
    source_label: str = Field(min_length=1, max_length=200)
    first_seen: str | None = None
    last_seen: str | None = None


class UploadValidationRequest(BaseModel):
    filename: str = Field(min_length=1, max_length=255)
    size_bytes: int = Field(ge=0)
    content_type: str | None = Field(default=None, max_length=128)


class UploadValidationResponse(BaseModel):
    valid: bool
    filename: str
    extension: str
    size_bytes: int
    max_size_bytes: int
    ingestion_status: Literal["validation_only"] = "validation_only"
    note: str = "Metadata validated. Full parsing and storage are scheduled for Phase 11."


class ApiContractsMetaResponse(BaseModel):
    api_version: str
    app_version: str
    environment: str
    persistence_connected: bool = False
    auth_enabled: bool = False
    implemented_endpoints: list[str]
    planned_integrations: dict[str, str]
