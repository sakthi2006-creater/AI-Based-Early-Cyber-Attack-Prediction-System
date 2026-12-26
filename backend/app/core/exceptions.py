from __future__ import annotations

import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.schemas.common import ApiErrorDetail, ApiErrorResponse

logger = logging.getLogger("cybershield.exceptions")


class AppError(Exception):
    """Base structured application exception."""

    def __init__(self, code: str, message: str, status_code: int = 400, details: dict[str, Any] | None = None) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.details = details


def _error_response(
    status_code: int,
    code: str,
    message: str,
    request_id: str | None = None,
    details: list[ApiErrorDetail] | None = None,
) -> JSONResponse:
    payload = ApiErrorResponse(
        error_code=code,
        message=message,
        request_id=request_id,
        details=details or [],
    )
    return JSONResponse(status_code=status_code, content=payload.model_dump(mode="json"))


def register_exception_handlers(app: FastAPI) -> None:
    """Register safe, uniform JSON exception handlers without leaking internals."""

    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None)
        details = [ApiErrorDetail(field=k, issue=str(v)) for k, v in (exc.details or {}).items()]
        return _error_response(exc.status_code, exc.code, exc.message, request_id, details)

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None)
        details = [
            ApiErrorDetail(
                field=".".join(str(part) for part in err.get("loc", []) if part != "body"),
                issue=str(err.get("msg", "Invalid value")),
            )
            for err in exc.errors()
        ]
        return _error_response(422, "VALIDATION_ERROR", "Request validation failed.", request_id, details)

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None)
        code = "NOT_FOUND" if exc.status_code == 404 else f"HTTP_{exc.status_code}"
        message = str(exc.detail) if exc.detail else "Request failed."
        return _error_response(exc.status_code, code, message, request_id)

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None)
        logger.error("Unhandled exception [request_id=%s]: %s", request_id, type(exc).__name__)
        return _error_response(
            500,
            "INTERNAL_SERVER_ERROR",
            "An unexpected internal error occurred.",
            request_id,
        )
