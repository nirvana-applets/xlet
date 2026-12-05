# The account on resume: read again from the page, the session gap recorded (UI performance review)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: answer code review finding X1, that returning to the app no longer notices an account change, without a page reload on resume.
- Changes: no behaviour change. The SDK already resyncs every open watch on resume, the account watch included, which is the only fresh read it offers; it reads the document X's page holds. The comment in `useAccountWatch` (`src/store.ts`) now says so. The gap, a session X ended or an account switched while the primary page stayed loaded, is recorded with its reason. The current spec lists it.
- Decisions: decision-0075.
- Verification: `npm run check` and `npm run build` pass with no warnings. Nothing to run on a device for a record; the gap itself is unchanged.
