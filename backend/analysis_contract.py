"""Versioned, bounded persistence of client-observed movement data, never model grades."""
import math
from statistics import median

FORM_ROLE_VIEWS = {"flat_press":"side", "incline_press":"side", "vertical_pull":"side", "wide_row":"side", "close_row":"side", "triceps":"side", "overhead_triceps":"side", "shoulder_press":"front", "lateral":"front", "rear_delt":"oblique", "curl":"side", "hammer":"side", "squat":"side", "hinge":"side", "leg_curl":"side", "leg_extension":"side", "calf":"side", "bent_calf":"side", "abs":"side", "reverse_abs":"side"}

EXTRA_IDS = {"vision-chest-fly", "vision-deadlift", "vision-decline-press", "vision-leg-raises", "vision-dips"}

def analysis_details(raw, reps):
    if not isinstance(raw, dict) or raw.get("version") != 2:
        raise ValueError("Unsupported analysis detail version")
    view = raw.get("view")
    if view not in {"front", "side", "oblique"}:
        raise ValueError("Invalid camera view")
    calibration = raw.get("calibration")
    if not isinstance(calibration, dict):
        raise ValueError("A calibrated range is required")
    low, high = calibration.get("low"), calibration.get("high")
    if any(type(v) not in (int, float) or not math.isfinite(v) for v in (low, high)) or not 0 <= low < high <= 180 or calibration.get("home") not in {"low", "high"}:
        raise ValueError("Invalid calibrated range")
    summary = raw.get("summary") or {}
    if not isinstance(summary, dict):
        raise ValueError("Invalid analysis summary")
    notes = summary.get("notes", [])
    if not isinstance(notes, list) or len(notes) > 8 or any(not isinstance(n, str) or len(n) > 500 for n in notes):
        raise ValueError("Invalid written observations")
    coaching = summary.get("coaching", [])
    if not isinstance(coaching, list) or len(coaching) > 4:
        raise ValueError("Invalid set coaching")
    clean_coaching = []
    for item in coaching:
        if not isinstance(item, dict) or any(not isinstance(item.get(key), str) or not 0 < len(item[key]) <= limit for key, limit in [("title", 100), ("observation", 500), ("action", 600)]):
            raise ValueError("Invalid set coaching")
        clean_coaching.append({key: item[key] for key in ["title", "observation", "action"]})
    frames, unreliable = summary.get("frames", 0), summary.get("unreliableFrames", 0)
    if any(type(v) is not int or not 0 <= v <= 100000 for v in (frames, unreliable)) or unreliable > frames:
        raise ValueError("Invalid tracking counts")
    recognition = raw.get("recognition")
    if recognition is not None and (not isinstance(recognition, str) or len(recognition) > 80):
        raise ValueError("Invalid exercise suggestion")
    roms = [r["rom"] for r in reps]
    return {"version": 2, "view": view, "calibration": {"low": low, "high": high, "home": calibration["home"]}, "recognition": recognition,
            "summary": {"reps": len(reps), "medianRom": median(roms) if roms else None, "minRom": min(roms) if roms else None, "maxRom": max(roms) if roms else None,
                        "medianDuration": median([r["end"] - r["start"] for r in reps]) if reps else None,
                        "frames": frames, "unreliableFrames": unreliable, "notes": notes, "coaching": clean_coaching}}
