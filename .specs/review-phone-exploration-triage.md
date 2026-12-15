# Review of the phone exploration

This reviews `review-phone-exploration.md`, the walk of revision 190 on the phone on 2026-12-15. The reviewer repeated the two high findings on the same phone and revision, then ranked every finding for the fix pass.

## What the reviewer checked on the phone

| Check | Result |
| --- | --- |
| Like on a For you post | Pending for about 10 s, then the control read "Check like, unknown" with the toast "Couldn't confirm. Tap Check to verify." |
| Check on that post | Read "Undo like, on" with the count one higher about 12 s later. The Like had reached X. |
| Undo on that post | Confirmed by itself as "like, off" in about 13 s. |
| Settings → Unconfirmed actions | Empty, although the walk had left three actions unresolved 12 minutes earlier. |
| The post the walk liked, bookmarked and reposted, on a fresh load of its author's profile | Like, bookmark and repost all read off. Nothing is left to undo. |
| Reply composer | Not repeated. The walk's screenshots show "Couldn't open X's editor" with Retry and a disabled Reply button. |

## Corrections to the report

- **"Like, bookmark and repost all revert silently" is two different failures.**
  - On the Following feed the three actions did not reach X and the row went back to off with no message.
  - On the For you feed a Like reached X but the applet could not confirm it and asked for a manual Check.
  - Revision 181 confirmed 22 of 22 such actions by itself. Revision 190 does not, so the last four commits or the state of the session broke it.
- **A failed write shows nothing.** The row returned to off without a toast and without an entry in Unconfirmed actions. The person cannot tell a refusal from a lost request.
- **Confirmation is slow.** 10–13 s here, 7–9 s at revision 181, about 4 s in the first build.
- **The "Make X your own" prompt belongs to the applet's first run**, not to the website.

## Must fix

1. **Replies cannot be sent.** The composer never gets X's editor. It worked in the first build, so this is a regression. Remove the extra "Reply" sheet: one tap on the reply field opens the composer.
2. **Engagement writes are unreliable.** Find why a tap on Following never reaches X and why a Like that reached X is not confirmed. Then:
   - a write that did not reach X says so on the row and offers a retry, which is a new tap;
   - a write with an unknown outcome is listed in Unconfirmed actions until Check resolves it;
   - confirmation takes 4 s or less in the usual case.
3. **System Back leaves the applet** from search results and from History. Back returns to Home from every other screen and leaves only from Home. Switching a tab inside a screen adds no Back step.
4. **Following stops after about 30 posts.** It loaded 120 at revision 179.
5. **Mentions, hashtags and cashtags break the paragraph.** They are inline links inside the sentence.
6. **Rows outside the feed are incomplete.** Search results, profile posts, History and list timelines lack the time, the counts, the verified badge and, in list timelines, the avatar. Every list of posts uses the same row.
7. **Lists.** Rows run the name, member count and follower count together. The timeline is titled "List" and an image stayed blank.
8. **Cancel on the Messages lock** returns to the previous tab and leaves Home without an error.
9. **Bars stay hidden** on return to Home, and the compose button covers the Messages tab there.
10. **The hidden website is exposed to the accessibility tree** and takes focus. It needs to be hidden from accessibility while the applet's UI is on top. This is a runtime change.

## Should fix

- Link cards: padding, and the domain is not clipped.
- Post text: no raw `t.co` links; long links are shortened to the visible form X supplies.
- Post detail: space between "Check" and its note.
- History is reached by one name everywhere. The Chat sheet does not mention a post when none is involved.
- Settings rows at the bottom edge respond to a tap.
- The account's own avatar appears in the top bar and the drawer header, with name and handle, instead of the Hacklet mark.
- Drawer entries that do nothing are removed rather than listed as "Not available in this app yet".
- Profile: join date, the tabs X shows, and Follow buttons in people lists and People results.
- Notification rows show what happened, not only a name.
- Video viewer in Light uses a dark status bar. One feed card stays white in Dim and Lights out.
- One Settings icon per bar; Chat filter chips aligned; no emoji arrow on a button.
- Messages shows its locked state within 2 s.

## Left as they are

- Video does not start by itself in the feed. It costs data and frames; it stays a setting for later.
- The two Keep copies dated today came from the earlier bookmark test. The fix pass deletes them.

## Not covered by the walk

Another person's profile and Follow, the main composer and a test post, image zoom, Communities, Quiet, most Settings pages and provider setup. The fix pass walks these too.

## Rules this adds for applet work

- After every change that touches a write path, or anything a write path waits on, repeat one live write of each kind on the phone before the work is called done. A pass at an earlier revision is not evidence for a later one.
- A write has three visible endings: confirmed, refused with a message, or unknown and listed for a manual check. A row never returns to its old state without saying why.
- An uncertain write is recorded before the request leaves, so it survives a restart and always appears in the list.
- Every list of the same kind of item uses one row component with the same fields.
- Text with links is laid out as one inline run.
- Back returns to the start screen before it leaves the applet, and in-screen tabs replace the route instead of pushing one.
- A screen that is listed in a menu works. An entry with nothing behind it is not shown.
- A fix pass ends with a walk of every main screen, not only the screens that changed.
- Open the app on a device by its named activity when the package has more than one launcher entry.

## Resolution

2026-12-15 · 🦉 Owl · x-applet-rebuild. Applet branch feat/x-applet-rebuild. Android 11 phone, WebView, developer APK 4cfaa1a. Separate observations from the earlier exploration. No synthetic results are claimed in this pass.

| Must fix | Status and code | Static evidence | Phone evidence |
| --- | --- | --- | --- |
| 1 Reply | Partial, accc29a and cca2daa | The guarded opener pins the target and the new dialog. The reply-only fallback requires the same field and URL and rejects conflicting status links. | Before the fix the opener guard failed with zero steps. The mobile modal had one editor, no parent link and a detached opener. Revisions 196 and 198 each posted one self-reply. The receipt timed out, the Replies tab and website showed it, and deletion through View website left the parent with zero replies. |
| 2 Engagement | Partial, accc29a, e1c7e67 and 6670703 | The store had deleted failed overlays. Keep a retry beside the original state. The journal persists before dispatch. Same-document replacement preserves viewer proof. A missing control triggers bounded reads only. | The old Home click replaced the verification document. On 197 one attempted Like timed out and manual Check proved off. Retry stayed on the row. On 198 eleven of twelve toggles confirmed automatically. For you Like undo required Check. |
| 3 Back | Partial, 24f6ef9 | Non-Home root Back returns Home. Search, profile, History, Lists and notification filters replace the current entry. Leave guards retain priority. | Hardware Back from People skipped Top and returned to Explore. History returned Home. List detail returned to Lists, then Home. A prior website visit added another screen between Explore and Home. |
| 4 Following | Fixed, b3114f5 | Keep up to 120 rows per Home tab and document while the SDK rolls over its byte window. | Revisions 197 and 198 reached the limit after scrolling. SDK feed.parts recorded 120 Following records in each. |
| 5 Inline text | Fixed, 4d7a64b | Text nodes and inline anchors replace atomic button boxes. | 198 self-mention shared the first text line at y=398. The cashtag wrapped with the following text at y=450. |
| 6 Post metadata | Partial, 4d7a64b | Enriched the shared article adapter with available timestamps, counts, badges, avatar and viewer flags. | List rows showed counts and verified badges. Complete field parity across surfaces remains unproven. |
| 7 Lists | Partial, 24f6ef9, 4d7a64b, cca2daa | Separate member and follower details, retain list titles by lease and request mounted media eagerly. | The list timeline opened. The title retained the member count on one card. Image loading unconfirmed. |
| 8 Cancel | Partial, 24f6ef9 | Remember the previous tab and restore it from either Messages lock view. | From Notifications → Mentions, Cancel returned to Mentions. The lock was not visible by two seconds. |
| 9 Bars | Partial, 24f6ef9 | Ignore restoration scroll before touch. Move the Home floating controls above navigation. | Home controls returned after History and Lists. One edge tap did not register. |
| 10 Accessibility | Fixed, runtime 4cfaa1a | Suppress virtual nodes for covered WebView contexts. | Home exposed no website controls. View website exposed the site controls and Done covered them again. No sign-in attempted. |

### Should fix

| Item | Status and static evidence | Phone evidence |
| --- | --- | --- |
| Link cards | Partial, 4d7a64b adds padding, responsive images and wrapping. | No isolated domain-clipping check. |
| Post links | Partial, 4d7a64b uses supplied display labels, shortens long links and labels unresolved short links. | No complete quote and card link walk. |
| Check note | Fixed, 24f6ef9 adds a space. | Detail control read “Check Too short to check reliably”. |
| History and Chat labels | Fixed, 24f6ef9 uses History and neutral provider copy. | Keep → History and New chat without provider. |
| Settings edge | Partial, 24f6ef9 adds scroll clearance. | AI and integrations opened after scrolling. Exact edge unverified. |
| Account header | Partial, 24f6ef9 carries verified display name and avatar to the drawer. | Drawer opened. No independent portrait comparison. |
| Drawer | Fixed, 24f6ef9 filters out inactive entries. | Unverified session omitted Profile and Lists, verified session offered both. |
| Profile and Follow | Partial, 4d7a64b uses observed tabs and a date fallback. Follow remains on the verified profile only. | Visited Posts, Replies, Media and another account. Follow and Unfollow each required Check. |
| Notifications | Partial, 4d7a64b prefers notification descriptions and adds context for article rows. | Visited All, Verified and Mentions. Event semantics not proven. |
| Video and dark cards | Partial, 24f6ef9 and 4d7a64b set viewer bars and themed link cards. | No proof of the original white card or player contrast. |
| Icons and chips | Partial, 24f6ef9 requests a text arrow. No dedicated chip or duplicate-icon fix. | Chat and drawer opened. Alignment unverified. |
| Messages within two seconds | Not fixed. Lock requires site evidence. | No lock at two seconds. Cancel became available later. |

### Screen coverage on revision 198

In Light and Dim, visited Home, the drawer, profile, Lists and a list timeline, Keep, History, Communities, Explore and search filters, Notifications, Chat, Messages, Settings, AI and integrations, Quiet media preferences and the composer. A Dim list load failed initially and opened on revisit. Restored System appearance.

In Light, also visited account settings, setup, OpenAI configuration without a key, another profile, Follow and Unfollow, post detail and the reply flow. In Dim, also visited Privacy, Security, direct message settings, Accessibility and image zoom by double tap. No measured zoom scale, full settings matrix or live provider test. No content sent to an AI provider.

Six alternating flings per timeline gave 0/349 frames over 50 ms on For you (peak 34 ms) and 0/311 on Following (peak 33 ms). During 19 successive forward flings on Following one window recorded 20/144 over 50 ms (peak 84 ms). Sustained scrolling still fails the budget. No new navigation, data delivery or idle timing result.

### Phone write log

Times are IST on 2026-12-15. A duration is the client’s measured time to a result. Check only reads. No unknown submission was replayed.

- 14:40:37 revision 192 standalone post confirmed. Reply attempts at approximately 14:41:38, 14:43:52, 14:45:34 and 14:47:09 failed before dispatch. The latter three installs were 193–195. The first two of those reused the previous build output. Only 195 contained the diagnostic. The refusal kept text and Retry.
- 14:48:35 revision 196 self-reply submitted once, receipt unknown after 9.5 s. The Replies tab and revealed website showed both posts. Website Delete at 14:51:32 removed the reply, confirmed by zero replies on the original. Website Delete at 14:52:24 removed the original. The reply journal entry remains because the deleted parent cannot supply a creation receipt.
- 14:53:50 revision 196 For you Like confirmed in 8.883 s. Undo at 14:54:33 was unknown. Check at 14:54:52 confirmed off.
- Revision 197 For you Like at 14:56:43 unknown. Check at 14:57:05 proved off. A different row confirmed Like 14:57:39 / Undo 14:57:49 in 7.338 / 7.036 s, Bookmark 14:58:06 / Undo 14:58:17 in 6.729 / 6.771 s, Repost 14:58:39 / Undo 14:58:49 in 7.029 / 9.795 s.
- Revision 197 Following Like 14:59:25 / Undo 14:59:34 confirmed in 6.780 / 6.941 s, Repost 15:01:11 / Undo 15:01:23 in 9.259 / 6.779 s. Bookmark 14:59:51 unknown. Three checks inconclusive. Revision 198 Settings Check 15:03:40 confirmed on. Undo 15:03:57 unknown, Check 15:04:19 proved still on. History removal 15:04:55 unknown, Check 15:05:12 confirmed off.
- Revision 198 For you. A 15:06:31 edge tap produced no dispatch. Like 15:07:21 confirmed in 8.664 s. Undo 15:07:37 was unknown at 7.967 s. Check 15:08:44 confirmed off in 7.648 s. Bookmark 15:07:50 / Undo 15:07:59 confirmed in 6.964 / 6.263 s. Repost 15:08:13 / Undo 15:08:24 confirmed in 6.216 / 6.575 s.
- Revision 198 Following Like 15:09:24 / Undo 15:09:33 confirmed in 6.921 / 6.655 s. Bookmark 15:09:46 / Undo 15:10:03 confirmed in 8.945 / 9.610 s. Repost 15:10:22 / Undo 15:10:33 confirmed in 6.299 / 6.081 s.
- 15:13:21 removed the five selected local copies after verifying each date as 12/15/2026. Two were earlier test copies and three were distinct targets used in these bookmark tests. Keep then showed no saved posts. No X bookmark was changed by local removal.
- Revision 198 post with a self-mention and cashtag at 15:15:16 confirmed. The reply at 15:15:57 was unknown after 9.503 s. Verified both on the thread. Deleted the reply through View website at 15:18:18 and the parent at 15:18:42. Neither test thread appeared on the newly opened Replies tab. Two unresolved reply receipts remain. No replay.
- Follow 15:22:51 and Unfollow 15:23:32 on one other public profile both timed out at 7 s. Manual Check showed Following after the first tap and Follow again after the second.
