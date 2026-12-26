from __future__ import annotations

from pathlib import Path
from typing import Callable

from app.core.exceptions import AppError
from app.ingestion.base import ParseResult, SupportedFormat
from app.ingestion.csv_parser import parse_csv_flows
from app.ingestion.pcap_parser import PCAP_MAGICS, PCAPNG_SHB_MAGIC, parse_pcap, parse_pcapng
from app.ingestion.suricata_parser import parse_suricata_eve
from app.ingestion.zeek_parser import parse_zeek_log

PARSER_DISPATCH: dict[SupportedFormat, Callable[[bytes], ParseResult]] = {
    "csv": parse_csv_flows,
    "zeek": parse_zeek_log,
    "suricata_eve": parse_suricata_eve,
    "pcap": parse_pcap,
    "pcapng": parse_pcapng,
}


def detect_format(filename: str, content: bytes) -> SupportedFormat:
    """Detect format using actual file content/magic bytes first, not MIME type alone."""
    if len(content) >= 4:
        if content[:4] in PCAP_MAGICS:
            return "pcap"
        if content[:4] == PCAPNG_SHB_MAGIC:
            return "pcapng"

    sample = content[:4096].lstrip()
    ext = Path(filename).suffix.lower()

    if sample.startswith(b"#separator") or sample.startswith(b"#fields"):
        return "zeek"

    if sample.startswith(b"{"):
        text_sample = sample.decode("utf-8", errors="ignore")
        if '"event_type"' in text_sample:
            return "suricata_eve"
        if '"id.orig_h"' in text_sample or '"uid"' in text_sample:
            return "zeek"
        if ext in {".json", ".eve"}:
            return "suricata_eve"
        return "zeek"

    if ext == ".csv":
        return "csv"
    if ext == ".log":
        return "zeek"
    if ext == ".json":
        return "suricata_eve"

    raise AppError(
        "UNSUPPORTED_FORMAT",
        "Could not identify a supported network-data format (CSV, Zeek TSV/JSON, Suricata EVE JSON, PCAP, or PCAPNG).",
        status_code=415,
    )


def parse_network_file(filename: str, content: bytes) -> ParseResult:
    fmt = detect_format(filename, content)
    return PARSER_DISPATCH[fmt](content)
