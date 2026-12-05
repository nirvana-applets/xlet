# The browser's scroll anchoring holds the row being read (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: no script measure and scroll write when rows above the screen change height.
- Changes: `src/feed-hold.ts` skips its `ResizeObserver` pin where the browser supports `overflow-anchor`, and keeps it as the fallback.
- Decisions: decision-0059.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check (gate 2): the row being read stays put while media above it loads, on both engines; frames over 33 ms on the 60-fling scroll; Back within one row height, 10 of 10.
