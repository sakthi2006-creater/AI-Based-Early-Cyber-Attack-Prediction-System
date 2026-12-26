from __future__ import annotations

import json

from fastapi import APIRouter, Depends, File, Query, Request, UploadFile
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.auth import AuthContext, require_permission
from app.core.rbac import role_has_permission
from app.core.config import Settings, get_settings
from app.core.exceptions import AppError
from app.db.models import ImportedNetworkEvent, IngestionBatch, NetworkFlow
from app.db.session import get_db
from app.ingestion.schemas import (
    ImportedEventResponse,
    IngestionBatchResponse,
    IngestionIssueSchema,
    IngestionSummaryResponse,
    NetworkFlowResponse,
    PaginatedBatchesResponse,
    PaginatedEventsResponse,
    PaginatedFlowsResponse,
)
from app.ingestion.service import ingest_uploaded_file

router = APIRouter(prefix="/ingestion", tags=["Data Ingestion"])


def _batch_to_response(b: IngestionBatch) -> IngestionBatchResponse:
    raw_errors = json.loads(b.errors_json or "[]")
    return IngestionBatchResponse(
        batch_id=b.batch_id,
        filename=b.filename,
        file_format=b.file_format,
        file_size_bytes=b.file_size_bytes,
        sha256_checksum=b.sha256_checksum,
        status=b.status,
        parser_version=b.parser_version,
        total_records=b.total_records,
        accepted_records=b.accepted_records,
        rejected_records=b.rejected_records,
        skipped_records=b.skipped_records,
        warning_count=b.warning_count,
        errors=[IngestionIssueSchema(**err) for err in raw_errors],
        failure_detail=b.failure_detail,
        created_at=b.created_at,
        completed_at=b.completed_at,
    )


@router.post(
    "/upload",
    response_model=IngestionBatchResponse,
    status_code=201,
    summary="Upload and ingest an offline network data file (CSV, Zeek, Suricata EVE, PCAP/PCAPNG)",
)
async def upload_and_ingest(
    request: Request,
    file: UploadFile = File(...),
    auth: AuthContext = Depends(require_permission("ingestion:submit")),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> IngestionBatchResponse:
    content = await file.read(settings.max_upload_size_bytes + 1)
    if len(content) > settings.max_upload_size_bytes:
        raise AppError(
            "FILE_TOO_LARGE",
            f"File size exceeds the configured limit of {settings.max_upload_size_bytes} bytes.",
            status_code=413,
        )
    batch = ingest_uploaded_file(
        db,
        filename=file.filename or "",
        content=content,
        actor_id=auth.user.id,
        actor_email=auth.user.email,
        request_id=getattr(request.state, "request_id", None),
        settings=settings,
        actor_has_manage=role_has_permission(auth.role_name, "ingestion:manage"),
    )
    return _batch_to_response(batch)


@router.get("/summary", response_model=IngestionSummaryResponse, summary="Persisted ingestion totals")
def get_ingestion_summary(
    _auth: AuthContext = Depends(require_permission("ingestion:read")),
    db: Session = Depends(get_db),
) -> IngestionSummaryResponse:
    total_batches = int(db.execute(select(func.count(IngestionBatch.id))).scalar_one())
    total_flows = int(db.execute(select(func.count(NetworkFlow.id))).scalar_one())
    total_events = int(db.execute(select(func.count(ImportedNetworkEvent.id))).scalar_one())
    fmt_rows = db.execute(
        select(IngestionBatch.file_format, func.count(IngestionBatch.id)).group_by(IngestionBatch.file_format)
    ).all()
    return IngestionSummaryResponse(
        total_batches=total_batches,
        total_flows=total_flows,
        total_events=total_events,
        formats_ingested={str(fmt): int(cnt) for fmt, cnt in fmt_rows},
    )


@router.get("/batches", response_model=PaginatedBatchesResponse, summary="List ingestion batches")
def list_batches(
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    auth: AuthContext = Depends(require_permission("ingestion:read")),
    db: Session = Depends(get_db),
) -> PaginatedBatchesResponse:
    stmt = select(IngestionBatch)
    count_stmt = select(func.count(IngestionBatch.id))
    if not role_has_permission(auth.role_name, "ingestion:manage"):
        stmt = stmt.where(IngestionBatch.uploaded_by == auth.user.id)
        count_stmt = count_stmt.where(IngestionBatch.uploaded_by == auth.user.id)
    total = int(db.execute(count_stmt).scalar_one())
    rows = db.execute(stmt.order_by(IngestionBatch.created_at.desc()).offset(offset).limit(limit)).scalars().all()
    return PaginatedBatchesResponse(total=total, limit=limit, offset=offset, items=[_batch_to_response(b) for b in rows])


@router.get("/batches/{batch_id}", response_model=IngestionBatchResponse, summary="Get single ingestion batch")
def get_batch(
    batch_id: str,
    auth: AuthContext = Depends(require_permission("ingestion:read")),
    db: Session = Depends(get_db),
) -> IngestionBatchResponse:
    batch = db.execute(select(IngestionBatch).where(IngestionBatch.batch_id == batch_id)).scalar_one_or_none()
    if batch is None:
        raise AppError("NOT_FOUND", "Ingestion batch not found.", status_code=404)
    if not role_has_permission(auth.role_name, "ingestion:manage") and batch.uploaded_by != auth.user.id:
        raise AppError("FORBIDDEN", "You do not have permission to inspect another user's ingestion batch.", status_code=403)
    return _batch_to_response(batch)


@router.get("/flows", response_model=PaginatedFlowsResponse, summary="Query normalized persisted network flows")
def list_flows(
    batch_id: str | None = Query(default=None, max_length=64),
    protocol: str | None = Query(default=None, max_length=16),
    ip: str | None = Query(default=None, max_length=45),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _auth: AuthContext = Depends(require_permission("ingestion:read")),
    db: Session = Depends(get_db),
) -> PaginatedFlowsResponse:
    stmt = select(NetworkFlow).options(joinedload(NetworkFlow.batch))
    count_stmt = select(func.count(NetworkFlow.id))

    if batch_id:
        batch = db.execute(select(IngestionBatch).where(IngestionBatch.batch_id == batch_id)).scalar_one_or_none()
        if batch is None:
            return PaginatedFlowsResponse(total=0, limit=limit, offset=offset, items=[])
        stmt = stmt.where(NetworkFlow.batch_pk == batch.id)
        count_stmt = count_stmt.where(NetworkFlow.batch_pk == batch.id)
    if protocol:
        proto = protocol.strip().upper()
        stmt = stmt.where(NetworkFlow.protocol == proto)
        count_stmt = count_stmt.where(NetworkFlow.protocol == proto)
    if ip:
        addr = ip.strip()
        cond = or_(NetworkFlow.source_ip == addr, NetworkFlow.dest_ip == addr)
        stmt = stmt.where(cond)
        count_stmt = count_stmt.where(cond)

    total = int(db.execute(count_stmt).scalar_one())
    rows = db.execute(stmt.order_by(NetworkFlow.timestamp.desc()).offset(offset).limit(limit)).scalars().all()
    return PaginatedFlowsResponse(
        total=total,
        limit=limit,
        offset=offset,
        items=[
            NetworkFlowResponse(
                flow_id=f.flow_id,
                batch_id=f.batch.batch_id,
                source_record_id=f.source_record_id,
                source_ip=f.source_ip,
                dest_ip=f.dest_ip,
                source_port=f.source_port,
                dest_port=f.dest_port,
                protocol=f.protocol,
                timestamp=f.timestamp,
                end_timestamp=f.end_timestamp,
                duration_sec=f.duration_sec,
                packets_in=f.packets_in,
                packets_out=f.packets_out,
                bytes_in=f.bytes_in,
                bytes_out=f.bytes_out,
                direction=f.direction,
                source_format=f.source_format,
                provenance=f.provenance,
                metadata=json.loads(f.metadata_json or "{}"),
            )
            for f in rows
        ],
    )


@router.get("/events", response_model=PaginatedEventsResponse, summary="Query normalized imported network events")
def list_events(
    batch_id: str | None = Query(default=None, max_length=64),
    event_type: str | None = Query(default=None, max_length=24),
    ip: str | None = Query(default=None, max_length=45),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _auth: AuthContext = Depends(require_permission("ingestion:read")),
    db: Session = Depends(get_db),
) -> PaginatedEventsResponse:
    stmt = select(ImportedNetworkEvent).options(joinedload(ImportedNetworkEvent.batch))
    count_stmt = select(func.count(ImportedNetworkEvent.id))

    if batch_id:
        batch = db.execute(select(IngestionBatch).where(IngestionBatch.batch_id == batch_id)).scalar_one_or_none()
        if batch is None:
            return PaginatedEventsResponse(total=0, limit=limit, offset=offset, items=[])
        stmt = stmt.where(ImportedNetworkEvent.batch_pk == batch.id)
        count_stmt = count_stmt.where(ImportedNetworkEvent.batch_pk == batch.id)
    if event_type:
        et = event_type.strip().lower()
        stmt = stmt.where(ImportedNetworkEvent.event_type == et)
        count_stmt = count_stmt.where(ImportedNetworkEvent.event_type == et)
    if ip:
        addr = ip.strip()
        cond = or_(ImportedNetworkEvent.source_ip == addr, ImportedNetworkEvent.dest_ip == addr)
        stmt = stmt.where(cond)
        count_stmt = count_stmt.where(cond)

    total = int(db.execute(count_stmt).scalar_one())
    rows = db.execute(stmt.order_by(ImportedNetworkEvent.timestamp.desc()).offset(offset).limit(limit)).scalars().all()
    return PaginatedEventsResponse(
        total=total,
        limit=limit,
        offset=offset,
        items=[
            ImportedEventResponse(
                event_id=e.event_id,
                batch_id=e.batch.batch_id,
                source_record_id=e.source_record_id,
                event_type=e.event_type,
                source_format=e.source_format,
                timestamp=e.timestamp,
                source_ip=e.source_ip,
                dest_ip=e.dest_ip,
                source_port=e.source_port,
                dest_port=e.dest_port,
                protocol=e.protocol,
                rule_signature_id=e.rule_signature_id,
                rule_signature=e.rule_signature,
                provenance=e.provenance,
                metadata=json.loads(e.metadata_json or "{}"),
            )
            for e in rows
        ],
    )
