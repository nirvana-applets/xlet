# A cell X has not filled keeps the post as it was (X4, N-b)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly; the X applet shows the website unasked and wrong empty states

- Goal: address run C's N-b: replies drew "X didn't show this post's text." with initials avatars. The cause is not proven: the likely mechanism is X's recycled or not yet filled cells, read without avatar, text or media. One capture of the reply cells' DOM should confirm it.
- Changes: `readPost` returns null for a post article without an avatar (neither img nor background image). The SDK replaces a virtualized list's record with that null, so rows fall back in the applet: `FeedRow` and search's `ResultRow` draw the post as last shown (`shownPost`), or nothing until X fills the cell, and the thread leaves such a post out until it is read. A post screen whose post reads null waits instead of showing the empty state. `merge` now keeps an earlier read's text and text state when a new read has none, beside the avatar and media it kept.
- Decisions: none new.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check: open a post with several replies (as in Q3b, Q3c) and scroll its replies and a long Home; no row shows "X didn't show this post's text." with an initials avatar, and rows may appear a moment later instead.
