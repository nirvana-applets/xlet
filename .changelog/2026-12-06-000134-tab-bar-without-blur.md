# The tab bar without a backdrop blur (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: stop paying a backdrop blur over the scrolling list on every scroll frame.
- Changes: `.tabs` in `src/theme.css` loses `backdrop-filter`; its background is `--glass` over `--ground`, a solid surface of the same tint.
- Decisions: decision-0053.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check (gate 2): the 60-fling Home scroll; kept only if frames over 33 ms fall by 10 % or more.
