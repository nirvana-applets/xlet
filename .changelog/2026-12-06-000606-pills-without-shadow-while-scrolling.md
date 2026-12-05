# Floating pills draw no shadow while their list scrolls (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: no shadow repaint over a moving list.
- Changes: new `src/ui/scrolling.ts`, loaded by `src/main.tsx`, toggles `scrolling` on the scroller that moves; `src/theme.css` drops the `.newer-pill` and `.go-up` shadows under it.
- Decisions: decision-0056.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check (gate 2): frames over 33 ms on the 60-fling Home scroll with the pills showing; the shadow's return at rest does not flash.
