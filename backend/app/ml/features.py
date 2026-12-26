from __future__ import annotations

import math
from typing import Any

from app.db.models import NetworkFlow

FEATURE_SCHEMA_VERSION = "flow_v1"

# Ordered numeric feature vector — NO raw IPs, record IDs, batch IDs, or filenames
FEATURE_COLUMNS: tuple[str, ...] = (
    "source_port",
    "dest_port",
    "duration_sec",
    "bytes_in",
    "bytes_out",
    "packets_in",
    "packets_out",
    "total_bytes",
    "total_packets",
    "bytes_ratio",
    "is_tcp",
    "is_udp",
    "is_icmp",
)


def extract_flow_features(flow: NetworkFlow) -> list[float]:
    """Deterministically convert a NetworkFlow ORM row into a float feature vector.

    Missing optional numeric values are represented as math.nan so the fitted
    SimpleImputer(strategy='median') trained on the training split imputes them safely
    with zero leakage.
    """
    def _opt(val: int | float | None) -> float:
        return float(val) if val is not None else math.nan

    b_in = _opt(flow.bytes_in)
    b_out = _opt(flow.bytes_out)
    p_in = _opt(flow.packets_in)
    p_out = _opt(flow.packets_out)

    total_bytes = math.nan
    if not math.isnan(b_in) or not math.isnan(b_out):
        total_bytes = (0.0 if math.isnan(b_in) else b_in) + (0.0 if math.isnan(b_out) else b_out)

    total_packets = math.nan
    if not math.isnan(p_in) or not math.isnan(p_out):
        total_packets = (0.0 if math.isnan(p_in) else p_in) + (0.0 if math.isnan(p_out) else p_out)

    bytes_ratio = math.nan
    if not math.isnan(b_in) and not math.isnan(b_out):
        bytes_ratio = b_out / (b_in + 1.0)

    proto = (flow.protocol or "").strip().upper()
    return [
        _opt(flow.source_port),
        _opt(flow.dest_port),
        _opt(flow.duration_sec),
        b_in,
        b_out,
        p_in,
        p_out,
        total_bytes,
        total_packets,
        bytes_ratio,
        1.0 if proto == "TCP" else 0.0,
        1.0 if proto == "UDP" else 0.0,
        1.0 if proto in {"ICMP", "ICMPV6"} else 0.0,
    ]


def extract_dict_features(payload: dict[str, Any]) -> list[float]:
    """Deterministically extract features from an inference request dictionary."""
    def _opt(val: Any) -> float:
        if val is None:
            return math.nan
        return float(val)

    b_in = _opt(payload.get("bytes_in"))
    b_out = _opt(payload.get("bytes_out"))
    p_in = _opt(payload.get("packets_in"))
    p_out = _opt(payload.get("packets_out"))

    total_bytes = math.nan
    if not math.isnan(b_in) or not math.isnan(b_out):
        total_bytes = (0.0 if math.isnan(b_in) else b_in) + (0.0 if math.isnan(b_out) else b_out)

    total_packets = math.nan
    if not math.isnan(p_in) or not math.isnan(p_out):
        total_packets = (0.0 if math.isnan(p_in) else p_in) + (0.0 if math.isnan(p_out) else p_out)

    bytes_ratio = math.nan
    if not math.isnan(b_in) and not math.isnan(b_out):
        bytes_ratio = b_out / (b_in + 1.0)

    proto = str(payload.get("protocol", "")).strip().upper()
    return [
        _opt(payload.get("source_port")),
        _opt(payload.get("dest_port")),
        _opt(payload.get("duration_sec")),
        b_in,
        b_out,
        p_in,
        p_out,
        total_bytes,
        total_packets,
        bytes_ratio,
        1.0 if proto == "TCP" else 0.0,
        1.0 if proto == "UDP" else 0.0,
        1.0 if proto in {"ICMP", "ICMPV6"} else 0.0,
    ]
