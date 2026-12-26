"""Phase 14 alert correlation schema: security_alerts, alert_occurrences, evidence_items.incident_pk.

Revision ID: 0006_phase14_alert_correlation
Revises: 0005_phase13_telemetry_sensors
Create Date: 2026-12-25
"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0006_phase14_alert_correlation"
down_revision: Union[str, None] = "0005_phase13_telemetry_sensors"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("evidence_items") as batch_op:
        batch_op.add_column(sa.Column("incident_pk", sa.String(length=36), nullable=True))
        batch_op.create_foreign_key(
            "fk_evidence_items_incident_pk",
            "incidents",
            ["incident_pk"],
            ["id"],
            ondelete="SET NULL",
        )
        batch_op.create_index("ix_evidence_items_incident_pk", ["incident_pk"])

    op.create_table(
        "security_alerts",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("alert_id", sa.String(length=64), nullable=False, unique=True),
        sa.Column("dedup_key", sa.String(length=64), nullable=False, unique=True),
        sa.Column("correlation_group_id", sa.String(length=64), nullable=False),
        sa.Column("source_kind", sa.String(length=32), nullable=False),
        sa.Column("flow_id", sa.String(length=80), nullable=True),
        sa.Column("event_id", sa.String(length=80), nullable=True),
        sa.Column("prediction_id", sa.String(length=80), nullable=True),
        sa.Column("rule_ids_json", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("severity", sa.String(length=16), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="New"),
        sa.Column("source_ip", sa.String(length=45), nullable=True),
        sa.Column("dest_ip", sa.String(length=45), nullable=True),
        sa.Column("dest_port", sa.Integer(), nullable=True),
        sa.Column("protocol", sa.String(length=16), nullable=True),
        sa.Column("occurrence_count", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("first_seen_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("incident_pk", sa.String(length=36), sa.ForeignKey("incidents.id", ondelete="SET NULL"), nullable=True),
        sa.Column("provenance", sa.String(length=64), nullable=False),
        sa.Column("evidence_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("owner_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_security_alerts_alert_id", "security_alerts", ["alert_id"], unique=True)
    op.create_index("ix_security_alerts_dedup_key", "security_alerts", ["dedup_key"], unique=True)
    op.create_index("ix_security_alerts_correlation_group_id", "security_alerts", ["correlation_group_id"])
    op.create_index("ix_security_alerts_source_kind", "security_alerts", ["source_kind"])
    op.create_index("ix_security_alerts_flow_id", "security_alerts", ["flow_id"])
    op.create_index("ix_security_alerts_event_id", "security_alerts", ["event_id"])
    op.create_index("ix_security_alerts_prediction_id", "security_alerts", ["prediction_id"])
    op.create_index("ix_security_alerts_severity", "security_alerts", ["severity"])
    op.create_index("ix_security_alerts_status", "security_alerts", ["status"])
    op.create_index("ix_security_alerts_source_ip", "security_alerts", ["source_ip"])
    op.create_index("ix_security_alerts_dest_ip", "security_alerts", ["dest_ip"])
    op.create_index("ix_security_alerts_first_seen_at", "security_alerts", ["first_seen_at"])
    op.create_index("ix_security_alerts_last_seen_at", "security_alerts", ["last_seen_at"])
    op.create_index("ix_security_alerts_incident_pk", "security_alerts", ["incident_pk"])
    op.create_index("ix_security_alerts_owner_id", "security_alerts", ["owner_id"])
    op.create_index("ix_security_alerts_src_dst_status", "security_alerts", ["source_ip", "dest_ip", "status"])

    op.create_table(
        "alert_occurrences",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("alert_pk", sa.String(length=36), sa.ForeignKey("security_alerts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("source_occurrence_key", sa.String(length=64), nullable=False, unique=True),
        sa.Column("source_event_id", sa.String(length=80), nullable=True),
        sa.Column("flow_id", sa.String(length=80), nullable=True),
        sa.Column("prediction_id", sa.String(length=80), nullable=True),
        sa.Column("observed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_alert_occurrences_alert_pk", "alert_occurrences", ["alert_pk"])
    op.create_index("ix_alert_occurrences_source_occurrence_key", "alert_occurrences", ["source_occurrence_key"], unique=True)


def downgrade() -> None:
    op.drop_table("alert_occurrences")
    op.drop_table("security_alerts")
    with op.batch_alter_table("evidence_items") as batch_op:
        batch_op.drop_index("ix_evidence_items_incident_pk")
        batch_op.drop_constraint("fk_evidence_items_incident_pk", type_="foreignkey")
        batch_op.drop_column("incident_pk")
