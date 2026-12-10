# Presentation, integration and the old path removed

Problem ID: `applet-revamp` · Problem: Revamp every applet with the native-feel guidance

- Goal: show X's website only when it is meant to show, block the hidden page's media, connect the parts of the data layer, and delete the DOM readers the screens no longer use.
- Changes: every screen route needs the account; the router's `decide` in `src/routes.ts` shows the website only when pinned, for website routes and unrouted URLs, for non-account handle paths, or on `auth`/`unsupported`; `/i/web/status/:id` opens the post screen; `src/page/block.ts` blocks images, media and fonts on the hidden page, lifted for X's full-screen player; the account evidence moved to `src/page/account.ts`; the Profile tab's profile is a tab root. Display rules run in `src/data/display.ts`; Home, profiles, Notifications and Saved share `src/view/rows.ts`; Home's picture comes from the session; quotes open from their id. Deleted: `src/adapter/read.ts`, `src/adapter/pages.ts`, `src/pending.ts`, the DOM readers `timeline`, `dom.thread`, `header`, `posts`, `dom.trends`, `people`, `results`, `tiles`, `empty`, `photos`, `handle`, `selfAvatar` and the `ready.*` readers but `ready.compose`, the commands `setLiked`, `setBookmarked`, `setReposted`, `quote`, `openQuote` and `loadMore`, `ShowMore` and unused helpers. The version is unchanged.
- Decisions: decision-0077, decision-0078.
- Verification: `npm run check` passes with no warnings and `npm run build` passes. Not run on a device.
