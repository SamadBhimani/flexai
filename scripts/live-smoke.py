"""Exercise a running local frontend + API proxy using a temporary test account.
This does not substitute for browser UI/camera verification.
"""

import json, secrets, sys
from pathlib import Path
import httpx

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3000"
password = secrets.token_urlsafe(24)
email = "flexai-test-" + secrets.token_hex(5) + "@example.test"
checks = []
with httpx.Client(base_url=url, headers={"Origin": url}, timeout=30) as client:

    def call(method, path, body=None):
        r = (
            client.request(method, "/api" + path, json=body)
            if body is not None
            else client.request(method, "/api" + path)
        )
        r.raise_for_status()
        return r.json()

    try:
        assert client.get("/").status_code == 200
        checks.append("frontend HTTP 200")
        u = call("POST", "/auth/register", {"email": email, "password": password})
        checks.append("register through Next.js proxy")
        assert "flexai_session" in client.cookies
        checks.append("session cookie forwarded")
        p = u["profile"]
        p.update(
            name="Disposable integration test",
            experience="Intermediate",
            onboarded=True,
        )
        call("PUT", "/profile", p)
        program = call("POST", "/program/generate")
        assert len(program["templates"]) == 1
        checks.append("profile + FBEOD program")
        w = call(
            "POST",
            "/workouts",
            {"name": "Disposable integration test", "template": "Full Body"},
        )
        eid = w["routine"]["items"][0]["exercise_id"]
        call(
            "POST",
            f"/workouts/{w['id']}/sets",
            {"exercise_id": eid, "weight": 40, "reps": 10, "rir": 1, "unit": "kg"},
        )
        call(
            "POST",
            f"/workouts/{w['id']}/finish",
            {"notes": "Integration test, not real user workout data"},
        )
        a = call("GET", "/analytics")
        assert a["workouts"] == 1 and a["load_kg"] == 400
        checks.append("workout persistence + actual log analytics")
        assert (
            call("GET", "/progression/" + eid)["action"] == "Consider a small increase"
        )
        checks.append("progression")
        assert call("POST", "/assistant", {"question": "Does every set need failure?"})[
            "citations"
        ]
        checks.append("cited fallback")
        assert call("GET", "/export")["records"]
        checks.append("private export")
        for path in [
            "/vision/vision_bundle.mjs",
            "/vision/wasm/vision_wasm_internal.wasm",
            "/vision/pose_landmarker_lite.task",
        ]:
            response = client.get(path)
            assert response.status_code == 200 and len(response.content) > 1000
        checks.append("local model and WASM assets HTTP 200 (not inference)")
        literature = call(
            "GET", "/research/search?query=resistance%20training%20failure"
        )
        assert literature and literature[0]["evidence"] == "Not appraised"
        checks.append("live Europe PMC metadata retrieval")
    finally:
        response = client.request("DELETE", "/api/account", json={"password": password})
        if response.status_code == 200:
            checks.append("temporary account and test records removed")
        else:
            raise RuntimeError(
                "Temporary account cleanup failed; inspect local test account " + email
            )
result = {
    "checks": checks,
    "browser_ui_tested": False,
    "camera_inference_tested": False,
}
print(json.dumps(result, indent=2))
