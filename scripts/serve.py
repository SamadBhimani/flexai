"""Run Next.js and the private API together on a persistent cloud host."""

import os
from pathlib import Path
import signal
import subprocess
import sys
import time
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent


def environment():
    env = dict(os.environ)
    url = env.get("APP_URL") or env.get("RENDER_EXTERNAL_URL", "")
    parsed = urlsplit(url)
    if (
        parsed.scheme != "https"
        or not parsed.hostname
        or parsed.username
        or parsed.password
        or parsed.query
        or parsed.fragment
        or parsed.path not in ("", "/")
    ):
        raise ValueError(
            "Set APP_URL to the public HTTPS origin, or deploy on Render with RENDER_EXTERNAL_URL available."
        )
    origin = f"https://{parsed.netloc}"
    port = int(env.get("PORT", "10000"))
    api_port = int(env.get("INTERNAL_API_PORT", "8000"))
    if not 1 <= port <= 65535 or not 1 <= api_port <= 65535 or port == api_port:
        raise ValueError("PORT and INTERNAL_API_PORT must be distinct valid ports")
    data = Path(env.get("FLEXAI_DATA_DIR", "/var/data/flexai"))
    data.mkdir(parents=True, exist_ok=True)
    env.update(
        APP_URL=origin,
        ALLOWED_ORIGINS=origin,
        COOKIE_SECURE="true",
        AUTO_CREATE_DB="false",
        FLEXAI_DATA_DIR=str(data),
        BACKEND_URL=f"http://127.0.0.1:{api_port}",
        HOSTNAME=env.get("BIND_HOST", "0.0.0.0"),
        PORT=str(port),
        NODE_ENV="production",
        NEXT_TELEMETRY_DISABLED="1",
    )
    return env, api_port


def main():
    env, api_port = environment()
    # Migrations run against the mounted database before either service starts.
    subprocess.run(
        [
            sys.executable,
            "-m",
            "alembic",
            "-c",
            "backend/alembic.ini",
            "upgrade",
            "head",
        ],
        cwd=ROOT,
        env=env,
        check=True,
    )
    standalone = ROOT / "frontend" / "server.js"
    if not standalone.is_file():
        standalone = ROOT / "frontend" / ".next" / "standalone" / "server.js"
    if not standalone.is_file():
        raise RuntimeError(
            "Standalone frontend missing. Build the Docker image or run npm run build first."
        )
    commands = [
        [
            sys.executable,
            "-m",
            "uvicorn",
            "backend.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            str(api_port),
            "--workers",
            "1",
        ],
        ["node", str(standalone)],
    ]
    processes = []
    stopping = False

    def stop(signum, _frame):
        nonlocal stopping
        stopping = True
        for process in processes:
            if process.poll() is None:
                process.terminate()

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    code = 0
    try:
        for command in commands:
            if stopping:
                break
            processes.append(subprocess.Popen(command, cwd=ROOT, env=env))
        while not stopping:
            failed = next((p for p in processes if p.poll() is not None), None)
            if failed is not None:
                code = failed.returncode or 1
                break
            time.sleep(0.25)
    finally:
        stop(signal.SIGTERM, None)
        deadline = time.monotonic() + 10
        for process in processes:
            try:
                process.wait(timeout=max(0.1, deadline - time.monotonic()))
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
    return code


if __name__ == "__main__":
    raise SystemExit(main())
