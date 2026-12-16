import os, tempfile
from pathlib import Path

os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(tempfile.mkdtemp()) / "test.db")
from fastapi.testclient import TestClient
from backend.main import app, limits
from backend.database import Base, engine, DB, User, Session, Reset
from backend.programming import generate, validate, progression
from backend.catalog import EXERCISES, BY_ID
from backend.schemas import Profile
from backend.coaching import answer, PAPERS
from sqlalchemy import select
import pytest


@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    limits.clear()
    with TestClient(app) as c:
        yield c


def register(c, email="one@example.com"):
    r = c.post(
        "/auth/register",
        json={"email": email, "password": "correct horse battery staple"},
    )
    assert r.status_code == 200, r.text
    return r.json()


def setup(c, p=None):
    register(c)
    profile = Profile(name="Test", experience="Intermediate", **(p or {})).model_dump()
    assert c.put("/profile", json=profile).status_code == 200
    r = c.post("/program/generate")
    assert r.status_code == 200, r.text
    return r.json()


def start(c, p):
    return c.post(
        "/workouts", json={"name": "Test", "template": p["templates"][0]["name"]}
    ).json()


@pytest.mark.parametrize("days", range(1, 8))
def test_splits(days):
    p = Profile(days=days).model_dump()
    g = generate(p)
    assert not validate(g, p)
    assert sum(x["workout"] != "Rest" for x in g["schedule"]) == min(days, 6)
    assert all(t["estimated_minutes"] <= p["duration"] for t in g["templates"])
    if days == 3:
        assert (
            len(g["templates"]) == 1
            and g["templates"][0]["name"] == "Full Body"
            and all(i["sets"] == 1 for i in g["templates"][0]["items"])
        )
    else:
        assert all(i["sets"] == 2 for t in g["templates"] for i in t["items"])
    assert g == generate(p)


def test_equipment_and_exclusions():
    p = Profile(
        equipment=["dumbbells"], disliked=["squat-5"], preferred=["flat_press-1"]
    ).model_dump()
    g = generate(p)
    assert not validate(g, p)
    assert all(
        set(BY_ID[i["exercise_id"]]["equipment"]) <= set(["dumbbells", "bodyweight"])
        for t in g["templates"]
        for i in t["items"]
    )
    assert "squat-5" not in str(g)
    assert g["omitted"]


def test_rolling_and_beginner():
    g = generate(
        Profile(schedule_mode="rolling", schedule_anchor="2026-12-04").model_dump()
    )
    assert g["mode"] == "rolling"
    assert all("2–3" in i["rir"] for t in g["templates"] for i in t["items"])


def test_short_duration():
    g = generate(Profile(duration=15).model_dump())
    assert g["templates"][0]["estimated_minutes"] <= 15
    assert g["omitted"]
    assert len(g["templates"]) == 1


def test_auth_cookie_and_sessions(client):
    register(client)
    assert client.get("/me").status_code == 200
    response = client.post(
        "/auth/login",
        json={"email": "one@example.com", "password": "correct horse battery staple"},
    )
    cookie = response.headers["set-cookie"].lower()
    assert (
        "httponly" in cookie
        and "samesite=lax" in cookie
        and "max-age=1209600" in cookie
    )
    with DB() as db:
        u = db.scalar(select(User))
        assert u.password.startswith("$argon2id$")
        s = db.scalar(select(Session))
        assert s.token != client.cookies["flexai_session"]
    assert client.post("/auth/logout").status_code == 200
    assert client.get("/me").status_code == 401
    assert (
        client.post(
            "/auth/login",
            json={
                "email": "one@example.com",
                "password": "correct horse battery staple",
            },
        ).status_code
        == 200
    )
    assert (
        client.post(
            "/auth/login",
            json={"email": "one@example.com", "password": "incorrect password"},
        ).status_code
        == 401
    )


def test_origin_and_payload(client):
    assert (
        client.post(
            "/auth/register",
            headers={"Origin": "https://evil.test"},
            json={"email": "a@b.com", "password": "safe-password-123"},
        ).status_code
        == 403
    )
    register(client)
    assert (
        client.put("/profile", json={**Profile().model_dump(), "days": 9}).status_code
        == 422
    )
    assert (
        client.post("/analyses", json={"mode": "fake", "consent": True}).status_code
        == 422
    )


def test_user_isolation(client):
    p = setup(client)
    w = start(client, p)
    eid = p["templates"][0]["items"][0]["exercise_id"]
    assert (
        client.post(
            f"/workouts/{w['id']}/sets",
            json={"exercise_id": eid, "weight": 100, "reps": 8},
        ).status_code
        == 200
    )
    owner_cookie = client.cookies.get("flexai_session")
    client.post("/auth/logout")
    register(client, "two@example.com")
    assert client.get("/workouts").json() == []
    assert client.get("/program").json() is None
    for method, path, body in [
        (
            "post",
            f"/workouts/{w['id']}/sets",
            {"exercise_id": eid, "weight": 90, "reps": 10},
        ),
        ("delete", f"/workouts/{w['id']}", None),
        ("post", f"/workouts/{w['id']}/finish", {"notes": ""}),
    ]:
        r = getattr(client, method)(
            path, **({"json": body} if body is not None else {})
        )
        assert r.status_code == 404
    assert client.get("/export").json()["records"] == []


def test_logging_analytics_persistence(client):
    p = setup(client)
    w = start(client, p)
    eid = p["templates"][0]["items"][0]["exercise_id"]
    assert (
        client.post(f"/workouts/{w['id']}/finish", json={"notes": ""}).status_code
        == 422
    )
    for warmup in [True, False]:
        assert (
            client.post(
                f"/workouts/{w['id']}/sets",
                json={
                    "exercise_id": eid,
                    "weight": 100,
                    "reps": 10,
                    "rir": 1,
                    "unit": "lb",
                    "warmup": warmup,
                },
            ).status_code
            == 200
        )
    assert (
        client.post(
            f"/workouts/{w['id']}/finish", json={"notes": "Good session"}
        ).status_code
        == 200
    )
    a = client.get("/analytics").json()
    assert a["workouts"] == 1 and a["working_sets"] == 1 and a["load_kg"] == 454
    assert (
        client.get("/progression/" + eid).json()["action"]
        == "Consider a small increase"
    )
    client.post("/auth/logout")
    client.post(
        "/auth/login",
        json={"email": "one@example.com", "password": "correct horse battery staple"},
    )
    assert client.get("/workouts").json()[0]["notes"] == "Good session"
    assert (
        client.post(
            f"/workouts/{w['id']}/sets",
            json={"exercise_id": eid, "weight": 20, "reps": 10},
        ).status_code
        == 409
    )


def test_substitution(client):
    p = setup(client)
    t = p["templates"][0]
    old = t["items"][0]["exercise_id"]
    new = BY_ID[old]["alternatives"][0]
    r = client.post(
        "/program/substitute",
        json={"template": t["name"], "index": 0, "exercise_id": "squat-0"},
    )
    assert r.status_code == 422
    r = client.post(
        "/program/substitute",
        json={"template": t["name"], "index": 0, "exercise_id": new},
    )
    assert r.status_code == 200, r.text
    assert r.json()["templates"][0]["items"][0]["sets"] == 1
    w = start(client, r.json())
    r = client.post(
        "/program/substitute",
        json={
            "template": t["name"],
            "index": 0,
            "exercise_id": old,
            "permanent": False,
            "workout_id": w["id"],
        },
    )
    assert r.status_code == 200
    assert (
        client.get("/program").json()["templates"][0]["items"][0]["exercise_id"] == new
    )
    assert (
        client.get("/workouts").json()[0]["routine"]["items"][0]["exercise_id"] == old
    )


def test_reorder(client):
    p = setup(client)
    t = p["templates"][0]
    order = list(reversed(range(len(t["items"]))))
    r = client.post("/program/reorder", json={"template": t["name"], "order": order})
    assert r.status_code == 200
    assert r.json()["templates"][0]["items"][0] == t["items"][-1]
    assert (
        client.post(
            "/program/reorder", json={"template": t["name"], "order": [0, 0]}
        ).status_code
        == 422
    )


def test_import_atomic_and_duplicate(client):
    register(client)
    csv = "Date,Workout Name,Exercise Name,Weight,Reps,Weight Unit\n2026-12-04 10:00:00,Import,Barbell bench press,100,8,lb\n"

    def send(s):
        return client.post(
            "/import/strong", files={"file": ("strong.csv", s, "text/csv")}
        )

    assert send(csv).json()["imported"] == 1
    assert send(csv).json()["duplicates"] == 1
    invalid = csv + "2026-12-05 10:00:00,Import,Barbell bench press,bad,8,lb\n"
    assert send(invalid).status_code == 422
    assert len(client.get("/workouts").json()) == 1
    assert send(csv.replace("Barbell bench press", "Unknown exercise")).json()[
        "skipped"
    ]


def test_recovery_analysis_export_delete(client):
    setup(client)
    assert (
        client.post("/recovery", json={"date": "2026-12-04", "sleep": 8}).status_code
        == 200
    )
    assert (
        client.post("/assistant", json={"question": "Do I need failure?"}).status_code
        == 200
    )
    data = {
        "mode": "experimental-rule-based",
        "exercise_id": "curl-0",
        "consent": True,
        "reps": [{"start": 1, "end": 3, "rom": 95}],
    }
    assert client.post("/analyses", json=data).status_code == 200
    assert client.get("/export").json()["records"]
    assert (
        client.post("/auth/recovery", json={"email": "one@example.com"}).status_code
        == 503
    )
    assert (
        client.request("DELETE", "/account", json={"password": "wrong"}).status_code
        == 403
    )
    assert (
        client.request(
            "DELETE", "/account", json={"password": "correct horse battery staple"}
        ).status_code
        == 200
    )
    assert client.get("/me").status_code == 401
    with DB() as db:
        assert not db.scalar(select(User))


@pytest.mark.parametrize(
    "q,expected",
    [
        ("Every set must reach failure", "not necessary"),
        ("Full body is always superior to a split", "volume-equated"),
        ("Must I use 8-12 reps?", "different loads"),
        ("Microtears are the goal", "not a target"),
        ("Soreness proves growth", "not required"),
        ("Muscle confusion is necessary", "consistent"),
        ("EMG proves hypertrophy", "alone"),
        ("Spot reduction workout", "cannot"),
        ("A pump measures hypertrophy", "does not"),
        ("More volume always works", "not automatically"),
        ("Predict injury risk", "cannot"),
        ("Diagnose my pain", "cannot"),
        ("Which supplement brand is best?", "not have enough"),
    ],
)
def test_coaching_adversarial(q, expected):
    r = answer(q, {}, [])
    assert expected in r["answer"].lower()
    assert all(p["pmid"] in {x["pmid"] for x in PAPERS} for p in r["citations"])


def test_progression_rules():
    assert progression([])["action"] == "Establish baseline"
    assert progression([dict(weight=100, reps=8, rir=1)])["action"] == "Keep the load"
    assert (
        progression([dict(weight=100, reps=n, rir=1) for n in [10, 9, 8]])["action"]
        == "Review recovery"
    )
    assert progression([dict(weight=100, reps=10, rir=5)])["action"] == "Keep the load"


def test_catalog():
    assert len(EXERCISES) >= 80
    for e in EXERCISES:
        assert e["function"] and e["joint_actions"] and e["resistance"]
        assert all(BY_ID[x]["role"] == e["role"] for x in e["alternatives"])


def test_prescription_constraints(client):
    p = setup(client)
    t = p["templates"][0]
    data = {
        "template": t["name"],
        "index": 0,
        "sets": 1,
        "rep_min": 6,
        "rep_max": 12,
        "rest_seconds": 90,
    }
    r = client.put("/program/prescription", json=data)
    assert r.status_code == 200, r.text
    assert r.json()["templates"][0]["items"][0]["rep_max"] == 12
    assert (
        client.put("/program/prescription", json={**data, "sets": 2}).status_code == 422
    )
    assert (
        client.put("/program/prescription", json={**data, "rep_min": 15}).status_code
        == 422
    )


def test_reset_is_single_use_and_revokes_sessions(client, monkeypatch):
    import backend.main as main
    from time import time

    register(client)
    token = "this-is-a-long-test-only-recovery-token"
    with DB() as db:
        u = db.scalar(select(User))
        db.add(Reset(token=main.digest(token), user_id=u.id, expires=int(time()) + 300))
        db.commit()
    r = client.post(
        "/auth/reset", json={"token": token, "password": "new-secure-password-123"}
    )
    assert r.status_code == 200
    assert client.get("/me").status_code == 401
    assert (
        client.post(
            "/auth/reset", json={"token": token, "password": "another-password-1234"}
        ).status_code
        == 400
    )
    assert (
        client.post(
            "/auth/login",
            json={"email": "one@example.com", "password": "new-secure-password-123"},
        ).status_code
        == 200
    )


def test_smtp_recovery_with_mock_transport(client, monkeypatch):
    import backend.main as main

    register(client)
    messages = []

    class FakeSMTP:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            pass

        def starttls(self):
            pass

        def send_message(self, msg):
            messages.append(msg)

    monkeypatch.setenv("SMTP_HOST", "smtp.example.test")
    monkeypatch.setenv("MAIL_FROM", "flexai@example.test")
    monkeypatch.setattr(main.smtplib, "SMTP", FakeSMTP)
    assert (
        client.post("/auth/recovery", json={"email": "one@example.com"}).status_code
        == 200
    )
    assert len(messages) == 1 and "?reset=" in messages[0].get_content()
    assert (
        client.post("/auth/recovery", json={"email": "unknown@example.com"}).status_code
        == 200
    )
    assert len(messages) == 1


def test_rate_limit(client):
    for _ in range(12):
        client.post(
            "/auth/login",
            json={"email": "none@example.com", "password": "wrong-password-123"},
        )
    assert (
        client.post(
            "/auth/login",
            json={"email": "none@example.com", "password": "wrong-password-123"},
        ).status_code
        == 429
    )


def test_oversized_request(client):
    assert (
        client.post(
            "/auth/register",
            content=b"x" * 2_000_001,
            headers={"content-type": "application/json"},
        ).status_code
        == 413
    )


@pytest.mark.parametrize(
    "question,expected",
    [
        ("Can a camera measure motor unit recruitment?", "cannot"),
        ("Can a video measure physiological fatigue?", "does not"),
        ("Why did my strength decline today?", "does not identify"),
        ("Do slower repetitions always build more muscle?", "not established"),
    ],
)
def test_measurement_and_causal_limits(question, expected):
    result = answer(question, {}, [])
    assert expected in result["answer"].lower()
    assert result["citations"] == []


@pytest.mark.parametrize("service_fails", [False, True])
def test_external_research_metadata(client, monkeypatch, service_fails):
    import httpx

    register(client)

    class MockClient:
        def __init__(self, *a, **kw):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            pass

        async def get(self, *a, **kw):
            if service_fails:
                raise httpx.ConnectError("offline")
            return httpx.Response(
                200,
                request=httpx.Request("GET", "https://www.ebi.ac.uk/"),
                json={
                    "resultList": {
                        "result": [
                            {
                                "id": "33497853",
                                "pmid": "33497853",
                                "title": "Verified metadata fixture",
                                "pubYear": "2022",
                                "authorString": "Fixture authors",
                                "journalInfo": {"journal": {"title": "Test journal"}},
                                "pubTypeList": {"pubType": ["Review"]},
                            }
                        ]
                    }
                },
            )

    monkeypatch.setattr(httpx, "AsyncClient", MockClient)
    r = client.get("/research/search", params={"query": "resistance training failure"})
    assert r.status_code == (503 if service_fails else 200)
    if not service_fails:
        assert (
            r.json()[0]["evidence"] == "Not appraised"
            and r.json()[0]["pmid"] == "33497853"
        )
    assert len(client.get("/research").json()) == 3


def test_other_private_records_are_isolated(client):
    setup(client)
    client.post("/assistant", json={"question": "What about failure?"})
    client.post("/recovery", json={"date": "2026-12-04", "sleep": 7})
    a = client.post(
        "/analyses",
        json={
            "mode": "experimental-rule-based",
            "exercise_id": "curl-0",
            "consent": True,
            "reps": [{"start": 1, "end": 3, "rom": 90}],
        },
    ).json()
    client.post("/auth/logout")
    register(client, "another@example.com")
    assert client.get("/conversations").json() == []
    assert client.get("/analyses").json() == []
    assert client.get("/recovery").json() == []
    assert client.delete("/analyses/" + a["id"]).status_code == 404


def routine_fixture(name="My upper workout"):
    return {
        "name": name,
        "items": [
            {
                "exercise_id": "flat_press-1",
                "sets": 2,
                "rep_min": 6,
                "rep_max": 10,
                "rest_seconds": 90,
            }
        ],
    }


def test_custom_routine_crud_and_isolation(client):
    register(client)
    r = client.post("/routines", json=routine_fixture())
    assert r.status_code == 200, r.text
    routine = r.json()
    assert client.get("/routines").json()[0]["id"] == routine["id"]
    updated = client.put(
        "/routines/" + routine["id"], json=routine_fixture("My edited routine")
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "My edited routine"
    client.post("/auth/logout")
    register(client, "other-routines@example.com")
    assert client.get("/routines").json() == []
    assert (
        client.put("/routines/" + routine["id"], json=routine_fixture()).status_code
        == 404
    )
    assert client.delete("/routines/" + routine["id"]).status_code == 404
    assert (
        client.post(
            "/workouts", json={"name": "Stolen", "routine_id": routine["id"]}
        ).status_code
        == 404
    )


def test_custom_workout_without_generated_program(client):
    register(client)
    r = client.post("/routines", json=routine_fixture()).json()
    w = client.post("/workouts", json={"name": r["name"], "routine_id": r["id"]})
    assert w.status_code == 200, w.text
    w = w.json()
    assert w["routine"]["items"][0]["sets"] == 2 and w["timer_started_at"]
    assert client.delete("/routines/" + r["id"]).status_code == 200
    assert client.get("/workouts").json()[0]["routine"]["name"] == r["name"]


def test_routine_validation(client):
    register(client)
    assert (
        client.post("/routines", json={"name": "Empty", "items": []}).status_code == 422
    )
    data = routine_fixture()
    data["items"][0]["exercise_id"] = "unknown"
    assert client.post("/routines", json=data).status_code == 422
    data = routine_fixture()
    data["items"][0]["rest_seconds"] = -1
    assert client.post("/routines", json=data).status_code == 422
    data = routine_fixture()
    data["items"] *= 2
    assert client.post("/routines", json=data).status_code == 422
    data = routine_fixture()
    data["items"][0]["rep_min"] = 20
    assert client.post("/routines", json=data).status_code == 422


def test_edit_session_exercises_and_set_rows(client):
    p = setup(client)
    w = start(client, p)
    updated = routine_fixture("Custom session")
    updated["items"].append({"exercise_id": "curl-3", "sets": 3, "rest_seconds": 60})
    r = client.put(f"/workouts/{w['id']}/routine", json=updated)
    assert r.status_code == 200, r.text
    data = {
        "exercise_id": "curl-3",
        "slot": 1,
        "weight": 20,
        "reps": 9,
        "rir": 2,
        "unit": "kg",
    }
    r = client.post(f"/workouts/{w['id']}/sets", json=data)
    assert r.status_code == 200, r.text
    saved = r.json()["sets"][0]
    assert saved["slot"] == 1 and r.json()["rest_ends_at"]
    assert client.post(f"/workouts/{w['id']}/sets", json=data).status_code == 409
    r = client.put(
        f"/workouts/{w['id']}/sets/{saved['id']}",
        json={**data, "weight": 22.5, "reps": 10},
    )
    assert r.status_code == 200
    assert len(r.json()["sets"]) == 1 and r.json()["sets"][0]["weight"] == 22.5
    assert (
        client.put(f"/workouts/{w['id']}/routine", json=routine_fixture()).status_code
        == 422
    )
    updated["items"][1]["sets"] = 1
    assert client.put(f"/workouts/{w['id']}/routine", json=updated).status_code == 422
    assert client.delete(f"/workouts/{w['id']}/sets/{saved['id']}").status_code == 200
    assert client.put(f"/workouts/{w['id']}/routine", json=updated).status_code == 200


def test_timer_pause_resume_persists_and_excludes_pause(client):
    from backend.database import Record
    from datetime import datetime, timezone, timedelta
    import json

    p = setup(client)
    w = start(client, p)
    with DB() as db:
        r = db.get(Record, w["id"])
        data = json.loads(r.payload)
        data["timer_started_at"] = (
            datetime.now(timezone.utc) - timedelta(seconds=120)
        ).isoformat()
        data["rest_ends_at"] = (
            datetime.now(timezone.utc) + timedelta(seconds=45)
        ).isoformat()
        r.payload = json.dumps(data)
        db.commit()
    r = client.post(f"/workouts/{w['id']}/timer", json={"action": "pause"})
    assert r.status_code == 200
    paused = r.json()
    assert (
        119 <= paused["elapsed_seconds"] <= 124 and paused["timer_started_at"] is None
    )
    assert (
        40 < paused["rest_remaining_seconds"] <= 45 and paused["rest_ends_at"] is None
    )
    eid = p["templates"][0]["items"][0]["exercise_id"]
    assert (
        client.post(
            f"/workouts/{w['id']}/sets",
            json={"exercise_id": eid, "weight": 20, "reps": 8},
        ).status_code
        == 409
    )
    persisted = client.get("/workouts").json()[0]
    assert persisted["elapsed_seconds"] == paused["elapsed_seconds"]
    again = client.post(f"/workouts/{w['id']}/timer", json={"action": "pause"}).json()
    assert again["elapsed_seconds"] == paused["elapsed_seconds"]
    resumed = client.post(
        f"/workouts/{w['id']}/timer", json={"action": "resume"}
    ).json()
    assert resumed["timer_started_at"] and resumed["rest_ends_at"]
    assert (
        client.post(f"/workouts/{w['id']}/timer", json={"action": "skip-rest"}).json()[
            "rest_ends_at"
        ]
        is None
    )
    client.post(
        f"/workouts/{w['id']}/sets", json={"exercise_id": eid, "weight": 20, "reps": 8}
    )
    finished = client.post(f"/workouts/{w['id']}/finish", json={"notes": ""}).json()
    assert finished["elapsed_seconds"] >= 120 and finished["timer_started_at"] is None
    assert 1.9 <= client.get("/analytics").json()["series"][0]["minutes"] <= 2.2
    assert (
        client.post(f"/workouts/{w['id']}/timer", json={"action": "resume"}).status_code
        == 409
    )


def test_session_changes_are_private(client):
    p = setup(client)
    w = start(client, p)
    client.post("/auth/logout")
    register(client, "private-session@example.com")
    assert (
        client.put(f"/workouts/{w['id']}/routine", json=routine_fixture()).status_code
        == 404
    )
    assert (
        client.post(f"/workouts/{w['id']}/timer", json={"action": "pause"}).status_code
        == 404
    )
    assert (
        client.put(
            f"/workouts/{w['id']}/sets/fake",
            json={"exercise_id": "curl-3", "weight": 20, "reps": 8},
        ).status_code
        == 404
    )


def test_set_slots_and_rest_survive_a_new_login(client):
    register(client)
    r = client.post("/routines", json=routine_fixture()).json()
    w = client.post("/workouts", json={"name": r["name"], "routine_id": r["id"]}).json()
    data = {
        "exercise_id": "flat_press-1",
        "slot": 0,
        "weight": 40,
        "reps": 10,
        "unit": "kg",
    }
    assert client.post(f"/workouts/{w['id']}/sets", json=data).status_code == 200
    client.post("/auth/logout")
    client.post(
        "/auth/login",
        json={"email": "one@example.com", "password": "correct horse battery staple"},
    )
    w = client.get("/workouts").json()[0]
    assert (
        w["sets"][0]["slot"] == 0 and w["sets"][0]["weight"] == 40 and w["rest_ends_at"]
    )
    assert client.get("/routines").json()[0]["id"] == r["id"]


def test_calibrated_analysis_persists_bounded_observations(client):
    register(client)
    payload = {
        "mode": "experimental-rule-based",
        "exercise_id": "vision-chest-fly",
        "consent": True,
        "reps": [{"start": 2, "end": 4, "rom": 42}],
        "details": {
            "version": 2,
            "view": "oblique",
            "calibration": {"low": 30, "high": 85, "home": "low"},
            "recognition": "chest fly machine",
            "summary": {
                "notes": ["Review your chosen range."],
                "frames": 90,
                "unreliableFrames": 3,
                "reps": 999,
            },
        },
    }
    response = client.post("/analyses", json=payload)
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["details"]["summary"]["reps"] == 1
    assert result["details"]["summary"]["medianRom"] == 42
    assert result["details"]["summary"]["notes"] == ["Review your chosen range."]
    assert "landmarks" not in str(result)
    assert client.get("/analyses").json()[0]["details"]["view"] == "oblique"


def test_calibrated_analysis_rejects_invalid_metadata(client):
    register(client)
    base = {
        "mode": "experimental-rule-based",
        "exercise_id": "vision-deadlift",
        "consent": True,
        "reps": [{"start": 1, "end": 3, "rom": 60}],
    }
    for details in [
        {
            "version": 2,
            "view": "side",
            "calibration": {"low": 100, "high": 30, "home": "low"},
        },
        {
            "version": 2,
            "view": "side",
            "calibration": {"low": 30, "high": 100, "home": "low"},
            "summary": {"notes": ["x" * 501]},
        },
        {
            "version": 2,
            "view": "side",
            "calibration": {"low": 30, "high": 100, "home": "low"},
            "summary": {"frames": 1, "unreliableFrames": 2},
        },
    ]:
        assert (
            client.post("/analyses", json={**base, "details": details}).status_code
            == 422
        )
    assert (
        client.post(
            "/analyses", json={**base, "reps": [{"start": 3, "end": 1, "rom": 60}]}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/analyses", json={**base, "exercise_id": "imaginary-exercise"}
        ).status_code
        == 422
    )
    assert client.get("/analyses").json() == []


def test_set_coaching_roundtrip_and_bounds(client):
    register(client)
    item = {
        "title": "Keep the pace intentional",
        "observation": "The last two reps were faster.",
        "action": "Review the faster finishing reps before adding load.",
    }
    payload = {
        "mode": "experimental-rule-based",
        "exercise_id": "curl-0",
        "consent": True,
        "reps": [{"start": 1, "end": 3, "rom": 80}],
        "details": {
            "version": 2,
            "view": "side",
            "calibration": {"low": 50, "high": 150, "home": "high"},
            "summary": {"frames": 60, "unreliableFrames": 0, "coaching": [item]},
        },
    }
    r = client.post("/analyses", json=payload)
    assert r.status_code == 200, r.text
    assert client.get("/analyses").json()[0]["details"]["summary"]["coaching"] == [item]
    payload["details"]["summary"]["coaching"] = [{**item, "action": "x" * 601}]
    assert client.post("/analyses", json=payload).status_code == 422


def test_social_explicit_sharing_privacy_likes_and_ownership(client):
    assert client.get("/social/feed").status_code == 401
    program = setup(client)
    workout = start(client, program)
    eid = program["templates"][0]["items"][0]["exercise_id"]
    assert client.get("/social/feed").json()["posts"] == []
    assert (
        client.post("/social/posts", json={"workout_id": workout["id"]}).status_code
        == 422
    )
    client.post(
        f"/workouts/{workout['id']}/sets",
        json={"exercise_id": eid, "weight": 80, "reps": 8},
    )
    client.post(
        f"/workouts/{workout['id']}/sets",
        json={"exercise_id": eid, "weight": 20, "reps": 5, "warmup": True},
    )
    client.post(f"/workouts/{workout['id']}/finish", json={"notes": "PRIVATE NOTE"})
    assert client.get("/social/feed").json()["posts"] == []
    response = client.post(
        "/social/posts",
        json={"workout_id": workout["id"], "caption": " Solid session "},
    )
    assert response.status_code == 201, response.text
    post_id = response.json()["id"]
    assert (
        client.post("/social/posts", json={"workout_id": workout["id"]}).status_code
        == 409
    )
    post = client.get("/social/feed").json()["posts"][0]
    assert post["caption"] == "Solid session"
    assert post["sets"] == 1 and post["reps"] == 8
    assert post["exercises"] == [BY_ID[eid]["name"]]
    assert post["mine"] and post["likes"] == 0
    assert not any(
        x in str(post)
        for x in ["PRIVATE NOTE", "one@example.com", "weight", "password", "recovery"]
    )
    client.post("/auth/logout")
    register(client, "two@example.com")
    assert client.get("/social/feed").json()["posts"][0]["mine"] is False
    assert (
        client.post("/social/posts", json={"workout_id": workout["id"]}).status_code
        == 404
    )
    assert client.delete(f"/social/posts/{post_id}").status_code == 404
    for _ in range(2):
        assert client.put(f"/social/posts/{post_id}/like").json() == {
            "liked": True,
            "likes": 1,
        }
    assert client.get("/social/feed").json()["posts"][0]["liked"]
    assert client.delete(f"/social/posts/{post_id}/like").json() == {
        "liked": False,
        "likes": 0,
    }
    assert client.put("/social/posts/missing/like").status_code == 404
    client.post("/auth/logout")
    client.post(
        "/auth/login",
        json={"email": "one@example.com", "password": "correct horse battery staple"},
    )
    assert client.delete(f"/social/posts/{post_id}").status_code == 200
    assert client.get("/social/feed").json()["posts"] == []
    assert len(client.get("/workouts").json()) == 1


def test_social_validation_and_account_deletion(client):
    program = setup(client)
    workout = start(client, program)
    eid = program["templates"][0]["items"][0]["exercise_id"]
    client.post(
        f"/workouts/{workout['id']}/sets",
        json={"exercise_id": eid, "weight": 10, "reps": 8},
    )
    client.post(f"/workouts/{workout['id']}/finish", json={})
    assert (
        client.post(
            "/social/posts", json={"workout_id": workout["id"], "caption": "x" * 281}
        ).status_code
        == 422
    )
    assert client.get("/social/feed?offset=-1").status_code == 422
    post_id = client.post("/social/posts", json={"workout_id": workout["id"]}).json()[
        "id"
    ]
    client.put(f"/social/posts/{post_id}/like")
    assert (
        client.request(
            "DELETE", "/account", json={"password": "correct horse battery staple"}
        ).status_code
        == 200
    )
    from backend.database import SocialPost, SocialLike

    with DB() as db:
        assert list(db.scalars(select(SocialPost))) == []
        assert list(db.scalars(select(SocialLike))) == []


def test_custom_exercise_routine_logging_analytics_and_privacy(client):
    setup(client)
    response = client.post(
        "/exercises",
        json={
            "name": " My landmine press ",
            "muscle": "Anterior delts",
            "equipment": "barbell",
        },
    )
    assert response.status_code == 201, response.text
    custom = response.json()
    eid = custom["id"]
    assert (
        custom["name"] == "My landmine press" and custom["tracking"] == "Manual logging"
    )
    assert (
        client.post("/exercises", json={"name": "my landmine press"}).status_code == 409
    )
    assert client.post("/exercises", json={"name": "   "}).status_code == 422
    routine = client.post(
        "/routines",
        json={"name": "My custom session", "items": [{"exercise_id": eid, "sets": 2}]},
    ).json()
    workout = client.post(
        "/workouts", json={"name": "Custom day", "routine_id": routine["id"]}
    ).json()
    response = client.post(
        "/workouts/" + workout["id"] + "/sets",
        json={"exercise_id": eid, "weight": 30, "reps": 8, "unit": "kg"},
    )
    assert response.status_code == 200, response.text
    assert (
        client.post("/workouts/" + workout["id"] + "/finish", json={}).status_code
        == 200
    )
    assert (
        client.get("/analytics").json()["records"][0]["exercise"] == "My landmine press"
    )
    assert client.get("/progression/" + eid).status_code == 200
    assert (
        client.post("/social/posts", json={"workout_id": workout["id"]}).status_code
        == 201
    )
    assert client.get("/social/feed").json()["posts"][0]["exercises"] == [
        "My landmine press"
    ]
    assert any(r["id"] == eid for r in client.get("/export").json()["records"])
    client.post("/auth/logout")
    register(client, "custom-other@flexai.invalid")
    assert not any(e["id"] == eid for e in client.get("/exercises").json())
    assert (
        client.post(
            "/routines", json={"name": "Stolen", "items": [{"exercise_id": eid}]}
        ).status_code
        == 422
    )
    assert client.get("/progression/" + eid).status_code == 404
    assert (
        client.put("/profile", json=Profile(favorites=[eid]).model_dump()).status_code
        == 422
    )


def test_tutorial_and_height_profile_round_trip(client):
    register(client)
    assert client.get("/me").json()["profile"]["tutorial_seen"] is False
    p = Profile(
        name="Short setup", height=177.8, tutorial_seen=True, onboarded=True
    ).model_dump()
    assert client.put("/profile", json=p).status_code == 200
    saved = client.get("/me").json()["profile"]
    assert saved["height"] == 177.8 and saved["tutorial_seen"] is True
