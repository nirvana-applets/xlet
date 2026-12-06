# Revert the first screen split and its chunk retry (UI performance final review)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: take out stage 5's split, which failed its rule on the phone (final review instruction X-1).
- Changes: `e0d0816` reverts `b3206a7` (a failed chunk is tried once, then Try again) and `4354a14` reverts `1a4fac4` (`build.foreground.split`, `lazyScreen`, `prefetchScreens`). `applet.json` has no split option, `src/ui/lazy.tsx` is gone and every screen is in `foreground.js` again. Let reverted `build.foreground.split` at the same time. The records of both original changes stay as history.
- Decisions: decision-0074 is withdrawn, its heading kept so later ids do not move. The lead's call: the first frame went from 1.34 to 1.38 s, where the rule asked for 300 ms better; with no gain, the extra files and the blank-stage risk are not worth keeping.
- Verification: built against the reverted Let (`link-framework.mjs`): `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device.
