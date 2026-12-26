from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Literal

PARSER_VERSION = "1.0.0"
MAX_RECORDS_PER_BATCH = 5000
MAX_ISSUES_RECORDED = 100
MAX_PCAP_PACKETS = 50000

SupportedFormat = Literal["csv", "zeek", "suricata_eve", "pcap", "pcapng"]


@dataclass
class ValidationIssue:
    record_index: int
    field: str
    message: str


@dataclass
class NormalizedFlow:
    source_ip: str
    dest_ip: str
    protocol: str
    timestamp: datetime
    source_format: SupportedFormat
    provenance: str
    source_record_id: str | None = None
    source_port: int | None = None
    dest_port: int | None = None
    end_timestamp: datetime | None = None
    duration_sec: float | None = None
    packets_in: int | None = None
    packets_out: int | None = None
    bytes_in: int | None = None
    bytes_out: int | None = None
    direction: str = "unknown"
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass
class NormalizedEvent:
    event_type: str
    source_format: SupportedFormat
    timestamp: datetime
    provenance: str
    source_record_id: str | None = None
    source_ip: str | None = None
    dest_ip: str | None = None
    source_port: int | None = None
    dest_port: int | None = None
    protocol: str | None = None
    rule_signature_id: str | None = None
    rule_signature: str | None = None
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass
class ParseResult:
    file_format: SupportedFormat
    flows: list[NormalizedFlow] = field(default_factory=list)
    events: list[NormalizedEvent] = field(default_factory=list)
    total_records: int = 0
    rejected_records: int = 0
    skipped_records: int = 0
    warning_count: int = 0
    issues: list[ValidationIssue] = field(default_factory=list)

    @property
    def accepted_records(self) -> int:
        return len(self.flows) + len(self.events)

    def add_issue(self, record_index: int, field_name: str, message: str) -> None:
        if len(self.issues) < MAX_ISSUES_RECORDED:
            self.issues.append(ValidationIssue(record_index=record_index, field=field_name, message=message))
