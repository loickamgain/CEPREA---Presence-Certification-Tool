"""expand justification fichier_ref to LONGTEXT

Revision ID: 20260312_expand_justification_file_ref
Revises: 20260223_add_messages
Create Date: 2026-03-12
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql


# revision identifiers, used by Alembic.
revision = "20260312_expand_justification_file_ref"
down_revision = "20260223_add_messages"
branch_labels = None
depends_on = None


def upgrade():
    op.alter_column(
        "justification_documents",
        "fichier_ref",
        existing_type=sa.Text(),
        type_=mysql.LONGTEXT(),
        existing_nullable=False,
    )


def downgrade():
    op.alter_column(
        "justification_documents",
        "fichier_ref",
        existing_type=mysql.LONGTEXT(),
        type_=sa.Text(),
        existing_nullable=False,
    )
