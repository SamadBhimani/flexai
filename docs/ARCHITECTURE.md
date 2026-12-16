# Architecture, programming and extensions

## Components and boundaries

- `frontend/app/page.tsx`: application shell, account/onboarding flow and feature-page orchestration. Hash routes support bookmarks and browser Back/Forward. This file is sizeable; future development should split its page views into separate modules.
- `frontend/components/ui.tsx`: shared controls, facts, modal dialogs and API client. Native dialog focus handling provides keyboard escape and modal focus containment.
- `frontend/components/profile.tsx`: editable onboarding preferences.
- `frontend/components/start-experience.tsx`: animated logo launch, first-visit welcome and full-screen onboarding with bottom navigation.
- `frontend/components/home.tsx`: personalized home greeting, today’s scheduled workout and feature shortcuts.
- `frontend/components/vision.tsx`: camera/video lifecycle, local MediaPipe inference, pose overlays, playback, transient landmark samples and consent UI.
- `frontend/components/rep-engine.mjs`: independent geometry and finite-state counter. Its tests run with Node without the application server.
- `frontend/app/api/[...path]/route.ts`: same-origin HTTP proxy. It forwards cookies/Origin and response Set-Cookie headers; it never contains credentials or private model keys. The FastAPI upstream has a fixed server-side base URL.
- `backend/main.py`: REST handlers and authorization boundaries. Endpoints are grouped by resource; splitting these into APIRouter modules is a maintainability follow-up.
- `backend/database.py`: SQLAlchemy schema and connection lifecycle, with SQLite defaults and optional PostgreSQL URL.
- `backend/schemas.py`: validated account/profile/logging inputs.
- `backend/catalog.py`: exercise biomechanics, programming roles and curated alternatives.
- `backend/programming.py`: deterministic program generation/validation, volume estimates and progression rules.
- `backend/coaching.py`: curated publication records, topic retrieval, unsupported-claim refusals and deterministic advice.

No camera frames, raw videos or API keys are sent to AI providers. Saving measurements transmits a compact list of user-consented timestamps/ROM to the user's own backend. These client-reported numbers are not server-validated pose inference and should not become a trusted clinical or competition result.

## Scheduling

Default available-day mappings are 1/2: Full Body; 3: FBEOD; 4: Upper/Lower twice; 5: Push/Pull/Legs/Upper/Lower; 6: Push/Pull/Legs twice; 7 available: six sessions with a recovery day. Users can choose Full Body, Upper/Lower or PPL instead. For arbitrary override frequencies the repeating split is truncated to the chosen available-day count; very low-frequency PPL is a user override, not the application's recommendation.

Each named routine is generated once and reused. FBEOD has exactly one Full Body template and one working set per exercise. There is no A/B mechanism. Fixed three-day schedules use selected weekdays when they match the frequency, otherwise Monday/Wednesday/Friday. Rolling FBEOD uses a stored calendar-date anchor and alternate dates, continuing across weeks. The UI computes the current calendar week relative to this anchor. Full body at 1/2 days and other splits default to two working sets per exercise.

## Exercise selection and ordering

A program role specifies the intended function rather than merely a muscle name. For example, vertical pulls, elbows-out rows and elbows-tucked rows are distinct. Flat and incline pressing roles are complementary without claiming elbow position alone isolates chest fibers. Supinated and neutral-grip curls remain separate. Hinge and knee flexion, straight-knee and bent-knee calf work, and trunk flexion versus posterior pelvic tilt have separate roles.

Selection is deterministic: filter the catalog by equipment and excluded IDs, prefer user-selected exercise IDs, then use a stable catalog order. Bodyweight remains available as a fallback equipment option. Rank priority muscles early, then protect pressing before triceps work and primary pulling before arm flexion. This heuristic does not model exact tissue fatigue or globally solve exercise order.

Default roles include the requested chest/back/arms/lateral-delt/lower-body categories. Shoulder pressing, overhead triceps, direct rear delts, wrist extension and bent-knee calf variants are cataloged but are not automatically added to a program. This avoids prescribing additional overlap by default. Goals adjust major-lift rep ranges for strength. Equipment and preferences determine movements; body weight and height do not rank exercises. Beginners and under-18 users receive technique-oriented 2–3 RIR targets. Demanding free-weight presses, hinges and squats stop before technical failure even for experienced users.

## Duration, omissions and validation

Duration is an approximate planning budget: six minutes of general preparation, one minute per working set, prescribed rest, and one minute per exercise for transitions. Real warm-up needs, tempo, setup and gym congestion vary. Users must still warm up appropriately. Longer prescriptions are rejected if their estimate exceeds the saved duration budget. Lower-priority categories that do not fit or have no compatible exercise are listed explicitly as omitted/optional, rather than being silently rotated into another full-body day.

Validation checks compatible equipment, exclusions, unique exercises, valid rep/set bounds, a nonempty routine and estimated duration. FBEOD additionally requires one template and one working set per slot. The test suite checks day frequencies and stable repeated routines. This is structural validation, not medical clearance or proof of biomechanical suitability. Movement limitations stop automatic generation because arbitrary free-text clinical restrictions cannot be interpreted reliably by this engine.

## Substitutions and edits

Candidates require an identical programming role, compatible equipment and absence from excluded preferences. A vertical pull cannot replace an elbows-out horizontal row. The interface shows muscles, equipment, stability, resistance information, technique limitations, tracking status and previous independent performance. “Same programming role” indicates a curated categorical match; no numeric similarity score is fabricated.

A permanent substitution updates the saved template and preference IDs; a session substitution modifies only the active session's routine snapshot. Set allocation and rep range are preserved within the same function. Different exercises retain separate log histories. Reordering is an explicit user action. Prescription edits support working sets, min/max reps and rest; edited duration is revalidated. Existing active workouts preserve their starting routine snapshot rather than changing underneath the user. Warm-ups remain independent log entries.

## Volume and analytics

Planned direct sets count each listed primary muscle. Estimated indirect involvement uses a documented 0.5 factor for listed secondary muscles. This is a rough programming heuristic, not a measured fraction of hypertrophic stimulus. Fixed-week frequency comes from the schedule; rolling FBEOD averages 3.5 sessions/week.

Actual analytics count completed logged workouts only, exclude warm-ups, normalize loads to kg, and calculate load × reps. Records prioritize the heaviest logged load, then repetitions at that load. Epley estimated 1RM is displayed only for sets up to twelve reps and is never called a tested maximum. Completion timestamps determine chart dates; imported timestamps without a timezone are assumed UTC. Imported workouts currently have no parsed duration, so their duration is effectively zero and should not be used to infer training density.

## Progression and adaptation

The progression endpoint selects the last working set for the exercise from each completed session, normalizes units, and looks up the current program's rep-range maximum. At the top of the range with recorded RIR ≤2 it suggests the smallest practical increment. Otherwise it suggests maintaining load and accumulating repetitions. Three consecutively decreasing final-set rep counts at the same load prompt reviewing recovery/rest/effort/order without inventing a cause. A single decline does not trigger a program change.

This is a conservative heuristic, not a sophisticated individualized fatigue model. It does not compare standardized set positions, explicitly incorporate RPE/rest into scoring, infer causal recovery effects, select equipment-specific microplates or adjust the program automatically. Logged RPE and rest are retained for review; the current recommendation only uses final working-set load/reps/RIR. User approval is required to regenerate or edit a program. No background process changes exercise selection or adds volume.

## Computer vision

Official MediaPipe assets provide pose landmarks. A separate counter computes aspect-ratio-corrected projected angles from the most visible side of a relevant joint triplet. All involved landmarks must have visibility ≥0.65. EMA smoothing, two thresholds, 100 ms dwell, cycle-duration bounds and tracking-gap resets constrain counts. Camera frames are sampled at approximately 15 Hz at most; actual throughput depends on device inference time and is not benchmarked here.

Curl/squat/press cycles traverse approximately extended (>145°), flexed (<75°), then extended positions. Lateral raises use the reverse threshold order (<25°, >75°, <25°). These are experimental detection thresholds, not universal form standards or ROM prescriptions. Users whose comfortable range does not cross them may receive no count. Camera perspective, occlusion, equipment, tempo, side switching and anatomy can invalidate the approximation. Automatic exercise classification, model-generated form scores, concentric/eccentric phase classification, asymmetry analysis and biomechanical diagnoses are absent.

Video landmarks remain in memory, capped at 10,000 samples. Review overlays use nearby cached samples and disappear when no sufficiently close sample exists. Neither pose arrays nor footage are persisted. Saved timestamp/ROM reports can be deleted. Compare saved reports by viewing their rows; there is no synchronized side-by-side video comparison feature in this release.

## Research and coaching

Three reviewed records include publication title, authors, year, journal, DOI/PMID, population, summary, limitations and source URL. Keyword retrieval supports narrow authored answers; absent evidence yields an explicit limitation. The adversarial suite checks misleading assumptions, medical/causal overreach and citation membership. This does not establish comprehensive scientific validity.

Europe PMC metadata search is separate from the endorsed coaching corpus. Only a typed query is transmitted, and returned papers remain unappraised. No external abstract is automatically treated as a verified supporting claim. An additional LLM provider must be server-only, opt-in, use minimal user context, enforce source attribution and pass independent factual evaluation before being represented as research-grounded coaching. LangGraph/Gemini are not installed or enabled.
