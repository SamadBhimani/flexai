"""Private, manually logged exercises. Never added to the automatic program catalog."""

import json
import re
from fastapi import HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from .database import Record
from .catalog import BY_ID


def known_id(value):
    return value in BY_ID or bool(re.fullmatch(r"custom_[a-f0-9]{32}", value))


class CustomExercise(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    muscle: str = Field(default="Other", max_length=40)
    equipment: str = Field(default="other", max_length=40)

    @field_validator("name", "muscle", "equipment")
    @classmethod
    def trim(cls, v):
        if not v.strip():
            raise ValueError("Enter a value")
        return v.strip()


def user_catalog(db, user):
    custom = [
        dict(id=r.id, **json.loads(r.payload))
        for r in db.scalars(
            select(Record).where(
                Record.user_id == user.id, Record.kind == "custom_exercise"
            )
        )
    ]
    return {**BY_ID, **{e["id"]: e for e in custom}}


def require_exercises(db, user, ids):
    catalog = user_catalog(db, user)
    if any(id not in catalog for id in ids):
        raise HTTPException(
            422, "Unknown exercise or exercise belongs to another account"
        )


def custom_payload(c, id):
    return dict(
        id=id,
        name=c.name,
        role="custom",
        custom=True,
        primary=[c.muscle],
        secondary=[],
        pattern="Custom movement",
        equipment=[c.equipment],
        stability="User-defined",
        difficulty="User-defined",
        function="Manual workout logging",
        resistance="Not assessed",
        tracking="Manual logging",
        camera_angles=[],
        setup="Use the setup you know for this exercise.",
        technique="Technique guidance is not available for custom exercises.",
        limitations="Custom exercises support logging and progress. Automatic programming and form analysis are unavailable.",
        biomechanics="Not assessed",
        joint_actions="Not assessed",
        alternatives=[],
    )
