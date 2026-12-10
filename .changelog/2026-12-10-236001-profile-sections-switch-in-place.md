# Profile sections switch in place

Problem ID: `applet-revamp` · Problem: Revamp every applet with the native-feel guidance

- Goal: switching a profile between Posts, Replies and Media changes only the list, with no second copy of the header fading through and no name in the top bar while the profile's own name is in view.
- Changes: a switch between two sections of one profile has no motion, as the Bookmarks segments already had. The top bar's name is hidden by default and shown by the scroll timeline, so a section too short to scroll (no active timeline) no longer shows the name above the profile's own.
- Decisions: none.
- Verification: `npm run check`, `npm test` (30) and `npm run build` pass. On the phone (revision 152): Posts to Replies to Media shows one header throughout and no rows of the last section; the name stays out of the top bar on the short sections and appears on Posts once the name scrolls under the bar.
