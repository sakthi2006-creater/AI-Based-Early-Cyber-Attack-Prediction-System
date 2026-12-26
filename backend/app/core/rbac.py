from __future__ import annotations

from typing import Final

SUPER_ADMIN: Final[str] = "super_admin"
SECURITY_ADMIN: Final[str] = "security_admin"
SECURITY_ANALYST: Final[str] = "security_analyst"
READ_ONLY_ANALYST: Final[str] = "read_only_analyst"

CANONICAL_ROLES: Final[dict[str, str]] = {
    SUPER_ADMIN: "Full platform administration, user management, approvals, and audit access.",
    SECURITY_ADMIN: "Security operations administration, approvals review, and audit access.",
    SECURITY_ANALYST: "Day-to-day incident, evidence, alert triage, playbook, and approval submission.",
    READ_ONLY_ANALYST: "Read-only access to operational records and personal UI preferences.",
}

ROLE_PERMISSIONS: Final[dict[str, frozenset[str]]] = {
    SUPER_ADMIN: frozenset({
        "users:manage",
        "audit:read",
        "approvals:read",
        "approvals:submit",
        "approvals:review",
        "incidents:read",
        "incidents:write",
        "evidence:read",
        "evidence:write",
        "alerts:read",
        "alerts:triage",
        "playbooks:read",
        "playbooks:write",
        "preferences:write",
        "ingestion:read",
        "ingestion:submit",
        "ingestion:manage",
        "ml:read",
        "ml:inference",
        "ml:train",
        "ml:model:activate",
        "telemetry:read",
        "telemetry:manage",
        "reports:read",
        "reports:export",
        "analytics:read",
    }),
    SECURITY_ADMIN: frozenset({
        "audit:read",
        "approvals:read",
        "approvals:submit",
        "approvals:review",
        "incidents:read",
        "incidents:write",
        "evidence:read",
        "evidence:write",
        "alerts:read",
        "alerts:triage",
        "playbooks:read",
        "playbooks:write",
        "preferences:write",
        "ingestion:read",
        "ingestion:submit",
        "ingestion:manage",
        "ml:read",
        "ml:inference",
        "ml:train",
        "ml:model:activate",
        "telemetry:read",
        "telemetry:manage",
        "reports:read",
        "reports:export",
        "analytics:read",
    }),
    SECURITY_ANALYST: frozenset({
        "approvals:read",
        "approvals:submit",
        "incidents:read",
        "incidents:write",
        "evidence:read",
        "evidence:write",
        "alerts:read",
        "alerts:triage",
        "playbooks:read",
        "playbooks:write",
        "preferences:write",
        "ingestion:read",
        "ingestion:submit",
        "ml:read",
        "ml:inference",
        "ml:train",
        "telemetry:read",
        "reports:read",
        "reports:export",
        "analytics:read",
    }),
    READ_ONLY_ANALYST: frozenset({
        "approvals:read",
        "incidents:read",
        "evidence:read",
        "alerts:read",
        "playbooks:read",
        "preferences:write",
        "ingestion:read",
        "ml:read",
        "telemetry:read",
        "reports:read",
        "analytics:read",
    }),
}


def get_permissions_for_role(role_name: str) -> list[str]:
    return sorted(ROLE_PERMISSIONS.get(role_name, frozenset()))


def role_has_permission(role_name: str, permission: str) -> bool:
    return permission in ROLE_PERMISSIONS.get(role_name, frozenset())
