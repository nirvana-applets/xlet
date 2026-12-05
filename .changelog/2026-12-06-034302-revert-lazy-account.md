# The account context starts eagerly again (UI performance final review)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: take out stage 1's variant B, which failed its rule on the phone (final review instruction X-1).
- Changes: `446ac63` reverts `f2c747f`: `applet.json` has no `"start": "lazy"` on `account`. The account itself is still read from `primary` (decision-0051, kept: the value arrived 3 to 6 s before Home's rows). The record of the original change stays as history.
- Decisions: decision-0052 is withdrawn, its heading kept. The lead's call: the first Profile open took 4 s to 9 s against a rule of under 6 s. If the first Profile open, tapped 25 s after the open, is still over 6 s after the revert, the cause is Stage 1's deferral and the question goes to the developer.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings against the reverted Let. Not run on a device; the re-measure (first Profile open, 5 times) waits for the developer.
