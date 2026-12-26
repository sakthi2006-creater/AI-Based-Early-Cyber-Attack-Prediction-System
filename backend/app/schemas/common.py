from __future__ import annotations

from datetime import datetime, timezone

from pydantic import BaseModel, Field


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class ApiErrorDetail(BaseModel):
    field: str = ""
    issue: str


class ApiErrorResponse(BaseModel):
    error_code: str
    message: str
    request_id: str | None = None
    timestamp: datetime = Field(default_factory=utc_now)
    details: list[ApiErrorDetail] = Field(default_factory=list)
