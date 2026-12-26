from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

AlertSourceKind = Literal["rule_based_baseline", "ml_isolation_forest", "suricata_eve"]
SecurityAlertStatus = Literal[
    "New",
    "Acknowledged",
    "In Progress",
    "Resolved",
    "False Positive",
    "Promoted",
]
SeverityLevel = Literal["normal", "low", "medium", "high", "critical"]


class SecurityAlertResponse(BaseModel):
    alert_id: str
    dedup_key: str
    correlation_group_id: str
    source_kind: AlertSourceKind
    flow_id: str | None = None
    event_id: str | None = None
    prediction_id: str | None = None
    rule_ids: list[str] = Field(default_factory=list)
    title: str
    description: str
    severity: SeverityLevel
    status: SecurityAlertStatus
    source_ip: str | None = None
    dest_ip: str | None = None
    dest_port: int | None = None
    protocol: str | None = None
    occurrence_count: int
    first_seen_at: datetime
    last_seen_at: datetime
    incident_id: str | None = None
    provenance: str
    evidence: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime


class PaginatedAlertsResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[SecurityAlertResponse]


class AlertUpdateRequest(BaseModel):
    status: SecurityAlertStatus
    note: str = Field(default="", max_length=1000)


class AlertPromoteResponse(BaseModel):
    alert: SecurityAlertResponse
    incident_id: str
    created_new: bool


class BatchEvaluationResponse(BaseModel):
    batch_id: str
    flows_evaluated: int
    events_evaluated: int
    alerts_created: int
    alerts_updated: int
    duplicates_suppressed: int
    skipped: int
    ml_status: str
