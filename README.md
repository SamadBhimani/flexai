# FlexAI

A working local fitness application built with Next.js, React/TypeScript, FastAPI, SQLAlchemy and SQLite. It provides private accounts, personalized deterministic programs, role-preserving substitutions, workout logging, history, progression suggestions, real-data analytics, recovery check-ins, a research library, and a conservative coaching fallback. The black-gradient interface with solid purple buttons includes a rotating barbell-and-circuit logo at launch, a first-visit welcome screen, full-screen onboarding, animated button feedback, and desktop/mobile navigation. The home page shows the user’s name, today’s scheduled workout and feature shortcuts. Navigation uses a compact bottom bar rather than a sidebar; shadows are not used.

**Release status: functional local foundation, with experimental computer vision.** This is not a claim that every item in the original production-platform brief has been completed. Local pretrained exercise suggestions and calibrated movement analysis are available. Validated clinical/form grading, unrestricted generative coaching and wearable connections remain unavailable. See [form tracking and its verification limits](docs/FORM_TRACKING.md). See [implementation report](docs/IMPLEMENTATION_REPORT.md) and [upstream audit](docs/UPSTREAM_AUDIT.md) before relying on the camera features.

## Quick start

Requires Python 3.12, Node.js 22+ and npm. macOS ARM64 core dependencies were tested; no NVIDIA GPU is required. Allow approximately 1 GB of free disk for a fresh frontend/Python install and build. Internet access is needed for dependency installation, initial model downloads and optional literature searches.

Run from the `flexai` source folder:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
cp .env.example .env
cd frontend
npm ci
cd ..
node scripts/setup-vision.mjs
python -m alembic -c backend/alembic.ini upgrade head
./scripts/dev.sh
```

Open [localhost:3000](http://localhost:3000). The script starts FastAPI at loopback port 8000 and Next.js at loopback port 3000, then terminates FastAPI when the script exits. `.env` is loaded from the source root. Model/WASM files are already included with this handoff; rerun setup if they are removed or damaged. No API key is required for core features or local pose inference.

Alternatively use two terminals, from the source root:

```sh
# Terminal 1 (activate .venv first)
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000

# Terminal 2
cd frontend
npm run dev
```

For a production frontend build:

```sh
cd frontend
npm run typecheck
npm run build
npm run start
```

The backend must also be running. `BACKEND_URL` is a server-only Next.js environment setting, defaulting to `http://127.0.0.1:8000`; see `frontend/.env.local.example`. Do not expose secrets using `NEXT_PUBLIC_` variables.

## First use

1. Create your own account with an email and password of at least 12 characters. There are no pre-created accounts, sample workouts or fabricated statistics.
2. Complete the five grouped onboarding stages: personal details; experience/goals/effort; schedule/equipment; exercise preferences/priorities; generated-program review. All supplied preferences remain editable in Profile. The broader requested twelve-screen flow is grouped into these five stages.
3. Confirm the program, inspect omitted movement slots, and use My Program to replace exercises, reorder them or edit set/rep/rest prescriptions. Profile edits do not silently replace an existing program; choose Regenerate program explicitly.
4. Start a routine in Workout. Log weight, reps and optional RIR/RPE; mark warm-ups separately. A countdown rest timer starts after logging. Finish to save a completed session and update charts. An unfinished session persists across reloads.
5. Open Progress for actual working sets, load, exercise records, duration and recovery check-ins. Total volume load is normalized to kilograms internally; account display units can be changed. Estimated 1RM is explicitly an estimate using Epley on sets of no more than 12 repetitions.
6. Ask questions in AI Assistant. It uses deterministic, authored responses and a small verified corpus. It declines unsupported topics and does not change your routine.
7. Use Settings to export all account records as JSON, import Strong CSV, sign out or delete the account with password confirmation.

Movement limitations are stored, but this engine cannot interpret clinical restrictions. Program generation pauses when that field is nonempty. Have a qualified professional review exercise suitability rather than treating this as medical screening.

## Authentication and privacy

Passwords use Argon2id. Sessions use random bearer tokens; only SHA-256 token digests are stored in the database. Cookies are HttpOnly, SameSite=Lax and expire after fourteen days. Every private-record endpoint checks the authenticated owner. Cross-site mutation requests and untrusted Origin headers are rejected. Server request limits and login throttling are included.

For HTTPS deployments set `COOKIE_SECURE=true`, set `APP_URL`, and list the exact frontend origin in `ALLOWED_ORIGINS`. Local HTTP uses `COOKIE_SECURE=false`. This release does not include email verification, MFA, distributed rate limiting, a security penetration test, background token cleanup or an independent security audit. The in-process throttle is intended for a single local server; use an edge/distributed limiter before deploying multiple workers. Protect database files and backups with deployment-level encryption and access controls.

### Password recovery

Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and `MAIL_FROM` in the root `.env`. The server uses STARTTLS. Recovery emails carry single-use links valid for thirty minutes; resetting revokes all sessions. The UI accepts `/?reset=...` links. Without SMTP, recovery clearly returns a configuration error rather than pretending to send mail. Delivery was tested with a mock transport, not a real mail account.

### Camera and video

Camera permission is requested only after clicking Enable camera & start. Localhost and HTTPS support camera APIs; ordinary HTTP on a phone's network address usually does not. Device permission prompts and browser decoding support may vary.

The official MediaPipe Lite/Heavy pose models and one MIT-licensed pretrained SkelGym exercise classifier run locally. Manual selection supports calibrated movement rules for 86 variations when the measured joints are visible. Optional 22-class recognition makes suggestions with uncertainty warnings; confirm the variation before counting. There are no invented form grades. Wrist movements and hip adduction remain unsupported.

Camera and video share pose estimation, overlay rendering, calibrated rep counting, projected joint angles/ROM, comparative movement cues and post-set review. For video, calibrate the observed range and replay analysis from the beginning. Consent-based saving stores timestamps, ROM, calibration and bounded written observations; video and landmarks stay in browser memory. See [FORM_TRACKING.md](docs/FORM_TRACKING.md) and [FORM_MODEL_AUDIT.md](docs/FORM_MODEL_AUDIT.md) for licensing, exercise-specific limits and targeted test results.

## Workout tracker and custom routines

Open Workout from the bottom navigation or the home shortcut. Choose **Recommended by FlexAI** to start the app's template, or **My routines** to use a saved routine. **Create routine** builds one from scratch; **Customize** copies a recommended routine without replacing the recommendation. The builder saves a name, exercises, working sets, rep ranges and rest seconds. Each account has its own routines.

Starting a workout creates an independent routine snapshot and starts a workout timer. Enter weight and reps for each set, optionally record RIR, and use the purple plus button to log that row. A completed row can be edited and updated, or undone. Add set adds a planned row; Add exercise opens the exercise picker. Rest settings are editable per exercise and apply to subsequent completed sets. Warm-ups remain separate.

The workout timer and rest deadline are stored server-side. Refreshing or reopening the app resumes the active session. Pause freezes both timers; Resume continues them. Finish saves elapsed training time excluding pauses, plus the logged sets, to History and analytics. The timer continues while the app is closed unless explicitly paused or finished. Changes made within an active workout affect that snapshot; use Save as my routine to keep a new reusable template. No schema migration is needed for these added JSON record fields.

## Data and migrations

Development defaults to `data/flexai.db`. Four tables hold users, sessions, password-reset tokens and typed private records (programs, workouts, conversations, recovery and analyses). JSON payloads retain snapshots of prescriptions with workouts. SQLite foreign keys and account-deletion cascades are enabled; migrations support an empty database and existing tables.

```sh
python -m alembic -c backend/alembic.ini upgrade head
```

For PostgreSQL install `psycopg[binary]`, create a dedicated database/user, set `DATABASE_URL=postgresql+psycopg://...`, run the migration and set `AUTO_CREATE_DB=false`. PostgreSQL is an available SQLAlchemy path but was not integration-tested here. Keep credentials out of source control. The initial migration uses the current initial metadata; future schema changes should use separate explicit migrations.

Back up the database before upgrades. Account deletion removes all current account rows, but backup retention is an operator responsibility. Browser-selected footage is never retained on the server.

## Strong CSV import

Settings accepts UTF-8/BOM CSV files under 1 MB with these columns:

```csv
Date,Workout Name,Exercise Name,Weight,Reps,Weight Unit
2026-12-04 10:00:00,Full Body,Barbell bench press,100,8,lb
```

This row is a format example, not seeded user data. Dates must be `YYYY-MM-DD HH:MM:SS`; unspecified timezone is explicitly assumed UTC. Exact case-insensitive catalog exercise names are matched. Unmapped exercises are skipped and reported; invalid numeric/date rows reject the whole import before any insert. Duplicate workout date/name combinations are not reimported. `Weight Unit` defaults to kg if absent, so add that column before importing pounds-based exports. Optional `Set Order=W` denotes a warm-up. Broad Strong naming variants, duration parsing, CSV mapping UI and full JSON restore are not yet implemented.

## Programming and extensions

See [architecture and programming](docs/ARCHITECTURE.md) for selection, substitutions, volume estimates and progression. `backend/catalog.py` defines 89 exercises across 23 roles. Adding an exercise requires a unique role-local ID, biomechanics/equipment metadata and curated role-compatible alternatives; keep existing IDs stable for history. A new role also needs explicit scheduling/coverage rules and tests. Camera tracking is opt-in in the catalog, never inferred solely from a shared muscle.

Research is an internal source corpus for the coaching assistant. Supporting citations are available inside its answers; there is no separate Research Library screen. The backend metadata retrieval service remains separate from endorsed coaching evidence.

To expand coaching, inspect the actual publication, verify PMID/DOI/title, summarize only claims it supports, record population and limitations, and add a reviewed entry to `backend/coaching.py`. Update the narrow topic mapping and adversarial tests. Editorial evidence labels are not formal GRADE ratings. Do not turn a returned abstract or matching title into an automatically endorsed recommendation. No Gemini/OpenAI key or LangGraph agent is active in this release.

## API and tests

Interactive API documentation is at [localhost:8000/docs](http://localhost:8000/docs), with schema at `/openapi.json`. The Next.js proxy maps browser `/api/*` paths to FastAPI without exposing server secrets. See [API overview](docs/API.md).

```sh
python -m pytest backend/tests -q
node --test frontend/components/rep-engine.test.mjs
python scripts/evaluate_coach.py --output docs/coaching-evaluation.json
node scripts/evaluate-reps.mjs
cd frontend && npm run typecheck && npm run build
```

Backend tests use a fresh temporary SQLite database and never modify the application's user database. Rep tests use synthetic joint/angle sequences to verify counter logic, not exercise-video accuracy. The coach evaluation reports coverage and citation membership, not an independent expert scientific-accuracy score. A labeled-landmark evaluation runner accepts legally obtained, independently annotated clips; see its source schema. No labeled videos were supplied in this task.

## Deployment

This handoff is local source, not a hosted deployment. A Python inference/backend server cannot be hosted as a static site. Deploy Next.js and FastAPI as separate services, with an HTTPS reverse proxy serving the frontend and keeping API/database interfaces private. Use a persistent database volume or managed PostgreSQL. Configure root environment variables and Next.js `BACKEND_URL` on their respective services. Run migrations before starting the API with `AUTO_CREATE_DB=false`. Build with `npm ci && npm run build`, run Next.js with `npm run start`, and run Uvicorn behind the reverse proxy. Adapt the loopback host flags to the container network when deploying containers; do not expose port 8000 publicly by default.

Validate account isolation, SMTP delivery, HTTPS cookies, request-body limits at the proxy, backup restoration and target-device camera behavior before allowing real users. Public production deployment, device QA and PostgreSQL integration remain outstanding. See the implementation report for the exact verification boundary.

## Attribution

FlexAI application code is independently authored. The inspected AI-Virtual-Coach repository is credited for the requested investigation but is excluded from the distributable because no license grant was supplied. MediaPipe runtime/model assets are attributed to Google; the Apache-2.0 runtime license and official source/model-card links are in `docs/THIRD_PARTY.md`. Other dependencies retain their own licenses.

### Workout feed

Open Community from the header people icon or Home’s Workout feed tile. Explicitly share completed workout summaries with captions, like posts, and remove your own posts. Private notes, weights and video are excluded. The feed connects signed-in accounts on the same backend; this local build is not publicly hosted. See [social feature details](docs/SOCIAL.md). Database migration 0002 adds posts and unique member likes; the usual `scripts/dev.sh` startup runs migrations.

### Easier setup and custom exercises

First-time setup uses two short question screens and a program review. Optional height entry in Profile is in feet and inches. Type in selection fields to find an option. Add your own exercises in Exercise Library or directly from a routine/workout exercise picker. A quick tutorial appears once and can be reopened in Settings. See [verification and behavior](docs/SETUP_AND_CUSTOM_EXERCISES.md).

### Interactive tutorial

Settings → Start interactive tutorial walks through all 17 feature chapters with actual controls, optional practice and highlights. It supports feature search, Back/Next, minimize, skip, refresh recovery and fresh replay. See [walkthrough behavior and verification](docs/INTERACTIVE_TUTORIAL.md).

### Permanent hosting package

Dockerfile, Render blueprint, a standalone frontend and a supervised startup command are prepared for hosting independently of the Mac. A persistent disk preserves account data. This configuration is not yet deployed; connecting a hosting account, approving billing and transferring the existing private database remain pending. See [deployment status and cutover steps](docs/PERMANENT_HOSTING.md).
