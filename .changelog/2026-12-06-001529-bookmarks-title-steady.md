# The Bookmarks header keeps its title across segments (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: the Bookmarks tab's title stays "Bookmarks" on Library, On X and Likes (bug 15).
- Changes: `src/screens/library.tsx` titles the Library segment's header "Bookmarks".
- Decisions: decision-0069.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check: switch between Library, On X and Likes; the title does not change.
