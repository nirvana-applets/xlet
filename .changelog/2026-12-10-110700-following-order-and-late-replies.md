# Following order and late replies

Problem ID: `applet-revamp` · Problem: Revamp every applet with the native-feel guidance

- Goal: fix three defects the phone passes left open: older Following posts above newer ones after the New posts pill follows a load more, a replies area that drew nothing once its wait ended, and the check that another account's profile recovers from a slow first load.
- Changes: when X's copy leads with new rows after dropping rows from its top, those rows go on top of the held rows; a list in time order (Following) puts X's continuation right below a reloaded copy, in the data layer and in the held order (`src/hold-order.ts`); load more keeps going, up to three rounds, while its rows join above the screen. The replies area shows a note with Try again after its 10 s wait, and replies that arrive late still draw. The profile needed no change: its states follow the data, so a late answer draws. The version is unchanged.
- Decisions: decisions 0093 and 0094.
- Verification: `npm run check` and `npm run build` pass, and `npm test` passes 29 tests, three of them new synthetic cases for the order rules. Revision 128 is installed on the phone: Home, Following, a thread with replies, a profile, Explore, pull-to-refresh, load more, a full-screen video and Back work. Not reproduced on the phone: the pill after a load more in Following, and a reply answer later than 10 s; both rest on the tests and the code.
