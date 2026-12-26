from __future__ import annotations

import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.auth import (
    AuthContext,
    compute_session_expiry,
    generate_csrf_token,
    generate_session_token,
    get_current_auth,
    hash_password,
    hash_session_token,
    require_permission,
    verify_password,
)
from app.core.config import Settings, get_settings
from app.core.exceptions import AppError
from app.core.rbac import get_permissions_for_role
from app.db.base import utc_now
from app.db.models import Role, User, UserPreference, UserSession
from app.db.session import get_db
from app.schemas.phase10 import (
    AuthSessionResponse,
    CreateUserRequest,
    LoginRequest,
    UpdatePreferencesRequest,
    UpdateUserRoleRequest,
    UserPreferencesResponse,
    UserProfileResponse,
)
from app.services.audit_service import record_audit_event

router = APIRouter(prefix="/auth", tags=["Authentication & Users"])

_login_attempts: dict[str, deque[float]] = defaultdict(deque)


def _check_login_rate_limit(client_key: str, limit_per_minute: int) -> None:
    now = time.monotonic()
    window_start = now - 60.0
    bucket = _login_attempts[client_key]
    while bucket and bucket[0] < window_start:
        bucket.popleft()
    if len(bucket) >= limit_per_minute:
        raise AppError(
            "LOGIN_RATE_LIMITED",
            "Too many login attempts. Please wait a minute before trying again.",
            status_code=429,
        )
    bucket.append(now)


def _to_profile(user: User, role_name: str) -> UserProfileResponse:
    return UserProfileResponse(
        id=user.id,
        email=user.email,
        display_name=user.display_name,
        role=role_name,  # type: ignore[arg-type]
        permissions=get_permissions_for_role(role_name),
        is_active=user.is_active,
        created_at=user.created_at,
    )


@router.post("/login", response_model=AuthSessionResponse, summary="Authenticate user and start HttpOnly session")
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AuthSessionResponse:
    client_ip = request.client.host if request.client else "unknown"
    _check_login_rate_limit(client_ip, settings.login_rate_limit_per_minute)
    request_id = getattr(request.state, "request_id", None)
    email = payload.email.strip().lower()

    user = db.execute(
        select(User).options(joinedload(User.role)).where(User.email == email)
    ).scalar_one_or_none()

    if user is None or not verify_password(user.password_hash, payload.password):
        record_audit_event(
            db,
            action_type="auth.login_failed",
            entity_type="user",
            entity_id=user.id if user else None,
            actor_id=user.id if user else None,
            actor_email=email,
            outcome="failure",
            request_id=request_id,
            metadata={"reason": "invalid_credentials"},
        )
        db.commit()
        raise AppError("INVALID_CREDENTIALS", "Invalid email or password.", status_code=401)

    if not user.is_active:
        record_audit_event(
            db,
            action_type="auth.login_failed",
            entity_type="user",
            entity_id=user.id,
            actor_id=user.id,
            actor_email=user.email,
            outcome="denied",
            request_id=request_id,
            metadata={"reason": "account_disabled"},
        )
        db.commit()
        raise AppError("ACCOUNT_DISABLED", "Account is disabled.", status_code=403)

    raw_token, token_hash = generate_session_token()
    csrf_token = generate_csrf_token()
    expires_at = compute_session_expiry(settings.session_ttl_minutes)

    db_session = UserSession(
        user_id=user.id,
        token_hash=token_hash,
        csrf_token=csrf_token,
        expires_at=expires_at,
    )
    db.add(db_session)

    record_audit_event(
        db,
        action_type="auth.login_success",
        entity_type="user_session",
        entity_id=db_session.id,
        actor_id=user.id,
        actor_email=user.email,
        outcome="success",
        request_id=request_id,
        metadata={"role": user.role.name},
    )

    response.set_cookie(
        key=settings.session_cookie_name,
        value=raw_token,
        httponly=True,
        secure=settings.session_cookie_secure,
        samesite=settings.session_cookie_samesite,
        max_age=settings.session_ttl_minutes * 60,
        path="/",
    )

    return AuthSessionResponse(
        user=_to_profile(user, user.role.name),
        csrf_token=csrf_token,
        expires_at=expires_at,
    )


@router.post("/logout", summary="Revoke current session and clear cookie")
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, str]:
    raw_token = request.cookies.get(settings.session_cookie_name)
    request_id = getattr(request.state, "request_id", None)
    if raw_token:
        token_hash = hash_session_token(raw_token)
        session = db.execute(
            select(UserSession).options(joinedload(UserSession.user)).where(UserSession.token_hash == token_hash)
        ).scalar_one_or_none()
        if session and session.revoked_at is None:
            session.revoked_at = utc_now()
            record_audit_event(
                db,
                action_type="auth.logout",
                entity_type="user_session",
                entity_id=session.id,
                actor_id=session.user_id,
                actor_email=session.user.email if session.user else None,
                outcome="success",
                request_id=request_id,
            )

    response.delete_cookie(key=settings.session_cookie_name, path="/")
    return {"status": "logged_out"}


@router.get("/me", response_model=AuthSessionResponse, summary="Get current authenticated user and CSRF token")
def get_me(auth: AuthContext = Depends(get_current_auth)) -> AuthSessionResponse:
    return AuthSessionResponse(
        user=_to_profile(auth.user, auth.role_name),
        csrf_token=auth.session.csrf_token,
        expires_at=auth.session.expires_at,
    )


@router.get("/preferences", response_model=UserPreferencesResponse, summary="Get persisted UI preferences")
def get_preferences(
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> UserPreferencesResponse:
    pref = db.execute(select(UserPreference).where(UserPreference.user_id == auth.user.id)).scalar_one_or_none()
    if pref is None:
        return UserPreferencesResponse()
    return UserPreferencesResponse(
        density=pref.density,  # type: ignore[arg-type]
        default_workspace=pref.default_workspace,
        show_demo_notices=pref.show_demo_notices,
        desktop_notifications=pref.desktop_notifications,
    )


@router.put("/preferences", response_model=UserPreferencesResponse, summary="Save persisted UI preferences")
def update_preferences(
    payload: UpdatePreferencesRequest,
    auth: AuthContext = Depends(require_permission("preferences:write")),
    db: Session = Depends(get_db),
) -> UserPreferencesResponse:
    pref = db.execute(select(UserPreference).where(UserPreference.user_id == auth.user.id)).scalar_one_or_none()
    if pref is None:
        pref = UserPreference(user_id=auth.user.id)
        db.add(pref)
    pref.density = payload.density
    pref.default_workspace = payload.default_workspace
    pref.show_demo_notices = payload.show_demo_notices
    pref.desktop_notifications = payload.desktop_notifications
    return UserPreferencesResponse(
        density=pref.density,  # type: ignore[arg-type]
        default_workspace=pref.default_workspace,
        show_demo_notices=pref.show_demo_notices,
        desktop_notifications=pref.desktop_notifications,
    )


@router.get("/users", response_model=list[UserProfileResponse], summary="List users (users:manage)")
def list_users(
    auth: AuthContext = Depends(require_permission("users:manage")),
    db: Session = Depends(get_db),
) -> list[UserProfileResponse]:
    users = db.execute(select(User).options(joinedload(User.role)).order_by(User.created_at.desc())).scalars().all()
    return [_to_profile(u, u.role.name) for u in users]


@router.post("/users", response_model=UserProfileResponse, status_code=201, summary="Provision user (users:manage)")
def create_user(
    payload: CreateUserRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("users:manage")),
    db: Session = Depends(get_db),
) -> UserProfileResponse:
    email = payload.email.strip().lower()
    if db.execute(select(User).where(User.email == email)).scalar_one_or_none() is not None:
        raise AppError("USER_EXISTS", "A user with this email already exists.", status_code=409)

    role = db.execute(select(Role).where(Role.name == payload.role)).scalar_one_or_none()
    if role is None:
        raise AppError("INVALID_ROLE", f"Role '{payload.role}' does not exist.", status_code=400)

    user = User(
        email=email,
        display_name=payload.display_name.strip(),
        password_hash=hash_password(payload.password),
        is_active=True,
        role_id=role.id,
    )
    db.add(user)
    db.flush()

    record_audit_event(
        db,
        action_type="user.created",
        entity_type="user",
        entity_id=user.id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
        metadata={"created_email": email, "role": role.name},
    )
    return _to_profile(user, role.name)


@router.patch("/users/{user_id}/role", response_model=UserProfileResponse, summary="Update user role (users:manage)")
def update_user_role(
    user_id: str,
    payload: UpdateUserRoleRequest,
    request: Request,
    auth: AuthContext = Depends(require_permission("users:manage")),
    db: Session = Depends(get_db),
) -> UserProfileResponse:
    target = db.execute(select(User).options(joinedload(User.role)).where(User.id == user_id)).scalar_one_or_none()
    if target is None:
        raise AppError("NOT_FOUND", "User not found.", status_code=404)

    new_role = db.execute(select(Role).where(Role.name == payload.role)).scalar_one_or_none()
    if new_role is None:
        raise AppError("INVALID_ROLE", f"Role '{payload.role}' does not exist.", status_code=400)

    old_role = target.role.name
    target.role_id = new_role.id
    db.flush()

    record_audit_event(
        db,
        action_type="user.role_changed",
        entity_type="user",
        entity_id=target.id,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        outcome="success",
        request_id=getattr(request.state, "request_id", None),
        metadata={"old_role": old_role, "new_role": new_role.name},
    )
    return _to_profile(target, new_role.name)
