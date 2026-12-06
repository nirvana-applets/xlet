# A list row tells Genesis whether X's page holds its post's link (UI performance, stage 3)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: opening a post from a row X's page has dropped no longer waits for Genesis to look for a link that is not there.
- Changes: `useOpenUrl` takes an optional `linkHint` and passes it to the router's `navigate`. `PostRow` passes `"present"` or `"absent"` from an `onPage` its caller gave (held lists per row, keep cards `false`) when it opens the post or plays its video on X; without `onPage` it gives no hint. `FeedRow` no longer defaults `onPage` to true, so a row with no list knowledge passes none.
- Decisions: decision-0071.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check at gate 3: opening a post from a Home row scrolled past X's kept cells is faster, and opening one from an on-page row is unchanged.
