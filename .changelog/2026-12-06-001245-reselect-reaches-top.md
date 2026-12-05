# Reselecting a tab reaches the top (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: reselecting Home from deep in the feed scrolls all the way to the top (bug 12).
- Changes: `src/feed-hold.ts` adds `settleAtTop` and `scrollToTop`: scroll anchoring is off on the scroller until the scroll settles, and a scroll that ended short without a touch is finished. `stopHolding`, the New posts pill, go-up, show-newest and the app's `toTop` (`src/app.tsx`) use them.
- Decisions: decision-0064.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check: reselect Home from 60 flings down and after Back from a post, 10 of 10 reach the top on the first tap.
