from __future__ import annotations

import getpass
import os
import sys

from sqlalchemy import select

from app.core.auth import hash_password
from app.core.rbac import CANONICAL_ROLES, SUPER_ADMIN
from app.db.models import Role, User
from app.db.session import get_session_factory
from app.services.audit_service import record_audit_event


def provision_super_admin() -> int:
    """Create the initial Super Administrator from environment variables or interactive prompt.

    Never embeds default credentials and never auto-runs on application startup.
    """
    factory = get_session_factory()
    if factory is None:
        print("ERROR: DATABASE_URL is not configured.", file=sys.stderr)
        return 1

    email = os.environ.get("CS_ADMIN_EMAIL", "").strip().lower()
    display_name = os.environ.get("CS_ADMIN_NAME", "").strip()
    password = os.environ.get("CS_ADMIN_PASSWORD", "")

    if not email:
        email = input("Admin email: ").strip().lower()
    if not display_name:
        display_name = input("Display name: ").strip() or "Super Administrator"
    if not password:
        password = getpass.getpass("Password (min 12 chars): ")

    if not email or "@" not in email:
        print("ERROR: Valid email is required.", file=sys.stderr)
        return 1
    if len(password) < 12:
        print("ERROR: Password must be at least 12 characters.", file=sys.stderr)
        return 1

    with factory() as db:
        role = db.execute(select(Role).where(Role.name == SUPER_ADMIN)).scalar_one_or_none()
        if role is None:
            role = Role(name=SUPER_ADMIN, description=CANONICAL_ROLES[SUPER_ADMIN])
            db.add(role)
            db.flush()

        existing = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
        if existing is not None:
            print(f"ERROR: User '{email}' already exists.", file=sys.stderr)
            return 1

        user = User(
            email=email,
            display_name=display_name,
            password_hash=hash_password(password),
            is_active=True,
            role_id=role.id,
        )
        db.add(user)
        db.flush()
        record_audit_event(
            db,
            action_type="user.provisioned",
            entity_type="user",
            entity_id=user.id,
            outcome="success",
            actor_id=None,
            actor_email="cli:provision_admin",
            metadata={"role": SUPER_ADMIN, "email": email},
        )
        db.commit()
        print(f"Provisioned super_admin account: {email} (id={user.id})")
        return 0


if __name__ == "__main__":
    raise SystemExit(provision_super_admin())
