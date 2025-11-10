"""Make source_type and source_id nullable in Link

Revision ID: d9658b31a875
Revises: 0ca438950e4e
Create Date: 2025-10-22 17:50:45.565979

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd9658b31a875'
down_revision: Union[str, Sequence[str], None] = '0ca438950e4e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    with op.batch_alter_table('links', schema=None) as batch_op:
        batch_op.alter_column('source_type', nullable=True)
        batch_op.alter_column('source_id', nullable=True)

def downgrade():
    with op.batch_alter_table('links', schema=None) as batch_op:
        batch_op.alter_column('source_type', nullable=False)
        batch_op.alter_column('source_id', nullable=False)
