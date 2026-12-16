from pydantic import BaseModel, Field, field_validator, ConfigDict
from typing import Literal
from .catalog import BY_ID
from .custom_exercises import known_id


class Credentials(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=12, max_length=128)

    @field_validator("email")
    @classmethod
    def email_valid(cls, v):
        v = v.strip().lower()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("Enter a valid email")
        return v


class Profile(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(default="", max_length=80)
    age: int | None = Field(default=None, ge=13, le=120)
    height: float | None = Field(default=None, gt=0, le=300)
    weight: float | None = Field(default=None, gt=0, le=1500)
    experience: Literal["Beginner", "Intermediate", "Advanced"] = "Beginner"
    goal: Literal[
        "Hypertrophy",
        "Strength",
        "Strength and hypertrophy",
        "General fitness",
        "Time-efficient training",
    ] = "Hypertrophy"
    days: int = Field(default=3, ge=1, le=7)
    preferred_days: list[int] = Field(default_factory=lambda: [0, 2, 4], max_length=7)
    duration: int = Field(default=60, ge=15, le=180)
    equipment: list[
        Literal[
            "machine", "cable", "dumbbells", "barbell", "smith", "pullup", "bodyweight"
        ]
    ] = Field(
        default_factory=lambda: [
            "machine",
            "cable",
            "dumbbells",
            "barbell",
            "bodyweight",
        ]
    )
    preferred: list[str] = Field(default_factory=list, max_length=200)
    disliked: list[str] = Field(default_factory=list, max_length=200)
    favorites: list[str] = Field(default_factory=list, max_length=200)
    priorities: list[str] = Field(default_factory=list, max_length=20)
    limitations: str = Field(default="", max_length=2000)
    current_routine: str = Field(default="", max_length=4000)
    units: Literal["lb", "kg"] = "lb"
    effort: Literal["Muscular failure", "0–1 RIR", "1–2 RIR", "2–3 RIR", "Custom"] = (
        "0–1 RIR"
    )
    custom_rir: int = Field(default=2, ge=0, le=10)
    split: Literal["Auto", "Full Body", "Upper / Lower", "Push / Pull / Legs"] = "Auto"
    schedule_mode: Literal["fixed", "rolling"] = "fixed"
    schedule_anchor: str = Field(default="", max_length=10)
    voice: bool = False
    camera: Literal["user", "environment"] = "user"
    coaching: Literal["Quiet", "Balanced", "Frequent"] = "Balanced"
    onboarded: bool = False
    tutorial_seen: bool = False

    @field_validator("preferred", "disliked", "favorites")
    @classmethod
    def exercise_ids(cls, v):
        if any(not known_id(x) for x in v):
            raise ValueError("Unknown exercise")
        return list(dict.fromkeys(v))

    @field_validator("preferred_days")
    @classmethod
    def days_valid(cls, v):
        if any(x < 0 or x > 6 for x in v) or len(v) != len(set(v)):
            raise ValueError("Days must be unique values 0–6")
        return v


class SetLog(BaseModel):
    slot: int | None = Field(default=None, ge=0, le=19)
    exercise_id: str
    weight: float = Field(ge=0, le=2000)
    reps: int = Field(ge=1, le=200)
    rir: float | None = Field(default=None, ge=0, le=10)
    rpe: float | None = Field(default=None, ge=1, le=10)
    warmup: bool = False
    unit: Literal["lb", "kg"] = "lb"
    rest_seconds: int = Field(default=0, ge=0, le=3600)

    @field_validator("exercise_id")
    @classmethod
    def exercise_valid(cls, v):
        if not known_id(v):
            raise ValueError("Unknown exercise")
        return v


class WorkoutCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    template: str = Field(default="", max_length=100)
    routine_id: str | None = Field(default=None, max_length=40)


class Recovery(BaseModel):
    date: str = Field(max_length=10)
    sleep: float | None = Field(default=None, ge=0, le=24)
    resting_hr: int | None = Field(default=None, ge=20, le=250)
    hrv: float | None = Field(default=None, ge=0, le=500)
    fatigue: int = Field(default=3, ge=1, le=5)
    soreness: int = Field(default=3, ge=1, le=5)
    stress: int = Field(default=3, ge=1, le=5)
    readiness: int = Field(default=3, ge=1, le=5)


class Ask(BaseModel):
    question: str = Field(min_length=2, max_length=3000)


class Substitute(BaseModel):
    template: str
    index: int = Field(ge=0)
    exercise_id: str
    permanent: bool = True
    workout_id: str | None = None


class Reorder(BaseModel):
    template: str
    order: list[int]


class Finish(BaseModel):
    notes: str = Field(default="", max_length=4000)


class PasswordReset(BaseModel):
    token: str = Field(min_length=20, max_length=200)
    password: str = Field(min_length=12, max_length=128)


class Email(BaseModel):
    email: str = Field(max_length=254)


class DeleteAccount(BaseModel):
    password: str = Field(max_length=128)


class RoutineItem(BaseModel):
    exercise_id: str
    sets: int = Field(default=2, ge=1, le=20)
    rep_min: int = Field(default=6, ge=1, le=200)
    rep_max: int = Field(default=10, ge=1, le=200)
    rest_seconds: int = Field(default=90, ge=0, le=1800)
    rir: str = Field(default="Self-selected effort", max_length=100)
    reason: str = Field(default="User-selected exercise", max_length=250)

    @field_validator("exercise_id")
    @classmethod
    def known_exercise(cls, v):
        if not known_id(v):
            raise ValueError("Unknown exercise")
        return v


class RoutineDraft(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    items: list[RoutineItem] = Field(min_length=1, max_length=50)

    @field_validator("name")
    @classmethod
    def name_required(cls, v):
        if not v.strip():
            raise ValueError("Name your routine")
        return v.strip()

    @field_validator("items")
    @classmethod
    def valid_items(cls, items):
        if len({i.exercise_id for i in items}) != len(items):
            raise ValueError(
                "Each exercise can appear once; add sets to its existing row"
            )
        if any(i.rep_min > i.rep_max for i in items):
            raise ValueError("Minimum reps cannot exceed maximum reps")
        return items


class TimerControl(BaseModel):
    action: Literal["pause", "resume", "skip-rest"]
