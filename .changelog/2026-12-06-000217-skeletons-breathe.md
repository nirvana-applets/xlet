# Skeletons breathe in opacity instead of shimmering (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: a skeleton costs no paint per frame while it shows.
- Changes: `.sk` in `src/theme.css` is a flat fill with no animation; `.skeleton` adds `breathe-sk`, an opacity animation after its fade in. The `shimmer` keyframes and the `--shimmer` token are removed.
- Decisions: decision-0054.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check (gate 2): skeletons still read as loading on every screen; frames over 33 ms during a cold Home load and the 60-fling scroll; kept only at a 10 % drop or more.
