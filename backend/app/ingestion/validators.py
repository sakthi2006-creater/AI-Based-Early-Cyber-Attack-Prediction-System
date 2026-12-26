from __future__ import annotations

from datetime import datetime, timezone
from ipaddress import ip_address
import math

ALLOWED_PROTOCOLS = frozenset({
    "TCP", "UDP", "ICMP", "ICMPV6", "DNS", "HTTP", "HTTPS", "TLS", "SSL", "SSH", "ARP", "SMTP", "FTP", "NTP", "OTHER",
})


def parse_ip(raw: object) -> str:
    if raw is None:
        raise ValueError("IP address is required")
    text = str(raw).strip()
    if not text or text in {"-", "(empty)"}:
        raise ValueError("IP address is empty")
    return str(ip_address(text))


def parse_optional_ip(raw: object) -> str | None:
    if raw is None:
        return None
    text = str(raw).strip()
    if not text or text in {"-", "(empty)"}:
        return None
    return str(ip_address(text))


def parse_port(raw: object, *, required: bool = False) -> int | None:
    if raw is None:
        if required:
            raise ValueError("Port is required")
        return None
    text = str(raw).strip()
    if not text or text in {"-", "(empty)"}:
        if required:
            raise ValueError("Port is empty")
        return None
    if not text.isdigit():
        raise ValueError(f"Invalid port '{text}'")
    port = int(text)
    if port < 0 or port > 65535:
        raise ValueError(f"Port {port} out of range (0-65535)")
    return port


def parse_protocol(raw: object) -> str:
    if raw is None:
        raise ValueError("Protocol is required")
    proto = str(raw).strip().upper()
    if not proto or proto in {"-", "(EMPTY)"}:
        raise ValueError("Protocol is empty")
    if proto in {"ICMP6", "IPV6-ICMP"}:
        return "ICMPV6"
    if proto not in ALLOWED_PROTOCOLS:
        raise ValueError(f"Unsupported protocol '{proto}'")
    return proto


def parse_optional_int(raw: object) -> int | None:
    if raw is None:
        return None
    text = str(raw).strip()
    if not text or text in {"-", "(empty)"}:
        return None
    try:
        val = int(float(text)) if "." in text else int(text)
    except ValueError as exc:
        raise ValueError(f"Invalid integer '{text}'") from exc
    if val < 0:
        raise ValueError(f"Negative count '{val}' is not allowed")
    return val


def parse_optional_float(raw: object) -> float | None:
    if raw is None:
        return None
    text = str(raw).strip()
    if not text or text in {"-", "(empty)"}:
        return None
    try:
        val = float(text)
    except ValueError as exc:
        raise ValueError(f"Invalid float '{text}'") from exc
    if math.isnan(val) or math.isinf(val) or val < 0:
        raise ValueError(f"Invalid duration '{text}'")
    return val


def parse_utc_timestamp(raw: object) -> datetime:
    """Parse ISO-8601 string or Unix epoch float/int into a timezone-aware UTC datetime."""
    if raw is None:
        raise ValueError("Timestamp is required")
    if isinstance(raw, (int, float)):
        return datetime.fromtimestamp(float(raw), tz=timezone.utc)
    text = str(raw).strip()
    if not text or text in {"-", "(empty)"}:
        raise ValueError("Timestamp is empty")
    # Numeric epoch string (Zeek TSV)
    try:
        epoch = float(text)
        return datetime.fromtimestamp(epoch, tz=timezone.utc)
    except ValueError:
        pass
    normalized = text.replace("Z", "+00:00")
    dt = datetime.fromisoformat(normalized)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def normalize_direction(raw: object) -> str:
    if raw is None:
        return "unknown"
    text = str(raw).strip().lower()
    if text in {"inbound", "in", "ingress"}:
        return "inbound"
    if text in {"outbound", "out", "egress"}:
        return "outbound"
    if text in {"internal", "lateral", "local"}:
        return "internal"
    return "unknown"
