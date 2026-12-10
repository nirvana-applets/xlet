# Data layer foundation and Home

Problem ID: `applet-revamp` · Problem: Revamp every applet with the native-feel guidance

- Goal: read X's own timeline responses into a framework-free data layer, and move Home onto it first, while every other screen keeps working as before.
- Changes: SDK and tools pinned to 0.3.1; the applet's version stays 0.3.0, and the `library` service and every storage collection are unchanged. Context `account` removed and lazy context `act` added; the account route runs in `primary`. New `src/shared` (records, links, feed names, media tiles), `src/page` (surface registry, timeline normaliser, list engine, Home surface and the empty surfaces of the later parts), `src/data` (stores, post table with its overlay, Home), `src/view/renderer.ts`, `src/legacy.ts`, `src/snapshot.ts` and empty `src/styles/x2.css` to `x7.css`. The action bar moved to `src/components/actions.tsx`. Home is `src/screens/home.tsx`; `timeline.tsx` keeps Notifications and X's bookmarks and likes. The DOM readers `thread` and `trends` are now `dom.thread` and `dom.trends`.
- Decisions: decision-0076.
- Verification: `npm run check` and `npm run build` pass. Not run on a device.
