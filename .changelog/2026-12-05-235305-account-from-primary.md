# The account is read from the primary page (UI performance, stage 1, variant A)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: stop loading and holding X's account page during a cold start, while Home is still booting.
- Changes: the `library:account` watch moves from the `account` context to `primary` (decision-0051). `ACCOUNT_LATE_MS`, `useAccountDue`, the awake hold on `account`, `markHomeFresh` and the resume `reload("account")` are gone; the signed-out rule reads `primary`'s status. On resume the account is cleared and taken again from the primary page's current read. `bootstrapAccount` keeps its last parse per bootstrap script while the text length is unchanged, since the reader now runs after every change of Home.
- Decisions: decision-0051.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check (gate 1): 10 cold opens, the handle is known within 2 s of live Home in each; the side menu's Profile opens the signed-in profile; sign out from any tab forgets the library.
