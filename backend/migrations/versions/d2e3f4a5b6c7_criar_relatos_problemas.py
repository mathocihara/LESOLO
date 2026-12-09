"""Armazenar relatos de problemas associados ao usuário."""

from alembic import op
import sqlalchemy as sa

revision = "d2e3f4a5b6c7"
down_revision = "c9d0e1f2a3b4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "relatos_problema",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("usuario_id", sa.Uuid(), nullable=False),
        sa.Column("categoria", sa.String(length=40), nullable=False),
        sa.Column("pagina", sa.String(length=160), nullable=False),
        sa.Column("descricao", sa.Text(), nullable=False),
        sa.Column("data_relato", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["usuario_id"], ["usuarios.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_relatos_problema_usuario_id", "relatos_problema", ["usuario_id"])


def downgrade() -> None:
    op.drop_index("ix_relatos_problema_usuario_id", table_name="relatos_problema")
    op.drop_table("relatos_problema")
