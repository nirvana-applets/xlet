# A lost touch end no longer stalls what waits for idle (UI performance review)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: a touch whose end never reaches the document, as when the touched row is recycled or removed, no longer keeps every idle wait (`useSettled` lists, `whenIdle`, the screen prefetch, `settleAtTop`) waiting until the next touch (code review finding X4).
- Changes: `src/ui/scroll-idle.ts` listens for `touchmove`, `touchend` and `touchcancel` on each touch's own target too, from `touchstart` until the touch ends, so an end sent to a detached node still clears `touching`. A touch that sends no event for 3 s counts as ended; a move only notes the time and one timer checks it.
- Decisions: none new.
- Verification: `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check: fling a recycled list and lift on a row that scrolls away; held rows update within a moment of the fling ending.
