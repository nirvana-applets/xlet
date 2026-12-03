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

The journeys were first run on the emulator, signed out, where all of them were blocked. They were then run on the phone (section Phone below), signed in to X with GeckoView as @nirvana_gb_01, at revisions 10 to 18. The results below are from the phone.

| Id | Journey | Result | Note |
| --- | --- | --- | --- |
| L1 | Bookmark a Home post | Verified | |
| L2 | Also bookmark on X, then On X | Skipped | Not run, so that nothing changes on the X account |
| L3 | Add to folder from the toast, create "Test" | Verified | The new folder is ticked at once. The New folder field does not take focus |
| L4 | Long-press the bookmark | Verified | Opens the folder sheet, and bookmarks the post first if it was not saved |
| L5 | Remove, then Undo | Partly verified | Removal shows "Removed from Bookmarks" with Undo; the toast closed before Undo was tapped, so Undo is unchecked |
| L6 | Note and search | Verified | Search matches the note. The folder chips keep their full counts while a search filters the list |
| L7 | Selection: Add to folder, Remove from folder, Remove | Verified after a fix | Add to folder and Export did nothing over a selection, because the leave guard took the tap; fixed in `012eb55` |
| L8 | Rename, recolour, move and delete a folder | Verified | |
| L9 | Restart, then flight mode | Verified | Bookmarks survive a force-stop. Offline, the Library works while X runs; a cold start offline is stopped by Genesis, not the applet |
| N1 | Each tab and Back | Verified after a fix | Back on a screen restored as a tab's first page now goes to the tab's start (`fe72fd0`) |
| N2 | Avatar → Profile, Bookmarks, Settings | Verified | Profile shows the account after a long skeleton |
| Q1 | Autoplay GIFs off | Partly verified | The switch persists; its effect on a GIF was not seen, as no GIF post appeared. Switched back on |
| Q2 | Hide video-only posts | Partly verified | The switch persists; its effect was not seen. Switched back off |
| Q3 | Autoplay on x.com | Verified | Opens X's own `/settings/autoplay` page with the info banner. Nothing was changed there |
| P1 | Private row and its caption | Verified | Ask, the dimmed Check, File and the caption, on a video post |
| P2 | No private row in feeds | Verified | Not on replies or in feeds |
| D1 | One-photo download | Verified | Saved a 2048×2048 JPEG to Downloads |
| D2 | Four-photo download sheet | Not run | No four-photo post appeared in Home |
| D3 | GIF download | Not run | No GIF post appeared in Home |
| D4 | Video post | Verified | On a video-only post Download is hidden, as the plan says; "Video can't be saved yet" is for mixed posts, and none appeared |
| E1 | Folder export, every Links format and Data | Verified | Links 48 B, Links as Markdown 232 B, CSV 298 B, Document 853 B and Data 1,566 B, each read back from Downloads. Share opens Android's share sheet |
| E2 | Selection as a Markdown document | Verified | After `012eb55` |
| E3 | Image card, light and dark | Verified after a fix | The PNG card was larger than the host's 256 KiB message limit; cards now fall back to JPEG within it (`196d8e6`). X's image host keeps the canvas clean |
| E4 | Export from the snapshot | Verified | With Wi-Fi and mobile data off and X open: Document, 853 B, saved with the post text, the quoted post and the note |
| E5 | Export a chat | Verified | |
| A1 | Demo provider, Test | Verified | "Works, 121 ms" |
| A2 | Ask from a post | Verified after a fix | The chat write now checks its stored revision (`a00b417`) |
| A3 | Scroll while it answers | Not run | The Demo answer ends in about two seconds, too short to test |
| A4 | Pill, follow-up, Stop | Verified | |
| A5 | Chat tab: search, filter, rename, pin, delete | Verified | After the rename sheet closes, the search field takes focus |
| A6 | Three asks and a fourth | Not run | Needs long answers; the Demo is too short |
| A7 | Background mid-answer | Not run | Same reason as A6 |
| A8 | Wrong key, Test, Ask, Export settings | Not run | Needs a provider key; Export settings saved, see `facf726` |
| V1 | Check with no key | Verified in its disabled state | The toast reads "Pangram's service doesn't accept requests from an app like this one yet…" with a Settings action; Settings → Detection shows the same, dimmed |
| V2 | Check on a short post | Blocked: CORS (decision-0037) | |
| V3 | Check with a key | Blocked: CORS (decision-0037), and needs a key | |
| Live providers | Ask with a real key (Anthropic, OpenAI, xAI, OpenRouter) | Blocked: needs a key | |

Counts: 36 journeys. Verified 23 (5 of them after a fix), partly verified 3 (L5, Q1, Q2), skipped 1 (L2), not run 7 (D2, D3, A3, A6, A7, A8 and live providers aside), blocked 2 (V2, V3). Failed 0.

### Fixes made during the phone run

- `9352a3e`: the account page stays awake until the handle is known, which GeckoView needed for the account to be found.
- `012eb55`: Add to folder and Export work over a selection.
- `5d96c2c`, `a00b417`: settings and chat writes check the stored revision.
- `fe72fd0`: Back goes to the tab's start when nothing is behind.
- `196d8e6`: card and part sizes follow the host's `messageMaxBytes`, with a JPEG fallback.
- `facf726`: the toast says "Saved to Downloads" for files written at once; the Image cards row says "An image per post".

### Findings not fixed

- The Library's quoted cards are clipped and overlap. On an image card, "Quoting @AnthropicAI" sits above the post's photo and the quoted text is missing.
- The quoted text in exports is cut mid-sentence, because the snapshot keeps 1,200 characters of a quote (`store.ts` `snapshotOf`).
- The folder chips keep their counts while a search filters the list.
- The New folder field does not take focus.
- After the Chat rename sheet closes, the search field takes focus.
- A post with 35 replies showed "No replies yet."
- A post can take about 20 s to load, and X's page shows through for a moment (`onError: "applet"` is an option).
- Some avatars show an initial instead of the photo.
- Notification text overflows, and Settings switches are clipped.
- The Autoplay GIFs caption does not change with the switch.
- A tap redirected to `/i/chat/pin/new`.
- `mirrorToX` defaults on.
- The mock storage does not enforce revision checks.

### Genesis findings, not changed

- A cold start with no network is stopped by Genesis (`Shell.java:1288`), even for applets whose library works offline.
- When lmkd kills any Gecko process, even a background one, the whole applet is retired. X on Gecko uses about 1.3 GB per content process on this 3.7 GB phone.
- EngineFeatures does not detect that X's Google sign-in fails in WebView, so X had to be moved to GeckoView by hand. There is no global engine default.
- `downloads.save` accepts `data:` URLs up to 2 MiB (`runtime/crates/host/src/files.rs`), but a message can carry only 262,144 bytes (`message_max_bytes`), so anything between the two fails.
- Chrome tabs from an earlier test were left open.

### Incident

During E1, sharing a file went to Brave, which followed the post link into the official X app. Only view intents were sent; no composer opened and nothing was posted. The CG post shows as bookmarked on X in the official app; this run did not bookmark it on X (L2 was skipped).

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
- Google sign-in then worked with X on GeckoView instead of WebView, and the journeys above were run signed in.

## Not checked

- The native-feel bar of the plan's section 6 (one-frame icon change, the Library's first page within 300 ms, library requests under 100 ms, 500 bookmarks and a long chat without dropped frames).
- A live provider with a real key.
- Pangram, until applets have a network call that CORS does not block.
- The dark theme and 200 % text.
- The speed bench signed in with the journey scenario.
