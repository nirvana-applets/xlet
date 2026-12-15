# X usability audit

Problem ID `x-applet-rebuild` · 🦉 Owl · X applet rebuild for Hacklet

15 December 2026, IST. Samsung SM-M307F, Android 11, Moksha developer build. Local worktrees on `feat/x-applet-rebuild`, xlet `7cc6f94af013e2bddd631d98c510c0fc6d561854`, runtime `df42ee307fc1cc319fb814aa42fa2f6909398b6d`. Revision 198 per handoff. Launcher says Dev build. No reinstall. Screenshots in workspace `.evidence/audit/`, outside Git. Append `.png` to evidence names. No notification to a provider or DM recipient.

## 1. Coverage

Ratings describe the observed path. A missing command counts as broken for daily use even where the PRD defers it. "Source" marks paths assessed only in code. A successful toggle means the control settled with the requested state and no pending or Check label. It does not independently prove persistence on X.

| PRD area | Result | Observed scope |
| --- | --- | --- |
| SYS design and components | Partly | Misaligned header and oversized vertical spacing. See section 4 |
| THEME | Works | Changed Light, Lights out, Dim and verified each label and Home. Restored Dim |
| SHELL accounts and drawer | Partly | Bottom tabs worked. Drawer obscured on this phone. Account switching explicitly unavailable in source |
| HOME | Partly | Both feeds loaded, scrolling worked and all 12 pairs of toggles across both feeds settled. Only two timeline tabs |
| POST | Partly | Notification opened detail. Post menu lacks safety controls. New reply invisible |
| MEDIA | Partly | Video viewer opened. Play hid the controls and Back returned to Home. Download visible |
| ACT | Partly | All three toggles worked twice on both Home tabs and a public profile. U7, U10 and U11 elsewhere |
| COMPOSE | Partly | Saved and restored text draft published. Editor failures, unknown reply and no poll UI |
| SEARCH | Partly | Suggestions, People, Lists, Media and Latest populated. Top reused stale rows. Failed on return |
| EXPL | Broken | Categories changed but all five topic destinations repeated the same rows |
| NOTIF | Works | All and Verified populated, Mentions had an empty state. One All item opened detail |
| DM | Broken | No inbox state. Check again failed |
| PROF | Partly | Public header, Posts, Replies and Followers opened. Media had no visible article labels at five seconds. Return and own profile failed |
| FOLLOW | Partly | Follow and Unfollow required Check. No inline People action |
| EDIT | Broken | Own profile unavailable in recovery. UI source exposes only bio |
| BOOK | Partly | Keep saves local copies. X history can omit a successful save |
| LIST | Partly | Search returned nine lists. First list opened Posts, Members and Followers. Both engagement cycles worked. Editing unavailable in source |
| COMM | Untested | Drawer obstruction |
| SPACE | Broken | Explicit unsupported state in Shell, a tracked parity gap |
| GROK and Ask Chat | Partly | Chat list, filters, attachments and setup open. No provider, so no conversation |
| PREM | Untested | Subscription entry present. No purchase |
| SAFE | Broken | No Report, Block or Mute in inspected menus |
| SET | Partly | Local settings and several subpages open. Back loses parent |
| AUTH | Partly | Signed-in session worked. Switch unavailable per source, Log out marked unavailable |
| STATE | Partly | Some failures offer Retry or Check. Neither consistently recovers |
| HAND | Works | View website and Done enabled verification and cleanup |
| FLOW | Partly | Posting, discovery, reply and recovery diverge |
| Quiet Q | Partly | Videos, GIF, hiding and download preferences visible in `quiet`. No changes |
| Keep D/L/E | Partly | Library, selection, local removal, Export, File and Note controls. No export or device download |
| Providers A and setup | Partly | Presets, custom origin, model, setup and cost options. No credentials |
| Post Ask K, aside and Verify V | Partly | Ask opens provider prompt. Short post check disabled. No inference |
| Trust, privacy, stats and AI settings | Partly | Setup, private Home mute editor and usage entry. No content sent |

### Engagement coverage

Two passes used the same first action strip on each surface. Each successful Like, Bookmark or Repost was followed by its inverse. Failed controls had no inverse. Times and Check outcomes are in section 7.

| Surface | Like / Bookmark / Repost | Quote and share |
| --- | --- | --- |
| For you | 2 / 2 / 2 pairs | Two quote opens, Send via Messages and Copy link. `fyquote0`, `fyq2`, `share`, `fyreply` |
| Following | 2 / 2 / 2 pairs | Two opens and copies, `followingquote1`, `followingquote2`, `followingshare1`, `followingshare2` |
| Public profile | 2 / 2 / 2 pairs | Two opens and copies, `profilequote1`, `profilequote2`, `profileshare1`, `profileshare2` |
| Notification detail | All six failed | Two opens, first Retry, two copies. `det1quote`, `det2quote`, `det1share`, `det2share`, `detailreply` |
| History | Two Likes and Reposts failed. One Bookmark succeeded on X with unknown receipt | Two opens and copies, `history1quote`, `history2quote`, `history1share`, `history2share` |
| Latest | All six Check reads returned off | Two opens and copies, `search1quote`, `search2quote`, `search1share`, `search2share` |
| List | 2 / 2 / 2 pairs | Two opens and copies, `list1quote`, `list2quote`, `list1share`, `list2share`. Search → Lists → first row → Posts, Members, Followers at 20:00–20:03 (`listtimeline`, `listMembers`, `listFollowers`). Tab controls present, member content unverified |

## 2. Blocking bugs

Paths below start at the applet root. Times refer to the tap or first recorded observation. Unless quoted separately, no matching action-specific message was found in the developer process log. No SDK or runtime fault inferred from silence.

### U1. Cannot report, block or mute from a post

18:55:53 · `more`. Home → For you → first organic post → More. Expected safety actions with a reason picker for Report and confirmation for Block. Only Share post, View profile and Cancel appeared. No Follow or Not interested either. Cannot reach even the first report step. Confirmed UI omission in `src/screens/home/PostMenu.tsx:68-91`. The non-owner branch only adds View profile. Profile actions in `src/screens/profile/Profile.tsx:94-107` cover relationship changes and bio. A local Home filter cannot mute an account on X.

### U2. Send via Messages has no recipient picker

19:00:05–19 · `share`, `sendvia`, `sendlater`. Scroll For you to the action row → Share → Send via Messages. Expected a picker or unlock step. Sheet closed on the same feed and no recipient could be selected. Confirmed applet UI target `src/screens/home/PostMenu.tsx:64` goes to the generic unavailable screen in `src/chrome/Shell.tsx:244-253`. Why that screen did not persist is unknown.

### U3. Five unrelated topics show the same Top results

19:06:06–19:07:18 · `explore`, `topic1` through `topic5`. Explore → For you. Open the first headline, wait seven seconds, record Top, press Android Back and repeat on rows 2–5. Topics were voice software, maths, venture capital, Italian politics and a cricket auction. Expected results specific to each. All five opened the search filters with the same first four author labels and first three reply labels in the same order. Compared hashes in memory. No claim about unseen posts. Android Back restored the topic list each time. Changing Explore categories itself worked. Trending, News, Sports, Entertainment and For you returned different leading rows at 19:07:30, :38, :46, :53 and 19:08:02.

Suspect applet page module. `src/page/search.ts:136-160` publishes whatever articles remain in the document under the current URL if no contradictory selected tab or input is present. It appends them. This could keep old rows ahead of scoped results during navigation. The network path checks query and mode at lines 108–114. `src/shared/search.ts:5-14` already hashes the query. Check both the actual URL and article provenance before blaming the cache.

19:08:12–46 · `suggestions`, `typed`. Search X → type astronomy → wait for suggestions → Search for the term. Correct suggestions, then the identical four authors and three reply labels again after nine seconds. Latest and Media changed the sequence. Lists gave nine View List rows and People gave twelve profile links (`typedLatest`, `typedMedia`, `typedLists`, `typedPeople`). Use Latest to get a different feed while Top is unreliable.

### U4. Back from Followers loses a working profile

19:14:40–19:15:26 · `otherPosts`, `otherFollowers`, `returnfollowers`, `return15`, `returnretry`. From Search → People → first public profile → Replies → Media → Posts → Followers → Android Back. Expected the prior header and Posts. Only the handle and Back remained after ten seconds, then "Couldn’t load this profile" and Retry at 19:15:06. Retry still showed no profile after eight seconds. Suspect applet UI feed subscription. `src/screens/profile/Profile.tsx:43-64` waits for a bound matching profile with persistence off and fails at 12 s. Cause of missing data unknown.

### U5. Search results disappear on return and Retry fails

19:15:34–19:16:47 · `searchlatest`, `latestlate`, `latestretry`, `topreturn`, `toplate`. Android Back again → People → Latest on the same astronomy search. Expected the previously loaded feed. No posts after seven seconds, "Couldn't refresh posts" and Retry by 17 s. Retry at 19:16:05 produced the same error 15 s later. Top also failed within 18 s. Back returned to Explore. Suspect applet data or page lifecycle, not enough evidence to distinguish. The only non-metrics warning nearby was `19:15:26.192 W IInputConnectionWrapper: getCursorCapsMode on inactive InputConnection`, before the tab change. No matching network error.

### U6. Messages cannot render an inbox

19:17:04–36 · `dm1`, `dm`, `dmcheck`. Explore → Messages → wait. Expected inbox or a usable protected unlock path. No action after the first second. At 19:17:17 "Messages are unavailable", "We couldn’t load your inbox. Try checking again later.", Check again and Cancel. Check again produced the same result after ten seconds. Cancel returned to Explore. No passcode screen in this run. Confirmed applet UI limit in `src/screens/sections/Messages.tsx:12-34`. After nine seconds or a ready read, the only outcomes are unavailable or Unlock Messages. Even a successful non-lock read maps to unavailable. The locked variant says to enter a passcode only on X and offers the same two buttons. `src/chrome/Shell.tsx:158-170` has a separate protected handoff but routes inbox, conversation, requests and new message to this one component.

### U7. Like, Bookmark and Repost all fail on notification detail

19:21:24–19:23:22 · `notifAll`, `noticeopen`, `detail`, `detail1-likeoff-stop`, `detaillate`, `det1-bookmarkoff-stop`, `det1-repostoff-stop`, `det2-likeoff-stop`, `det2-bookmarkoff-stop`, `det2-repostoff-stop`. Notifications → All → only item → first post action bar. Tap Like, then Bookmark, then Repost → Repost. After each explicit failure, repeat once. Expected on and a way to undo. All six reverted to off after roughly ten seconds, with a separate Retry for each failed action. A local copy existed in Keep. No warning or error in the app process from 19:21:24 to :35.

Suspect applet page module. `src/page/engagement.ts:16-31` requires exactly one article with a target permalink and one matching enabled button, even before allowing the first article on a permalink. Missing or duplicate anchors could reject all three. `src/screens/home/useEngagement.ts:54-70` distinguishes rejection from unknown. No diagnostic proves which guard failed.

### U8. A published reply looks unsent

19:32:32–19:41:48 · `selfreply`, `replyresult`, `replyback`, `threadlate`, `webproof`, `webscrolled`, `unconfirmed`, `receipt`. Open a newly published test post → Reply → enter short text → Reply once. Expected a receipt and one reply. The editor said "Couldn’t confirm. Check Unconfirmed actions in Settings before posting again." Android Back showed zero replies, still zero after another scroll. View website → own Replies showed both entries. The parent had one reply. The Settings check after cleanup still showed unknown. This creates a duplicate post risk. Suspect applet page receipt handling and stale timeline state. `src/screens/compose/Composer.tsx:86-100` locks an unknown submission. The server accepted this one. No corresponding action log.

### U9. The applet cannot open the author's own profile during recovery

19:33:54–19:34:53 · `own`, `ownlate`, `webproof`. Tap own avatar on the new post. Expected profile, edit control and Replies. After about 18 s only Retry was useful. Retry again ended at Retry. Moksha menu → View website showed the actual profile, Edit profile, Posts and Replies immediately on inspection. Suspect the applet's profile feed as in U4. Website session remained signed in.

### U10. History actions end in Check and prove off

19:42:44–19:44:50 · `history`, `history1-likeoff-unknown`, `history1-likeoff-stop`, `history1-repostoff-unknown`, `history1-repostoff-stop` and corresponding `history2` captures. Settings → Bookmarks → History → Bookmarks → first existing saved post. Tap Like → Check. Tap Repost → Repost → Check. Repeat only after reading off. Expected both actions on. Both cycles produced unknown, then off and Retry. No action-specific log. Suspect the applet write proof path in `src/page/engagement.ts:35-68` or target resolution. Unlike U7, each UI action required a second read to establish failure.

### U11. Bookmark reaches X while Check stays unknown and History hides it

19:45:57–19:50:03 · `historylikes`, `hl1-bookmarkoff-unknown`, `hlread`, `hlread2`, `historyfresh`, `hlrevisit`, `livebookmark`, `bookmarkremoved`. History → Likes → first row with Bookmark off → Bookmark once. Expected a saved indicator and the item at the top of Bookmarks. Check twice remained unknown. Bookmarks showed the old leading entries. Likes on return failed to refresh. Open Bookmarks → Moksha menu → View website. The exact target was first with a blue bookmark above the two original entries. Removed only that bookmark, which restored their order. Do not repeat the write. Suspect applet readback and timeline invalidation. `src/screens/sections/Library.tsx:19-30` switches feeds and `src/screens/home/useEngagement.ts:48-70` depends on the journal check. The missing fresh row needs separate investigation. No action-specific log.

### U12. Search Latest actions also need a manual read

19:54:45–19:59 · `searchagain`, `latestagain`, `search1-likeoff-stop`, `slate`, `search1-repostoff-unknown`, `search1-bookmarkoff-unknown`, `search2-likeoff-unknown`, `search2-repostoff-unknown`, `search2-bookmarkoff-stop`, `searchread`. Explore → Search X → recent astronomy query → Latest → first visible action strip. Like, Repost and Bookmark initially showed pending or unknown. Expected on. Check proved off on the entire first pass and on the next Like and Repost. Separate Retry messages remained. Same suspected applet write path as U10. No action-specific log. The repeated Top author sequence was also still present on reopening this search almost 46 minutes after the first typed query.

## 3. Functional bugs with a workaround

### F1. Follow and Unfollow lose confirmation

19:09:43–19:10:56 · `typedPeople`, `other`, `follow`, `followcheck`, `unfollow`, `unfollowcheck`. Search → People → first public account → Follow. People offers only View profile to follow. Expected Following. Got Check. Tap Check once → Following → Unfollow → confirm. Expected Follow, got Check again. A second read restored Follow. No repeated write. Suspect delayed relationship proof in the applet page module. `src/screens/profile/Profile.tsx:78-90` shows Check for unknown outcomes or exceptions. No action-specific log.

### F2. New chat with no provider offers a useless retry

19:17:36–19:19:18 · `chat`, `newchat`, `chatPosts`, `chatGeneral`, `chatAll`, `chatAttachbylink`, `chatkeep`, `providers`, `aiOpenAI`. Chat opens Recents. All, Posts and General each said "No chats here yet". New chat → Ask gives "Add a provider to start a chat." Provider settings, Retry and Close are the only options. Retry repeats the same sheet. There is no message field or Send. Attach by link opens Load post and Continue · 0. Attach from Keep opens a chooser. AI providers opens settings. OpenAI opens model and origin configuration with Enter key. No provider selected or contacted.

This is a configuration prerequisite with confusing recovery, not proof that generation fails. `src/ai/Ask.tsx:248-259` uses the same Retry for a missing provider and a failed load. A user must first configure a provider. The PRD deliberately replaces Grok.

### F3. Editor preparation fails intermittently

19:22:32 and 19:30:25–19:31:43 · `det1quote`, `det2quote`, `compose`, `drafttyped`, `editretry`, `draftback`, `draftsaved`, `restored`, `posted`. Detail → Repost → Quote initially offered Retry. Second open had no Retry. Notifications → Compose post showed "Couldn’t open X’s editor". Typing worked. Retry cleared the warning without losing text. Android Back with keyboard closed → Save draft → Compose post → Drafts → saved text → Post produced a real post. No poll or audience controls. `src/screens/compose/Composer.tsx:52-60,103-128` gates submission on editor preparation, defaults audience and saves only text. Cause of the preparation failure unknown.

### F4. Removing an X bookmark leaves its local copy

19:42:08–24 · `keep`, `history`. After undoing the three successful bookmark targets, Settings → Bookmarks still contained all three and the failed detail target. History opens a separate X list. Keep → Remove is a second local action. Confirmed by `src/screens/home/Timeline.tsx:61-75`. The local save is independent and the removal branch only toggles X. Separate storage is intentional, but a failed X write can look successful and X removal does not clear the copy.

### F5. Android Back skips Settings

19:52:02–19:54:28 · `settings` and `settingsAccount`, `settingsSecurity`, `settingsPrivacy`, `settingsNotifications`, `settingsDirect`, `settingsExplore`, `settingsSpaces`, `settingsAccessibility`, `settingsLanguages`, `settingsData`. Home → Settings → each named row → Android Back. Expected Settings with the row still visible. All ten returned directly to Home. Tap the gear each time to resume. Languages also showed Retry on first inspection at 19:54:11. Suspect routing across local Settings and X URLs in `src/chrome/Shell.tsx:123-131` and `src/screens/settings/Settings.tsx:27-34`.

## 4. Visual differences

The signed-in official Android Home was inspected read-only at 20:05 IST in Light (`official`). Other screen comparisons use the repository’s [official Android inventory](investigation-official-app.md), especially sections 3.2–3.6, 3.16 and 3.18. Measurements below use physical pixels in 1080 × 2340 captures unless explicitly marked CSS. The website is a secondary reference, not an Android baseline.

1. **Home row geometry, all three themes.** Compare `home`, `homeLight`, `homeLightsout`, `homeDim`. In the first Dim frame the portrait starts around y385 and ends at y490. The bold name starts near y422, about 37 px below its top. Its center lines up with the portrait center. Body text only begins around y493. In `official` the first avatar spans x22–148 and y401–527. The name starts near y407, only 6 px down, and the body starts at y460. Compared with official, the applet avatar is about 21 px smaller, indented 20 px farther and its name offset is about 31 px larger. In the same phone's X website row in `webscrolled` the name begins about 8 px below the portrait top and the first text line overlaps the lower half of the portrait vertically. The applet spends nearly a full avatar on the byline. `src/ui/posts.css:11-16,68-75` centers the header contents and `src/ui/theme.css:222` gives More a 48 CSS px box. Name, badge and handle share limited space. The timestamp sits at the far right rather than beside the handle. In `home` both bold and muted labels repeat the handle.
2. **Action strip.** `row` and `detail`. The first action sits under the avatar because the grid starts 56 CSS px left of body text. The official reply icon is centered near x192 and the bookmark and share icons near x932 and x1022. The applet's reply and repost centers start around x114 and x282. Six equal tracks, 18 CSS px icons and wrapped counters differ from the grouped trailing save/share actions. Errors append one full Retry row per failed action. Three accumulated on `det1-repostoff-stop`, pushing Ask down. See `src/ui/posts.css:82-87`, `src/ui/PostCell.tsx:23-34`.
3. **Home chrome.** Logo centered but inert, gear instead of Find people, two equal tabs without a chevron, Add or pinned timeline controls. Blue underline spans about 158 px. The full width bottom strip starts around y2194, with five centers about 216 px apart. Blue plus button about 148 px wide covers the bottom right of a long quote in `home`. Chat replaces Grok by design. The official For you target spans x21–359 with a black 338 px indicator, Following spans x359–666, and a pinned timeline and Add fit to the right. Official bottom bar and plus center at about y2266 and y2077 match the applet closely. The official Messages icon is a speech bubble, the applet uses an envelope. In Light and Lights out, the same geometry persists. Dim is an intentional third choice.
4. **Post sheets, composer and profile.** Compare `more`, `share`, `ownmenu`, `compose`, `other` and `webproof`. Almost empty non-owner sheet, no inline safety actions, single Add media tool and a sentence about X defaults in place of audience controls. The public header offers relationship and count buttons without the complete profile action menu. No working own applet header during recovery to compare.
5. **Errors and empty states.** Compare `dm`, `newchat`, `latestlate` and `return15`. A generic Retry or Check again gives little indication whether the account, feed or provider is missing. The empty Chat list and Mentions did have clear labels. The toolbar overlapping top left in `home` belongs to a separate phone overlay. Its effect on Cancel, Back and drawer taps cannot be attributed to the applet. The Moksha control at top right is separate again.

## 5. Slow or unreliable behavior

- The launcher tap at 18:55:06 still showed only a WebView and the host menu at 18:55:22. Populated Dim Home was visible on the next screen inspection, by 18:55:40. This is a 16–34 second observation window for opening the applet in an existing process. The physical device disconnected once during a bookmark read. The next snapshot confirmed on. That gap is excluded from app latency.
- Even the successful engagement samples generally needed a later observation 8–12 s after input. The test sampled rather than continuously recording. The first Latest Like was demonstrably pending at 14.3 s. Two follow changes took about 24 s apiece including Check.
- Profile and search return trips can replace populated screens with a long blank wait and Retry. See U4, U5 and U9. The app did not crash. Android Back normally restored the topic list and exited sheets. It first hides the keyboard when editing.
- Logcat was filtered to the developer app process, PID 25483, identified through its activity and input logs. The buffer contained recurring Chromium page-load metrics errors, media and input warnings. No action IDs or applet engagement elapsed records were available there. These system messages do not establish a cause. No raw log dump retained.
- At 20:04:59 opened official X read-only. At 20:06:02 explicitly reopened the developer MainActivity, which showed the launcher. X, Dev build at 20:06:14 restored Explore by 20:06:29 (`resume`). This tests re-entry through the launcher. No crash or sign-in prompt. The device remained on its existing network.
- Home → video at 20:07:17 → Play at :34 hid playback controls by :40. Android Back at :43 restored the row (`video`, `playing`). The Download control was present. Frame progression and audio were not independently verified. Scrolling hid bottom controls. Short reverse drag → Home reselect restored the header by 20:08:03 (`scrolled`, `reselected`). Pull down at top returned to populated Home by 20:08:24 without Retry (`refresh`, `refreshafter`). No proof of new data.

## 6. Not tested or incomplete

- No credentials, private messages, AI calls, moderation submissions, sign-out, destructive account changes or purchases. No protected step entered. No account switch. The applet's source says switching is unavailable (`src/chrome/Shell.tsx:207-211`). No actual user mute or block controls were offered.
- Drawer presses at 19:40:40 and 19:50:25 failed to expose the drawer. The phone's floating utility covers the target. Did not change that utility. Communities, drawer account entry, profile editing, membership, creator and full premium journeys lack live evidence. `src/chrome/Shell.tsx:200-205` filters out rows without destinations. List edit falls back to an unavailable notice at `src/screens/sections/Library.tsx:37`.
- Tested Quote up to the editor and Share up to Copy link or Send via Messages. No external send, no clipboard readback, no live quotes of other people's posts. Reply opened from For you and detail. Only replied to the test post. No retry of an unknown send. The self-reply was verified on the website and removed there. Own menu listed Pin and Delete. No pin change. Profile recovery failure prevented testing native deletion from Replies.
- No photo zoom or swipe, image or mention post, poll, media download, full draft boundary matrix or bio edit. No verified test image available through the applet. Existing personal files were left alone. No exhaustive settings leaves, persistence after restart, network switch, accessibility or device rotation test. No formal frame, idle, navigation or delivery benchmarks. No second History bookmark cycle after two unknown checks and website cleanup. No independent check of the website after every failed toggle. The report does not claim complete coverage of the PRD's individual requirements.
- Unless explicitly noted, Back means Android Back. The overlapping top-left utility confounded on-screen Back. Empty Quote → Cancel appeared to stay put with and without the keyboard at 19:00:50 and 19:01:17. Android Back exited (`quoteafter`, `quoteback`, `quoteclose`, `quoteback2`). No isolated applet fault claimed.

## 7. Live actions and cleanup

Times are IST. Paired entries give the original tap then the inverse tap on the same row. Durations in seconds include the tool, wait and snapshot. They are upper bounds on visible settlement, not server latency. An unknown result only permits a read through Check. Android automation refusing to dispatch a tap is excluded.

| Surface | Action | Start and result | Undo and result |
| --- | --- | --- | --- |
| For you 1 | Like | ~18:56:22 on by 18:56:33 | ~18:56:50 off by 18:57:01 |
| For you 1 | Bookmark | 18:57:38 on at reconnect 18:58:06 | 18:58:19 off 8.4 |
| For you 1 | Repost | 18:58:29 on by 18:58:39 | 18:58:48 off 8.6 |
| For you 2 | Like | 18:58:57 on 8.4 | 18:59:05 off 8.2 |
| For you 2 | Bookmark | 18:59:13 on 8.2 | 18:59:21 off 8.2 |
| For you 2 | Repost | 18:59:42 on by 18:59:52 | 18:59:55 off 9.5 |
| Following 1 | Like | 19:02:28 on 10.5 | 19:02:39 off 10.8 |
| Following 1 | Bookmark | 19:02:50 on 10.6 | 19:03:00 off 11.7 |
| Following 1 | Repost | 19:03:15 on 10.8 | 19:03:30 off 10.6 |
| Following 2 | Like | 19:04:04 on 11.8 | 19:04:15 off 9.8 |
| Following 2 | Bookmark | 19:04:25 on 10.9 | 19:04:36 off 10.7 |
| Following 2 | Repost | 19:04:50 on 9.7 | 19:05:03 off 10.6 |
| People → profile | Follow | 19:10:05 Check at :16, Following by :29 | 19:10:32 Check at :43, Follow by :56 |
| Profile 1 | Like | 19:10:56 on 9.6 | 19:11:06 off 10.8 |
| Profile 1 | Bookmark | 19:11:16 on 11.2 | 19:11:28 off 12.5 |
| Profile 1 | Repost | 19:11:43 on 9.9 | 19:11:56 off 11.1 |
| Profile 2 | Like | 19:12:31 on 10.6 | 19:12:41 off 11.0 |
| Profile 2 | Bookmark | 19:12:52 on 10.9 | 19:13:03 off 10.5 |
| Profile 2 | Repost | 19:13:17 on 11.2 | 19:13:31 off 9.7 |
| Detail 1 | Like / Bookmark / Repost | 19:21:24 / 19:21:57 / 19:22:11 failed off in 10.0 / 9.8 / 10.3 | No on state. Local copy in Keep |
| Detail 2 | Like / Bookmark / Repost | 19:22:46 / 19:22:57 / 19:23:11 failed off in 10.1 / 10.2 / 10.1 | No on state |
| Composer | Save draft | 19:31:24 saved | reopened 19:31:34 and used for post |
| Composer | Post text | 19:31:52 confirmed by 19:32:06 | website Delete 19:40:05, gone by :09 |
| Own detail | Reply | 19:32:58 unknown by 19:33:13, website confirmed 19:34:53 | website Delete 19:39:27, gone by :32. Journal Check 19:41:32 unresolved |
| History 1 | Like | 19:42:44 unknown 14.4 | Check 19:43:00 off by :10 |
| History 1 | Repost | 19:43:14 unknown 9.9 | Check 19:43:25 off by :35 |
| History 2 | Like | 19:43:59 unknown 14.4 | Check 19:44:15 off by :25 |
| History 2 | Repost | 19:44:29 unknown 9.8 | Check 19:44:40 off by :50 |
| History → Likes | Bookmark | 19:45:57 unknown 13.5. Check 19:46:12 and :38 unknown. Website proved on 19:49:25 | Website removal 19:49:57, original leading rows restored by 19:50:03 |
| Keep | Five distinct local copies saved with Bookmark | For you, Following, profile, detail, History Likes. Verified dates and order in `keep`, `keepafter`, `keepbottom`, `fivecopies` | 19:48:34 Remove five from Keep. "No saved posts yet" at :39 in `emptykeep` |
| Latest 1 | Like | 19:55:21 pending at 14.3, unknown by :44 | Check 19:55:46 off by 19:56:01 |
| Latest 1 | Repost | 19:56:16 unknown 9.5 | Check 19:56:27 off by :42 |
| Latest 1 | Bookmark | 19:56:43 unknown 14.2 | Check 19:56:59 off by 19:57:14 |
| Latest 2 | Like | 19:57:39 unknown 14.9 | Check 19:57:55 off by 19:58:11 |
| Latest 2 | Repost | 19:58:16 unknown 13.1 | Check 19:58:30 off by :47 |
| Latest 2 | Bookmark | 19:58:48 pending at 14.9 and unknown by 19:59:16 | Check 19:59:16 off by :33 |
| List 1 | Like | 20:00:30 on 10.2 | 20:00:40 off 10.1 |
| List 1 | Repost | 20:00:53 on 9.9 | 20:01:06 off 9.5 |
| List 1 | Bookmark | 20:01:15 on 10.2 | 20:01:26 off 11.3 |
| List 2 | Like | 20:02:01 on 10.5 | 20:02:11 off 10.3 |
| List 2 | Repost | 20:02:24 on 10.4 | 20:02:38 off 11.3 |
| List 2 | Bookmark | 20:02:49 on 10.4 | 20:03:00 off 11.3 |
| Keep | Search and list copies | Matched both author fingerprints to the two targets at 20:04:18 | 20:04:40 Remove two. Empty by :44 in `keepclean` |
| Appearance | Theme | Light 19:51:14, Lights out 19:51:30 | Dim 19:51:48, verified at 20:04:47 |

Drafts showed "No drafts yet" at 20:06:46 (`draftclean`). No known outstanding live change. Check on the reply remained unresolved after deletion. The journal already held two older replies and one older Like. I left those alone. The recent search persists locally. The only bulk search eraser would also delete existing searches and drafts. Copy link was exercised without reading or restoring clipboard contents.
