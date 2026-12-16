"""Opt-in workout feed and unique per-member likes."""

from alembic import op
from backend.database import SocialPost, SocialLike

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade():
    SocialPost.__table__.create(bind=op.get_bind(), checkfirst=True)
    SocialLike.__table__.create(bind=op.get_bind(), checkfirst=True)


def downgrade():
    SocialLike.__table__.drop(bind=op.get_bind(), checkfirst=True)
    SocialPost.__table__.drop(bind=op.get_bind(), checkfirst=True)
