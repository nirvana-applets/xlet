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
