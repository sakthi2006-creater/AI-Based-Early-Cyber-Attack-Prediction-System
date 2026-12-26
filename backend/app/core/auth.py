from __future__ import annotations

import hashlib
import hmac
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError
from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.config import Settings, get_settings
from app.core.exceptions import AppError
from app.core.rbac import get_permissions_for_role, role_has_permission
from app.db.models import User, UserSession
from app.db.session import get_db

_password_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    """Hash a password using Argon2id."""
    return _password_hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    """Verify a password against its Argon2id hash."""
    try:
        return _password_hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError):
        return False


def generate_session_token() -> tuple[str, str]:
    """Return (raw_token_for_cookie, sha256_hash_for_db)."""
    raw = secrets.token_urlsafe(32)
    return raw, hash_session_token(raw)


def hash_session_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def generate_csrf_token() -> str:
    return secrets.token_urlsafe(24)


def compute_session_expiry(ttl_minutes: int) -> datetime:
    return datetime.now(timezone.utc) + timedelta(minutes=ttl_minutes)


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


@dataclass(frozen=True)
class AuthContext:
    user: User
    session: UserSession
    role_name: str
    permissions: list[str]


def get_current_auth(
    request: Request,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AuthContext:
    """Authenticate caller via HttpOnly session cookie and enforce CSRF on mutations."""
    raw_token = request.cookies.get(settings.session_cookie_name)
    if not raw_token:
        raise AppError("UNAUTHENTICATED", "Authentication required.", status_code=401)

    token_hash = hash_session_token(raw_token)
    stmt = (
        select(UserSession)
        .options(joinedload(UserSession.user).joinedload(User.role))
        .where(UserSession.token_hash == token_hash)
    )
    session = db.execute(stmt).scalar_one_or_none()

    if session is None or session.revoked_at is not None:
        raise AppError("UNAUTHENTICATED", "Session is invalid or has been revoked.", status_code=401)

    if _as_utc(session.expires_at) <= datetime.now(timezone.utc):
        raise AppError("SESSION_EXPIRED", "Session has expired. Please sign in again.", status_code=401)

    user = session.user
    if not user.is_active:
        raise AppError("ACCOUNT_DISABLED", "Account is disabled.", status_code=403)

    if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
        csrf_header = request.headers.get("X-CSRF-Token", "")
        if not csrf_header or not hmac.compare_digest(csrf_header, session.csrf_token):
            raise AppError("CSRF_INVALID", "Invalid or missing CSRF token.", status_code=403)

    role_name = user.role.name
    return AuthContext(
        user=user,
        session=session,
        role_name=role_name,
        permissions=get_permissions_for_role(role_name),
    )


def require_permission(permission: str):
    """FastAPI dependency enforcing backend RBAC permission checks."""

    def _dependency(auth: AuthContext = Depends(get_current_auth)) -> AuthContext:
        if not role_has_permission(auth.role_name, permission):
            raise AppError(
                "FORBIDDEN",
                f"Insufficient permissions. Required: '{permission}'.",
                status_code=403,
            )
        return auth

    return _dependency
