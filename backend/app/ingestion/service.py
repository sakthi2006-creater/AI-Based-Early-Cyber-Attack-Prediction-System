from __future__ import annotations

import hashlib
import json
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import AppError
from app.core.security import validate_upload_metadata
from app.db.base import utc_now
from app.db.models import ImportedNetworkEvent, IngestionBatch, NetworkFlow
from app.ingestion.base import PARSER_VERSION
from app.ingestion.registry import parse_network_file
from app.services.audit_service import record_audit_event


def ingest_uploaded_file(
    db: Session,
    *,
    filename: str,
    content: bytes,
    actor_id: str,
    actor_email: str,
    request_id: str | None,
    settings: Settings,
    actor_has_manage: bool = False,
) -> IngestionBatch:
    """Validate, deduplicate by SHA-256, parse, normalize, and persist an offline network file."""
    size_bytes = len(content)
    safe_name, _ext = validate_upload_metadata(
        filename=filename,
        size_bytes=size_bytes,
        max_size_bytes=settings.max_upload_size_bytes,
        allowed_extensions=settings.upload_extensions,
    )

    checksum = hashlib.sha256(content).hexdigest()
    # Per-uploader deduplication prevents cross-user existence inference
    existing = db.execute(
        select(IngestionBatch).where(
            IngestionBatch.uploaded_by == actor_id,
            IngestionBatch.sha256_checksum == checksum,
        )
    ).scalar_one_or_none()
    if existing is not None:
        record_audit_event(
            db,
            action_type="ingestion.duplicate_detected",
            entity_type="ingestion_batch",
            entity_id=existing.batch_id,
            actor_id=actor_id,
            actor_email=actor_email,
            outcome="denied",
            request_id=request_id,
            metadata={"filename": safe_name, "existing_batch_id": existing.batch_id},
        )
        db.commit()
        raise AppError(
            code="DUPLICATE_UPLOAD",
            message=f"This exact file was already ingested as batch '{existing.batch_id}'.",
            status_code=409,
            details={"existing_batch_id": existing.batch_id},
        )

    parse_result = parse_network_file(safe_name, content)
    batch_id = f"ING-{utc_now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

    if parse_result.accepted_records == 0 and parse_result.rejected_records > 0:
        status = "Failed"
    elif parse_result.rejected_records > 0 or parse_result.skipped_records > 0 or parse_result.warning_count > 0:
        status = "Completed With Errors"
    else:
        status = "Completed"

    errors_payload = [
        {"record_index": issue.record_index, "field": issue.field, "message": issue.message}
        for issue in parse_result.issues
    ]

    batch = IngestionBatch(
        batch_id=batch_id,
        filename=safe_name,
        file_format=parse_result.file_format,
        file_size_bytes=size_bytes,
        sha256_checksum=checksum,
        uploaded_by=actor_id,
        status=status,
        parser_version=PARSER_VERSION,
        total_records=parse_result.total_records,
        accepted_records=parse_result.accepted_records,
        rejected_records=parse_result.rejected_records,
        skipped_records=parse_result.skipped_records,
        warning_count=parse_result.warning_count,
        errors_json=json.dumps(errors_payload),
        completed_at=utc_now(),
    )
    db.add(batch)
    db.flush()

    for idx, flow in enumerate(parse_result.flows, start=1):
        db.add(NetworkFlow(
            flow_id=f"{batch_id}-F{idx:05d}",
            batch_pk=batch.id,
            source_record_id=flow.source_record_id,
            source_ip=flow.source_ip,
            dest_ip=flow.dest_ip,
            source_port=flow.source_port,
            dest_port=flow.dest_port,
            protocol=flow.protocol,
            timestamp=flow.timestamp,
            end_timestamp=flow.end_timestamp,
            duration_sec=flow.duration_sec,
            packets_in=flow.packets_in,
            packets_out=flow.packets_out,
            bytes_in=flow.bytes_in,
            bytes_out=flow.bytes_out,
            direction=flow.direction,
            source_format=flow.source_format,
            provenance=flow.provenance,
            metadata_json=json.dumps(flow.metadata),
        ))

    for idx, evt in enumerate(parse_result.events, start=1):
        db.add(ImportedNetworkEvent(
            event_id=f"{batch_id}-E{idx:05d}",
            batch_pk=batch.id,
            source_record_id=evt.source_record_id,
            event_type=evt.event_type,
            source_format=evt.source_format,
            timestamp=evt.timestamp,
            source_ip=evt.source_ip,
            dest_ip=evt.dest_ip,
            source_port=evt.source_port,
            dest_port=evt.dest_port,
            protocol=evt.protocol,
            rule_signature_id=evt.rule_signature_id,
            rule_signature=evt.rule_signature,
            provenance=evt.provenance,
            metadata_json=json.dumps(evt.metadata),
        ))

    audit_action = {
        "Completed": "ingestion.completed",
        "Completed With Errors": "ingestion.completed_with_errors",
        "Failed": "ingestion.failed",
    }[status]
    record_audit_event(
        db,
        action_type=audit_action,
        entity_type="ingestion_batch",
        entity_id=batch.batch_id,
        actor_id=actor_id,
        actor_email=actor_email,
        outcome="success" if status != "Failed" else "failure",
        request_id=request_id,
        metadata={
            "file_format": batch.file_format,
            "accepted": batch.accepted_records,
            "rejected": batch.rejected_records,
            "skipped": batch.skipped_records,
        },
    )
    db.flush()
    return batch
