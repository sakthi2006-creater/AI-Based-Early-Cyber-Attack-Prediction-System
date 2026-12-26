from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel


class IngestionIssueSchema(BaseModel):
    record_index: int
    field: str
    message: str


class IngestionBatchResponse(BaseModel):
    batch_id: str
    filename: str
    file_format: str
    file_size_bytes: int
    sha256_checksum: str
    status: str
    parser_version: str
    total_records: int
    accepted_records: int
    rejected_records: int
    skipped_records: int
    warning_count: int
    errors: list[IngestionIssueSchema]
    failure_detail: str | None = None
    created_at: datetime
    completed_at: datetime | None = None


class PaginatedBatchesResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[IngestionBatchResponse]


class NetworkFlowResponse(BaseModel):
    flow_id: str
    batch_id: str
    source_record_id: str | None
    source_ip: str
    dest_ip: str
    source_port: int | None
    dest_port: int | None
    protocol: str
    timestamp: datetime
    end_timestamp: datetime | None
    duration_sec: float | None
    packets_in: int | None
    packets_out: int | None
    bytes_in: int | None
    bytes_out: int | None
    direction: str
    source_format: str
    provenance: str
    metadata: dict[str, Any]


class PaginatedFlowsResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[NetworkFlowResponse]


class ImportedEventResponse(BaseModel):
    event_id: str
    batch_id: str
    source_record_id: str | None
    event_type: str
    source_format: str
    timestamp: datetime
    source_ip: str | None
    dest_ip: str | None
    source_port: int | None
    dest_port: int | None
    protocol: str | None
    rule_signature_id: str | None
    rule_signature: str | None
    provenance: str
    metadata: dict[str, Any]


class PaginatedEventsResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[ImportedEventResponse]


class IngestionSummaryResponse(BaseModel):
    total_batches: int
    total_flows: int
    total_events: int
    formats_ingested: dict[str, int]
