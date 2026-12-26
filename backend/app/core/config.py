from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

AppEnv = Literal["development", "test", "production"]
SameSitePolicy = Literal["lax", "strict", "none"]


class Settings(BaseSettings):
    """Environment-driven application configuration."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "CYBERSHIELD AI 2.0 API"
    app_version: str = "0.11.0"
    app_env: AppEnv = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"
    log_level: str = "INFO"

    allowed_origins: str = "http://localhost:8080,http://127.0.0.1:8080"
    rate_limit_requests_per_minute: int = Field(default=120, ge=1, le=10000)
    login_rate_limit_per_minute: int = Field(default=10, ge=1, le=1000)

    # Phase 10: PostgreSQL database URL (never hardcoded with credentials)
    database_url: str = ""
    db_pool_size: int = Field(default=5, ge=1, le=50)
    db_max_overflow: int = Field(default=10, ge=0, le=100)

    # Phase 10: Session / Cookie settings
    session_cookie_name: str = "cs_session"
    session_ttl_minutes: int = Field(default=480, ge=5, le=10080)
    session_cookie_secure: bool = False
    session_cookie_samesite: SameSitePolicy = "lax"

    max_upload_size_bytes: int = Field(default=10 * 1024 * 1024, ge=1024, le=100 * 1024 * 1024)
    allowed_upload_extensions: str = ".csv,.json,.log,.pcap,.pcapng"

    # Phase 12: Private ML artifact storage directory (outside frontend dist/public)
    ml_artifact_dir: str = "ml_artifacts"
    ml_min_training_samples: int = Field(default=10, ge=5, le=1000)
    ml_max_training_samples: int = Field(default=50000, ge=50, le=500000)

    @field_validator("api_v1_prefix")
    @classmethod
    def validate_prefix(cls, value: str) -> str:
        cleaned = value.strip().rstrip("/")
        if not cleaned.startswith("/"):
            raise ValueError("api_v1_prefix must start with '/'")
        return cleaned

    @field_validator("log_level")
    @classmethod
    def validate_log_level(cls, value: str) -> str:
        allowed = {"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"}
        upper = value.strip().upper()
        if upper not in allowed:
            raise ValueError(f"log_level must be one of {sorted(allowed)}")
        return upper

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

    @property
    def upload_extensions(self) -> set[str]:
        return {
            ext.strip().lower() if ext.strip().startswith(".") else f".{ext.strip().lower()}"
            for ext in self.allowed_upload_extensions.split(",")
            if ext.strip()
        }

    @model_validator(mode="after")
    def validate_production_constraints(self) -> "Settings":
        if self.app_env == "production":
            if self.debug:
                raise ValueError("DEBUG must be false when APP_ENV=production")
            if not self.cors_origins:
                raise ValueError("ALLOWED_ORIGINS must be explicitly configured in production")
            if any(origin == "*" for origin in self.cors_origins):
                raise ValueError("Wildcard '*' CORS origin is not allowed in production")
            if not self.session_cookie_secure:
                raise ValueError("SESSION_COOKIE_SECURE must be true when APP_ENV=production")
        return self


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
