# The People skeleton matches the people rows (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: the People skeleton has the shape of the rows that replace it (bug 21).
- Changes: `src/ui/skeletons.tsx` drops the follow pill from `PeopleSkeleton`; `src/theme.css` drops `.sk-pill` and gives `.sk-person` the row's gap and no rule.
- Decisions: decision-0063.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check: search a name, People tab: the skeleton turns into rows without a shape jump; the Media tab's grid matches its tiles.
