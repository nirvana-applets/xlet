# Home puts its row back when X's first order arrives after Back (X3, N-a)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly; the X applet shows the website unasked and wrong empty states

- Goal: address run C's N-a: after Back from a post, Home sometimes stood at an earlier or stale place. Back is in-page now, so Home remounts on its held order and X's snapshot arrives about 2.2 s later with rows merged above and records changed, after the mount restore (48 frames) has ended.
- Changes: `useHeldFeed` keeps the order it mounted with while the kept anchor waits; the first different order from X's page re-arms the restore for `ANCHOR_FRAMES * 4` frames with the kept anchor, unless the reader touched the list, asked for the top or the list is at its top. The list's own restore scrolls no longer count as the reader's (they used to block `pin` for `IDLE_MS`), so `pin` holds the anchor through row height changes. Nothing moves while a finger is down or a fling runs.
- Decisions: none new.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device; the cause was not fully proven. Phone check: hold Home at 100+ rows, open a post from mid-screen, go Back; the same row stays at the same height through the arrival of X's snapshot (`watch.first`, about 2 s) and after.
