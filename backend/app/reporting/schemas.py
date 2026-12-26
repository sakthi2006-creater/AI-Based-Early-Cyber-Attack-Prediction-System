from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

ReportCategoryId = Literal[
    "security-overview",
    "detection-activity",
    "incident-summary",
    "alert-triage",
    "network-traffic",
    "investigation-evidence",
    "response-workflow",
]
Granularity = Literal["hour", "day", "week", "month"]


class ReportCategoryMeta(BaseModel):
    id: ReportCategoryId
    label: str
    description: str


class ReportRequest(BaseModel):
    category: ReportCategoryId = "security-overview"
    start_date: str | None = Field(default=None, max_length=64)
    end_date: str | None = Field(default=None, max_length=64)
    timezone: str = Field(default="UTC", max_length=64)
    severity: str | None = Field(default=None, max_length=24)
    source_kind: str | None = Field(default=None, max_length=32)
    incident_status: str | None = Field(default=None, max_length=32)
    alert_status: str | None = Field(default=None, max_length=32)
    protocol: str | None = Field(default=None, max_length=16)
    batch_id: str | None = Field(default=None, max_length=64)
    limit: int = Field(default=100, ge=1, le=2000)
    offset: int = Field(default=0, ge=0)


class ReportMetric(BaseModel):
    label: str
    value: str


class ReportSection(BaseModel):
    heading: str
    metrics: list[ReportMetric] = Field(default_factory=list)


class ReportPreviewResponse(BaseModel):
    report_id: str
    category: ReportCategoryId
    title: str
    generated_at: str
    reporting_timezone: str
    date_range_label: str
    filters_applied: dict[str, Any]
    provenance: str
    sections: list[ReportSection]
    columns: list[str]
    rows: list[dict[str, Any]]
    total_rows: int
    limit: int
    offset: int
    limitations: list[str]
    unavailable_metrics: list[str]
