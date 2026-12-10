# Long press, pull indicator and account switch fixes

Problem ID: `applet-revamp` · Problem: Revamp every applet with the native-feel guidance

- Goal: a long press never also opens the row, the pull indicator fades out without jumping, and a new account starts with nothing of the last one's.
- Changes: a lift after a long press fired opens nothing, though it is still within the tap limit (X11). The pull indicator keeps spinning while it fades out, so the arrow no longer jumps back to its pulled angle (X10). Signing out forgets the videos opened and the positions the player reached (X9).
- Decisions: none.
- Verification: `npm run check`, `npm test` and `npm run build` pass.
