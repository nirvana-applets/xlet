# Review: lifecycle, load times, interactions and UI performance

Date: 2026-12-04. Subject: the X applet (`x-bookmarks`) at revision 27, built from `feat/alpha-0.3.0` at `c0cb430`.

## Summary

- **Cold start:** the cached Home shows in about 3 s.
- **Live data:** it arrives 5–7 s after the applet opens, because the Gecko page needs that long to load `x.com`.
- **Screen opens:** they route quickly, at 100–350 ms to a skeleton or stale copy. What decides how fast the product feels is how long the skeletons stay up.
  - A post took 5–15 s to show content.
  - On X, Likes and Notifications were still skeletons after 4 s.
  - One profile showed "No posts yet" for an account with thousands of posts.
- **Biggest defects found on the phone:**
  - The raw X website flashes on Search and on Bookmarks → On X. On Search it showed the website with a "Done" bar for 6.5 s.
  - The route flapped from Notifications to Home and back on a single bell tap.
  - Profile posts went empty after the page went to rest.
  - Load-more never finished on a post and on Notifications, so the spinner stays up.
  - The applet closes 1.3 s after the user leaves Genesis, so every return is a full restart that loses the scroll position.
- **Performance:**
  - 66 long frames in about 5 minutes of use. The median is 146 ms and the worst is 357 ms.
  - Returning to Home blocks the UI thread for 170–195 ms every time.
  - At idle, the Gecko GPU process uses about 0.65 CPU core.

## Environment

| Item | Value |
| --- | --- |
| Device | Samsung SM-M307F (Galaxy M30s), Android 11, physical, serial `RZ8N20D84GX` |
| Genesis | `app.nirvana.genesis` 0.3.0, debug build |
| Applet | `x-bookmarks` revision 27 (installed with `genesis-applet dev install`), SDK and tools 0.3.0, React 19.3.1 |
| Engines | Foreground: Android WebView 158.0.8127.51. Contexts `primary`, `explore`, `account`: GeckoView |
| Build | `check` and `build` pass with no warnings |
| Account | The signed-in X account already on the phone. Nothing was posted, liked, followed or bookmarked |

## Method and evidence kinds

- **bench:** `runtime/android/tools/bench.mjs`, run as cold ×3, idle 15 s, and journey 180 s.
- **log:** the applet debug log (`files/logs/x-bookmarks/log-0.jsonl`). Revision 27 contributed 1,193 events. Older revisions are used only for recurring errors.
- **screen:** timed screenshots through agent-device. Screen recording was refused, because another T3 session on this machine still holds the phone's recorder. There is no video, so flashes shorter than about 300 ms can be missed.
- **static:** a read-only source review of `src/` at `c0cb430`.

Times written like `t=142.2` are seconds on the log's timeline for this run.

## Lifecycle timeline

### Cold start (bench `cold`, three runs)

| Phase | Run 1 | Run 2 | Run 3 |
| --- | --- | --- | --- |
| Process start → first `page.emit` (bench `coldMs`) | 3,322 ms | 2,951 ms | 2,988 ms |
| Host `resumed` commands | 453 ms | 427 ms | 421 ms |
| WebView start-up on the main thread | 243 ms | 134 ms | 127 ms |
| `applet.open` → foreground `view.create` | 276 ms | 244 ms | 245 ms |
| `applet.open` → `bound` (UI connected) | 1,209 ms | 1,023 ms | 1,008 ms |
| `applet.open` → `foreground.shown` (cached Home visible) | 1,397 ms | 1,231 ms | 1,256 ms |
| `applet.open` → first live data (`home:timeline` `watch.first`) | — | — | 7,111 ms |

The order is:

1. The `primary` Gecko view is created right after the foreground.
2. `account` is created about 1.1 s later.
3. `explore` starts only when its tab is first used.

The cached Home (`store.cached`) gives a first paint at about 1.3 s after open. Live data then needs about 6 s for Gecko to load `x.com/home`: the view is created at t=12.06 and the page reports `context.navigated` at t=18.95. The first two runs were stopped before their pages finished.

### Warm return (left with Home, came back after 31 s)

1. **t=292.5:** `window.front false`, and `primary` goes to rest.
2. **t=293.8:** `applet.close`. All four views are destroyed 1.3 s after leaving.
3. **t=323.4:** `applet.open {restored: true}`.
4. **Splash:** a light splash shows before the dark Home.
5. **t=324.5:** the cached Home is shown (1.1 s).
6. **t=329.6:** live data arrives (`watch.first` 5,410 ms).

Home came back at the top, not where it had been scrolled.

### Context activity during the session

`primary` moved between `awake` and `resting` 11 times. The UI's hold drops 8–13 s after a screen settles. Each later visit to a resting context starts with a raw-website reveal (bug 1).

## Load times by screen

| Screen | Tap → route | Route → first skeleton or stale data | Route → page ready (`router:ready`) | Content visible (screen) |
| --- | --- | --- | --- | --- |
| Home, cold | — | 1.3 s (cached copy) | 7.2 s | 1.3 s cached, 7.1 s live |
| Post (from Home) | <100 ms | 353 ms (`post:thread`, empty) | 2.28 s | still a skeleton at 5 s; content by 15 s |
| Back to Home | <50 ms | 186–327 ms (`watch.continue` 25 records) | 275–353 ms | yes, after a 170–195 ms blocked frame |
| Profile | <100 ms | 97 ms header, 228 ms posts | 1.27 s | header yes; posts never ("No posts yet") |
| Search / Explore (first use) | 23 ms | 525–562 ms | 1.0 s | raw website shown for 6.5 s first |
| Bookmarks → Library | <100 ms | service 742 ms, then 66 and 41 ms | — | about 1 s |
| Bookmarks → On X | <100 ms | 465 ms | 1.34 s | still a skeleton at 4 s |
| Bookmarks → Likes | <100 ms | — | 1.05 s | still a skeleton at 4 s |
| Notifications | 1.84 s (route flapped) | 380 ms | 2.28 s | 2 items at 5 s, then a spinner that never ends |

Service calls to the `library` servelet were fast (41–742 ms, all 200). The first call carries the wasm start.

## Interactions

| Input | Duration | Outcome |
| --- | --- | --- |
| Load more during the cold benches (autoload) | 583, 1,070, 2,996 ms | observed |
| Load more while scrolling Home | 2,138, 3,685 ms | observed |
| Load more on the post screen | 856 ms | observed |
| Load more on the post screen, second | **8,483 ms** | **unknown, `CONTEXT_REPLACED`** (ended by Back) |
| Load more on Notifications | **9,564 ms** | **unknown, `CONTEXT_REPLACED`** (ended by Back) |
| Load more after reselect | 2,182 ms | observed |

Across the whole log history (49 inputs) there were 45 observed and 4 unknown, with a median of 1,853 ms. Load more often takes 2–4 s.

- **Back:** five quick Backs on Home kept the applet on Home without errors.
- **Pull-to-refresh:** it reloaded `primary` (`reload: true`) and Home came back.
- **Home reselect:** inconclusive. After scrolling, the bars-away animation had hidden the tab bar, so the first tap landed on the feed.

## Bugs

Severity: **High** breaks a journey or shows wrong data; **Medium** is a visible defect or a heavy waste; **Low** is a minor defect or a risk.

| # | Severity | Bug | Evidence |
| --- | --- | --- | --- |
| 1 | High | Raw X website flashes on tab switches. (a) First Search tap: `context.reveal explore` 12 ms after the route, with the website and its "Done" bar up for 6.5 s (t=194.6–201.2). (b) Bookmarks → On X: `primary` revealed for 1.1 s (t=240.5–241.6). (c) After the cold benches, with no input, `primary` was revealed for 7.4 s (t=34.1–41.5). In each case the context was coming back from `resting`. The router presents `website` whenever page status is neither `ready` nor an unexpired `loading` (SDK `chunk-EOLHDUIU.js:189-208`), so a resting or stale context shows X itself until its agent reports again. | log, screen |
| 2 | High | A profile shows "No posts yet" for an account with posts (@beffjezos). The `profile:posts` and `profile:empty` watches delivered at 228 and 254 ms, before the context had navigated to the profile (t=167.84 against t=168.14). The UI hold dropped at t=175.4, the page went to rest, and the list never filled. The empty state is shown although no reading of the profile page said it was empty. | log, screen |
| 3 | High | The route flaps on the Notifications bell. It went `notifications` (t=250.53), then `home` (t=250.67) as a late same-document `/home` navigation arrived, then `notifications` (t=252.37). The screen showed a blank Home in between, and the tap took 1.84 s to land. | log, screen |
| 4 | High | Load more never finishes on a post's replies or on Notifications. The invoke stayed pending for 8.5 s and 9.6 s until Back replaced the context, ending `unknown`. Notifications showed 2 items and a permanent spinner. | log, screen |
| 5 | High | AI answers don't stream: they redraw about once a second. The live answer object is changed in place, so `useSyncExternalStore` never sees a new value. Only the 1 s store write re-renders it (`ai/asks.ts:267-293`, `components/conversation.tsx:56,78`). | static |
| 6 | Medium | The applet closes 1.3 s after the user leaves Genesis (`applet.close` at t=293.8 after `window.front false` at t=292.5). Every return is a restart: 1.1 s to the cached Home, 5.4 s to live data, and the scroll position is lost. The stored app settings have `askStay: false`, which may explain the policy. Worth deciding whether X should stay alive briefly. | log, screen |
| 7 | Medium | The post skeleton ignores what the feed already knows. Opening a text-only post shows a generic skeleton with a large media block for 5+ s, though the author and text came from the row that was tapped. | screen |
| 8 | Medium | Slow skeletons on On X, Likes and Post. `router:ready` arrives in 1–2.3 s, but content was still not drawn at 4–5 s. | log, screen |
| 9 | Medium | A light splash shows on a warm return before the dark UI, a white flash. | screen |
| 10 | Medium | A page answer cut off in the background can leave the pill on "Thinking…" forever. A failure that arrives just after resume is skipped by `resumeCutOff()` while the chat is still `live` (`ai/asks.ts:311-327,490-497`). | static (plausible) |
| 11 | Medium | "Add loaded" saves N posts with N full library reloads and N whole-set localStorage writes. Its "Adding x of y" total changes as it runs (`screens/timeline.tsx:135-172`). | static |
| 12 | Low | Compose's Post success evidence is only `notUrl: /i/flow/*`. A redirect to an error or login page is reported as sent (`screens/compose.tsx:128-131`). | static |
| 13 | Low | Un-bookmarking mirrors the removal to X even when the library had nothing to remove (`components/post.tsx:146-155`). | static |
| 14 | Low | Two asks at the 200-chat limit race to delete the same oldest chat, so the second fails with "Couldn't save the chat" (`ai/asks.ts:336-392`). | static (plausible) |
| 15 | Low | The folders sheet refresh after a failure omits `ns` and may read the default namespace (`screens/folders.tsx:83`). | static |
| 16 | Low | Inline video autoplay relies on `file` being set only for GIFs (`components/video.tsx:51-56`). | static (risk) |
| 17 | Low | Account resume race: if the watch never passes a non-fresh state, the handle is not set again (`store.ts:310-333`). | static (plausible) |
| 18 | Low | The quote card is centred on the post screen but left-aligned in the feed, and the post-screen avatar renders dimmed. | screen |
| 19 | Low | Opening Genesis with plain `open app.nirvana.genesis` landed on Android's ResolverActivity, because two launcher activities are exported. | screen (platform) |

Historical errors not seen in revision 27:
- `CONFLICT` "Data changed. Reload the record before retrying.", an unhandled rejection in revisions 8 and 12.
- `renderer.gone` for `primary` in revision 7.

## UI performance

### Frames (client `frame.long`, revision 27, about 5 minutes)

- 66 long frames: median 146 ms, p90 238 ms, max 357 ms. The whole history (743) has the same shape: median 130 ms, p90 244 ms.
- Only 17 of them had more than 50 ms of JS blocking, 2.2 s of blocking in total. Most long frames have `blockingMs: 0`, so they are paint, compositing or GPU time rather than script.
- **Repeatable JS spikes:**
  - Returning to Home blocks 172, 194, 185 and 117 ms (four of four visits). This is the feed re-rendering every row.
  - Cover after a reveal: 357 ms (230 blocking).
  - Notifications open: 278 ms (215 blocking).

### CPU and memory (bench)

| Scenario | App CPU (ms/s) | Gecko GPU (ms/s) | Other renderers | App PSS | Largest renderer PSS |
| --- | --- | --- | --- | --- | --- |
| Cold (×3) | 1,413–1,647 | — | WebView 227–242 | 336–344 MB | WebView 54 MB |
| Idle 15 s on Home | 301 | **658** | Gecko tab 122 | 311 MB | **Gecko tab 566 MB**, GPU 293 MB |
| Journey 180 s | 1,104 | 618 | WebView 251, Gecko tab 49 | 342 MB | GPU 142 MB, Gecko tab 102 MB, WebView 99 MB |

The figures at idle are too high for a still screen. The GPU process keeps about 0.65 of a core busy, and one Gecko tab held 566 MB. The applet's own share includes the hidden Gecko pages, which are `awake` for up to 13 s after each screen and keep painting X's page. On a 4 GB phone, about 1.3 GB across processes is a likely cause of the forced restart in bug 6.

### Bundle

| File | Raw | Gzip | Budget |
| --- | --- | --- | --- |
| `foreground.js` | 541 KB | 171 KB | 350 KiB |
| `page.js` | 93 KB | 32 KB | 100 KiB |
| `foreground.css` | 73 KB | 14 KB | — |
| Bundle JSON | 10.7 MB | — | about 7.3 MB of it is the servelet wasm |

Size is not the load-time problem. Gecko's page load and the eager watches are.

### Rendering defects from the source review

| # | Issue | Where |
| --- | --- | --- |
| P1 | Every post row re-renders on any router change, pending input or toast. Each row calls `useRouter()` several times, plus `usePending(undefined)` twice and `useToast` about four times. This matches the 170–195 ms Home returns. | `components/post.tsx:28-49,114-121,174-175,269-275`, `ui/frame.tsx:9-14`, `ui/feedback.tsx:19` |
| P2 | `HeldList`'s `renderItem` depends on `items.records`, so every watch diff re-renders every visible row. | `components/lists.tsx:60-66` |
| P3 | Explore results, thread replies, media tiles and profile media are never virtualized while ShowMore keeps autoloading, so they grow without limit. | `screens/explore.tsx:81-83`, `screens/post.tsx:55,60`, `components/lists.tsx:246-260`, `screens/profile.tsx:108-127` |
| P4 | Eager watches. Profile opens `tiles` on Posts and Replies. Explore opens five lists at once, and its empty state waits for all four. Media keeps `photos` open with `measure: true`. | `screens/profile.tsx:22`, `screens/explore.tsx`, `screens/media.tsx` |
| P5 | While an answer streams, the whole chat is re-read from storage and every bubble's Markdown re-parsed each second. | `ai/asks.ts:276-297,559-562` |
| P6 | Bars-away animates `margin-top`, so the whole feed is laid out again every frame on each scroll-direction change. | `theme.css:287-288` |
| P7 | Each ActionBar adds a capture-phase `scroll` listener on `document`, so there are hundreds with P3. | `ui/press.ts:22-27` |
| P8 | Feed images have no `width` or `height`, which causes layout shift and VirtualList height corrections. | `ui/frame.tsx:108-111` |
| P9 | The skeleton shimmer animates `background-position`, repainting each `.sk` every frame during load. | `theme.css:163,617` |
| P10 | The `handle` reader observes `html`, the whole document. | `adapter/pages.ts:120` |
| P11 | Compose's `composerState` uses `innerText`, which forces layout on every mutation. | `adapter/compose.ts` |

## Platform-side issues (capabilities needed)

The applet can't fix these itself.

- **Reveal on a resting context.** Coming back to a resting context should keep the applet's screen, using the stale copy or skeleton, while the agent re-reports. It should not show the raw website. Today `presentation()` returns `website` for any status other than `ready` or unexpired `loading` (bug 1).
- **Keeping an applet alive across a short leave.** A short trip to another app should not close all four views (bug 6). This needs a grace period, or a light "kept" state that holds the foreground and `primary`.
- **Idle cost of hidden Gecko pages.** A covered, awake Gecko page shouldn't keep the GPU process at about 0.65 core. One option is to throttle painting of covered Gecko views, the way `setBlockNetworkImage` does for WebView.
- **Screen recording.** One stale session's recorder blocks every other session on the device. A per-device way to take it over is needed for reviews like this one.

## Recommendations, in order

1. **Fix the flashes and the flapping route** (bugs 1 and 3):
   - Keep `primary` and `explore` from showing the website while they come back from rest, in the SDK.
   - Ignore same-document navigations that arrive after a newer user route.
2. **Make empty states depend on the right page** (bug 2): show "No posts yet" only when the ready reader for this profile URL reports, never from a delivery that came before navigation. Keep the hold until the list has had a reading of the new page.
3. **Bound load more** (bug 4): give the thread and Notifications loaders an `until` they can meet, or end with a retry row after the deadline instead of a spinner.
4. **Seed the post screen from the tapped row** (bug 7). The author, text, quote and counts are already in hand.
5. **Cut row re-renders** (P1, P2): use `useRouterActions`, a per-id pending, a split toast context and a stable `renderItem`. This should remove the 170–195 ms block on every Home return.
6. **Virtualize the remaining lists and open watches lazily** (P3, P4).
7. **Fix streaming** (bug 5): replace the live answer object per chunk.
8. **Use a dark splash** to match the theme (bug 9).
9. **Re-measure** after these fixes with the same benches. Add a screen recording once the device's recorder is free.

## Gaps

- No video, so short flashes were not measured frame by frame.
- Media viewer, compose, Chat/Ask and the account screen were not exercised. Nothing was posted, liked or bookmarked, by rule.
- Home reselect was not tested properly.
- One phone, one network and one account. Times depend on X's servers at the time of the run.
