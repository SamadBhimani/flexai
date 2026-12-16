# Interactive app walkthrough

Settings → Start interactive tutorial opens a fresh walkthrough. It also appears automatically for accounts whose first-time tutorial is unfinished.

Seventeen chapters cover Home; program prescriptions, swaps and ordering; recommended and custom routines; sets, workout/rest timers and warm-ups; workout history; library search and favorites; custom exercises; charts and records; recovery; live camera tracking; recognition and overlays; uploaded videos; feedback and consent-based saved measurements; the curated assistant; Community; Profile; and Settings including appearance, camera/coaching controls, import/export, privacy and account controls.

Each chapter opens its page and outlines the relevant controls. Show controls focuses and scrolls to a real control, minimizing the panel on small screens so the user can interact. Real control events acknowledge practice with Tried it. Next remains available without completing the optional practice. The guide never clicks, enables a camera, submits, downloads, posts, logs a set or deletes anything on behalf of the user. User actions operate on their actual account and are described accordingly.

The panel supports Back, Next, a searchable feature jump, minimize/expand and skip. Users can explore other pages and return to the chapter without forced redirection. Session progress and tried chapters survive refresh per account; completion/skip persists through the existing profile flag. Replay clears the session checkpoint and starts from the first chapter. Conditional controls have an unavailable-state explanation rather than invented content.

## Verification

- All 17 chapter routes and actual highlight targets inspected in an isolated browser account.
- Opening exercise details and typing into library search triggered practice acknowledgement; refresh restored the current chapter and acknowledgement.
- Starting a QA workout switched the tour to the active-session target; Show controls focused a real rest-time input. No personal account was used.
- Verified feature jumping, Back, free navigation and return, Community refresh acknowledgement, finish persistence after reload, a fresh replay and skip.
- Desktop and 390px mobile layouts inspected. Panel actions remain visible while longer instructions scroll. Mobile practice minimizes the panel and feature selection retains an accessible name.
- 46 JavaScript tests passed, including corrupted/outdated checkpoint-index recovery and navigation bounds. Production build and TypeScript passed.
