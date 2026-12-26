"""Phase 11 ingestion schema: ingestion_batches, network_flows, imported_network_events.

Revision ID: 0002_phase11_ingestion
Revises: 0001_phase10_initial
Create Date: 2026-12-25
"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_phase11_ingestion"
down_revision: Union[str, None] = "0001_phase10_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "ingestion_batches",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("batch_id", sa.String(length=64), nullable=False, unique=True),
        sa.Column("filename", sa.String(length=255), nullable=False),
        sa.Column("file_format", sa.String(length=32), nullable=False),
        sa.Column("file_size_bytes", sa.BigInteger(), nullable=False),
        sa.Column("sha256_checksum", sa.String(length=64), nullable=False, unique=True),
        sa.Column("uploaded_by", sa.String(length=36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("parser_version", sa.String(length=24), nullable=False, server_default="1.0.0"),
        sa.Column("total_records", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("accepted_records", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("rejected_records", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("skipped_records", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("warning_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("errors_json", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("failure_detail", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_ingestion_batches_batch_id", "ingestion_batches", ["batch_id"], unique=True)
    op.create_index("ix_ingestion_batches_file_format", "ingestion_batches", ["file_format"])
    op.create_index("ix_ingestion_batches_sha256_checksum", "ingestion_batches", ["sha256_checksum"], unique=True)
    op.create_index("ix_ingestion_batches_uploaded_by", "ingestion_batches", ["uploaded_by"])
    op.create_index("ix_ingestion_batches_status", "ingestion_batches", ["status"])
    op.create_index("ix_ingestion_batches_created_at", "ingestion_batches", ["created_at"])

    op.create_table(
        "network_flows",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("flow_id", sa.String(length=80), nullable=False, unique=True),
        sa.Column("batch_pk", sa.String(length=36), sa.ForeignKey("ingestion_batches.id", ondelete="CASCADE"), nullable=False),
        sa.Column("source_record_id", sa.String(length=128), nullable=True),
        sa.Column("source_ip", sa.String(length=45), nullable=False),
        sa.Column("dest_ip", sa.String(length=45), nullable=False),
        sa.Column("source_port", sa.Integer(), nullable=True),
        sa.Column("dest_port", sa.Integer(), nullable=True),
        sa.Column("protocol", sa.String(length=16), nullable=False),
        sa.Column("timestamp", sa.DateTime(timezone=True), nullable=False),
        sa.Column("end_timestamp", sa.DateTime(timezone=True), nullable=True),
        sa.Column("duration_sec", sa.Float(), nullable=True),
        sa.Column("packets_in", sa.BigInteger(), nullable=True),
        sa.Column("packets_out", sa.BigInteger(), nullable=True),
        sa.Column("bytes_in", sa.BigInteger(), nullable=True),
        sa.Column("bytes_out", sa.BigInteger(), nullable=True),
        sa.Column("direction", sa.String(length=16), nullable=False, server_default="unknown"),
        sa.Column("source_format", sa.String(length=32), nullable=False),
        sa.Column("provenance", sa.String(length=64), nullable=False),
        sa.Column("metadata_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_network_flows_flow_id", "network_flows", ["flow_id"], unique=True)
    op.create_index("ix_network_flows_batch_pk", "network_flows", ["batch_pk"])
    op.create_index("ix_network_flows_source_ip", "network_flows", ["source_ip"])
    op.create_index("ix_network_flows_dest_ip", "network_flows", ["dest_ip"])
    op.create_index("ix_network_flows_src_dst", "network_flows", ["source_ip", "dest_ip"])
    op.create_index("ix_network_flows_protocol", "network_flows", ["protocol"])
    op.create_index("ix_network_flows_timestamp", "network_flows", ["timestamp"])
    op.create_index("ix_network_flows_source_format", "network_flows", ["source_format"])

    op.create_table(
        "imported_network_events",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("event_id", sa.String(length=80), nullable=False, unique=True),
        sa.Column("batch_pk", sa.String(length=36), sa.ForeignKey("ingestion_batches.id", ondelete="CASCADE"), nullable=False),
        sa.Column("source_record_id", sa.String(length=128), nullable=True),
        sa.Column("event_type", sa.String(length=24), nullable=False),
        sa.Column("source_format", sa.String(length=32), nullable=False),
        sa.Column("timestamp", sa.DateTime(timezone=True), nullable=False),
        sa.Column("source_ip", sa.String(length=45), nullable=True),
        sa.Column("dest_ip", sa.String(length=45), nullable=True),
        sa.Column("source_port", sa.Integer(), nullable=True),
        sa.Column("dest_port", sa.Integer(), nullable=True),
        sa.Column("protocol", sa.String(length=16), nullable=True),
        sa.Column("rule_signature_id", sa.String(length=64), nullable=True),
        sa.Column("rule_signature", sa.String(length=255), nullable=True),
        sa.Column("provenance", sa.String(length=64), nullable=False),
        sa.Column("metadata_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_imported_network_events_event_id", "imported_network_events", ["event_id"], unique=True)
    op.create_index("ix_imported_network_events_batch_pk", "imported_network_events", ["batch_pk"])
    op.create_index("ix_imported_network_events_event_type", "imported_network_events", ["event_type"])
    op.create_index("ix_imported_network_events_source_format", "imported_network_events", ["source_format"])
    op.create_index("ix_imported_network_events_timestamp", "imported_network_events", ["timestamp"])
    op.create_index("ix_imported_network_events_source_ip", "imported_network_events", ["source_ip"])
    op.create_index("ix_imported_network_events_dest_ip", "imported_network_events", ["dest_ip"])


def downgrade() -> None:
    op.drop_table("imported_network_events")
    op.drop_table("network_flows")
    op.drop_table("ingestion_batches")
