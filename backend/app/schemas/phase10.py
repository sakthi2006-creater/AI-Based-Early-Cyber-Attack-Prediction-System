from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

SeverityLevel = Literal["normal", "low", "medium", "high", "critical"]
IncidentStatus = Literal["Open", "Investigating", "Contained", "Resolved", "Closed"]
AlertTriageStatus = Literal["New", "Acknowledged", "Investigating", "Resolved"]
ApprovalStatus = Literal["Pending Review", "Approved", "Rejected", "Cancelled"]
PlaybookStatus = Literal["Active", "Completed"]
RoleName = Literal["super_admin", "security_admin", "security_analyst", "read_only_analyst"]


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=256)


class UserProfileResponse(BaseModel):
    id: str
    email: str
    display_name: str
    role: RoleName
    permissions: list[str]
    is_active: bool
    created_at: datetime


class AuthSessionResponse(BaseModel):
    user: UserProfileResponse
    csrf_token: str
    expires_at: datetime


class CreateUserRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    display_name: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=12, max_length=256)
    role: RoleName


class UpdateUserRoleRequest(BaseModel):
    role: RoleName


class UserPreferencesResponse(BaseModel):
    density: Literal["comfortable", "compact"] = "comfortable"
    default_workspace: str = "/watch/overview"
    show_demo_notices: bool = True
    desktop_notifications: bool = False


class UpdatePreferencesRequest(BaseModel):
    density: Literal["comfortable", "compact"]
    default_workspace: str = Field(min_length=1, max_length=120)
    show_demo_notices: bool
    desktop_notifications: bool


class IncidentActivityResponse(BaseModel):
    id: str
    action: str
    detail: str
    actor_id: str | None = None
    created_at: datetime


class IncidentCreateRequest(BaseModel):
    incident_id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=4000)
    severity: SeverityLevel
    status: IncidentStatus = "Open"
    related_ips: list[str] = Field(default_factory=list)
    detection_ids: list[str] = Field(default_factory=list)


class IncidentUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=4000)
    status: IncidentStatus | None = None


class IncidentResponse(BaseModel):
    incident_id: str
    title: str
    description: str
    severity: SeverityLevel
    status: IncidentStatus
    related_ips: list[str]
    detection_ids: list[str]
    created_at: datetime
    updated_at: datetime
    activities: list[IncidentActivityResponse] = Field(default_factory=list)


class EvidenceCreateRequest(BaseModel):
    evidence_id: str = Field(min_length=1, max_length=64)
    item_type: Literal["flow", "detection"]
    record_id: str = Field(min_length=1, max_length=128)
    source_ip: str | None = Field(default=None, max_length=45)
    dest_ip: str | None = Field(default=None, max_length=45)
    provenance: str = Field(min_length=1, max_length=80)
    note: str = Field(default="", max_length=2000)
    incident_ref: str | None = Field(default=None, max_length=64)


class EvidenceResponse(BaseModel):
    evidence_id: str
    item_type: str
    record_id: str
    source_ip: str | None
    dest_ip: str | None
    provenance: str
    note: str
    incident_ref: str | None = None
    created_at: datetime


class AlertTriageUpdateRequest(BaseModel):
    status: AlertTriageStatus


class AlertTriageResponse(BaseModel):
    detection_id: str
    status: AlertTriageStatus
    updated_at: datetime


class ApprovalCreateRequest(BaseModel):
    request_id: str = Field(min_length=1, max_length=64)
    incident_ref: str = Field(min_length=1, max_length=64)
    category: str = Field(min_length=1, max_length=80)
    description: str = Field(min_length=1, max_length=2000)
    reason: str = Field(min_length=1, max_length=2000)
    evidence_summary: str = Field(default="", max_length=2000)


class ApprovalDecisionRequest(BaseModel):
    decision: Literal["Approved", "Rejected", "Cancelled"]
    reviewer_notes: str = Field(default="", max_length=2000)


class ApprovalResponse(BaseModel):
    request_id: str
    incident_ref: str
    category: str
    description: str
    reason: str
    evidence_summary: str
    status: ApprovalStatus
    requested_by: str | None = None
    reviewer_notes: str
    reviewed_at: datetime | None
    created_at: datetime


class PlaybookSessionCreateRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=64)
    playbook_id: str = Field(min_length=1, max_length=64)
    incident_ref: str = Field(min_length=1, max_length=64)


class PlaybookSessionUpdateRequest(BaseModel):
    completed_steps: list[str] | None = None
    notes: str | None = Field(default=None, max_length=4000)
    status: PlaybookStatus | None = None


class PlaybookSessionResponse(BaseModel):
    session_id: str
    playbook_id: str
    incident_ref: str
    completed_steps: list[str]
    notes: str
    status: PlaybookStatus
    started_at: datetime
    updated_at: datetime


class AuditLogResponse(BaseModel):
    id: str
    timestamp: datetime
    actor_id: str | None
    actor_email: str | None
    action_type: str
    entity_type: str
    entity_id: str | None
    outcome: str
    request_id: str | None
    metadata: dict[str, Any]


class PaginatedAuditResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[AuditLogResponse]
