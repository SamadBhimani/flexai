<!-- impeccable:product-schema 1 -->
# FlexAI

Platform: web

FlexAI is a personal fitness application for planning and logging strength training, reviewing progress, and accessing evidence-informed coaching. Existing FastAPI integrations, account data, exercise prescriptions, custom routines, local pose estimation and AI interfaces must remain intact.

## People and use
Users train with a phone at the gym and review or plan on desktop. Workout tracking and analytics deserve equal emphasis (confirmed by the user). Desktop window habits are unspecified; support compact windows and full screen. Frequent tasks are starting or resuming a session, entering sets, timing rest, selecting exercises, and reviewing training history.

## Scope and constraints
Comprehensive redesign of all existing surfaces, including onboarding, authentication, dashboard, tracker, program, exercise library, live/video analysis, assistant, progress, profile and settings. Preserve the absence of a sidebar. Use exclusively grayscale, default dark mode, optional light mode, Geist or Inter, Lucide icons, Shadcn/UI and Motion Primitives. Thin borders, restrained radii, compact hierarchy. No decorative gradients, glow, glass, excessive shadows or giant typography. Essential safety/error feedback may use functional color. No new product capabilities or claims.

## Product truth
Community is an explicitly requested addition: signed-in members of one FlexAI instance can share completed workout summaries and captions, like posts, and remove their own posts. Sharing is always manual; private workout notes, weights, recovery information and video are excluded. The current local instance is not a hosted public network.

Programs and analytics come from the API, not illustrative numbers. Pose tracking is experimental, runs locally, and is not medical assessment. Camera and file access require explicit user action. Logged user data must not be modified during design QA. Use disposable accounts for verification.

## December 13 setup changes
Two short setup question screens plus program review; optional measurements and advanced details remain in Profile. Feet/inches height entry uses existing centimeter storage. Selection lists support typing. Private custom exercises support manual routines, logging and progress, with no automatic form-analysis claim. A dismissible three-tip tutorial is persisted per account and can be replayed in Settings.

The tutorial is now a 17-chapter interactive walkthrough using real pages and highlighted controls. Optional practice, feature jumping, minimize/expand, Back/Next, session resume and persistent dismissal are supported; no account actions are automated by the tour.

Home gives Coaching & movement a prominent section immediately after the greeting, with direct camera-coach, footage-analysis and training-assistant actions. Workout tracking and analytics remain paired beneath it.
