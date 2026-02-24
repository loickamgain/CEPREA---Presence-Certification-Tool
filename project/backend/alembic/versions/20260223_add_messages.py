"""add messages table

Revision ID: 20260223_add_messages
Revises: 
Create Date: 2026-02-23
"""

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "20260223_add_messages"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "messages",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("recipient_matricule", sa.String(length=30), nullable=False),
        sa.Column("sender_matricule", sa.String(length=30), nullable=True),
        sa.Column("message_type", sa.String(length=50), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("metadata", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("read_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["recipient_matricule"], ["users.matricule"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["sender_matricule"], ["users.matricule"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_messages_recipient", "messages", ["recipient_matricule"])
    op.create_index("ix_messages_created_at", "messages", ["created_at"])
    op.create_index("ix_messages_read_at", "messages", ["read_at"])


def downgrade():
    op.drop_index("ix_messages_read_at", table_name="messages")
    op.drop_index("ix_messages_created_at", table_name="messages")
    op.drop_index("ix_messages_recipient", table_name="messages")
    op.drop_table("messages")
