# Late pages keep the applet screen; lists end without waiting

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly; the X applet shows the website unasked and wrong empty states

- Goal: keep the applet on screen while X is late or failed, ask X to route inside its page, and remove the wrong states found on the device: a skeleton that never ends, Show more running to its deadline, and a false "No posts yet".
- Changes: every route sets `onError: "applet"` (`7905894`); links open with `sameDocument: true` (`3238eb1`); a page loading past its deadline draws the screen's error view, or a note over the kept copy (`19c38ec`); `loadMore` answers `{ done: true }` at once at X's end or on an empty list, and Show more loads by itself only after the page delivered rows (`64132dc`); a profile section is empty only when X says so (`056ff20`).
- Decisions: decision-0049. The search query still loads as a full page until an in-page spike.
- Verification: `npm run check` and `npm run build` pass with no warnings. Not run on a device after `19c38ec`.

Per-screen audit of the late (loading past the deadline) and failed states under `onError: "applet"`:

| Screen | Before | Now |
| --- | --- | --- |
| `home`, `notifications`, `saved` | Failed: error view or note. Late: skeleton for ever | Late: error view, or note over kept rows |
| `post` | Same as above | Same fix |
| `profile` | Same; false "No posts yet" after 5 s | Same fix; empty only from X |
| `explore` | Same as above | Same fix |
| `media` | Failed: message with View on X. Late: skeleton for ever | Late: the same message |
| `account` | Failed: error view. Late: skeleton for ever, no top bar | Late: error view |
| `compose` | Failed: error line. Late: "Opening X's composer…" for ever | Late: the error line |
| Overlays and sheets | No website page; not affected | No change |
