# FlexAI implementation report

## Latest update — streamlined navigation and workout tracking

At the user’s request, the sidebar and standalone Research Library screen have been removed. The background now uses a black/charcoal gradient, and primary/secondary action buttons use solid purple. Research citations remain inside assistant answers. The Workout screen now supports recommended templates and private reusable custom routines; exercise/sets/rep-range/rest editing; per-set weight/reps/RIR logging, updates and undo; active-session exercise additions; and server-persisted workout/rest timers with pause/resume and refresh recovery. Finished duration excludes pauses. Browser QA completed the custom-routine-to-history flow on a disposable account. See WORKOUT_TRACKER_UPDATE.md for current validation.

## Earlier design update — December 9, 2026

The interface now uses flat black surfaces and purple accents with no CSS gradients or shadows. A rotating barbell-and-circuit logo introduces the app. First visits show a welcome summary with a bottom Next button, followed by account creation and full-screen preference steps. Buttons have press feedback, screen changes animate, and reduced-motion preferences are respected. The home screen now centers the user’s name and today’s scheduled workout above six working feature shortcuts.

Browser checks verified the welcome-to-registration transition, full onboarding and program confirmation using a disposable test account, program-shortcut navigation, and desktop/phone-size layouts for the updated screens. Step scrolling and grouped-control accessibility were corrected during this check. The disposable account was removed. No existing user profiles or workouts were edited. TypeScript passed; production-build results for this update are recorded in DESIGN_UPDATE.md. Camera/model accuracy limitations below remain unchanged.

## Outcome and scope

FlexAI is a runnable local full-stack application, with working persisted core training workflows. It is **not the complete production platform described in every part of the original brief**. The highest-priority account, programming, substitution and logging workflows are implemented and tested. Camera/video functionality is real implementation over official local pose assets, but remains experimental and unverified on an actual camera in this environment. Automatic recognition and the original trained assessment system were not integrated because the supplied repository has no license grant; the audit and failed original startup attempts are documented separately.

## Completed functionality

| Area | Implemented behavior |
|---|---|
| Accounts | Registration/login/logout, Argon2id, hashed persistent session tokens, HttpOnly cookies, private owner authorization, password-confirmed account deletion |
| Recovery | SMTP/STARTTLS delivery path, single-use expiring reset links, session revocation; clear unavailable state without SMTP |
| Profiles | Personal measurements, goals, experience, schedule, equipment, exercise preferences/exclusions/favorites, priorities, movement-limitations field, units, effort and camera/coaching preferences |
| Onboarding | Five grouped interactive stages, program preview, review and explicit confirmation; editable later |
| Exercise library | 89 entries across 23 roles, muscles, equipment, patterns, joint actions, stability, resistance caveats, instructions, alternatives and honest tracking status |
| Programming | Deterministic split/equipment/preference selection; stable exercise choices; one repeated one-set FBEOD routine; fixed or rolling schedule; approximate duration budget and explicit omissions |
| Program editing | Same-role substitutions, permanent/session scope, independent exercise history, manual ordering, working-set/rep-range/rest edits and revalidation |
| Workout tracking | Persistent active session, previous performance, weight/reps, optional RIR/RPE, warm-ups separated, set removal, rest countdown, completion/history/deletion |
| Progression | Cross-session load/rep/RIR heuristic, target-range lookup, small-increase/maintain/review suggestions and no automatic routine changes |
| Analytics | Actual completed-session charts, exercise/date/metric filters, load normalization, direct set distribution, workout duration, records and clearly estimated 1RM |
| Recovery | Manual sleep/HR/HRV/fatigue/soreness/stress/readiness entries and history |
| Coaching | Persistent questions, conservative authored answers, narrow retrieval from three verified papers, citations, uncertainty/refusal and no unsupported physiological camera claims |
| Research | Searchable curated records and live Europe PMC metadata search, keeping unappraised results separate from coaching evidence |
| Data controls | Private JSON export, bounded Strong CSV import with duplicate handling and unmapped-row reporting, account-wide deletion |
| Interface | Black/purple desktop shell, collapsible navigation, responsive CSS/mobile navigation, keyboard-native controls/dialogs, loading/error/empty states |

## Tested features and actual results

- **45 backend tests passed** against isolated temporary SQLite databases. Coverage includes day-frequency mapping, single-template/one-set FBEOD, equipment filtering, omissions, beginner effort, accounts/session handling, unauthorized record access, cross-user workout/chat/recovery/analysis isolation, logging/persistence, substitutions, ordering, prescription bounds, CSV rejection/deduplication, exports, deletion, reset-token single use/session revocation, mock SMTP, request size/origin checks, throttling, coaching refusals and external-search failure handling.
- **8 Node counter/geometry tests passed**. These verify aspect-ratio-corrected angles, complete synthetic cycles, static/noisy input rejection, low-confidence rejection, occlusion reset and lateral-raise threshold direction. They are not labeled-video accuracy measurements.
- **TypeScript checks passed** and **Next.js production build succeeded**. A build emitted disk-space warnings for optional webpack cache writes, but compilation, type checking, route generation and build completion succeeded. Task-owned build cache was removed afterward to recover space.
- **Database migration succeeded**, including rerun on the initialized SQLite schema. `pip check` reported no broken installed requirements.
- **Live full-stack HTTP integration succeeded through Next.js**: frontend 200; temporary registration; cookie forwarding; profile/FBEOD program; logged/finished workout; expected analytics; progression; cited fallback; export; local WASM/model asset delivery; live Europe PMC lookup; temporary account deletion. The test finished with zero accounts and zero private records in the local application database. See `live-smoke-results.json`.
- **20 coaching evaluation questions recorded**, with four cited answers and all returned citation IDs belonging to the verified corpus. This measures response coverage and citation membership only, not expert scientific accuracy. Several topics appropriately receive no direct evidence claim.
- One non-failing dependency deprecation warning remains in Starlette's TestClient with the installed AnyIO version. No test failure resulted.

## Experimental and unverified features

Local MediaPipe inference, live permission/session controls, skeleton drawing, experimental cycle counting, projected joint angles, video progress, cached overlay playback, rep-row seeking, optional speech and consent-gated metric saving are implemented. However, this session exposed no controllable browser or native UI. Browser creation reported unavailable, and the app preview opener queued without a controllable tab. Consequently **real camera inference, video decoding/overlay synchronization, permission UX, spoken feedback, mobile appearance and visual accessibility were not browser-verified**.

The official model/WASM assets downloaded successfully and were served over HTTP. That confirms delivery, not inference correctness. No FPS, M2-specific latency, classification accuracy, pose reliability or real-video rep-count accuracy is claimed. The supplied research dataset was not obtained. `rep-evaluation.json` therefore reports no benchmark values; the evaluation runner can consume independently labeled landmark recordings later.

## Partial implementations

- The exercise catalog is structured and usable but not a professionally reviewed exhaustive biomechanics database. Equipment resistance profiles are described cautiously rather than measured.
- Duration, indirect sets, overlap management, exercise order and adaptation are transparent heuristics; they are not comprehensive fatigue or individualized optimization models.
- Progression uses the final working set per completed session and recorded RIR, rather than a full model of RPE, rest, recovery and standardized exercise order. Microload increments are suggested, not equipment-calculated.
- Profile changes require explicit regeneration. Stored movement limitations pause generation; free-text limitations are not interpreted as clinical contraindications.
- The onboarding's requested twelve conceptual steps are grouped into five screens. Exercise replacement happens immediately after confirmation in My Program, not inside the preview screen.
- Generated programs keep one current program snapshot. The Workout tracker separately supports multiple reusable custom routines and active-session edits. Exercise selection uses the existing catalog; arbitrary user-defined exercise types are not implemented.
- Video reports contain timestamps, duration and projected ROM. They do not provide a validated global form score, joint-angle trend charts, per-phase concentric/eccentric timing, movement asymmetry, inferred physiological fatigue, automatic set detection, workout-attachment workflow or synchronized side-by-side video comparisons.
- The library marks role-compatible variants as experimental tracking; no individually validated camera model exists for every catalog exercise.
- Analytics support exercise/date/metric filtering. Muscle/split/routine chart filtering, explicit long-term PR event histories, detailed movement-trend charts and advanced adherence analysis are incomplete.
- Recovery supports manual entries, not wearable connections or a calibrated readiness recommendation. Compatible wearable-file import is not implemented.
- Strong import supports one documented CSV schema, exact catalog naming and optional units; broad naming aliases, a field-mapping preview, notes/duration parsing and JSON restore are not implemented. Imported workout durations currently appear as zero rather than a measured duration.
- The small coaching corpus covers failure, split scheduling and loading evidence. Broader mechanistic/tempo/lengthened-position topics deliberately abstain or state a limitation. Europe PMC results remain unappraised and are not added to coaching automatically.

## Unavailable features and external setup

- Original 15-class automatic recognition and learned assessments: upstream licensing is unresolved; original inference did not run successfully. No original source/weights are distributed.
- Gemini/LangGraph or other open-ended LLM providers: not enabled or included; no provider credentials were supplied. The deterministic fallback is explicitly labeled.
- Password recovery delivery: requires operator-configured SMTP. Logic was tested with a mock transport; real mail delivery remains unverified.
- Apple Health: requires an appropriately authorized native iOS application. This web app makes no Apple Health access claim.
- PostgreSQL production path: supported by SQLAlchemy configuration and migration setup, but not integration-tested against a running PostgreSQL server.
- Hosted deployment, real-device camera validation, penetration testing, MFA, email verification and distributed rate limiting: outstanding before public production use.

## Known issues and practical limits

Workout and rest timers are server-persisted and recover after reload; explicitly paused time is excluded from finished workout duration. Video overlays are sampled 2D observations; perspective and occlusion can invalidate angles, and motions that do not cross the configured thresholds may produce no cycles. Video samples are transient and cannot be reopened after reload from saved metrics alone. MOV support depends on the browser codec. Form fields and page layout have only compile/static checks in this environment. Errors raised while a modal is open appear in the page-level error banner, which may be obscured until the modal closes. Some page orchestration remains in a large frontend file; backend endpoints should be split into routers for continued development. The Next.js proxy buffers request bodies; a production proxy must enforce ingress limits before public exposure.

No seeded production workout history, fabricated research citations, simulated camera predictions or invented evaluation results are included.

## Recommended next work

1. Run the app on actual desktop/mobile browsers, verify onboarding/logging/navigation visually, and test camera permissions, real inference and codec/overlay behavior using consented recordings.
2. Create an independently labeled front/side exercise dataset; evaluate count error, pose visibility failure rate, timing and camera-angle sensitivity. Keep tiny samples and synthetic tests separate from real benchmarks.
3. Resolve upstream code/model/dataset licenses, reproduce original inference in a separate sufficiently provisioned environment, verify its label ordering and normalization, then compare against an independently reviewed baseline before exposing recognition/form assessments.
4. Expand the scientific corpus with reviewed, claim-specific publications and expert evaluation. Add an optional server-only generative provider only after factual/citation and privacy tests.
5. Harden public hosting, verify PostgreSQL, mail delivery, rate limiting, backup/deletion policy and account security. Add multi-routine management, richer analytics, CSV mapping and detailed movement reporting afterward.

Installation, startup, environment, database, authentication, API, extension and deployment instructions are in the root README and companion architecture/API documents.
