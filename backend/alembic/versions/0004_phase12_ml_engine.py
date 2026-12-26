"""Phase 12 ML engine schema: ml_training_runs, ml_models, ml_predictions.

Revision ID: 0004_phase12_ml_engine
Revises: 0003_phase11_per_user_dedup
Create Date: 2026-12-25
"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0004_phase12_ml_engine"
down_revision: Union[str, None] = "0003_phase11_per_user_dedup"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "ml_training_runs",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("run_id", sa.String(length=64), nullable=False, unique=True),
        sa.Column("algorithm", sa.String(length=48), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("feature_schema_version", sa.String(length=32), nullable=False),
        sa.Column("hyperparameters_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("random_seed", sa.Integer(), nullable=False, server_default="42"),
        sa.Column("train_sample_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("validation_sample_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("test_sample_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("evaluation_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("batch_filter", sa.String(length=64), nullable=True),
        sa.Column("failure_reason", sa.Text(), nullable=True),
        sa.Column("created_by", sa.String(length=36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_ml_training_runs_run_id", "ml_training_runs", ["run_id"], unique=True)
    op.create_index("ix_ml_training_runs_algorithm", "ml_training_runs", ["algorithm"])
    op.create_index("ix_ml_training_runs_status", "ml_training_runs", ["status"])

    op.create_table(
        "ml_models",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("model_id", sa.String(length=64), nullable=False, unique=True),
        sa.Column("run_pk", sa.String(length=36), sa.ForeignKey("ml_training_runs.id", ondelete="CASCADE"), nullable=False),
        sa.Column("algorithm", sa.String(length=48), nullable=False),
        sa.Column("version", sa.String(length=32), nullable=False),
        sa.Column("feature_schema_version", sa.String(length=32), nullable=False),
        sa.Column("artifact_filename", sa.String(length=255), nullable=False),
        sa.Column("artifact_checksum", sa.String(length=64), nullable=False),
        sa.Column("hyperparameters_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("evaluation_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_by", sa.String(length=36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_ml_models_model_id", "ml_models", ["model_id"], unique=True)
    op.create_index("ix_ml_models_run_pk", "ml_models", ["run_pk"])
    op.create_index("ix_ml_models_algorithm", "ml_models", ["algorithm"])
    op.create_index("ix_ml_models_is_active", "ml_models", ["is_active"])

    op.create_table(
        "ml_predictions",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("prediction_id", sa.String(length=80), nullable=False, unique=True),
        sa.Column("model_pk", sa.String(length=36), sa.ForeignKey("ml_models.id", ondelete="CASCADE"), nullable=False),
        sa.Column("flow_id", sa.String(length=80), nullable=False),
        sa.Column("prediction_label", sa.String(length=32), nullable=False),
        sa.Column("raw_score", sa.Float(), nullable=False),
        sa.Column("threshold", sa.Float(), nullable=False),
        sa.Column("feature_schema_version", sa.String(length=32), nullable=False),
        sa.Column("provenance", sa.String(length=64), nullable=False, server_default="ml_isolation_forest"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("model_pk", "flow_id", name="uq_ml_prediction_model_flow"),
    )
    op.create_index("ix_ml_predictions_prediction_id", "ml_predictions", ["prediction_id"], unique=True)
    op.create_index("ix_ml_predictions_model_pk", "ml_predictions", ["model_pk"])
    op.create_index("ix_ml_predictions_flow_id", "ml_predictions", ["flow_id"])
    op.create_index("ix_ml_predictions_prediction_label", "ml_predictions", ["prediction_label"])


def downgrade() -> None:
    op.drop_table("ml_predictions")
    op.drop_table("ml_models")
    op.drop_table("ml_training_runs")
