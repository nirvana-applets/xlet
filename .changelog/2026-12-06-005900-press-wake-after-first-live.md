# A press takes no wake hold before X's primary page is live (UI performance review)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: a touch during the cold start no longer tells Genesis that the first screen is done (code review finding R7, the applet side).
- Changes: `src/ui/wake.ts` takes no hold until `usePressWake` has seen `primaryLive` true once. `useAccountWatch` in `src/store.ts` returns whether the account watch, which sits on the primary page, has a live value: a read of the loaded page, not a kept copy. `Shell` passes it on.
- Decisions: decision-0072, revised.
- Verification: `link-framework`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check: with the debug log on, touching the screen during a cold start shows no `hold` before the primary page's first live value, and the next context's start reason is the live value or the cap, not a hold.
