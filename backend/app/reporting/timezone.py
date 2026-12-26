from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.core.exceptions import AppError

Granularity = Literal["hour", "day", "week", "month"]


def resolve_timezone(tz_name: str | None) -> tuple[str, ZoneInfo]:
    """Validate and resolve an IANA timezone name (defaults to UTC)."""
    name = (tz_name or "UTC").strip()
    try:
        return name, ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise AppError(
            "INVALID_TIMEZONE",
            f"Unsupported or invalid IANA timezone '{name}'. Examples: 'UTC', 'Asia/Kolkata', 'America/New_York'.",
            status_code=400,
        ) from exc


def to_utc_bounds(
    start_date: str | None,
    end_date: str | None,
    tz: ZoneInfo,
) -> tuple[datetime | None, datetime | None]:
    """Convert optional local YYYY-MM-DD or ISO-8601 inputs to half-open UTC bounds: [start_utc, end_utc).

    When a plain date (YYYY-MM-DD) is supplied for `end_date`, the exclusive upper bound is
    00:00 of the *following* local calendar day so the entire requested end day is included.
    """
    start_utc: datetime | None = None
    end_utc: datetime | None = None

    if start_date and start_date.strip():
        raw = start_date.strip()
        try:
            if len(raw) == 10 and raw[4] == "-" and raw[7] == "-":
                d = datetime.strptime(raw, "%Y-%m-%d").replace(tzinfo=tz)
                start_utc = d.astimezone(timezone.utc)
            else:
                parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
                if parsed.tzinfo is None:
                    parsed = parsed.replace(tzinfo=tz)
                start_utc = parsed.astimezone(timezone.utc)
        except ValueError as exc:
            raise AppError("INVALID_DATE", f"Invalid start_date '{raw}'. Use YYYY-MM-DD or ISO-8601.", status_code=400) from exc

    if end_date and end_date.strip():
        raw = end_date.strip()
        try:
            if len(raw) == 10 and raw[4] == "-" and raw[7] == "-":
                d = datetime.strptime(raw, "%Y-%m-%d").replace(tzinfo=tz) + timedelta(days=1)
                end_utc = d.astimezone(timezone.utc)
            else:
                parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
                if parsed.tzinfo is None:
                    parsed = parsed.replace(tzinfo=tz)
                end_utc = parsed.astimezone(timezone.utc)
        except ValueError as exc:
            raise AppError("INVALID_DATE", f"Invalid end_date '{raw}'. Use YYYY-MM-DD or ISO-8601.", status_code=400) from exc

    if start_utc is not None and end_utc is not None and start_utc >= end_utc:
        raise AppError("INVALID_DATE_RANGE", "start_date must be earlier than end_date.", status_code=400)

    return start_utc, end_utc


def format_local(ts: datetime | None, tz: ZoneInfo, tz_name: str) -> str:
    if ts is None:
        return ""
    aware = ts if ts.tzinfo is not None else ts.replace(tzinfo=timezone.utc)
    return aware.astimezone(tz).strftime("%Y-%m-%d %H:%M:%S") + f" {tz_name}"


def bucket_key(ts: datetime, tz: ZoneInfo, granularity: Granularity) -> str:
    """Group a UTC timestamp into the requested reporting timezone bucket."""
    aware = ts if ts.tzinfo is not None else ts.replace(tzinfo=timezone.utc)
    local_dt = aware.astimezone(tz)
    if granularity == "hour":
        return local_dt.strftime("%Y-%m-%d %H:00")
    if granularity == "week":
        iso_year, iso_week, _ = local_dt.isocalendar()
        return f"{iso_year}-W{iso_week:02d}"
    if granularity == "month":
        return local_dt.strftime("%Y-%m")
    return local_dt.strftime("%Y-%m-%d")
