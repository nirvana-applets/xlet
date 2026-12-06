# A held list finds the row being read among the rows on screen (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: a scroll frame measures a few rows, not every drawn row.
- Changes: `src/feed-hold.ts` tracks on-screen rows with an `IntersectionObserver` (rows added and removed through a `MutationObserver`); `readAnchor` measures those first and falls back to every row.
- Decisions: decision-0058.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check (gate 2): frames over 33 ms on the 60-fling scroll; Back to Home and a tab switch put the row back within one row height, 10 of 10.
