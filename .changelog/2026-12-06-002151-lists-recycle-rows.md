# Every virtual list recycles its rows (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: a fling reuses row elements instead of unmounting and mounting a post's whole tree per row.
- Changes: every `VirtualList` in the applet passes `recycle` (held feeds, search results and people, replies, media grids, library, Chat). `src/components/post.tsx` keys `InlineVideo` by post id and keeps the like and bookmark pop counts per post (`usePops`), the only row state the audit found.
- Decisions: decision-0070.
- Verification: `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check at gate 2: max frame time on the 60-fling Home scroll drops 20 % or more; Back restores the row 10 of 10; a GIF scrolled away and back shows its poster until it plays; liking a post does not make another post burst after a scroll.
