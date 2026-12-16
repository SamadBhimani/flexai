# API overview

FastAPI serves `/docs` and `/openapi.json` with the complete typed schema. In the browser use the same-origin `/api` prefix, for example `/api/workouts`. Direct loopback API calls use `/workouts` on port 8000. Private endpoints require the `flexai_session` HttpOnly cookie; there is no public admin bypass.

| Resource | Methods and paths | Behavior |
|---|---|---|
| Health | `GET /health` | Reports core availability and honest recognition status |
| Authentication | `POST /auth/register`, `/auth/login`, `/auth/logout` | Register/login credentials, server sessions, logout invalidation |
| Recovery | `POST /auth/recovery`, `/auth/reset` | STARTTLS mail, single-use 30-minute tokens, session revocation |
| Profile | `GET /me`, `PUT /profile` | Validated private preferences |
| Catalog | `GET /exercises` | Full exercise metadata and same-role alternative IDs |
| Programming | `GET /program`, `POST /program/preview`, `/program/generate` | Latest saved program, deterministic preview/generation |
| Program editing | `POST /program/substitute`, `/program/reorder`; `PUT /program/prescription` | Same-role substitution, session/permanent scope, ordering and prescription edits |
| Custom routines | `GET/POST /routines`, `PUT/DELETE /routines/{id}` | Private reusable exercise/set/rep/rest templates |
| Session editing | `PUT /workouts/{id}/routine` | Edit only the active routine snapshot; protect logged sets from accidental removal |
| Timers | `POST /workouts/{id}/timer` | Pause/resume both timers or skip rest; state persists across reloads |
| Workouts | `GET /workouts`, `POST /workouts`, `DELETE /workouts/{id}` | Private history, start/resume active session, deletion |
| Sets | `POST /workouts/{id}/sets`, `PUT/DELETE /workouts/{id}/sets/{set_id}` | Validated weight/reps/RIR/RPE, unit and warm-up flags |
| Completion | `POST /workouts/{id}/finish` | Requires a logged set and freezes new logging |
| Progression | `GET /progression/{exercise_id}` | Conservative cross-session suggestion |
| Analytics | `GET /analytics` | Completed-session statistics from actual private logs |
| Recovery | `GET /recovery`, `POST /recovery` | Manual sleep/HR/HRV/fatigue/soreness/stress/readiness |
| Research | `GET /research`, `GET /research/search?query=...` | Curated evidence versus separate unappraised Europe PMC metadata |
| Assistant | `GET /conversations`, `POST /assistant` | Persistent private questions and deterministic fallback answers |
| Analyses | `GET /analyses`, `POST /analyses`, `DELETE /analyses/{id}` | Consented client-reported experimental timestamp/ROM metrics |
| Export/import | `GET /export`, `POST /import/strong` | Private JSON export, bounded multipart CSV import |
| Account deletion | `DELETE /account` | Password reauthentication and deletion of private database records |

Typical failures use JSON `{ "detail": "..." }`: 401 unauthenticated, 403 untrusted Origin or bad deletion password, 404 absent or another user's resource, 409 duplicate/finished-state conflict, 413 excessive request size, 422 invalid input/program constraints, 429 throttled and 503 unavailable mail/backend/literature service. Pydantic validation may return an array of field errors. No endpoints accept arbitrary remote URLs, filesystem paths or frontend AI secrets.

General mutation request bytes are limited to 2 MB by FastAPI. CSV imports additionally cap files at 1 MB. Video is browser-local and is never sent through these endpoints. Configure an equal or stricter body limit in a production reverse proxy; Next's same-origin proxy is not a replacement for network-level limits. Its body is buffered before forwarding, which should be reviewed for hostile public traffic before production use.
