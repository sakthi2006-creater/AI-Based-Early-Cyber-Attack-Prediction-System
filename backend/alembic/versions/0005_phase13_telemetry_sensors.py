"""Phase 13 telemetry sensors table.

Revision ID: 0005_phase13_telemetry_sensors
Revises: 0004_phase12_ml_engine
Create Date: 2026-12-25
"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0005_phase13_telemetry_sensors"
down_revision: Union[str, None] = "0004_phase12_ml_engine"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "telemetry_sensors",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("sensor_id", sa.String(length=64), nullable=False, unique=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("source_type", sa.String(length=32), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="registered"),
        sa.Column("allowed_event_types_json", sa.Text(), nullable=False, server_default='["network.flow","network.event"]'),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_by", sa.String(length=36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_telemetry_sensors_sensor_id", "telemetry_sensors", ["sensor_id"], unique=True)
    op.create_index("ix_telemetry_sensors_source_type", "telemetry_sensors", ["source_type"])
    op.create_index("ix_telemetry_sensors_status", "telemetry_sensors", ["status"])


def downgrade() -> None:
    op.drop_table("telemetry_sensors")
