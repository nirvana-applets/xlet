# Bookmarks segments switch in place

Problem ID: `applet-revamp` · Problem: Revamp every applet with the native-feel guidance

- Goal: switching between Library, On X and Likes changes only what is under the segments.
- Changes: a change between two Bookmarks segments has no motion, so two copies of the header no longer fade through each other. On X and Likes count as a tab root from their screen, not the committed page, so the tab bar stays while the segment's navigation runs (bug-hunt #6).
- Decisions: none.
- Verification: `npm run check`, `npm test` and `npm run build` pass. On the phone: the first frame after tapping On X, and after tapping Library again, shows one header, one segment row and the tab bar.
