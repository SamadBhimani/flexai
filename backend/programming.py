"""Deterministic scheduling, role coverage, time budgets and progression."""

from datetime import date, timedelta
from .catalog import EXERCISES, BY_ID

DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
BASE = [
    "flat_press",
    "incline_press",
    "vertical_pull",
    "wide_row",
    "close_row",
    "squat",
    "hinge",
    "leg_curl",
    "lateral",
    "curl",
    "hammer",
    "triceps",
    "calf",
    "leg_extension",
    "wrist",
    "abs",
    "adduction",
]
UPPER = [
    x
    for x in BASE
    if x
    not in ["squat", "hinge", "leg_curl", "calf", "leg_extension", "abs", "adduction"]
]
LOWER = ["squat", "hinge", "leg_curl", "leg_extension", "calf", "adduction", "abs"]
PUSH = ["flat_press", "incline_press", "lateral", "triceps"]
PULL = ["vertical_pull", "wide_row", "close_row", "curl", "hammer", "wrist"]
SPLITS = {
    1: ["Full Body"],
    2: ["Full Body"] * 2,
    3: ["Full Body"] * 3,
    4: ["Upper", "Lower"] * 2,
    5: ["Push", "Pull", "Legs", "Upper", "Lower"],
    6: ["Push", "Pull", "Legs"] * 2,
    7: ["Push", "Pull", "Legs"] * 2,
}


def generate(p):
    n = p.get("days", 3)
    labels = SPLITS[n]
    override = p.get("split", "Auto")
    if override == "Full Body":
        labels = ["Full Body"] * min(n, 6)
    elif override == "Upper / Lower":
        labels = (["Upper", "Lower"] * 4)[: min(n, 6)]
    elif override == "Push / Pull / Legs":
        labels = (["Push", "Pull", "Legs"] * 3)[: min(n, 6)]
    equipment = set(
        p.get("equipment", ["machine", "cable", "dumbbells", "barbell", "bodyweight"])
    )
    equipment.add("bodyweight")
    excluded = set(p.get("disliked", []))
    preferred = set(p.get("preferred", []))
    priorities = p.get("priorities", [])
    sets = 1 if labels == ["Full Body"] * 3 else 2
    # For the application default, FBEOD remains one repeated routine.
    full = all(x == "Full Body" for x in labels)
    minutes = p.get("duration", 60)
    budget = max(1, minutes - 6)
    templates = []
    omitted = []
    for label in dict.fromkeys(labels):
        roles = (
            BASE
            if label == "Full Body"
            else (
                UPPER
                if label == "Upper"
                else (
                    LOWER
                    if label in ["Lower", "Legs"]
                    else PUSH if label == "Push" else PULL
                )
            )
        )
        candidates = []
        for role in roles:
            available = [
                e
                for e in EXERCISES
                if e["role"] == role
                and set(e["equipment"]) <= equipment
                and e["id"] not in excluded
            ]
            available.sort(key=lambda e: (e["id"] not in preferred, EXERCISES.index(e)))
            if not available:
                omitted.append(
                    f"{label}: {role.replace('_',' ')} unavailable with selected equipment/preferences"
                )
                continue
            e = available[0]
            candidates.append(e)

        # Keep priority muscles early, preserving press/pull before arm isolations.
        def rank(e):
            base = roles.index(e["role"])
            priority = any(m in priorities for m in e["primary"])
            return (0 if priority else 1, base)

        candidates.sort(key=rank)
        for before, after in [
            ("flat_press", "triceps"),
            ("incline_press", "triceps"),
            ("vertical_pull", "curl"),
            ("wide_row", "hammer"),
        ]:
            a = next((e for e in candidates if e["role"] == before), None)
            b = next((e for e in candidates if e["role"] == after), None)
            if a and b and candidates.index(a) > candidates.index(b):
                candidates.remove(a)
                candidates.insert(candidates.index(b), a)
        items = []
        cost = 0
        for e in candidates:
            rest = 150 if e["secondary"] else 90
            t = sets * (1 + rest / 60) + 1
            if cost + t > budget:
                omitted.append(
                    f"{label}: {e['name']} optional / omitted to fit {minutes} minutes"
                )
                continue
            effort = p.get("effort", "0–1 RIR")
            if p.get("experience") == "Beginner" or (
                p.get("age") is not None and p["age"] < 18
            ):
                effort = "2–3 RIR; technique first"
            elif e["equipment"][0] in ["barbell", "dumbbells"] and e["role"] in [
                "squat",
                "hinge",
                "flat_press",
                "incline_press",
            ]:
                effort = "1–2 RIR; stop before technical failure"
            items.append(
                dict(
                    exercise_id=e["id"],
                    sets=sets,
                    rep_min=(
                        4
                        if p.get("goal") == "Strength"
                        and e["role"] in ["flat_press", "squat", "hinge"]
                        else 6
                    ),
                    rep_max=(
                        8
                        if p.get("goal") == "Strength"
                        and e["role"] in ["flat_press", "squat", "hinge"]
                        else 10
                    ),
                    rir=effort,
                    rest_seconds=rest,
                    reason=e["function"],
                )
            )
            cost += t
        templates.append(dict(name=label, items=items, estimated_minutes=cost + 6))
    preferred_days = p.get("preferred_days", [])[: len(labels)]
    defaults = {
        1: [0],
        2: [0, 3],
        3: [0, 2, 4],
        4: [0, 1, 3, 4],
        5: [0, 1, 2, 4, 5],
        6: [0, 1, 2, 3, 4, 5],
    }
    chosen = (
        sorted(set(preferred_days))
        if len(set(preferred_days)) == len(labels)
        else defaults[len(labels)]
    )
    schedule = [
        dict(
            day=DAYS[i],
            day_index=i,
            workout=labels[chosen.index(i)] if i in chosen else "Rest",
        )
        for i in range(7)
    ]
    rolling = full and n == 3 and p.get("schedule_mode") == "rolling"
    split = (
        "Full Body Every Other Day"
        if full and len(labels) == 3
        else "Full Body" if full else " / ".join(dict.fromkeys(labels))
    )
    program = dict(
        split=split,
        templates=templates,
        schedule=schedule,
        mode="rolling" if rolling else "fixed",
        anchor=p.get("schedule_anchor") or date.today().isoformat(),
        omitted=omitted,
        philosophy="Low volume, high effort is a starting preference, not a universal optimum. Failure is not required for hypertrophy.",
        validation=[],
    )
    program["validation"] = validate(program, p)
    return program


def validate(program, p):
    errors = []
    for t in program["templates"]:
        if not t["items"]:
            errors.append(
                f"{t['name']} has no compatible exercises; expand equipment or preferences."
            )
        if t["estimated_minutes"] > p.get("duration", 60):
            errors.append("Session exceeds available duration")
        ids = [x["exercise_id"] for x in t["items"]]
        if len(ids) != len(set(ids)):
            errors.append("Duplicate exercise")
        for item in t["items"]:
            if item["exercise_id"] not in BY_ID:
                errors.append("Unknown exercise")
                continue
            e = BY_ID[item["exercise_id"]]
            if not set(e["equipment"]) <= set(p.get("equipment", []) + ["bodyweight"]):
                errors.append("Equipment mismatch")
            if e["id"] in p.get("disliked", []):
                errors.append("Excluded exercise selected")
            if (
                not 1 <= item["sets"] <= 6
                or not 1 <= item["rep_min"] <= item["rep_max"] <= 50
            ):
                errors.append("Invalid prescription")
    if program["split"] == "Full Body Every Other Day":
        if len(program["templates"]) != 1 or any(
            i["sets"] != 1 for i in program["templates"][0]["items"]
        ):
            errors.append("FBEOD must use one repeated one-set routine")
    return errors


def volume(program):
    result = {}
    for t in program["templates"]:
        freq = (
            3.5
            if program["mode"] == "rolling"
            else sum(d["workout"] == t["name"] for d in program["schedule"])
        )
        for item in t["items"]:
            e = BY_ID[item["exercise_id"]]
            for kind, muscles in [
                ("direct", e["primary"]),
                ("indirect_estimate", e["secondary"]),
            ]:
                for m in muscles:
                    row = result.setdefault(m, dict(direct=0, indirect_estimate=0))
                    row[kind] += (
                        item["sets"]
                        * freq
                        * (0.5 if kind == "indirect_estimate" else 1)
                    )
    return result


def progression(history, rep_max=10):
    working = [s for s in history if not s.get("warmup")]
    if not working:
        return dict(
            action="Establish baseline",
            reason="Log a comfortable starting load, repetitions, and effort.",
        )
    recent = working[-1]
    if (
        len(working) >= 3
        and all(working[i]["weight"] == recent["weight"] for i in [-1, -2, -3])
        and working[-1]["reps"] < working[-2]["reps"] < working[-3]["reps"]
    ):
        return dict(
            action="Review recovery",
            reason="Repeated decreases at the same load. Check rest, sleep, effort and exercise order; the cause is unknown. Keep routine changes optional.",
        )
    if (
        recent["reps"] >= rep_max
        and recent.get("rir") is not None
        and recent["rir"] <= 2
    ):
        return dict(
            action="Consider a small increase",
            reason="Top of the rep range reached at high effort. Use the smallest practical increment next session.",
        )
    return dict(
        action="Keep the load",
        reason="Build repetitions within the target range. One difficult session does not justify changing your routine.",
    )
