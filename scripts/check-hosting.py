"""Smoke-test cloud startup using throwaway data and loopback-only ports."""

import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import tempfile
import time
import httpx

ROOT = Path(__file__).resolve().parent.parent
ORIGIN = "https://flexai-deployment-check.invalid"


def main():
    with tempfile.TemporaryDirectory(prefix="flexai-hosting-qa-") as data:
        env = dict(
            os.environ,
            APP_URL=ORIGIN,
            PORT="3011",
            INTERNAL_API_PORT="8011",
            BIND_HOST="127.0.0.1",
            FLEXAI_DATA_DIR=data,
        )
        env.pop("DATABASE_URL", None)
        email, password = "hosting-qa@flexai.invalid", secrets.token_urlsafe(24)
        token = None
        for cycle in range(2):
            log_path = Path(data) / f"run-{cycle}.log"
            with log_path.open("w") as log:
                process = subprocess.Popen(
                    [sys.executable, str(ROOT / "scripts/serve.py")],
                    env=env,
                    stdout=log,
                    stderr=subprocess.STDOUT,
                )
                try:
                    with httpx.Client(
                        base_url="http://127.0.0.1:3011",
                        headers={"Origin": ORIGIN},
                        timeout=5,
                    ) as client:
                        deadline = time.monotonic() + 30
                        while True:
                            try:
                                if client.get("/api/health").status_code == 200:
                                    break
                            except httpx.HTTPError:
                                pass
                            if (
                                process.poll() is not None
                                or time.monotonic() > deadline
                            ):
                                raise RuntimeError(log_path.read_text())
                            time.sleep(0.25)
                        if cycle == 0:
                            response = client.get("/")
                            response.raise_for_status()
                            assert "FlexAI" in response.text
                            chunk = re.search(
                                r'/_next/static/[^"\s]+\.js', response.text
                            )
                            assert (
                                chunk and client.get(chunk.group()).status_code == 200
                            )
                            assert (
                                client.head(
                                    "/vision/pose_landmarker_lite.task"
                                ).status_code
                                == 200
                            )
                            assert client.get("/api/me").status_code == 401
                            response = client.post(
                                "/api/auth/register",
                                json={"email": email, "password": password},
                            )
                            response.raise_for_status()
                            assert "secure" in response.headers["set-cookie"].lower()
                            token = response.cookies["flexai_session"]
                            # Simulate the HTTPS edge forwarding a browser cookie to loopback.
                            client.headers["Cookie"] = "flexai_session=" + token
                            assert client.get("/api/me").json()["email"] == email
                            assert client.get("/api/social/feed").status_code == 200
                            assert (
                                client.post(
                                    "/api/auth/logout",
                                    headers={"Origin": "https://untrusted.invalid"},
                                    json={},
                                ).status_code
                                == 403
                            )
                            print(
                                "Startup, migrations, JS, pose assets, secure sessions and origin checks passed.",
                                flush=True,
                            )
                        else:
                            client.headers["Cookie"] = "flexai_session=" + token
                            assert client.get("/api/me").json()["email"] == email
                            assert (
                                client.post(
                                    "/api/auth/login",
                                    json={"email": email, "password": password},
                                ).status_code
                                == 200
                            )
                            print(
                                "Restart preserved the account and session on persistent storage.",
                                flush=True,
                            )
                finally:
                    process.terminate()
                    process.wait(timeout=15)
                assert process.returncode == 0, log_path.read_text()
        with httpx.Client(timeout=1) as client:
            for port in (3011, 8011):
                try:
                    client.get(f"http://127.0.0.1:{port}/")
                    raise AssertionError("Child process remained after shutdown")
                except httpx.ConnectError:
                    pass
        print("Both services shut down cleanly; temporary test data removed.")


if __name__ == "__main__":
    main()
