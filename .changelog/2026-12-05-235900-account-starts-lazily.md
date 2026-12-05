# The account context starts lazily (UI performance, stage 1, variant B)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: no X account page at all during a cold start, now that the account is read from `primary`.
- Changes: the `account` context in `applet.json` has `"start": "lazy"` (decision-0052).
- Decisions: decision-0052.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check (gate 1): 10 cold opens show no `context.start` for `account`; the side menu's Profile before the handle is known opens the profile in under 6 s.
