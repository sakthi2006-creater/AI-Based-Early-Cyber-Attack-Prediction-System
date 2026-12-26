from __future__ import annotations

from typing import Any

HIGH_RISK_PORTS = frozenset({4444, 31337, 1337, 6667, 8888})
MIN_PACKET_SIZE_BYTES = 20
MAX_PACKET_SIZE_BYTES = 8000
MIN_DURATION_SEC = 0.01
MAX_DURATION_SEC = 300.0
OUTBOUND_INBOUND_RATIO = 5.0
MIN_OUTBOUND_BYTES_FOR_EXFIL = 10000


def evaluate_flow_rules(
    *,
    flow_id: str,
    source_ip: str,
    dest_ip: str,
    dest_port: int | None,
    protocol: str,
    direction: str,
    duration_sec: float | None,
    bytes_in: int | None,
    bytes_out: int | None,
    packet_size: int | None = None,
) -> dict[str, Any]:
    """Deterministic, explainable RULE-BASED BASELINE screening matching Phase 5 rules.

    Never fabricates findings, never invokes randomness, and never auto-creates incidents.
    Explicitly reports `INSUFFICIENT DATA` when optional telemetry fields are missing.
    """
    triggered: list[dict[str, Any]] = []
    missing_fields: list[str] = []

    if dest_port is not None and dest_port in HIGH_RISK_PORTS:
        triggered.append({
            "rule_id": "RB-PORT-001",
            "title": "Unusual / High-Risk Destination Port",
            "weight": 0.35,
            "severity": "high",
            "reason": f"Destination port {dest_port} is listed in the configured high-risk watch ports.",
        })

    if packet_size is None:
        missing_fields.append("packet_size")
    elif packet_size < MIN_PACKET_SIZE_BYTES or packet_size > MAX_PACKET_SIZE_BYTES:
        triggered.append({
            "rule_id": "RB-PKT-002",
            "title": "Abnormal Packet Size",
            "weight": 0.25,
            "severity": "medium",
            "reason": f"Packet size ({packet_size} B) falls outside [{MIN_PACKET_SIZE_BYTES}, {MAX_PACKET_SIZE_BYTES}] B baseline.",
        })

    if duration_sec is None:
        missing_fields.append("duration_sec")
    elif duration_sec < MIN_DURATION_SEC or duration_sec > MAX_DURATION_SEC:
        triggered.append({
            "rule_id": "RB-DUR-003",
            "title": "Extreme Connection Duration",
            "weight": 0.20,
            "severity": "medium",
            "reason": f"Connection duration ({duration_sec}s) is outside [{MIN_DURATION_SEC}s, {MAX_DURATION_SEC}s] window.",
        })

    if bytes_in is None or bytes_out is None:
        if bytes_in is None:
            missing_fields.append("bytes_in")
        if bytes_out is None:
            missing_fields.append("bytes_out")
    else:
        ratio = round(bytes_out / bytes_in, 2) if bytes_in > 0 else float(bytes_out)
        if bytes_out >= MIN_OUTBOUND_BYTES_FOR_EXFIL and ratio >= OUTBOUND_INBOUND_RATIO:
            triggered.append({
                "rule_id": "RB-EGR-004",
                "title": "High Outbound-to-Inbound Transfer Ratio",
                "weight": 0.30,
                "severity": "high",
                "reason": (
                    f"Outbound volume ({bytes_out} B) is {ratio}x inbound volume ({bytes_in} B), "
                    f"exceeding the {OUTBOUND_INBOUND_RATIO}x ratio threshold."
                ),
            })

    if direction == "internal" and dest_port == 445:
        triggered.append({
            "rule_id": "RB-LAT-005",
            "title": "Internal SMB (Port 445) Communication",
            "weight": 0.20,
            "severity": "medium",
            "reason": "Internal host-to-host connection on SMB port 445 observed.",
        })

    if dest_port == 22 and bytes_out is not None and bytes_out > 20000:
        triggered.append({
            "rule_id": "RB-SSH-006",
            "title": "Elevated SSH Traffic Volume",
            "weight": 0.15,
            "severity": "low",
            "reason": f"SSH flow transferred {bytes_out} B outbound.",
        })

    rule_score = round(min(1.0, sum(r["weight"] for r in triggered)), 2)
    if rule_score >= 0.75:
        severity = "critical"
    elif rule_score >= 0.55:
        severity = "high"
    elif rule_score >= 0.30:
        severity = "medium"
    elif rule_score > 0:
        severity = "low"
    else:
        severity = "normal"

    if triggered:
        status = "RULE_FINDING"
        explanation = (
            f"Triggered {len(triggered)} baseline rule(s): "
            + ", ".join(f"{r['rule_id']} ({r['title']})" for r in triggered)
            + "."
        )
    elif missing_fields:
        status = "INSUFFICIENT DATA"
        explanation = f"No rules triggered; missing optional fields ({', '.join(missing_fields)}) limit evaluation."
    else:
        status = "NO_INDICATOR"
        explanation = "No rule-based baseline thresholds were exceeded for this flow record."

    return {
        "flow_id": flow_id,
        "source_ip": source_ip,
        "dest_ip": dest_ip,
        "dest_port": dest_port,
        "protocol": protocol,
        "detection_method": "RULE-BASED BASELINE",
        "status": status,
        "rule_score": rule_score,
        "severity": severity,
        "triggered_rule_ids": [r["rule_id"] for r in triggered],
        "triggered_rules": triggered,
        "missing_fields": missing_fields,
        "explanation": explanation,
    }
