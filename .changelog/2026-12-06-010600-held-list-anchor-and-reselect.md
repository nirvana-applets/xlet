# A held list anchors on a row on screen, and a reselect moves only the shown list (UI performance review)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: a held list's restore lands on the row being read after a jump, and a tab reselect leaves the place of a list that is not shown (code review findings X2 and X7).
- Changes: `readAnchor` in `src/feed-hold.ts` takes a row only when it starts above the scroller's bottom edge at read time, so rows the observer still reports from the old position are passed over and the full measure finds the row on screen. The `stop` handler, which a reselect's `stopHolding` sends to every held list, now settles at the top only a list that is drawn and in no covered, hidden or inert screen (`shownList`); any other keeps its anchor and its pending restore.
- Decisions: none new; the review's findings, with the lead's choice for X7.
- Verification: `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check: a jump to the top and back restores the row being read; reselecting Home leaves another kept list where it was.
