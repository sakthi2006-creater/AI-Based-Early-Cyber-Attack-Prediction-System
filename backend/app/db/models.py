from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import BigInteger, Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, utc_now


def _uuid_str() -> str:
    return str(uuid.uuid4())


class Role(Base):
    __tablename__ = "roles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    name: Mapped[str] = mapped_column(String(48), unique=True, nullable=False, index=True)
    description: Mapped[str] = mapped_column(String(255), nullable=False, default="")

    users: Mapped[list["User"]] = relationship(back_populates="role")


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    display_name: Mapped[str] = mapped_column(String(120), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(512), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    role_id: Mapped[str] = mapped_column(ForeignKey("roles.id", ondelete="RESTRICT"), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)

    role: Mapped[Role] = relationship(back_populates="users")
    sessions: Mapped[list["UserSession"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    preference: Mapped["UserPreference | None"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")


class UserSession(Base):
    __tablename__ = "user_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    # SHA-256 hash of opaque session token — raw cookie token is never persisted
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    csrf_token: Mapped[str] = mapped_column(String(64), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    user: Mapped[User] = relationship(back_populates="sessions")


class UserPreference(Base):
    __tablename__ = "user_preferences"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    density: Mapped[str] = mapped_column(String(16), nullable=False, default="comfortable")
    default_workspace: Mapped[str] = mapped_column(String(120), nullable=False, default="/watch/overview")
    show_demo_notices: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    desktop_notifications: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)

    user: Mapped[User] = relationship(back_populates="preference")


class Incident(Base):
    __tablename__ = "incidents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    incident_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    severity: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    related_ips_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    detection_ids_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    created_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)

    activities: Mapped[list["IncidentActivity"]] = relationship(
        back_populates="incident",
        cascade="all, delete-orphan",
        order_by="IncidentActivity.created_at.desc()",
    )


class IncidentActivity(Base):
    __tablename__ = "incident_activities"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    incident_pk: Mapped[str] = mapped_column(ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True)
    actor_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action: Mapped[str] = mapped_column(String(120), nullable=False)
    detail: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    incident: Mapped[Incident] = relationship(back_populates="activities")


class EvidenceItem(Base):
    __tablename__ = "evidence_items"
    __table_args__ = (
        UniqueConstraint("item_type", "record_id", name="uq_evidence_item_type_record_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    evidence_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    item_type: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    record_id: Mapped[str] = mapped_column(String(128), nullable=False)
    source_ip: Mapped[str | None] = mapped_column(String(45), nullable=True)
    dest_ip: Mapped[str | None] = mapped_column(String(45), nullable=True)
    provenance: Mapped[str] = mapped_column(String(80), nullable=False)
    note: Mapped[str] = mapped_column(Text, nullable=False, default="")
    incident_pk: Mapped[str | None] = mapped_column(ForeignKey("incidents.id", ondelete="SET NULL"), nullable=True, index=True)
    added_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class AlertTriage(Base):
    __tablename__ = "alert_triage"

    detection_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    updated_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)


class ActionApprovalRequest(Base):
    __tablename__ = "action_approval_requests"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    request_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    incident_pk: Mapped[str | None] = mapped_column(ForeignKey("incidents.id", ondelete="SET NULL"), nullable=True)
    incident_ref: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    requested_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="Pending Review", index=True)
    reviewer_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    reviewed_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class PlaybookSession(Base):
    __tablename__ = "playbook_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    session_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    playbook_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    incident_ref: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    completed_steps_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="Active")
    started_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)


class AuditLog(Base):
    """Append-only application audit record (no update/delete endpoints exposed)."""

    __tablename__ = "audit_logs"
    __table_args__ = (
        Index("ix_audit_logs_action_timestamp", "action_type", "timestamp"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, index=True)
    actor_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    actor_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    action_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    entity_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    outcome: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    request_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    metadata_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")


class IngestionBatch(Base):
    """Persistent tracking record for each offline network-data import batch (Phase 11)."""

    __tablename__ = "ingestion_batches"
    __table_args__ = (
        UniqueConstraint("uploaded_by", "sha256_checksum", name="uq_ingestion_batch_owner_checksum"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    batch_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_format: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    file_size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    sha256_checksum: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    uploaded_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    parser_version: Mapped[str] = mapped_column(String(24), nullable=False, default="1.0.0")
    total_records: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    accepted_records: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rejected_records: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    skipped_records: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    warning_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    errors_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    failure_detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, index=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    flows: Mapped[list["NetworkFlow"]] = relationship(back_populates="batch", cascade="all, delete-orphan")
    events: Mapped[list["ImportedNetworkEvent"]] = relationship(back_populates="batch", cascade="all, delete-orphan")


class NetworkFlow(Base):
    """Canonical persisted network flow record normalized from CSV, Zeek, Suricata, or PCAP/PCAPNG."""

    __tablename__ = "network_flows"
    __table_args__ = (
        Index("ix_network_flows_src_dst", "source_ip", "dest_ip"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    flow_id: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    batch_pk: Mapped[str] = mapped_column(ForeignKey("ingestion_batches.id", ondelete="CASCADE"), nullable=False, index=True)
    source_record_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    source_ip: Mapped[str] = mapped_column(String(45), nullable=False, index=True)
    dest_ip: Mapped[str] = mapped_column(String(45), nullable=False, index=True)
    source_port: Mapped[int | None] = mapped_column(Integer, nullable=True)
    dest_port: Mapped[int | None] = mapped_column(Integer, nullable=True)
    protocol: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    end_timestamp: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_sec: Mapped[float | None] = mapped_column(Float, nullable=True)
    packets_in: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    packets_out: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    bytes_in: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    bytes_out: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    direction: Mapped[str] = mapped_column(String(16), nullable=False, default="unknown")
    source_format: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    provenance: Mapped[str] = mapped_column(String(64), nullable=False)
    metadata_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    batch: Mapped[IngestionBatch] = relationship(back_populates="flows")


class ImportedNetworkEvent(Base):
    """Normalized non-flow events imported from Zeek (dns/ssl) or Suricata EVE (alert/dns/tls/http)."""

    __tablename__ = "imported_network_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    event_id: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    batch_pk: Mapped[str] = mapped_column(ForeignKey("ingestion_batches.id", ondelete="CASCADE"), nullable=False, index=True)
    source_record_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    event_type: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    source_format: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    source_ip: Mapped[str | None] = mapped_column(String(45), nullable=True, index=True)
    dest_ip: Mapped[str | None] = mapped_column(String(45), nullable=True, index=True)
    source_port: Mapped[int | None] = mapped_column(Integer, nullable=True)
    dest_port: Mapped[int | None] = mapped_column(Integer, nullable=True)
    protocol: Mapped[str | None] = mapped_column(String(16), nullable=True)
    rule_signature_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    rule_signature: Mapped[str | None] = mapped_column(String(255), nullable=True)
    provenance: Mapped[str] = mapped_column(String(64), nullable=False)
    metadata_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    batch: Mapped[IngestionBatch] = relationship(back_populates="events")


class MLTrainingRun(Base):
    """Reproducible training run record (Phase 12)."""

    __tablename__ = "ml_training_runs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    run_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    algorithm: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    feature_schema_version: Mapped[str] = mapped_column(String(32), nullable=False)
    hyperparameters_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    random_seed: Mapped[int] = mapped_column(Integer, nullable=False, default=42)
    train_sample_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    validation_sample_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    test_sample_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    evaluation_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    batch_filter: Mapped[str | None] = mapped_column(String(64), nullable=True)
    failure_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class MLModelVersion(Base):
    """Versioned trained scikit-learn model registry entry (Phase 12)."""

    __tablename__ = "ml_models"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    model_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    run_pk: Mapped[str] = mapped_column(ForeignKey("ml_training_runs.id", ondelete="CASCADE"), nullable=False, index=True)
    algorithm: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    version: Mapped[str] = mapped_column(String(32), nullable=False)
    feature_schema_version: Mapped[str] = mapped_column(String(32), nullable=False)
    artifact_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    artifact_checksum: Mapped[str] = mapped_column(String(64), nullable=False)
    hyperparameters_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    evaluation_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    created_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class MLPrediction(Base):
    """Persisted model inference output linked to a canonical network flow (Phase 12)."""

    __tablename__ = "ml_predictions"
    __table_args__ = (
        UniqueConstraint("model_pk", "flow_id", name="uq_ml_prediction_model_flow"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    prediction_id: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    model_pk: Mapped[str] = mapped_column(ForeignKey("ml_models.id", ondelete="CASCADE"), nullable=False, index=True)
    flow_id: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    prediction_label: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    raw_score: Mapped[float] = mapped_column(Float, nullable=False)
    threshold: Mapped[float] = mapped_column(Float, nullable=False)
    feature_schema_version: Mapped[str] = mapped_column(String(32), nullable=False)
    provenance: Mapped[str] = mapped_column(String(64), nullable=False, default="ml_isolation_forest")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class TelemetrySensor(Base):
    """Registered authorized telemetry source (Phase 13). Never stores plaintext tokens."""

    __tablename__ = "telemetry_sensors"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    sensor_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    source_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="registered", index=True)
    allowed_event_types_json: Mapped[str] = mapped_column(Text, nullable=False, default='["network.flow","network.event"]')
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class SecurityAlert(Base):
    """Persistent correlated security alert (Phase 14).

    Distinguishes event-level idempotency (via `alert_occurrences.source_occurrence_key`)
    from pattern-level deduplication (`dedup_key`) and correlation grouping (`correlation_group_id`).
    """

    __tablename__ = "security_alerts"
    __table_args__ = (
        Index("ix_security_alerts_src_dst_status", "source_ip", "dest_ip", "status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    alert_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    dedup_key: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    correlation_group_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    source_kind: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    flow_id: Mapped[str | None] = mapped_column(String(80), nullable=True, index=True)
    event_id: Mapped[str | None] = mapped_column(String(80), nullable=True, index=True)
    prediction_id: Mapped[str | None] = mapped_column(String(80), nullable=True, index=True)
    rule_ids_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    severity: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="New", index=True)
    source_ip: Mapped[str | None] = mapped_column(String(45), nullable=True, index=True)
    dest_ip: Mapped[str | None] = mapped_column(String(45), nullable=True, index=True)
    dest_port: Mapped[int | None] = mapped_column(Integer, nullable=True)
    protocol: Mapped[str | None] = mapped_column(String(16), nullable=True)
    occurrence_count: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    first_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, index=True)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, index=True)
    incident_pk: Mapped[str | None] = mapped_column(ForeignKey("incidents.id", ondelete="SET NULL"), nullable=True, index=True)
    provenance: Mapped[str] = mapped_column(String(64), nullable=False)
    evidence_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    owner_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)

    occurrences: Mapped[list["AlertOccurrence"]] = relationship(
        back_populates="alert",
        cascade="all, delete-orphan",
    )


class AlertOccurrence(Base):
    """Idempotency ledger guaranteeing each unique source event increments occurrence_count at most once."""

    __tablename__ = "alert_occurrences"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    alert_pk: Mapped[str] = mapped_column(ForeignKey("security_alerts.id", ondelete="CASCADE"), nullable=False, index=True)
    source_occurrence_key: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    source_event_id: Mapped[str | None] = mapped_column(String(80), nullable=True)
    flow_id: Mapped[str | None] = mapped_column(String(80), nullable=True)
    prediction_id: Mapped[str | None] = mapped_column(String(80), nullable=True)
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    alert: Mapped[SecurityAlert] = relationship(back_populates="occurrences")
