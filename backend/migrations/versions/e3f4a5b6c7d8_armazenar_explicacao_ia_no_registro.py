"""Armazenar a explicação gerada junto ao registro da consulta."""

from alembic import op
import sqlalchemy as sa


revision = "e3f4a5b6c7d8"
down_revision = "d2e3f4a5b6c7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "registros_consulta",
        sa.Column("explicacao_ia", sa.JSON(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("registros_consulta", "explicacao_ia")
