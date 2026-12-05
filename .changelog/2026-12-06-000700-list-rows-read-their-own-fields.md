# A held list's rows read their own fields (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: a change to a list draws only the rows it changed.
- Changes: `src/components/lists.tsx` replaces `useListFields` (a whole-map copy per change) with a per-list `ListRows` store and a per-row subscription (`ListRow`); `HeldList`'s `renderItem` no longer changes with the page.
- Decisions: decision-0057.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check (gate 2): frames over 33 ms on the 60-fling scroll while X patches the Home list; notes ("reposted"), times and texts stay right after Back and a tab switch.
