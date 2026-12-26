from __future__ import annotations

import json
from typing import Any

from app.ingestion.base import MAX_RECORDS_PER_BATCH, NormalizedEvent, NormalizedFlow, ParseResult
from app.ingestion.validators import (
    parse_ip,
    parse_optional_float,
    parse_optional_int,
    parse_optional_ip,
    parse_port,
    parse_protocol,
    parse_utc_timestamp,
)

SUPPORTED_ZEEK_LOGS = frozenset({"conn", "dns", "ssl"})


def _clean_zeek_val(val: Any, unset_field: str = "-", empty_field: str = "(empty)") -> Any:
    if val is None:
        return None
    if isinstance(val, str) and val in {unset_field, empty_field, ""}:
        return None
    return val


def _process_zeek_record(
    log_type: str,
    rec: dict[str, Any],
    idx: int,
    result: ParseResult,
    unset_field: str = "-",
    empty_field: str = "(empty)",
) -> None:
    if log_type == "conn":
        src_ip = parse_ip(_clean_zeek_val(rec.get("id.orig_h"), unset_field, empty_field))
        dst_ip = parse_ip(_clean_zeek_val(rec.get("id.resp_h"), unset_field, empty_field))
        src_port = parse_port(_clean_zeek_val(rec.get("id.orig_p"), unset_field, empty_field))
        dst_port = parse_port(_clean_zeek_val(rec.get("id.resp_p"), unset_field, empty_field))
        proto = parse_protocol(_clean_zeek_val(rec.get("proto"), unset_field, empty_field))
        ts = parse_utc_timestamp(_clean_zeek_val(rec.get("ts"), unset_field, empty_field))
        duration = parse_optional_float(_clean_zeek_val(rec.get("duration"), unset_field, empty_field))
        bytes_out = parse_optional_int(_clean_zeek_val(rec.get("orig_bytes"), unset_field, empty_field))
        bytes_in = parse_optional_int(_clean_zeek_val(rec.get("resp_bytes"), unset_field, empty_field))
        pkts_out = parse_optional_int(_clean_zeek_val(rec.get("orig_pkts"), unset_field, empty_field))
        pkts_in = parse_optional_int(_clean_zeek_val(rec.get("resp_pkts"), unset_field, empty_field))
        uid = _clean_zeek_val(rec.get("uid"), unset_field, empty_field)
        conn_state = _clean_zeek_val(rec.get("conn_state"), unset_field, empty_field)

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
                source_record_id=str(uid) if uid is not None else None,
                source_format="zeek",
                provenance="imported_zeek",
                metadata={"zeek_log": "conn", **({"conn_state": str(conn_state)} if conn_state else {})},
            )
        )
        return

    if log_type in {"dns", "ssl"}:
        ts = parse_utc_timestamp(_clean_zeek_val(rec.get("ts"), unset_field, empty_field))
        src_ip = parse_optional_ip(_clean_zeek_val(rec.get("id.orig_h"), unset_field, empty_field))
        dst_ip = parse_optional_ip(_clean_zeek_val(rec.get("id.resp_h"), unset_field, empty_field))
        src_port = parse_port(_clean_zeek_val(rec.get("id.orig_p"), unset_field, empty_field))
        dst_port = parse_port(_clean_zeek_val(rec.get("id.resp_p"), unset_field, empty_field))
        raw_proto = _clean_zeek_val(rec.get("proto"), unset_field, empty_field)
        proto = parse_protocol(raw_proto) if raw_proto else None
        uid = _clean_zeek_val(rec.get("uid"), unset_field, empty_field)
        meta: dict[str, Any] = {"zeek_log": log_type}
        if log_type == "dns":
            q = _clean_zeek_val(rec.get("query"), unset_field, empty_field)
            qt = _clean_zeek_val(rec.get("qtype_name"), unset_field, empty_field)
            if q:
                meta["query"] = str(q)[:255]
            if qt:
                meta["qtype_name"] = str(qt)[:32]
        else:
            sn = _clean_zeek_val(rec.get("server_name"), unset_field, empty_field)
            ver = _clean_zeek_val(rec.get("version"), unset_field, empty_field)
            if sn:
                meta["server_name"] = str(sn)[:255]
            if ver:
                meta["tls_version"] = str(ver)[:32]

        result.events.append(
            NormalizedEvent(
                event_type=log_type,
                source_format="zeek",
                timestamp=ts,
                provenance="imported_zeek",
                source_record_id=str(uid) if uid is not None else None,
                source_ip=src_ip,
                dest_ip=dst_ip,
                source_port=src_port,
                dest_port=dst_port,
                protocol=proto,
                metadata=meta,
            )
        )
        return

    result.skipped_records += 1
    result.add_issue(idx, "log_type", f"Unsupported Zeek log type '{log_type}'.")


def parse_zeek_log(content: bytes) -> ParseResult:
    """Parse Zeek TSV (conn/dns/ssl) or JSON-lines logs safely."""
    result = ParseResult(file_format="zeek")
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        result.rejected_records = 1
        result.add_issue(0, "encoding", f"Invalid UTF-8 encoding: {exc.reason}")
        return result

    lines = [ln for ln in text.splitlines() if ln.strip()]
    if not lines:
        result.add_issue(0, "file", "Zeek log is empty.")
        return result

    # Detect Zeek JSON-lines
    if lines[0].lstrip().startswith("{"):
        for idx, line in enumerate(lines, start=1):
            if idx > MAX_RECORDS_PER_BATCH:
                result.warning_count += 1
                result.add_issue(idx, "limit", f"Stopped after {MAX_RECORDS_PER_BATCH} records.")
                break
            result.total_records += 1
            try:
                obj = json.loads(line)
                if not isinstance(obj, dict):
                    raise ValueError("Expected JSON object per line.")
                if "query" in obj:
                    log_type = "dns"
                elif "server_name" in obj or "cipher" in obj:
                    log_type = "ssl"
                elif "proto" in obj and "id.orig_h" in obj:
                    log_type = "conn"
                else:
                    result.skipped_records += 1
                    result.add_issue(idx, "log_type", "Could not determine supported Zeek JSON log type (conn/dns/ssl).")
                    continue
                _process_zeek_record(log_type, obj, idx, result)
            except (json.JSONDecodeError, ValueError) as exc:
                result.rejected_records += 1
                result.add_issue(idx, "line", str(exc))
        return result

    # Zeek TSV parsing
    separator = "\t"
    unset_field = "-"
    empty_field = "(empty)"
    fields: list[str] = []
    log_path = "conn"
    row_idx = 0

    for line in lines:
        if line.startswith("#separator "):
            raw_sep = line[len("#separator "):].strip()
            separator = raw_sep.encode("utf-8").decode("unicode_escape")
            continue
        if line.startswith("#unset_field"):
            unset_field = line.split(separator, 1)[-1].strip()
            continue
        if line.startswith("#empty_field"):
            empty_field = line.split(separator, 1)[-1].strip()
            continue
        if line.startswith("#path"):
            log_path = line.split(separator, 1)[-1].strip().lower()
            continue
        if line.startswith("#fields"):
            fields = line.split(separator)[1:]
            continue
        if line.startswith("#"):
            continue

        row_idx += 1
        if row_idx > MAX_RECORDS_PER_BATCH:
            result.warning_count += 1
            result.add_issue(row_idx, "limit", f"Stopped after {MAX_RECORDS_PER_BATCH} records.")
            break
        result.total_records += 1

        if not fields:
            result.rejected_records += 1
            result.add_issue(row_idx, "headers", "Zeek TSV missing #fields header.")
            continue

        if log_path not in SUPPORTED_ZEEK_LOGS:
            result.skipped_records += 1
            result.add_issue(row_idx, "path", f"Unsupported Zeek log path '{log_path}'.")
            continue

        parts = line.split(separator)
        if len(parts) != len(fields):
            result.rejected_records += 1
            result.add_issue(row_idx, "columns", f"Expected {len(fields)} columns, found {len(parts)}.")
            continue

        rec = dict(zip(fields, parts))
        try:
            _process_zeek_record(log_path, rec, row_idx, result, unset_field, empty_field)
        except ValueError as exc:
            result.rejected_records += 1
            result.add_issue(row_idx, "row", str(exc))

    return result
