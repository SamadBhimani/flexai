"""Explicitly shared workout snapshots. Private workout fields never enter the feed."""

import json
import secrets
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select, func, delete
from sqlalchemy.exc import IntegrityError
from .database import get_db, SocialPost, SocialLike, Record
from .catalog import BY_ID
from .custom_exercises import user_catalog


class ShareWorkout(BaseModel):
    workout_id: str = Field(min_length=1, max_length=40)
    caption: str = Field(default="", max_length=280)


def social_router(current):
    router = APIRouter(prefix="/social")

    @router.get("/feed")
    def feed(
        offset: int = Query(default=0, ge=0, le=10000),
        user=Depends(current),
        db=Depends(get_db),
    ):
        posts = list(
            db.scalars(
                select(SocialPost)
                .order_by(SocialPost.created.desc(), SocialPost.id.desc())
                .offset(offset)
                .limit(21)
            )
        )
        ids = [p.id for p in posts[:20]]
        counts = dict(
            db.execute(
                select(SocialLike.post_id, func.count())
                .where(SocialLike.post_id.in_(ids))
                .group_by(SocialLike.post_id)
            ).all()
        )
        liked = set(
            db.scalars(
                select(SocialLike.post_id).where(
                    SocialLike.user_id == user.id, SocialLike.post_id.in_(ids)
                )
            )
        )
        return {
            "posts": [
                dict(
                    id=p.id,
                    created=p.created,
                    **json.loads(p.payload),
                    mine=p.user_id == user.id,
                    likes=counts.get(p.id, 0),
                    liked=p.id in liked
                )
                for p in posts[:20]
            ],
            "has_more": len(posts) > 20,
        }

    @router.post("/posts", status_code=201)
    def share(c: ShareWorkout, user=Depends(current), db=Depends(get_db)):
        workout = db.scalar(
            select(Record).where(
                Record.id == c.workout_id,
                Record.kind == "workout",
                Record.user_id == user.id,
            )
        )
        if not workout:
            raise HTTPException(404, "Workout not found")
        w = json.loads(workout.payload)
        if not w.get("finished"):
            raise HTTPException(422, "Finish your workout before sharing it")
        sets = [s for s in w.get("sets", []) if not s.get("warmup")]
        catalog = user_catalog(db, user)
        names = list(
            dict.fromkeys(
                catalog[s["exercise_id"]]["name"]
                for s in sets
                if s.get("exercise_id") in catalog
            )
        )
        # An explicit allowlist: no email, notes, recovery, video, weight or health data.
        payload = dict(
            author_name=json.loads(user.profile).get("name", "").strip()
            or "FlexAI athlete",
            caption=c.caption.strip(),
            workout_name=w.get("name") or w.get("template") or "Workout",
            finished=w["finished"],
            sets=len(sets),
            exercises=names,
            reps=sum(s.get("reps", 0) for s in sets),
        )
        post = SocialPost(
            id=secrets.token_hex(16),
            user_id=user.id,
            workout_id=workout.id,
            created=datetime.now(timezone.utc).isoformat(),
            payload=json.dumps(payload),
        )
        db.add(post)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            raise HTTPException(409, "This workout is already shared")
        return {"id": post.id}

    @router.delete("/posts/{post_id}")
    def remove(post_id: str, user=Depends(current), db=Depends(get_db)):
        post = db.get(SocialPost, post_id)
        if not post or post.user_id != user.id:
            raise HTTPException(404, "Post not found")
        db.delete(post)
        db.commit()
        return {"ok": True}

    @router.put("/posts/{post_id}/like")
    def like(post_id: str, user=Depends(current), db=Depends(get_db)):
        if not db.get(SocialPost, post_id):
            raise HTTPException(404, "Post not found")
        if not db.get(SocialLike, (post_id, user.id)):
            db.add(SocialLike(post_id=post_id, user_id=user.id))
            try:
                db.commit()
            except IntegrityError:
                db.rollback()  # Repeated/concurrent likes stay idempotent.
        return {
            "liked": True,
            "likes": db.scalar(
                select(func.count())
                .select_from(SocialLike)
                .where(SocialLike.post_id == post_id)
            ),
        }

    @router.delete("/posts/{post_id}/like")
    def unlike(post_id: str, user=Depends(current), db=Depends(get_db)):
        db.execute(
            delete(SocialLike).where(
                SocialLike.post_id == post_id, SocialLike.user_id == user.id
            )
        )
        db.commit()
        return {
            "liked": False,
            "likes": db.scalar(
                select(func.count())
                .select_from(SocialLike)
                .where(SocialLike.post_id == post_id)
            ),
        }

    return router
