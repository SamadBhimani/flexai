# Workout feed

Open Community using the people icon in the header, or Workout feed on Home.
Select a completed workout, optionally add a caption (280 characters), review the disclosure and choose Share workout. No workout is shared automatically.

The feed shows the author's profile name, workout name/date, working-set count, total repetitions and exercise names. Captions render as text. Private workout notes, weights, recovery information, email and footage are excluded. Warm-up sets are excluded from shared totals. Posts are snapshots; one post is allowed per workout. Removing a post preserves the workout and allows it to be shared again. Deleting the underlying workout or account removes its posts and related likes.

Signed-in members on the same backend can read the feed and like/unlike posts. Likes are unique per member/post. Authors can remove their own posts. The feed loads 20 posts at a time, newest first, with refresh and load-more controls.

This local build is not an internet-hosted social network. Friends using separate local installations do not share a feed. A shared backend and deployment are needed for cross-device use. Following, comments, messaging, notifications and moderation tooling are outside this initial feature.

## Verification

- All 57 backend tests passed, including two social integration tests covering private-by-default behavior, ownership, completed-only sharing, field privacy, duplicate posts, unique/idempotent likes, caption validation and deletion cascades.
- Production frontend build passed, including TypeScript.
- Migration 0002: upgrade, repeated upgrade and rollback passed on an isolated SQLite database; existing account/workout tables survived rollback. Local database upgraded to head.
- Desktop and mobile browser checks covered the empty feed, completed-workout selection, publishing, liking and removal using a disposable QA account. Initial asynchronous workout selection was fixed and verified on reload.
- QA account, workout, posts, likes and sessions were removed. Personal accounts and workout data were not modified.
