# Setup, search and custom exercises

First-time setup now asks for six basics across two question screens: name, experience, goal, days per week, session length and available equipment. A third screen previews the program. Existing advanced preferences remain in Profile. Height entry there uses feet and inches, converted to the existing centimeter storage format; untouched historical values remain unchanged.

Selection controls support typing through native browser search suggestions. Only listed selections are saved; an unmatched search returns to the saved value when leaving the field. Existing exercise-library and routine-picker filters remain available.

Add your own exercise from Exercise Library, the active workout's Add exercise picker, or the routine editor. Custom exercises are private records, support saved routines, active workout edits, set logging, history, progression, analytics and explicit social workout summaries. Names, primary muscle and equipment are user-supplied. They do not get invented technique guidance, automatic program selection or camera analysis. Name duplicates are rejected and ownership is checked when exercises are used.

A three-tip quick tutorial appears after setup or at the first login after this update. Completion and skipping persist on the account. Settings → Show quick tutorial reopens it on Home.

## Verification

- 59 backend tests passed, including custom exercise creation, duplicate/blank names, routines, set logging, analytics, progression, exports, social snapshots, cross-account isolation, tutorial persistence and centimeter storage.
- 44 JavaScript tests passed, including feet/inches conversion and existing pose/rep tests.
- Production build and TypeScript passed.
- Isolated browser account: completed short setup with typed goal/duration selections, generated a program, completed the tutorial, saved 5 ft 10 in and confirmed it after reload. Created an exercise inside the routine editor, found it by typing, saved and started the routine, logged a set, finished the workout and viewed it in Progress.
- Desktop/mobile layouts inspected. QA used a separate temporary database, which was removed; personal accounts were not changed.
