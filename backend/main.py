from .analysis_contract import EXTRA_IDS, analysis_details
import math
import csv, io, json, os, secrets, time, hashlib, smtplib, threading
from datetime import datetime, timezone, date, timedelta
from email.message import EmailMessage
from pathlib import Path
from contextlib import asynccontextmanager
from urllib.parse import urlsplit
from fastapi import FastAPI, Depends, HTTPException, Request, Response, UploadFile, File
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session as SQLSession
from sqlalchemy import select, delete
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError, InvalidHashError
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
from .database import Base, engine, get_db, User, Session, Record, Reset, DB
from .schemas import *
from .catalog import EXERCISES, BY_ID
from .programming import generate, validate, volume, progression
from .coaching import PAPERS, answer
from .custom_exercises import (
    CustomExercise,
    custom_payload,
    user_catalog,
    require_exercises,
)

ph = PasswordHasher()
DUMMY = ph.hash("dummy-password-for-timing-only")
COOKIE = "flexai_session"
TTL = 60 * 60 * 24 * 14
ALLOWED = set(
    os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000,http://testserver",
    ).split(",")
)
limits = {}
lock = threading.Lock()


def now():
    return datetime.now(timezone.utc).isoformat()


def uid():
    return secrets.token_hex(16)


def digest(v):
    return hashlib.sha256(v.encode()).hexdigest()


def unpack(r):
    return dict(id=r.id, created=r.created, **json.loads(r.payload))


def rows(db, user, kind):
    return [
        unpack(r)
        for r in db.scalars(
            select(Record)
            .where(Record.user_id == user.id, Record.kind == kind)
            .order_by(Record.created)
        )
    ]


def record(db, user, kind, payload):
    r = Record(
        id=uid(), user_id=user.id, kind=kind, created=now(), payload=json.dumps(payload)
    )
    db.add(r)
    db.commit()
    return unpack(r)


def owned(db, user, id, kind):
    r = db.scalar(
        select(Record).where(
            Record.id == id, Record.user_id == user.id, Record.kind == kind
        )
    )
    if not r:
        raise HTTPException(404, "Record not found")
    return r


def persist(db, r, p):
    p.pop("id", None)
    p.pop("created", None)
    r.payload = json.dumps(p)
    db.commit()
    return unpack(r)


def throttle(request, key):
    k = (request.client.host if request.client else "unknown", key)
    t = time.time()
    with lock:
        if len(limits) > 10000:
            for old in list(limits):
                if not limits[old] or limits[old][-1] < t - 900:
                    limits.pop(old, None)
        entries = [x for x in limits.get(k, []) if t - x < 900]
        if len(entries) >= 12:
            raise HTTPException(429, "Too many attempts. Try again in 15 minutes.")
        limits[k] = entries + [t]


def verify(password, hashed):
    try:
        return ph.verify(hashed, password)
    except (VerificationError, InvalidHashError):
        return False


def current(request: Request, db: SQLSession = Depends(get_db)):
    token = request.cookies.get(COOKIE, "")
    s = db.get(Session, digest(token))
    if not s or s.expires < int(time.time()):
        raise HTTPException(401, "Sign in to continue")
    user = db.get(User, s.user_id)
    if not user:
        raise HTTPException(401, "Sign in to continue")
    return user


def session_cookie(db, user, response):
    token = secrets.token_urlsafe(40)
    db.add(
        Session(token=digest(token), user_id=user.id, expires=int(time.time()) + TTL)
    )
    db.commit()
    response.set_cookie(
        COOKIE,
        token,
        max_age=TTL,
        httponly=True,
        secure=os.getenv("COOKIE_SECURE", "false").lower() == "true",
        samesite="lax",
        path="/",
    )


@asynccontextmanager
async def lifespan(app):
    if os.getenv("AUTO_CREATE_DB", "true") == "true":
        Base.metadata.create_all(engine)
    yield


app = FastAPI(title="FlexAI API", version="0.1.0", lifespan=lifespan)
from .social import social_router

app.include_router(social_router(current))


@app.middleware("http")
async def security(request: Request, call_next):
    if request.method not in ["GET", "HEAD", "OPTIONS"]:
        origin = request.headers.get("origin")
        if origin and origin not in ALLOWED:
            return JSONResponse({"detail": "Untrusted request origin"}, 403)
        if request.headers.get("sec-fetch-site") == "cross-site":
            return JSONResponse({"detail": "Cross-site request rejected"}, 403)
    # Bound request bytes even when Content-Length is absent or dishonest.
    total = 0
    original = request._receive

    async def limited_receive():
        nonlocal total
        message = await original()
        total += len(message.get("body", b""))
        if total > 2_000_000:
            raise HTTPException(413, "Request exceeds 2 MB limit")
        return message

    request._receive = limited_receive
    try:
        length = int(request.headers.get("content-length", "0"))
    except ValueError:
        return JSONResponse({"detail": "Invalid request length"}, 400)
    if length > 2_000_000:
        return JSONResponse({"detail": "Request exceeds 2 MB limit"}, 413)
    try:
        r = await call_next(request)
    except HTTPException as exc:
        return JSONResponse({"detail": exc.detail}, exc.status_code)
    r.headers["X-Content-Type-Options"] = "nosniff"
    r.headers["Cache-Control"] = "no-store"
    r.headers["Referrer-Policy"] = "same-origin"
    return r


@app.get("/health")
def health():
    return {
        "status": "ok",
        "version": "0.1.0",
        "recognition": "unavailable: upstream unlicensed; experimental manual pose tracking available in browser",
    }


@app.post("/auth/register")
def register(
    c: Credentials,
    request: Request,
    response: Response,
    db: SQLSession = Depends(get_db),
):
    throttle(request, "register")
    if db.scalar(select(User).where(User.email == c.email)):
        raise HTTPException(409, "Unable to register this email")
    u = User(
        id=uid(),
        email=c.email,
        password=ph.hash(c.password),
        profile=Profile().model_dump_json(),
    )
    db.add(u)
    db.commit()
    session_cookie(db, u, response)
    return dict(id=u.id, email=u.email, profile=json.loads(u.profile))


@app.post("/auth/login")
def login(
    c: Credentials,
    request: Request,
    response: Response,
    db: SQLSession = Depends(get_db),
):
    throttle(request, "login")
    u = db.scalar(select(User).where(User.email == c.email))
    valid = verify(c.password, u.password if u else DUMMY)
    if not u or not valid:
        raise HTTPException(401, "Incorrect email or password")
    session_cookie(db, u, response)
    return dict(id=u.id, email=u.email, profile=json.loads(u.profile))


@app.post("/auth/logout")
def logout(request: Request, response: Response, db: SQLSession = Depends(get_db)):
    db.execute(
        delete(Session).where(Session.token == digest(request.cookies.get(COOKIE, "")))
    )
    db.commit()
    response.delete_cookie(COOKIE)
    return {"ok": True}


@app.get("/me")
def me(user: User = Depends(current)):
    return dict(id=user.id, email=user.email, profile=json.loads(user.profile))


@app.post("/auth/recovery")
def recovery(c: Email, request: Request, db: SQLSession = Depends(get_db)):
    throttle(request, "recovery")
    if not os.getenv("SMTP_HOST"):
        raise HTTPException(
            503,
            "Password recovery needs an SMTP server. Configure SMTP_HOST and MAIL_FROM in the server environment.",
        )
    u = db.scalar(select(User).where(User.email == c.email.strip().lower()))
    if u:
        token = secrets.token_urlsafe(40)
        db.execute(delete(Reset).where(Reset.user_id == u.id))
        db.add(
            Reset(token=digest(token), user_id=u.id, expires=int(time.time()) + 1800)
        )
        db.commit()
        msg = EmailMessage()
        msg["Subject"] = "Reset your FlexAI password"
        msg["From"] = os.environ["MAIL_FROM"]
        msg["To"] = u.email
        msg.set_content(
            f"Reset your password within 30 minutes: {os.getenv('APP_URL','http://localhost:3000')}/?reset={token}"
        )
        try:
            with smtplib.SMTP(
                os.environ["SMTP_HOST"], int(os.getenv("SMTP_PORT", "587")), timeout=10
            ) as smtp:
                smtp.starttls()
                if os.getenv("SMTP_USER"):
                    smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
                smtp.send_message(msg)
        except Exception:
            raise HTTPException(
                503, "Recovery mail could not be sent. Try again later."
            )
    return {"message": "If the account exists, a recovery email has been sent."}


@app.post("/auth/reset")
def reset(c: PasswordReset, request: Request, db: SQLSession = Depends(get_db)):
    throttle(request, "reset")
    r = db.get(Reset, digest(c.token))
    if not r or r.expires < int(time.time()):
        raise HTTPException(400, "Reset link expired or invalid")
    u = db.get(User, r.user_id)
    u.password = ph.hash(c.password)
    db.execute(delete(Session).where(Session.user_id == u.id))
    db.delete(r)
    db.commit()
    return {"message": "Password updated. Sign in again."}


@app.put("/profile")
def profile(
    p: Profile, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    require_exercises(db, user, p.preferred + p.disliked + p.favorites)
    user.profile = p.model_dump_json()
    db.commit()
    return p


@app.get("/exercises")
def exercises(user: User = Depends(current), db: SQLSession = Depends(get_db)):
    return list(user_catalog(db, user).values())


@app.post("/exercises", status_code=201)
def add_custom_exercise(
    c: CustomExercise, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    catalog = user_catalog(db, user)
    if sum(bool(e.get("custom")) for e in catalog.values()) >= 200:
        raise HTTPException(422, "You can save up to 200 custom exercises")
    if any(e["name"].casefold() == c.name.casefold() for e in catalog.values()):
        raise HTTPException(409, "An exercise with this name already exists")
    id = "custom_" + uid()
    payload = custom_payload(c, id)
    db.add(
        Record(
            id=id,
            user_id=user.id,
            kind="custom_exercise",
            created=now(),
            payload=json.dumps({k: v for k, v in payload.items() if k != "id"}),
        )
    )
    db.commit()
    return payload


@app.get("/program")
def program(user: User = Depends(current), db: SQLSession = Depends(get_db)):
    data = rows(db, user, "program")
    return dict(**data[-1], volume=volume(data[-1])) if data else None


@app.post("/program/preview")
def preview(p: Profile, user: User = Depends(current)):
    return generate(p.model_dump())


@app.post("/program/generate")
def create_program(user: User = Depends(current), db: SQLSession = Depends(get_db)):
    p = json.loads(user.profile)
    if p.get("limitations"):
        raise HTTPException(
            422,
            "Movement limitations are recorded. Review exercise suitability with a qualified professional and clear the limitations field only when the exercise selection has been reviewed; this engine cannot interpret clinical restrictions.",
        )
    if p.get("effort") == "Custom":
        p["effort"] = f"{p.get('custom_rir',2)} RIR"
    result = generate(p)
    if result["validation"]:
        raise HTTPException(422, result["validation"])
    result["profile_snapshot"] = p
    return record(db, user, "program", result)


@app.post("/program/substitute")
def substitute(
    c: Substitute, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    programs = rows(db, user, "program")
    if not programs:
        raise HTTPException(404, "Generate a program first")
    p = programs[-1]
    if not c.permanent:
        if not c.workout_id:
            raise HTTPException(422, "An active workout is required")
        r = owned(db, user, c.workout_id, "workout")
        w = unpack(r)
        if w.get("finished"):
            raise HTTPException(409, "Workout is already complete")
        source = w["routine"]
    else:
        source = next((t for t in p["templates"] if t["name"] == c.template), None)
    if not source or c.index >= len(source["items"]):
        raise HTTPException(404, "Exercise slot not found")
    item = source["items"][c.index]
    old = BY_ID[item["exercise_id"]]
    new = BY_ID.get(c.exercise_id)
    prefs = json.loads(user.profile)
    if not new or old["role"] != new["role"]:
        raise HTTPException(422, "Choose a substitute with the same programming role")
    if (
        not set(new["equipment"]) <= set(prefs["equipment"] + ["bodyweight"])
        or new["id"] in prefs["disliked"]
    ):
        raise HTTPException(
            422, "Substitute conflicts with equipment or excluded preferences"
        )
    item["exercise_id"] = new["id"]
    item["reason"] = new["function"]
    if c.permanent:
        errors = validate(p, prefs)
        if errors:
            raise HTTPException(422, errors)
        prefs["preferred"] = list(dict.fromkeys(prefs["preferred"] + [new["id"]]))
        user.profile = json.dumps(prefs)
        return persist(db, owned(db, user, p["id"], "program"), p)
    return persist(db, r, w)


@app.post("/program/reorder")
def reorder(
    c: Reorder, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    p = rows(db, user, "program")
    if not p:
        raise HTTPException(404, "Generate a program first")
    p = p[-1]
    t = next((t for t in p["templates"] if t["name"] == c.template), None)
    if not t or sorted(c.order) != list(range(len(t["items"]))):
        raise HTTPException(422, "Order must contain each slot exactly once")
    t["items"] = [t["items"][i] for i in c.order]
    return persist(db, owned(db, user, p["id"], "program"), p)


def normalized_workout(w):
    used = {}
    for item in w.get("sets", []):
        if not item.get("warmup") and item.get("slot") is not None:
            used.setdefault(item["exercise_id"], set()).add(item["slot"])
    for item in w.get("sets", []):
        if not item.get("warmup") and item.get("slot") is None:
            taken = used.setdefault(item["exercise_id"], set())
            item["slot"] = next(i for i in range(1000) if i not in taken)
            taken.add(item["slot"])
    return w


def timer_elapsed(w):
    total = float(w.get("elapsed_seconds", 0))
    started = w.get("timer_started_at", w.get("started"))
    if started:
        end = (
            datetime.fromisoformat(w["finished"])
            if w.get("finished")
            else datetime.now(timezone.utc)
        )
        total += max(0, (end - datetime.fromisoformat(started)).total_seconds())
    return total


def rest_remaining(w):
    if w.get("rest_ends_at"):
        return max(
            0,
            (
                datetime.fromisoformat(w["rest_ends_at"]) - datetime.now(timezone.utc)
            ).total_seconds(),
        )
    return float(w.get("rest_remaining_seconds", 0))


def routine_payload(c):
    data = c.model_dump()
    data["estimated_minutes"] = round(
        sum(i["sets"] * (1 + i["rest_seconds"] / 60) + 1 for i in data["items"])
    )
    return data


@app.get("/routines")
def list_routines(user: User = Depends(current), db: SQLSession = Depends(get_db)):
    return rows(db, user, "routine")


@app.post("/routines")
def create_routine(
    c: RoutineDraft, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    require_exercises(db, user, [i.exercise_id for i in c.items])
    return record(db, user, "routine", routine_payload(c))


@app.put("/routines/{id}")
def update_routine(
    id: str,
    c: RoutineDraft,
    user: User = Depends(current),
    db: SQLSession = Depends(get_db),
):
    require_exercises(db, user, [i.exercise_id for i in c.items])
    return persist(db, owned(db, user, id, "routine"), routine_payload(c))


@app.delete("/routines/{id}")
def remove_routine(
    id: str, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    db.delete(owned(db, user, id, "routine"))
    db.commit()
    return {"ok": True}


@app.get("/workouts")
def workouts(user: User = Depends(current), db: SQLSession = Depends(get_db)):
    return [normalized_workout(w) for w in rows(db, user, "workout")]


@app.post("/workouts")
def start(
    c: WorkoutCreate, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    existing = [w for w in rows(db, user, "workout") if not w.get("finished")]
    if existing:
        return normalized_workout(existing[-1])
    if c.routine_id:
        routine = unpack(owned(db, user, c.routine_id, "routine"))
    else:
        p = rows(db, user, "program")
        routine = (
            next((t for t in p[-1]["templates"] if t["name"] == c.template), None)
            if p
            else None
        )
    if not routine:
        raise HTTPException(422, "Choose a recommended or saved routine")
    stamp = now()
    return record(
        db,
        user,
        "workout",
        dict(
            name=c.name,
            template=c.template or routine["name"],
            routine=routine,
            routine_id=c.routine_id,
            sets=[],
            started=stamp,
            finished=None,
            notes="",
            elapsed_seconds=0,
            timer_started_at=stamp,
            rest_ends_at=None,
            rest_remaining_seconds=0,
        ),
    )


@app.put("/workouts/{id}/routine")
def edit_session_routine(
    id: str,
    c: RoutineDraft,
    user: User = Depends(current),
    db: SQLSession = Depends(get_db),
):
    require_exercises(db, user, [i.exercise_id for i in c.items])
    r = owned(db, user, id, "workout")
    w = normalized_workout(unpack(r))
    if w.get("finished"):
        raise HTTPException(409, "Workout is already complete")
    items = {i.exercise_id: i for i in c.items}
    for logged in w["sets"]:
        if logged["exercise_id"] not in items:
            raise HTTPException(422, "Undo logged sets before removing this exercise")
        if (
            not logged.get("warmup")
            and logged.get("slot", 0) >= items[logged["exercise_id"]].sets
        ):
            raise HTTPException(
                422, "Undo logged sets before reducing the set count below them"
            )
    w["routine"] = routine_payload(c)
    w["name"] = c.name
    return persist(db, r, w)


@app.post("/workouts/{id}/timer")
def control_timer(
    id: str,
    c: TimerControl,
    user: User = Depends(current),
    db: SQLSession = Depends(get_db),
):
    r = owned(db, user, id, "workout")
    w = normalized_workout(unpack(r))
    if w.get("finished"):
        raise HTTPException(409, "Workout is already complete")
    if c.action == "pause":
        w["elapsed_seconds"] = timer_elapsed(w)
        w["timer_started_at"] = None
        w["rest_remaining_seconds"] = rest_remaining(w)
        w["rest_ends_at"] = None
    elif c.action == "resume":
        if not w.get("timer_started_at", w.get("started")):
            w["timer_started_at"] = now()
            remaining = w.get("rest_remaining_seconds", 0)
            w["rest_ends_at"] = (
                (datetime.now(timezone.utc) + timedelta(seconds=remaining)).isoformat()
                if remaining
                else None
            )
            w["rest_remaining_seconds"] = 0
    else:
        w["rest_ends_at"] = None
        w["rest_remaining_seconds"] = 0
    return persist(db, r, w)


def write_set(w, s, existing_id=None):
    if w.get("finished"):
        raise HTTPException(409, "Workout is already complete")
    if not w.get("timer_started_at", w.get("started")):
        raise HTTPException(409, "Resume your workout before logging a set")
    item = next(
        (i for i in w["routine"]["items"] if i["exercise_id"] == s.exercise_id), None
    )
    if not item:
        raise HTTPException(422, "Add this exercise to the session before logging it")
    data = s.model_dump()
    data["rest_seconds"] = item["rest_seconds"]
    if not s.warmup:
        taken = {
            x["slot"]
            for x in w["sets"]
            if x["exercise_id"] == s.exercise_id
            and not x.get("warmup")
            and x["id"] != existing_id
        }
        slot = (
            s.slot
            if s.slot is not None
            else next((i for i in range(20) if i not in taken), None)
        )
        if slot is None:
            raise HTTPException(422, "Maximum 20 working sets per exercise")
        if slot in taken:
            raise HTTPException(409, "This set is already logged. Edit it instead.")
        data["slot"] = slot
        item["sets"] = max(item["sets"], slot + 1)
    value = dict(id=existing_id or uid(), logged_at=now(), **data)
    if existing_id:
        w["sets"] = [value if x["id"] == existing_id else x for x in w["sets"]]
    else:
        w["sets"].append(value)
    w["rest_ends_at"] = (
        (
            datetime.now(timezone.utc) + timedelta(seconds=item["rest_seconds"])
        ).isoformat()
        if item["rest_seconds"]
        else None
    )
    w["rest_remaining_seconds"] = 0


@app.post("/workouts/{id}/sets")
def log_set(
    id: str, s: SetLog, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    require_exercises(db, user, [s.exercise_id])
    r = owned(db, user, id, "workout")
    w = normalized_workout(unpack(r))
    write_set(w, s)
    return persist(db, r, w)


@app.put("/workouts/{id}/sets/{set_id}")
def edit_set(
    id: str,
    set_id: str,
    s: SetLog,
    user: User = Depends(current),
    db: SQLSession = Depends(get_db),
):
    require_exercises(db, user, [s.exercise_id])
    r = owned(db, user, id, "workout")
    w = normalized_workout(unpack(r))
    if not any(x["id"] == set_id for x in w["sets"]):
        raise HTTPException(404, "Set not found")
    write_set(w, s, set_id)
    return persist(db, r, w)


@app.delete("/workouts/{id}/sets/{set_id}")
def remove_set(
    id: str,
    set_id: str,
    user: User = Depends(current),
    db: SQLSession = Depends(get_db),
):
    r = owned(db, user, id, "workout")
    w = normalized_workout(unpack(r))
    if w.get("finished"):
        raise HTTPException(409, "Workout is already complete")
    w["sets"] = [s for s in w["sets"] if s["id"] != set_id]
    return persist(db, r, w)


@app.post("/workouts/{id}/finish")
def finish(
    id: str, c: Finish, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    r = owned(db, user, id, "workout")
    w = normalized_workout(unpack(r))
    if w.get("finished"):
        raise HTTPException(409, "Workout is already complete")
    if not w["sets"]:
        raise HTTPException(422, "Log at least one set before finishing")
    w["elapsed_seconds"] = timer_elapsed(w)
    w["timer_started_at"] = None
    w["finished"] = now()
    w["notes"] = c.notes
    w["rest_ends_at"] = None
    w["rest_remaining_seconds"] = 0
    return persist(db, r, w)


@app.delete("/workouts/{id}")
def delete_workout(
    id: str, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    db.delete(owned(db, user, id, "workout"))
    db.commit()
    return {"ok": True}


@app.get("/progression/{exercise_id}")
def suggest(
    exercise_id: str, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    if exercise_id not in user_catalog(db, user):
        raise HTTPException(404, "Exercise not found")
    h = []
    for w in rows(db, user, "workout"):
        sets = [
            s
            for s in w["sets"]
            if s["exercise_id"] == exercise_id and not s.get("warmup")
        ]
        if w.get("finished") and sets:
            h.append(sets[-1].copy())
    # Convert loads to kg for trend comparisons across unit changes.
    for s in h:
        s["weight"] = s["weight"] * (0.45359237 if s["unit"] == "lb" else 1)
    programs = rows(db, user, "program")
    target = 10
    if programs:
        target = next(
            (
                i["rep_max"]
                for t in programs[-1]["templates"]
                for i in t["items"]
                if i["exercise_id"] == exercise_id
            ),
            10,
        )
    return progression(h, target)


@app.get("/analytics")
def analytics(user: User = Depends(current), db: SQLSession = Depends(get_db)):
    catalog = user_catalog(db, user)
    ws = [w for w in rows(db, user, "workout") if w.get("finished")]
    muscles = {}
    prs = {}
    series = []
    total_sets = 0
    total_load = 0
    for w in ws:
        load = 0
        count = 0
        reps = 0
        for s in w["sets"]:
            if s.get("warmup"):
                continue
            count += 1
            reps += s["reps"]
            kg = s["weight"] * (0.45359237 if s["unit"] == "lb" else 1)
            load += kg * s["reps"]
            e = catalog[s["exercise_id"]]
            for m in e["primary"]:
                muscles[m] = muscles.get(m, 0) + 1
            estimated = kg * (1 + s["reps"] / 30) if s["reps"] <= 12 else None
            old = prs.get(e["id"])
            if (
                not old
                or kg > old["kg"]
                or (kg == old["kg"] and s["reps"] > old["reps"])
            ):
                prs[e["id"]] = dict(
                    exercise=e["name"],
                    kg=round(kg, 2),
                    reps=s["reps"],
                    estimated_1rm_kg=round(estimated, 2) if estimated else None,
                    date=w["finished"],
                )
        total_sets += count
        total_load += load
        try:
            duration = max(
                0,
                (
                    datetime.fromisoformat(w["finished"])
                    - datetime.fromisoformat(w["started"])
                ).total_seconds()
                / 60,
            )
        except ValueError:
            duration = None
        if "elapsed_seconds" in w:
            duration = w["elapsed_seconds"] / 60
        series.append(
            dict(
                date=w["finished"][:10],
                workout=w["name"],
                sets=count,
                reps=reps,
                load_kg=round(load, 1),
                minutes=round(duration, 1) if duration is not None else None,
            )
        )
    return dict(
        workouts=len(ws),
        working_sets=total_sets,
        load_kg=round(total_load),
        muscles=muscles,
        records=list(prs.values()),
        series=series,
    )


@app.get("/recovery")
def recovery_records(user: User = Depends(current), db: SQLSession = Depends(get_db)):
    return rows(db, user, "recovery")


@app.post("/recovery")
def save_recovery(
    c: Recovery, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    try:
        date.fromisoformat(c.date)
    except ValueError:
        raise HTTPException(422, "Use an ISO date")
    return record(db, user, "recovery", c.model_dump())


@app.get("/research")
def research(user: User = Depends(current)):
    return PAPERS


@app.get("/conversations")
def conversations(user: User = Depends(current), db: SQLSession = Depends(get_db)):
    return rows(db, user, "chat")


@app.post("/assistant")
def assistant(c: Ask, user: User = Depends(current), db: SQLSession = Depends(get_db)):
    reply = answer(c.question, json.loads(user.profile), rows(db, user, "workout"))
    return record(db, user, "chat", dict(question=c.question, **reply))


@app.get("/analyses")
def analyses(user: User = Depends(current), db: SQLSession = Depends(get_db)):
    return rows(db, user, "analysis")


@app.post("/analyses")
def save_analysis(
    data: dict, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    # Client-side analysis results are observations, never trusted model assessments.
    if data.get("mode") != "experimental-rule-based" or data.get("consent") is not True:
        raise HTTPException(
            422, "Explicit consent is required to save experimental measurements"
        )
    if (
        data.get("exercise_id") not in BY_ID
        and data.get("exercise_id") not in EXTRA_IDS
    ):
        raise HTTPException(422, "Unknown exercise")
    reps = data.get("reps", [])
    if not isinstance(reps, list) or len(reps) > 500:
        raise HTTPException(422, "Invalid repetitions")
    for rep in reps:
        if not isinstance(rep, dict) or any(
            type(rep.get(k)) not in (int, float)
            or not math.isfinite(rep[k])
            or not 0 <= rep[k] <= 3600
            for k in ["start", "end", "rom"]
        ):
            raise HTTPException(422, "Invalid repetition measurement")
        if rep["end"] <= rep["start"] or rep["rom"] > 180:
            raise HTTPException(422, "Invalid repetition interval or projected ROM")
    clean = dict(
        mode="experimental-rule-based",
        exercise_id=data["exercise_id"],
        reps=[{k: r[k] for k in ["start", "end", "rom"]} for r in reps],
        source="client-reported browser pose measurements",
        consent=True,
    )
    if data.get("details") is not None:
        try:
            clean["details"] = analysis_details(data["details"], clean["reps"])
        except ValueError as error:
            raise HTTPException(422, str(error))
        clean["source"] = "client-reported calibrated browser measurements"
    return record(db, user, "analysis", clean)


@app.delete("/analyses/{id}")
def delete_analysis(
    id: str, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    db.delete(owned(db, user, id, "analysis"))
    db.commit()
    return {"ok": True}


@app.get("/export")
def export(user: User = Depends(current), db: SQLSession = Depends(get_db)):
    return JSONResponse(
        dict(
            version=1,
            email=user.email,
            profile=json.loads(user.profile),
            records=[
                dict(kind=r.kind, **unpack(r))
                for r in db.scalars(select(Record).where(Record.user_id == user.id))
            ],
        ),
        headers={"Content-Disposition": 'attachment; filename="flexai-export.json"'},
    )


@app.post("/import/strong")
async def import_strong(
    file: UploadFile = File(...),
    user: User = Depends(current),
    db: SQLSession = Depends(get_db),
):
    raw = await file.read(1_000_001)
    if len(raw) > 1_000_000:
        raise HTTPException(413, "CSV must be under 1 MB")
    try:
        data = list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))
        groups = {}
        skipped = []
        existing = {w.get("import_key") for w in rows(db, user, "workout")}
        mapping = {e["name"].lower(): e["id"] for e in EXERCISES}
        for i, row in enumerate(data):
            name = row.get("Exercise Name", "").strip()
            eid = mapping.get(name.lower())
            if not eid:
                skipped.append(dict(row=i + 2, reason=f"Unmapped exercise: {name}"))
                continue
            d = (
                datetime.strptime(row["Date"], "%Y-%m-%d %H:%M:%S")
                .replace(tzinfo=timezone.utc)
                .isoformat()
            )
            key = d + "|" + row.get("Workout Name", "Imported workout")
            s = SetLog(
                exercise_id=eid,
                weight=float(row.get("Weight", "0") or 0),
                reps=int(row.get("Reps", "0")),
                rir=None,
                unit=row.get("Weight Unit", "kg").lower(),
                warmup=row.get("Set Order", "").upper() == "W",
            ).model_dump()
            groups.setdefault(
                key,
                dict(
                    name=row.get("Workout Name", "Imported workout"),
                    template="Imported",
                    started=d,
                    finished=d,
                    sets=[],
                    routine=None,
                    notes="Imported from Strong CSV. Original timezone unspecified; assumed UTC.",
                    import_key=key,
                ),
            )["sets"].append(dict(id=uid(), **s))
    except (ValueError, KeyError, UnicodeError) as exc:
        raise HTTPException(
            422,
            "CSV format invalid: require Date (YYYY-MM-DD HH:MM:SS), Workout Name, Exercise Name, Weight, Reps, optional Weight Unit (kg/lb). No rows imported.",
        )
    count = 0
    for key, w in groups.items():
        if key not in existing:
            record(db, user, "workout", w)
            count += 1
    return dict(imported=count, duplicates=len(groups) - count, skipped=skipped)


@app.delete("/account")
def delete_account(
    c: DeleteAccount,
    response: Response,
    user: User = Depends(current),
    db: SQLSession = Depends(get_db),
):
    if not verify(c.password, user.password):
        raise HTTPException(403, "Password incorrect")
    for table in [Record, Session, Reset]:
        db.execute(delete(table).where(table.user_id == user.id))
    db.delete(user)
    db.commit()
    response.delete_cookie(COOKIE)
    return {"ok": True}


class Prescription(BaseModel):
    template: str
    index: int = Field(ge=0)
    sets: int = Field(ge=1, le=6)
    rep_min: int = Field(ge=1, le=50)
    rep_max: int = Field(ge=1, le=50)
    rest_seconds: int = Field(ge=30, le=600)


@app.put("/program/prescription")
def prescription(
    c: Prescription, user: User = Depends(current), db: SQLSession = Depends(get_db)
):
    programs = rows(db, user, "program")
    if not programs:
        raise HTTPException(404, "Generate a program first")
    p = programs[-1]
    t = next((t for t in p["templates"] if t["name"] == c.template), None)
    if not t or c.index >= len(t["items"]):
        raise HTTPException(404, "Exercise slot not found")
    item = t["items"][c.index]
    if c.rep_min > c.rep_max:
        raise HTTPException(422, "Minimum reps cannot exceed maximum reps")
    if p["split"] == "Full Body Every Other Day" and c.sets != 1:
        raise HTTPException(
            422,
            "FBEOD uses one working set. Choose another split to change this default.",
        )
    for key in ["sets", "rep_min", "rep_max", "rest_seconds"]:
        item[key] = getattr(c, key)
    t["estimated_minutes"] = 6 + sum(
        i["sets"] * (1 + i["rest_seconds"] / 60) + 1 for i in t["items"]
    )
    errors = validate(p, json.loads(user.profile))
    if errors:
        raise HTTPException(422, errors)
    return persist(db, owned(db, user, p["id"], "program"), p)


@app.get("/research/search")
async def search_research(query: str, user: User = Depends(current)):
    """Retrieve publication metadata only; new studies are not auto-promoted to coaching evidence."""
    import httpx

    if not 3 <= len(query.strip()) <= 250:
        raise HTTPException(422, "Enter a research query of 3–250 characters")
    try:
        async with httpx.AsyncClient(timeout=12) as client:
            response = await client.get(
                "https://www.ebi.ac.uk/europepmc/webservices/rest/search",
                params={
                    "query": f"({query}) AND SRC:MED",
                    "format": "json",
                    "pageSize": 8,
                    "resultType": "core",
                },
            )
            response.raise_for_status()
            results = response.json()["resultList"]["result"]
        return [
            dict(
                id="epmc-" + str(r.get("pmid", r["id"])),
                title=r.get("title", "Untitled publication"),
                authors=r.get("authorString", "Authors unavailable"),
                year=r.get("pubYear"),
                journal=r.get("journalInfo", {}).get("journal", {}).get("title", ""),
                pmid=r.get("pmid"),
                doi=r.get("doi"),
                type=", ".join(r.get("pubTypeList", {}).get("pubType", [])),
                evidence="Not appraised",
                summary="Publication metadata retrieved from Europe PMC. Read the original publication; no automatic quality or claim appraisal has been performed.",
                limitations="Not part of the curated coaching corpus. Publication metadata alone does not establish evidence quality.",
                population="Not appraised",
                url=(
                    "https://pubmed.ncbi.nlm.nih.gov/" + str(r["pmid"]) + "/"
                    if r.get("pmid")
                    else "https://europepmc.org/article/MED/" + str(r["id"])
                ),
                topics=[],
            )
            for r in results
        ]
    except (httpx.HTTPError, KeyError, ValueError):
        raise HTTPException(
            503, "Europe PMC is unavailable. The curated library remains accessible."
        )
