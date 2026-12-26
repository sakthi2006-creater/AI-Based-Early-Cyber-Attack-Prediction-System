from __future__ import annotations

import csv
import io

from app.ingestion.base import MAX_RECORDS_PER_BATCH, NormalizedFlow, ParseResult
from app.ingestion.validators import (
    normalize_direction,
    parse_ip,
    parse_optional_float,
    parse_optional_int,
    parse_port,
    parse_protocol,
    parse_utc_timestamp,
)

COLUMN_ALIASES: dict[str, tuple[str, ...]] = {
    "source_ip": ("source_ip", "sourceip", "src_ip", "srcip", "source"),
    "dest_ip": ("dest_ip", "destip", "dst_ip", "dstip", "destination_ip", "destination"),
    "source_port": ("source_port", "sourceport", "src_port", "srcport", "sport"),
    "dest_port": ("dest_port", "destport", "dst_port", "dstport", "dport", "port"),
    "protocol": ("protocol", "proto"),
    "timestamp": ("timestamp", "ts", "time", "start_time"),
    "duration_sec": ("duration_sec", "durationsec", "duration"),
    "bytes_in": ("bytes_in", "bytesin", "resp_bytes", "in_bytes"),
    "bytes_out": ("bytes_out", "bytesout", "orig_bytes", "out_bytes"),
    "packets_in": ("packets_in", "packetsin", "resp_pkts", "in_packets"),
    "packets_out": ("packets_out", "packetsout", "orig_pkts", "out_packets"),
    "direction": ("direction", "dir"),
    "record_id": ("id", "record_id", "flow_id", "uid"),
}

REQUIRED_FIELDS = ("source_ip", "dest_ip", "protocol", "timestamp")


def _resolve_columns(headers: list[str]) -> dict[str, str]:
    lower_map = {h.strip().lower(): h for h in headers if h and h.strip()}
    resolved: dict[str, str] = {}
    for canonical, aliases in COLUMN_ALIASES.items():
        for alias in aliases:
            if alias in lower_map:
                resolved[canonical] = lower_map[alias]
                break
    return resolved


def parse_csv_flows(content: bytes) -> ParseResult:
    """Parse RFC-4180 CSV network-flow data strictly without silent default values."""
    result = ParseResult(file_format="csv")
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        result.rejected_records = 1
        result.add_issue(0, "encoding", f"Invalid UTF-8 encoding: {exc.reason}")
        return result

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        result.add_issue(0, "headers", "CSV file is empty or missing headers.")
        return result

    col_map = _resolve_columns(list(reader.fieldnames))
    missing = [req for req in REQUIRED_FIELDS if req not in col_map]
    if missing:
        result.add_issue(0, "headers", f"Missing required CSV columns: {', '.join(missing)}")
        result.rejected_records = 1
        return result

    for idx, row in enumerate(reader, start=1):
        if idx > MAX_RECORDS_PER_BATCH:
            result.warning_count += 1
            result.add_issue(idx, "limit", f"Stopped after {MAX_RECORDS_PER_BATCH} records per batch.")
            break
        result.total_records += 1
        try:
            src_ip = parse_ip(row.get(col_map["source_ip"]))
            dst_ip = parse_ip(row.get(col_map["dest_ip"]))
            proto = parse_protocol(row.get(col_map["protocol"]))
            ts = parse_utc_timestamp(row.get(col_map["timestamp"]))
            src_port = parse_port(row.get(col_map["source_port"])) if "source_port" in col_map else None
            dst_port = parse_port(row.get(col_map["dest_port"])) if "dest_port" in col_map else None
            duration = parse_optional_float(row.get(col_map["duration_sec"])) if "duration_sec" in col_map else None
            bytes_in = parse_optional_int(row.get(col_map["bytes_in"])) if "bytes_in" in col_map else None
            bytes_out = parse_optional_int(row.get(col_map["bytes_out"])) if "bytes_out" in col_map else None
            pkts_in = parse_optional_int(row.get(col_map["packets_in"])) if "packets_in" in col_map else None
            pkts_out = parse_optional_int(row.get(col_map["packets_out"])) if "packets_out" in col_map else None
            direction = normalize_direction(row.get(col_map["direction"])) if "direction" in col_map else "unknown"
            rec_id = (row.get(col_map["record_id"]) or "").strip() or None if "record_id" in col_map else None

            result.flows.append(
                NormalizedFlow(
                    source_ip=src_ip,
                    dest_ip=dst_ip,
                    source_port=src_port,
                    dest_port=dst_port,
                    protocol=proto,
                    timestamp=ts,
                    duration_sec=duration,
                    bytes_in=bytes_in,
                    bytes_out=bytes_out,
                    packets_in=pkts_in,
                    packets_out=pkts_out,
                    direction=direction,
                    source_record_id=rec_id,
                    source_format="csv",
                    provenance="imported_csv",
                )
            )
        except ValueError as exc:
            result.rejected_records += 1
            result.add_issue(idx, "row", str(exc))

    return result
