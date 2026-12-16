# Workout tracker and navigation update

This update supersedes the earlier flat-background and sidebar design.

## Interface

- Removed the sidebar on desktop and mobile; a compact bottom navigation bar links Home, Workout, Program, Progress and Profile. Settings is available in the header. Camera, video, assistant and exercise-library functions remain available through home shortcuts.
- Removed the standalone Research Library screen and navigation route. The coaching source corpus and expandable answer citations remain available internally.
- Added a subtle black/charcoal background gradient. Action buttons use solid purple fills with white labels. Button backgrounds have no gradients, and the app uses no shadows.

## Workouts and routines

Users can start a recommended FlexAI template, customize a copy, or create their own reusable routine. Saved routines are private to their owner and can be renamed, edited or deleted independently of finished workouts. The builder supports catalog exercise selection, reordering, working-set counts, rep ranges and per-exercise rest seconds.

Starting a workout takes a routine snapshot. During the session users can add exercises and set rows, adjust rest settings, edit the session, or save it as a new reusable routine. Logged sets protect their associated exercise/slot from accidental removal; undo the relevant logs before reducing or removing them. Session edits do not silently overwrite the original routine.

Each planned working set has its own weight, reps and optional RIR fields. Logging persists that row and starts a rest countdown. Logged rows support updating and undo. Warm-ups stay separate. Unit labels preserve the logged set's unit even if the account preference later changes.

The workout timer starts with the session. Pause/resume freezes or continues both the workout timer and rest countdown. Server-persisted elapsed time and deadlines recover after a page refresh or a new sign-in. Closing the page does not pause the timer automatically. Finishing saves logged sets and elapsed training time excluding explicit pauses; History and duration analytics use that elapsed value. Existing completed/imported workouts retain their previous duration handling.

No SQL migration is necessary: the added routine records and timer fields use the existing per-user JSON record model. Account export and deletion automatically include saved routines.

## Validation performed

- 52 backend tests passed, including seven new tests covering private routine CRUD, starting a custom workout without a generated program, invalid routine rejection, session/slot editing, timer pause/resume/rest persistence, owner authorization and recovery after a new login.
- TypeScript checks and Next.js production build passed. The existing multiple-lockfile root warning is non-blocking.
- Browser verification on an isolated test account covered recommended/custom selection, creating a two-exercise routine, changing sets and rest, starting its timer, logging weight/reps/RIR, adding a set, pausing and reloading, resuming, updating logged weight, adding an exercise, saving rest changes and finishing into history.
- Phone-size set-entry layout was inspected; no horizontal clipping was observed in the tested 390-pixel viewport.
- Browser inspection confirmed zero sidebar elements and zero Research Library screen links. No browser console errors were captured during this workflow.
- CSS inspection confirmed no shadow properties or gradients on action buttons.
- The disposable test account, routine and workout were removed afterward. Existing user accounts and workouts were not changed.

Current bounds are 50 distinct catalog exercises per routine, 20 working sets per exercise, 1–200 repetitions per logged set, and 0–1800 seconds of prescribed rest. Arbitrary new exercise definitions, offline log synchronization and automatic background pause detection are not implemented.
