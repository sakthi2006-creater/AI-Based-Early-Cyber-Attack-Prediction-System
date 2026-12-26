from __future__ import annotations

import csv
import io
import re
from typing import Any

_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")
_NUMERIC_RE = re.compile(r"^-?\d+(\.\d+)?$")


def sanitize_filename(name: str, ext: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "-", name).strip("-.")
    if not cleaned:
        cleaned = "cybershield-report"
    return f"{cleaned[:80]}.{ext.lstrip('.')}"


def escape_csv_cell(value: Any) -> str:
    """Neutralize spreadsheet formula injection while preserving legitimate numeric values."""
    if value is None:
        return ""
    if isinstance(value, (int, float)):
        return str(value)
    text = str(value)
    if text and text[0] in _FORMULA_PREFIXES and not _NUMERIC_RE.match(text):
        return "'" + text
    return text


def render_csv_bytes(columns: list[str], rows: list[dict[str, Any]]) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(columns)
    for row in rows:
        writer.writerow([escape_csv_cell(row.get(col, "")) for col in columns])
    return buf.getvalue().encode("utf-8")
