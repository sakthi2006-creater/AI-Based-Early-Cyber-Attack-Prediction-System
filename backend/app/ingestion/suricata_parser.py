from __future__ import annotations

import json
from typing import Any

from app.ingestion.base import MAX_RECORDS_PER_BATCH, NormalizedEvent, NormalizedFlow, ParseResult
from app.ingestion.validators import (
    parse_ip,
    parse_optional_int,
    parse_optional_ip,
    parse_port,
    parse_protocol,
    parse_utc_timestamp,
)

SUPPORTED_EVENT_TYPES = frozenset({"flow", "alert", "dns", "tls", "http"})


def parse_suricata_eve(content: bytes) -> ParseResult:
    """Parse Suricata EVE JSON-lines safely without treating imported alerts as confirmed attacks."""
    result = ParseResult(file_format="suricata_eve")
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        result.rejected_records = 1
        result.add_issue(0, "encoding", f"Invalid UTF-8 encoding: {exc.reason}")
        return result

    lines = [ln for ln in text.splitlines() if ln.strip()]
    for idx, line in enumerate(lines, start=1):
        if idx > MAX_RECORDS_PER_BATCH:
            result.warning_count += 1
            result.add_issue(idx, "limit", f"Stopped after {MAX_RECORDS_PER_BATCH} records.")
            break
        result.total_records += 1

        try:
            obj = json.loads(line)
            if not isinstance(obj, dict):
                raise ValueError("Expected JSON object per EVE line.")
            event_type = str(obj.get("event_type", "")).strip().lower()
            if not event_type:
                raise ValueError("Missing 'event_type' field.")
            if event_type not in SUPPORTED_EVENT_TYPES:
                result.skipped_records += 1
                result.add_issue(idx, "event_type", f"Unsupported Suricata event_type '{event_type}'.")
                continue

            ts = parse_utc_timestamp(obj.get("timestamp"))
            raw_proto = obj.get("proto")
            proto = parse_protocol(raw_proto) if raw_proto else None
            src_port = parse_port(obj.get("src_port"))
            dst_port = parse_port(obj.get("dest_port"))
            flow_id = str(obj["flow_id"]) if obj.get("flow_id") is not None else None

            if event_type == "flow":
                src_ip = parse_ip(obj.get("src_ip"))
                dst_ip = parse_ip(obj.get("dest_ip"))
                flow_meta: dict[str, Any] = obj.get("flow") if isinstance(obj.get("flow"), dict) else {}
                result.flows.append(
                    NormalizedFlow(
                        source_ip=src_ip,
                        dest_ip=dst_ip,
                        source_port=src_port,
                        dest_port=dst_port,
                        protocol=proto or "OTHER",
                        timestamp=ts,
                        bytes_out=parse_optional_int(flow_meta.get("bytes_toserver")),
                        bytes_in=parse_optional_int(flow_meta.get("bytes_toclient")),
                        packets_out=parse_optional_int(flow_meta.get("pkts_toserver")),
                        packets_in=parse_optional_int(flow_meta.get("pkts_toclient")),
                        source_record_id=flow_id,
                        source_format="suricata_eve",
                        provenance="imported_suricata",
                        metadata={"suricata_event_type": "flow"},
                    )
                )
                continue

            src_ip = parse_optional_ip(obj.get("src_ip"))
            dst_ip = parse_optional_ip(obj.get("dest_ip"))
            sig_id: str | None = None
            sig: str | None = None
            safe_meta: dict[str, Any] = {"suricata_event_type": event_type}

            if event_type == "alert" and isinstance(obj.get("alert"), dict):
                alert_obj = obj["alert"]
                if alert_obj.get("signature_id") is not None:
                    sig_id = str(alert_obj["signature_id"])[:64]
                if alert_obj.get("signature") is not None:
                    sig = str(alert_obj["signature"])[:255]
                if alert_obj.get("category") is not None:
                    safe_meta["category"] = str(alert_obj["category"])[:120]
                if alert_obj.get("severity") is not None:
                    safe_meta["upstream_severity"] = alert_obj["severity"]
            elif event_type == "dns" and isinstance(obj.get("dns"), dict):
                if obj["dns"].get("rrname"):
                    safe_meta["query"] = str(obj["dns"]["rrname"])[:255]
            elif event_type == "tls" and isinstance(obj.get("tls"), dict):
                if obj["tls"].get("sni"):
                    safe_meta["sni"] = str(obj["tls"]["sni"])[:255]
            elif event_type == "http" and isinstance(obj.get("http"), dict):
                if obj["http"].get("hostname"):
                    safe_meta["hostname"] = str(obj["http"]["hostname"])[:255]
                if obj["http"].get("http_method"):
                    safe_meta["method"] = str(obj["http"]["http_method"])[:16]

            result.events.append(
                NormalizedEvent(
                    event_type=event_type,
                    source_format="suricata_eve",
                    timestamp=ts,
                    provenance="imported_suricata",
                    source_record_id=flow_id,
                    source_ip=src_ip,
                    dest_ip=dst_ip,
                    source_port=src_port,
                    dest_port=dst_port,
                    protocol=proto,
                    rule_signature_id=sig_id,
                    rule_signature=sig,
                    metadata=safe_meta,
                )
            )
        except (json.JSONDecodeError, ValueError) as exc:
            result.rejected_records += 1
            result.add_issue(idx, "eve", str(exc))

    return result
