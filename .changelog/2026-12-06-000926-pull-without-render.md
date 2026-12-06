# A pull moves its indicator without a render (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: a pull to refresh costs no React render per touch move.
- Changes: `src/ui/pull.tsx` keeps the pull in a ref and writes the indicator's style directly; `PullState` exposes the indicator ref instead of `pull`.
- Decisions: decision-0061.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check (gate 2): the indicator follows the finger, turns, arms at the same distance and spins while refreshing; frames over 33 ms during a pull.
