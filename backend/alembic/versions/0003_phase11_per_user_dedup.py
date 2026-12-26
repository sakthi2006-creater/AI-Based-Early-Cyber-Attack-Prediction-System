"""Switch ingestion batch deduplication from global checksum to per-uploader (uploaded_by, sha256_checksum).

Revision ID: 0003_phase11_per_user_dedup
Revises: 0002_phase11_ingestion
Create Date: 2026-12-25
"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op

revision: str = "0003_phase11_per_user_dedup"
down_revision: Union[str, None] = "0002_phase11_ingestion"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    dialect = bind.dialect.name
    if dialect == "sqlite":
        with op.batch_alter_table("ingestion_batches") as batch_op:
            batch_op.drop_index("ix_ingestion_batches_sha256_checksum")
            batch_op.create_index("ix_ingestion_batches_sha256_checksum", ["sha256_checksum"], unique=False)
            batch_op.create_unique_constraint(
                "uq_ingestion_batch_owner_checksum",
                ["uploaded_by", "sha256_checksum"],
            )
    else:
        op.drop_index("ix_ingestion_batches_sha256_checksum", table_name="ingestion_batches")
        op.execute("ALTER TABLE ingestion_batches DROP CONSTRAINT IF EXISTS ingestion_batches_sha256_checksum_key")
        op.create_index("ix_ingestion_batches_sha256_checksum", "ingestion_batches", ["sha256_checksum"], unique=False)
        op.create_unique_constraint(
            "uq_ingestion_batch_owner_checksum",
            "ingestion_batches",
            ["uploaded_by", "sha256_checksum"],
        )


def downgrade() -> None:
    bind = op.get_bind()
    dialect = bind.dialect.name
    if dialect == "sqlite":
        with op.batch_alter_table("ingestion_batches") as batch_op:
            batch_op.drop_constraint("uq_ingestion_batch_owner_checksum", type_="unique")
            batch_op.drop_index("ix_ingestion_batches_sha256_checksum")
            batch_op.create_index("ix_ingestion_batches_sha256_checksum", ["sha256_checksum"], unique=True)
    else:
        op.drop_constraint("uq_ingestion_batch_owner_checksum", "ingestion_batches", type_="unique")
        op.drop_index("ix_ingestion_batches_sha256_checksum", table_name="ingestion_batches")
        op.create_index("ix_ingestion_batches_sha256_checksum", "ingestion_batches", ["sha256_checksum"], unique=True)
