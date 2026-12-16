# Black and purple design update

Implemented December 9, 2026.

- Black background, flat purple accents, and no CSS gradients or shadows.
- Custom vector barbell/circuit-chip logo; a short full rotation opens the app.
- First-visit welcome screen with an app summary and a bottom Next button. Sign in remains directly available for returning users.
- Separate full-screen onboarding for personal details, training preferences, time/schedule/equipment, exercise preferences, and program review. Next/Back controls remain at the bottom; each step opens at the top with its heading focused.
- Existing profile and program APIs remain connected; confirming onboarding generates and saves the real deterministic program.
- Home page displays the user's saved name, today's scheduled workout, session details and the relevant Start/Resume/View Program action. Recovery days remain recovery days.
- Six working home shortcuts open My Program, Live Coach, Video Analysis, Progress, AI Assistant and Exercise Library.
- Buttons provide press/return motion, screens transition, and reduced-motion preferences disable these effects.
- Grouped choice controls now use fieldsets and legends so their first button keeps its proper accessible name.

Verification:

- TypeScript: passed.
- Next.js 16.5.0 production build: passed. The existing multiple-lockfile workspace-root warning remains non-blocking.
- CSS parser check: no gradient declarations or shadow properties.
- Browser: checked the welcome screen and bottom action at 390×844; verified registration, all onboarding stages, generated-program confirmation and home navigation using an isolated disposable account; inspected the personalized desktop home and phone-sized feature grid.
- Verified the corrected top-of-page behavior between onboarding steps and accessible names for grouped choices.
- Removed the disposable test account and its generated records. Existing user accounts and workouts were not edited.
- No camera/model accuracy evaluation was performed as part of this visual update.

## Coaching prominence

Home now places Coaching & movement immediately below the welcome heading and before the workout/analytics overview. One divided action panel gives live camera coaching, uploaded-video analysis and the training assistant clear labels, descriptions and calls to action; camera coaching uses the high-contrast primary treatment. Community and Exercise Library remain under Explore more. Desktop uses three columns, while compact screens use full-width rows. Grayscale colors, reduced-motion support and keyboard focus styles are preserved. Verified at 1280px and 390px, confirmed all three navigation destinations, and passed the production build/TypeScript. No personal records were modified during verification.
