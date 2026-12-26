from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.db.models import ImportedNetworkEvent, IngestionBatch, NetworkFlow
from app.ml.features import FEATURE_COLUMNS, FEATURE_SCHEMA_VERSION
from app.ml.schemas import DatasetReadinessResponse


def inspect_dataset_readiness(db: Session, settings: Settings) -> DatasetReadinessResponse:
    """Compute honest dataset quality and label-availability metrics from PostgreSQL."""
    flow_count = int(db.execute(select(func.count(NetworkFlow.id))).scalar_one())
    batch_count = int(db.execute(select(func.count(IngestionBatch.id))).scalar_one())
    event_count = int(db.execute(select(func.count(ImportedNetworkEvent.id))).scalar_one())

    proto_rows = db.execute(
        select(NetworkFlow.protocol, func.count(NetworkFlow.id)).group_by(NetworkFlow.protocol)
    ).all()
    protocols = {str(p): int(c) for p, c in proto_rows}

    missing_counts: dict[str, int] = {}
    for col_name, col_attr in [
        ("source_port", NetworkFlow.source_port),
        ("dest_port", NetworkFlow.dest_port),
        ("duration_sec", NetworkFlow.duration_sec),
        ("bytes_in", NetworkFlow.bytes_in),
        ("bytes_out", NetworkFlow.bytes_out),
        ("packets_in", NetworkFlow.packets_in),
        ("packets_out", NetworkFlow.packets_out),
    ]:
        missing_counts[col_name] = int(
            db.execute(select(func.count(NetworkFlow.id)).where(col_attr.is_(None))).scalar_one()
        )

    ready = flow_count >= settings.ml_min_training_samples
    notes: list[str] = [
        "No ground-truth attack labels exist in PostgreSQL; supervised classifiers remain unavailable.",
        "Suricata alerts, Zeek logs, and rule-engine scores are NOT treated as ground-truth labels.",
    ]
    if not ready:
        notes.append(
            f"Need at least {settings.ml_min_training_samples} persisted network flows to train Isolation Forest (currently {flow_count})."
        )
    else:
        notes.append(
            f"{flow_count} persisted flows are ready for unsupervised Isolation Forest training."
        )

    return DatasetReadinessResponse(
        flow_count=flow_count,
        batch_count=batch_count,
        event_count=event_count,
        feature_schema_version=FEATURE_SCHEMA_VERSION,
        feature_columns=list(FEATURE_COLUMNS),
        protocols=protocols,
        missing_counts=missing_counts,
        labels_available=False,
        label_status="NO LABELED TRAINING DATA AVAILABLE",
        isolation_forest_ready=ready,
        min_training_samples=settings.ml_min_training_samples,
        notes=notes,
    )
