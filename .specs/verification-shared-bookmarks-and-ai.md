# Verification: shared bookmarks and AI

Problem ID: shared-bookmarks-and-ai
Problem: One folder-based bookmark store for every applet, and an X applet built around it
Spirit animal: 🦫 Beaver

Plan: [plan-shared-bookmarks-and-ai.md](plan-shared-bookmarks-and-ai.md). Decisions 0033 to 0043.

Checked on 2026-12-03 on the emulator Genesis_Verify_API_37 (`emulator-5554`, Android 17), with the Genesis debug build (`app.nirvana.genesis`) and the servelet from `nirvana-applets/bookmark-servelet` at a44fb5ac1f0d486b3e4e743636860c4a9c2fdbba. No physical phone was used. Nothing was posted, liked, reposted, followed or bookmarked on X.

X is signed out on the emulator, and no credentials were typed. Signed out, Home requires an account, so the applet opens on X's own login page and shows no applet screen. Every journey below needs an applet screen, so each is **blocked: needs X sign-in on the emulator** unless its row says otherwise. Each is implemented in the code named by its decision; "implemented" alone is not a pass.

## Checks without an applet screen

| Check | Result | What was seen |
| --- | --- | --- |
| `npm run typecheck`, `npm run check`, `npm run build` | Verified | Pass with `"warnings": []`; the check finds the servelet `library` → `bookmarks` (90 checks) |
| Install | Verified | `dev install` receipt: `x-bookmarks`, status `current` (revision 9 for the fresh-install walk) |
| Fresh-install walk (step 7.4) | Verified | Built and installed, Genesis force-stopped and started, "X, Development build" opened from the launcher: X's login page, no applet error in logcat, Back returned to the launcher. Genesis was not uninstalled and its data was not cleared |
| No servelet at launch (decision-0034) | Verified | No servelet or `library.request` event in the launch traces of the bench runs or the fresh-install walk; the feeds' saved ids come from the local copy in local storage |
| Provider reach from the app page (spike 5.1, decision-0037) | Verified | Anthropic 401, OpenAI 401, xAI 400, OpenRouter 401, each with a readable body; Pangram `TypeError` (its preflight gets 405 with no CORS headers) |
| Demo provider | Verified off-device | Its stream and Test were run in a scratch script outside the applet: the fixed answer arrives a few words at a time over about two seconds, and Test answers "Works". Not seen on a screen |

## Journeys

| Id | Journey | Result | Note |
| --- | --- | --- | --- |
| L1 | Bookmark a Home post | Blocked: needs X sign-in | |
| L2 | Also bookmark on X, then On X | Blocked: needs X sign-in | |
| L3 | Add to folder from the toast, create "Test" | Blocked: needs X sign-in | |
| L4 | Long-press the bookmark | Blocked: needs X sign-in | |
| L5 | Remove, then Undo | Blocked: needs X sign-in | |
| L6 | Note and search | Blocked: needs X sign-in | |
| L7 | Selection: Add to folder, Remove from folder, Remove | Blocked: needs X sign-in | |
| L8 | Rename, recolour, move and delete a folder | Blocked: needs X sign-in | |
| L9 | Restart, then flight mode | Blocked: needs X sign-in | The local copy of saved ids is in place (no servelet at launch, above) |
| N1 | Each tab and Back | Blocked: needs X sign-in | |
| N2 | Avatar → Profile, Bookmarks, Settings | Blocked: needs X sign-in | |
| Q1 | Autoplay GIFs off | Blocked: needs X sign-in | |
| Q2 | Hide video-only posts | Blocked: needs X sign-in | |
| Q3 | Autoplay on x.com | Blocked: needs X sign-in | Links to X's own page `/settings/autoplay` as the website |
| P1 | Private row and its caption | Blocked: needs X sign-in | |
| P2 | No private row in feeds | Blocked: needs X sign-in | |
| D1 | One-photo download | Blocked: needs X sign-in | |
| D2 | Four-photo download sheet | Blocked: needs X sign-in | |
| D3 | GIF download | Blocked: needs X sign-in | |
| D4 | Video post | Blocked: needs X sign-in | Saving a video is itself blocked by a platform gap (decision-0035); the sheet's "Video can't be saved yet" row is what D4 checks |
| E1 | Folder export, every Links format and Data | Blocked: needs X sign-in | |
| E2 | Selection as a Markdown document | Blocked: needs X sign-in | |
| E3 | Image card, light and dark | Blocked: needs X sign-in | The 4.3 spike (does X's image host keep the canvas clean?) is still open; the first card's `export.card` log line answers it |
| E4 | Export from the snapshot | Blocked: needs X sign-in | |
| E5 | Export a chat | Blocked: needs X sign-in | |
| A1 | Demo provider, Test | Blocked: needs X sign-in | Demo checked off-device, above |
| A2 | Ask from a post | Blocked: needs X sign-in | |
| A3 | Scroll while it answers | Blocked: needs X sign-in | |
| A4 | Pill, follow-up, Stop | Blocked: needs X sign-in | |
| A5 | Chat tab: search, filter, rename, pin, delete | Blocked: needs X sign-in | |
| A6 | Three asks and a fourth | Blocked: needs X sign-in | |
| A7 | Background mid-answer | Blocked: needs X sign-in | |
| A8 | Wrong key, Test, Ask, Export settings | Blocked: needs X sign-in | The spike shows each provider answers a wrong key from the app page with a status the client maps to "The key was refused" |
| V1 | Check with no key | Blocked: CORS (decision-0037) | Check is built disabled: a dimmed button whose tap explains the reason, and a disabled Pangram row in Settings → Detection |
| V2 | Check on a short post | Blocked: CORS (decision-0037) | The 50-word floor is recorded for when Check can be built |
| V3 | Check with a key | Blocked: CORS (decision-0037), and needs a key | |
| Live providers | Ask with a real key (Anthropic, OpenAI, xAI, OpenRouter) | Blocked: needs a key | Not run; only the Demo is keyless |

Counts: 36 journeys. Verified 0, failed 0, deferred 0, blocked 36: 33 need X sign-in on the emulator and 3 (V1 to V3) are blocked by Pangram's CORS answer. Live providers are blocked separately, needing a key.

## Speed

From `runtime/`, `node android/tools/bench.mjs` on emulator-5554, signed out of X, in the same session state for both builds. Cold-start times on the emulator vary widely between runs. The journey scenario was not run: signed out, there is no feed to scroll.

| Scenario | Old build | This branch |
| --- | --- | --- |
| Cold start | 5175 ms, app 1420 ms/s, PSS 146 MB | 5480, 5826 and 4077 ms, app 1160 to 1360 ms/s, PSS 158 to 161 MB |
| Idle | app 34 to 36 ms/s, PSS about 157 to 159 MB | app 32 and 29 ms/s, PSS 160 to 165 MB |

CPU is lower in both scenarios. The middle cold time is 6 % over the old one; one run of three is 13 % over and one 21 % under, which is the emulator's noise rather than a trend. PSS is up about 3 to 7 MB when idle and 12 to 15 MB in the cold start, from the larger UI bundle; nothing starts the servelet at launch (decision-0034). The cold-start PSS is 8 to 10 % above the old build, at the plan's 10 % limit; recheck it signed in with the journey scenario.

## Phone

On 2026-12-03, on a Samsung SM-M307F with Android 11, both applets were installed with `genesis-applet dev install` into `app.nirvana.genesis`.

- Hacker News passed every check:
  - The feed loads.
  - Saving opens the Save screen, a new folder is ticked at once, and a note is kept.
  - Saved shows All and folder counts, and search matches note text.
  - Remove with Undo restores the folder and note.
  - Renaming and deleting a folder both work, and a story in a deleted folder moves to Unfiled.
  - A saved story survives a force-stop and relaunch, and stays readable offline while the app runs.
  - The test story and folder were removed afterwards.
- X installs at revision 2 and launches signed out, with no applet errors in logcat.
- X sign-in with Google is blocked on X's side:
  - Google's account chooser works, and X's page receives a valid Google credential.
  - The page posts it to `jf.x.com/onboarding/web/actions/begin_signup_sso`.
  - X answers that request with "An unexpected error occurred. Please try again."
  - The applet and Genesis do not touch that request, so there is nothing to fix on our side. The endpoint is the sign-up one, which suggests the Google account has no X account linked; the other possible cause is that X refuses this sign-in from a WebView.
  - The error that showed before any tap was left over from an earlier attempt; a fresh load of the login page clears it.
- The 33 signed-in journeys therefore remain blocked on the phone as well.

## Not checked

- Every journey above on a signed-in emulator, and the native-feel bar of the plan's section 6 (one-frame icon change, the Library's first page within 300 ms, library requests under 100 ms, 500 bookmarks and a long chat without dropped frames).
- A live provider with a real key.
- Pangram, until applets have a network call that CORS does not block.
- X signed in on a phone, the dark theme and 200 % text.
