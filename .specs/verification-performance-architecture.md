# Verification: applet load performance

Problem ID: `applet-load-performance`
Problem: Applets open, navigate and return too slowly; the X applet shows the website unasked and wrong empty states

Checked on 2026-12-04 on one physical phone (Samsung SM-M307F, Android 11, Wi-Fi), with the Genesis debug build and the applet installed for development. Branch `feat/applet-load-performance` in three repositories; the last device run (run E) used these heads, which are also the branch heads at writing:

| Repository | Head | Commits over `develop` |
| --- | --- | --- |
| `nirvanacp/runtime` | `6a8ff70` | 26 |
| `nirvanacp/let` | `fe9aca7` | 29 |
| `nirvana-applets/xlet` | `c77336a` (installed as revision 34) | 46 |

Every number is one phone on one network. Times are counted from the tap, read from the applet's debug log and the runner's tap marks. The debug log holds no page paths, handles or post ids (checked in runs C, D and E: only origins and salted path hashes). Writes to the account (posting, liking, following) were not made.

## What changed

- **Genesis (runtime).** GeckoView and its content process start with Genesis. An applet's pages start together, and since the gate 4 fixes the other pages wait for the first page's turn (released hold, or 12 s). Routing inside the page: the shell asks the site to route by its own link, then by a history step, and loads only when the site does not answer. Same-URL history updates no longer count as new entries, and a late history answer is waited for up to 5 s. Memory is freed in steps: idle covered pages are discarded and restored, contexts can start lazily, and the last used applet is retired only a minute after a complete trim. The log carries a page's origin and a salted path hash, never the path.
- **Let SDK.** `useScreenData` gives each screen its watches and a phase (`loading`, `stale`, `fresh`, `empty`, `auth`, `error`). Entities and `useEntity` let rows read their own record. Every command is bounded by a deadline. `useLoadMore` and grid lists. The router asks for in-page navigation where the applet asks (`navigation: "inPage"`), holds the page awake until the screen has data (`waitWhen` for content still owed), reloads an in-page page at its deadline only while it loads and never after it was ready or while a navigation is open, and a tab select takes back an open navigation. Debug events `screen.shown`, `screen.fresh` and `page.timing`.
- **This applet.** Every routed screen draws through `useScreenData` (decision-0050); rows read their own record and list fields; every list is virtual; rows open on the finger's lift; Home's first screen is kept on the phone; links route inside X's page except search; Media and post pages are held for content X still owes; text-only quotes open through X's own quote box; the account page waits for Home on a start with a stored handle. The change records in `.changelog/` from 2026-12-04 name each commit.

## How it was measured

| Run | Build | What it covered |
| --- | --- | --- |
| Baseline | before this work (applet revision 27) | cold start, return, post and profile open, Back, tab switch |
| A | after stage 3 (runtime `a358e2f`, let `f4ef4ed`, xlet `633820b`) | every measure below, trim levels |
| B1 | after the gate 4 fixes (xlet revision 31) | the same measures again |
| B2 (page sweep) | runtime `6a8ff70`, let `54817a0`, xlet `c56530e` | every tab and screen, each control once, Back and a leave and return on each |
| C | let `fe9aca7`, xlet `b172551` (revision 32) | each fix of runs B1 and B2, the measures again |
| D | xlet `f3fbabc` (revision 33) | final review fixes X1 to X4, regressions |
| E | xlet `c77336a` (revision 34) | X1 on deep rows, regressions |

Cold start is Genesis killed, then the applet's icon tapped, until Home's rows are fresh from X's page. Return is leaving Genesis for 5 or 30 s and coming back. Scroll is the longest `frame.long` blocking time over about 60 to 90 swipes of Home.

## Before and after

| Measure | Target | Baseline | Run A | Run B1 | Runs C to E |
| --- | --- | --- | --- | --- | --- |
| Cold start to live Home rows (median) | under 4 s | 28.5 s in 1 of 3; no rows within 25 s in 2 of 3 (the earlier 8 s figure was an empty first value) | 30.4 s (26.2 to 30.8) | 21.7 s | C 18.4 s (17.7, 18.4, 22.3); D 20.9 s once |
| Return after a 5 or 30 s leave | under 1 s | 3.0 s | a full start (X retired 1 s after each leave) | 0.8 to 1.1 s, X kept | C: Home kept on screen, no reload; after 90 s with the applet closed at 60 s, 1.2 s |
| Post opened: author and text | under 150 ms | over 9 s | not timed | drawn at once from the row's record | same |
| Post replies | under 2.5 s | over 9 s | 9.6 to 10 s | 3.3 to 3.9 s | C 5.4 to 5.6 s; D 9.7 to 11.7 s; E about 7 s (spinner until then) |
| Full X loads per post or profile open and Back | 0 | 2 | 2 | 0 | 0, except a video tap on a profile row (N-c) |
| Longest UI block while scrolling | under 50 ms | 155 to 212 ms on return | 645 ms | 100 ms | C 298 ms, D 322 ms, E 183 ms |
| Load more, Home (median) | none | not timed | not timed | about 2.1 s | C 1.8 s; one 10 s deadline at the end of a scroll (N-e) |
| Load more, Notifications | none | not timed | 10 s deadline twice | not timed | C 1.4 s, then the end note |
| `route.fallback` reloads in an idle 40 s on a post | 0 | not timed | not timed | reloads at about 15 and 21 s | 0 in runs C, D and E |

The waiting order of the other pages on a cold start (the N1 attempt) stays: run B1's median is 8.7 s better than run A's, over the 3 s it had to gain.

## Bugs found by the runs and the sweep

### Run A

| Bug | Status |
| --- | --- |
| 1 The new route's ready watch bound to the page being left; reload at 15 s | Fixed, let `a4bd29d` |
| 1b, 5 Back loaded the same page again (double Back), Back on Search loaded Explore in full | Fixed, runtime `1bc10cc` |
| 2 The history step gave up after 1 s; two full loads per open and Back | Fixed, runtime `115d9ed` |
| 3 Load more ended at its 10 s deadline on short pages | Fixed, xlet `bdd2312` |
| 4 The phone's trim level 80 retired X a second after every leave | Fixed, runtime `d72b6af` |
| 6 Back from a post after the manager loaded Home in full | Fixed by 2 |
| 7 Cold start 26 to 30 s | Named miss (cold start floor); attempt kept: runtime `1cc6523`, xlet `f88c525` |
| 8 Page paths in the log | Fixed, runtime `3109576`, let `c9e944b` |
| 9 Trim levels 5 to 60 could not be sent | Named miss (levels 40 and 60) |
| 10 Replies over 2.5 s | Named miss |
| 11 UI block over 50 ms | Named miss (scroll) |
| 12 Memory: X's page 530 MB | No target; recorded |

### Run B1

| Bug | Status |
| --- | --- |
| A A ready, idle post reloaded at about 21 s | Fixed, let `323c097` and xlet `790d23a`; run C, D, E pass |
| B Back from a profile at about 15 s undone by a reload | Fixed, let `323c097`; runs C (4 of 4), D, E pass |
| C A tap on Home's row 2 opened a different post | Fixed, xlet `689c6a8`; run C pass |
| D Back at a tab's start page leaves X | Named miss (D/N-g) |
| E Returning to the Search tab is a full load (12 to 28 s) | Named miss |
| F The tab underline under the wrong tab | Fixed, xlet `7c93760`; run C pass. The bar left is the progress bar, which looks like an underline (cosmetic) |
| G Reopening Genesis lands on the launcher | Named miss |
| H A command cut by a reload reports `UNKNOWN` once, then succeeds | No fix: the reloads that cut it are gone with A and B |

### Page sweep (run B2)

| Bug | Status |
| --- | --- |
| 1 A post opened from a profile at about 15 s showed the reload error | Fixed, let `323c097`; run C pass |
| 2 A text-only quote opened an unrelated post | Fixed, xlet `689c6a8`; runs C and D pass |
| 3 Text-only quotes were disabled | Fixed, xlet `7d180d8`, and `5c04b14` for a row whose cell X dropped (run C Q1); run D pass |
| 4 No replies after an in-page open | Fixed, let `fe9aca7`, xlet `d75006b`; runs C, D, E pass |
| 5 A non-reply listed under the replies | Named miss |
| 6 "No replies yet." flashed before the replies | Fixed, xlet `d75006b`; runs C and D pass |
| 7 Another profile's Media stayed a skeleton | Fixed, let `fe9aca7`, xlet `d75006b`; run C pass (tiles by 9 to 11 s) |
| 8 The own Media section a skeleton for ever after a reopen | Fixed, let `fe9aca7`, xlet `d75006b`; run C pass |
| 9 A Library row opened X's post instead of the saved post | Fixed, xlet `2e8e4a0`; runs C and D pass |
| 10 Library search cleared after Back | Fixed, xlet `2e8e4a0`; run C pass |
| 11 The search highlight leaves a gap inside a word | Named miss |
| 12 Home reselect stops about 100 px short of the top | Named miss |
| 13 A detail-style time flashed on list rows | Fixed, xlet `6036642`; run C pass |
| 14 Slow loads after a trim, pull to refresh, own profile | Named miss |
| 15 The Bookmarks title changes between Library and Bookmarks | Named miss |
| 16 Every search result tab switch is a full load | Named miss |
| 17 A trend tap opened another trend while the list refreshed | Named miss |
| 18 The grouped notification row cannot be tapped | Named miss |
| 19 Rapid tab taps dropped the last tap | Fixed, let `fe9aca7`, xlet `577e592`; runs C and D pass |
| 20 No offline note when the network drops during a load | Named miss |
| 21 Search result skeletons do not match the results | Named miss |

### Runs C to E

| Bug | Status |
| --- | --- |
| Q1 A list row's text-only quote ended `NOT_FOUND` after the page rested | Fixed, xlet `5c04b14`; run D pass (2 of 2) |
| N-a Home's position after Back from a post was sometimes earlier | Fixed, xlet `aec8e30`; runs D and E pass |
| N-b Replies drawn without text or avatar | Fixed, xlet `f3fbabc`; runs D and E pass. The cause was not proven |
| N-c A video tap on a profile row does a full load | Named miss |
| N-d A Home row showed the opened post's whole text after Back | Fixed, xlet `7167ad9`, and `c77336a` for rows deep in the feed (failed 3 of 3 in run D); run E passes 5 of 5 |
| N-e Home stops loading after a load-more deadline | Named miss |
| N-f `frame.long` while scrolling | Named miss (scroll) |
| N-g Back from the Search landing leaves the applet | Named miss (D/N-g) |
| Replies slow on posts with many replies (run D) | Named miss (replies) |

Observations, no defect: in run D a pan of about 4 CSS px opens a row, which is inside the 8 px open rule; the quote box on a focused post is centred (cosmetic).

## Named misses

| Miss | Reason |
| --- | --- |
| Cold start floor: 18.4 to 21.7 s, target 4 s | X's own work after its page loads. Single warm loads of Home with no other page loading take 11 to 19 s from commit to rows; nothing of Genesis or the applet runs in that window. The applet shows its stored Home meanwhile. |
| Replies over 2.5 s | X's page sends the thread first and the replies seconds later (6 to 10 s on this phone); the applet shows a spinner until they come. |
| Scroll `frame.long` 183 to 322 ms, target 50 ms | The event has no attribution. Candidates: the Home list remounting with up to 800 held keys, one entity subscription per row. There is no measurement of `develop` on the same scroll yet; it comes before any change. |
| Trim levels 40 and 60 untested | Android refuses `am send-trim-memory` for these levels by process state, and the phone never sent them. Levels 10, 15 and 80 behaved as designed. |
| N-c, a video tap on a profile row is a full load | After X's player opens, X commits a new document with no origin and no route matches it, so the post opens by a full load (8 to 14 s). Why X leaves the document is unknown; the next step is a capture of that document and the player's ancestors. |
| N-e, Home stops after a `loadMore` deadline | By decision-0050: after a 10 s deadline the list neither retries nor claims its end. A manual Show more needs an SDK `stalled` state first. |
| 5, a non-reply under the replies | The thread reads every post in X's column, which includes X's related posts. Cutting them needs X's section marker, which needs a page capture; a guessed selector could drop real replies. |
| 11, 15, 21 | Cosmetic. 15 is a choice between two titles. The repeated Media tiles of 21 are X's own rows. |
| 12, Home reselect stops short | Low; the cause is not proven (the held list's pin or the row estimate) and needs a trace. |
| 14 and E, slow loads after a trim and on the Search tab | At trim level 15 Genesis discards covered pages, so each return is a restore and a full load at X's own speed. Pull to refresh is a full load by design. A follow-up for the memory contract: keep the page of the tab left last. |
| 16, search result tabs are full loads | By design: the search route loads, because X answers a new query reliably only on a loaded page. A per-tab cache is new work. |
| 17, a trend tap opened another trend | No defect in the tap path: keys are stable and a lift goes to the element pressed. Most likely the list reordered before the tap; a follow-up only if a person reproduces it. |
| 18, the grouped notification row | X's grouped row leads to X's own timeline page, which has no route. Needs a page capture and a route. |
| 20, no offline note | After X's error page X's cached shell draws, so the read is real. An offline state needs a reader for X's in-page error and a connectivity signal. |
| G, reopening Genesis lands on the launcher | Genesis, low. |
| D/N-g, Back at a start page leaves the applet | Unchanged from `develop`: each tab is its own context, and Back at a context's start page leaves. Going to Home first is a product decision. |

## Not verified

- Trim levels 40 and 60; rotation; 200% text; a screen reader.
- Composer submit, like, repost, follow and other writes, by rule.
- Other phones and networks.
- The applet's `package.json` still names SDK 0.3.0, and `published/` is the earlier build. The applet builds only against the linked framework until a Let release carries the new SDK API; then the pins, the applet version and `published/` are raised together.
