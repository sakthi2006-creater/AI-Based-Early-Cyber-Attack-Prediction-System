from __future__ import annotations

import re
import time
from collections import defaultdict, deque
from pathlib import Path
from typing import Callable

from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.exceptions import AppError

SAFE_FILENAME_PATTERN = re.compile(r"^[a-zA-Z0-9._-]+$")


def validate_upload_metadata(
    filename: str,
    size_bytes: int,
    max_size_bytes: int,
    allowed_extensions: set[str],
) -> tuple[str, str]:
    """Validate upload metadata safely without touching the filesystem."""
    cleaned = filename.strip()
    if not cleaned:
        raise AppError("INVALID_FILENAME", "Filename must not be empty.", status_code=400)

    # Reject path traversal or directory separators
    if "/" in cleaned or "\\" in cleaned or ".." in cleaned:
        raise AppError("INVALID_FILENAME", "Filename must not contain path separators or traversal segments.", status_code=400)

    if not SAFE_FILENAME_PATTERN.match(cleaned):
        raise AppError(
            "INVALID_FILENAME",
            "Filename contains unsupported characters. Use letters, numbers, '.', '_', or '-'.",
            status_code=400,
        )

    ext = Path(cleaned).suffix.lower()
    if ext not in allowed_extensions:
        raise AppError(
            "UNSUPPORTED_FILE_TYPE",
            f"Extension '{ext or '(none)'}' is not allowed.",
            status_code=415,
            details={"allowed_extensions": ", ".join(sorted(allowed_extensions))},
        )

    if size_bytes <= 0:
        raise AppError("INVALID_FILE_SIZE", "File size must be greater than 0 bytes.", status_code=400)

    if size_bytes > max_size_bytes:
        raise AppError(
            "FILE_TOO_LARGE",
            f"File size exceeds the configured limit of {max_size_bytes} bytes.",
            status_code=413,
            details={"max_size_bytes": max_size_bytes},
        )

    return cleaned, ext


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Apply baseline defensive HTTP security headers."""

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Cache-Control", "no-store")
        return response


class InMemoryRateLimitMiddleware(BaseHTTPMiddleware):
    """Simple per-IP sliding-window rate limiter for single-process Phase 9 dev/foundation."""

    def __init__(self, app, requests_per_minute: int = 120) -> None:  # type: ignore[no-untyped-def]
        super().__init__(app)
        self.requests_per_minute = max(1, requests_per_minute)
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        window_start = now - 60.0

        bucket = self._hits[client_ip]
        while bucket and bucket[0] < window_start:
            bucket.popleft()

        if len(bucket) >= self.requests_per_minute:
            return JSONResponse(
                status_code=429,
                content={
                    "error_code": "RATE_LIMIT_EXCEEDED",
                    "message": "Too many requests. Please slow down and retry shortly.",
                    "request_id": getattr(request.state, "request_id", None),
                    "details": [],
                },
                headers={"Retry-After": "60"},
            )

        bucket.append(now)
        return await call_next(request)
