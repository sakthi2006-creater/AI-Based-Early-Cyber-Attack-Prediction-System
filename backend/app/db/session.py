from __future__ import annotations

from collections.abc import Generator
import logging

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings

logger = logging.getLogger("cybershield.db")

_engines: dict[str, Engine] = {}
_session_factories: dict[str, sessionmaker[Session]] = {}


def _build_engine(database_url: str, pool_size: int = 5, max_overflow: int = 10) -> Engine:
    if database_url.startswith("sqlite"):
        return create_engine(
            database_url,
            connect_args={"check_same_thread": False},
            future=True,
        )
    return create_engine(
        database_url,
        pool_pre_ping=True,
        pool_size=pool_size,
        max_overflow=max_overflow,
        future=True,
    )


def get_engine(settings: Settings | None = None) -> Engine | None:
    cfg = settings or get_settings()
    if not cfg.database_url.strip():
        return None
    key = cfg.database_url.strip()
    if key not in _engines:
        _engines[key] = _build_engine(key, pool_size=cfg.db_pool_size, max_overflow=cfg.db_max_overflow)
        _session_factories[key] = sessionmaker(bind=_engines[key], autoflush=False, autocommit=False, expire_on_commit=False)
    return _engines[key]


def get_session_factory(settings: Settings | None = None) -> sessionmaker[Session] | None:
    cfg = settings or get_settings()
    if not cfg.database_url.strip():
        return None
    get_engine(cfg)
    return _session_factories[cfg.database_url.strip()]


def dispose_engines() -> None:
    """Dispose cached engines (useful in tests and graceful shutdown)."""
    for engine in _engines.values():
        engine.dispose()
    _engines.clear()
    _session_factories.clear()


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a transactional database session."""
    factory = get_session_factory()
    if factory is None:
        from app.core.exceptions import AppError

        raise AppError(
            code="DATABASE_NOT_CONFIGURED",
            message="Database is not configured. Set DATABASE_URL to enable persistent operations.",
            status_code=503,
        )
    db = factory()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def check_database_health(settings: Settings | None = None) -> tuple[str, str]:
    """Return (status, safe_message) without exposing connection strings or credentials."""
    cfg = settings or get_settings()
    if not cfg.database_url.strip():
        return ("not_connected", "DATABASE_URL is not configured.")
    try:
        engine = get_engine(cfg)
        if engine is None:
            return ("not_connected", "DATABASE_URL is not configured.")
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return ("healthy", "Database connection verified.")
    except SQLAlchemyError as exc:
        logger.warning("Database health check failed: %s", type(exc).__name__)
        return ("unavailable", "Configured database is unreachable.")
