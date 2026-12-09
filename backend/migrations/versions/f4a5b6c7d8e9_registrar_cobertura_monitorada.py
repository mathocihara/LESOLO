"""Registrar o estado de cobertura geográfica de cada consulta."""

from alembic import op
import sqlalchemy as sa


revision = "f4a5b6c7d8e9"
down_revision = "e3f4a5b6c7d8"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "registros_consulta",
        sa.Column("fora_area_monitorada", sa.Boolean(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("registros_consulta", "fora_area_monitorada")
