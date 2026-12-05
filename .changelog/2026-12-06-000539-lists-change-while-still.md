# Lists change only while they are still (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: rows never change or reorder under a finger or a fling, so a tap opens the row it pressed (bug 17), and a scroll does no list work.
- Changes: new `src/ui/scroll-idle.ts` (`IDLE_MS` 220, `scrollBusy`, `whenIdle`, `useSettled`). Explore's screen data, held feeds' items, feed rows' and search results' records, profile media grids and a post's replies pass through `useSettled`.
- Decisions: decision-0055.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check (gate 2): tap a trend while Explore refreshes, 10 of 10 open the trend tapped; frames over 33 ms on the 60-fling scroll; new posts still arrive after the list stops.
