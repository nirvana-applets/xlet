# Notification fixes: no inbox backlog, no message text while off

Problem ID: `applet-notifications` · Problem: Notify new activity from the applets without extra traffic

- Goal: a first run or a restart never notifies the unseen inbox backlog, and direct message text never leaves X's page unless message notifications are on.
- Changes: the `activity` surface reads messages only after the `activityMessages` command, skips parsing inbox answers otherwise, carries `inbox` and `listening`, and taps only the two inbox answers in [src/page/activity.ts](../src/page/activity.ts), with the parse gate (`accepts`) in [src/page.ts](../src/page.ts); the watcher asks for messages while they are on and stops the page when they go off in [src/alerts/watch.ts](../src/alerts/watch.ts); the detector takes the inbox baseline only from an inbox answer, drops messages older than its start, tells own messages by user id and never notifies a notice without a time in [src/alerts/detect.ts](../src/alerts/detect.ts).
- Decisions: decision-0097 (unchanged rules, tightened).
- Verification: `check`, `build`, typecheck and `npm test` (54 tests, 7 new or changed) pass. Not checked on the phone.
