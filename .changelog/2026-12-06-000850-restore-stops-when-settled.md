# A held list's restore stops once it settled (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: no layout reads for frames after the row being read is already back in place.
- Changes: `src/feed-hold.ts` ends the restore loop when the row is in place and the list's height held for two frames; the frame counts remain the cap.
- Decisions: decision-0060.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check (gate 2): Back to Home, a tab switch and a restart put the row back within one row height, 10 of 10; frames over 33 ms just after Back.
