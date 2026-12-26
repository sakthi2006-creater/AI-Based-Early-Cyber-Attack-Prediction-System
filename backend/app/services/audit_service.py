from __future__ import annotations

import json
from typing import Any

from sqlalchemy.orm import Session

from app.db.models import AuditLog

_SENSITIVE_KEYS = frozenset({
    "password",
    "password_hash",
    "token",
    "access_token",
    "refresh_token",
    "csrf_token",
    "secret",
    "api_key",
    "authorization",
    "cookie",
})


def _sanitize_metadata(metadata: dict[str, Any] | None) -> dict[str, Any]:
    if not metadata:
        return {}
    clean: dict[str, Any] = {}
    for key, value in metadata.items():
        if key.lower() in _SENSITIVE_KEYS:
            continue
        clean[key] = value
    return clean


def record_audit_event(
    db: Session,
    *,
    action_type: str,
    entity_type: str,
    outcome: str,
    actor_id: str | None = None,
    actor_email: str | None = None,
    entity_id: str | None = None,
    request_id: str | None = None,
    metadata: dict[str, Any] | None = None,
) -> AuditLog:
    """Append an audit log event safely without storing credentials or tokens."""
    safe_meta = _sanitize_metadata(metadata)
    entry = AuditLog(
        actor_id=actor_id,
        actor_email=actor_email,
        action_type=action_type,
        entity_type=entity_type,
        entity_id=entity_id,
        outcome=outcome,
        request_id=request_id,
        metadata_json=json.dumps(safe_meta),
    )
    db.add(entry)
    return entry
