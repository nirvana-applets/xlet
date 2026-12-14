# PRD: X applet rebuild — official parity

Problem id: `x-applet-rebuild` · Spirit animal: 🦉 Owl · Status: draft for review

Design files: [`.specs/design-index.html`](.specs/design-index.html) (300 frames: 33 component, 187 screen, 27 sheet, 7 menu, 16 dialog, 19 toast, 11 flow). Every frame caption lists the requirement ids below, and every requirement lists its frames.

## 1. Summary and goals

The X applet is rebuilt from scratch as a custom, phone-sized React UI that runs inside the Hacklet Android app over a hidden, signed-in x.com session. It gives a person every page of X they use, drawn as native screens that look and feel like the official X Android app, in Light, Dim, Lights out and System themes.

Goals:
- **Parity:** every x.com page a normal, signed-in, non-Premium account uses has a native screen: Home, post and thread, composer, search and Explore, notifications, Chat, profile, follow lists, edit profile, Bookmarks, Lists, Communities, the drawer and account switcher, and the full Settings and privacy tree.
- **Native feel:** the official Android app's layout, gestures and motion, within the Hacklet shell.
- **Own UI for every primary action:** posting, replying, liking, reposting, editing the profile and the rest happen in our UI.
- **Never the website** except for sign-in and a short, explicit list of account-security and payment steps.
- **Honest states:** loading, empty, error, offline, pending and failed are designed for every list and every write.
- **Ready to extend:** stable ids for every screen and requirement, so the next AI-native step builds on this one.

Requirements: 137 (P0 100, P1 32, P2 5).

## 2. Non-goals

- AI features of any kind in this step (see [AI-native layer](#13-ai-native-layer)).
- Premium-only features (edit post, longer posts, Highlights, Articles writing, undo post, custom app icons, Premium colours) beyond showing them read-only or handing off.
- Hosting or listening to Spaces and live broadcasts; audio and video calls in Chat; Grok itself.
- Ads management (X for Professionals), Creator Studio and monetization, beyond the hand-off.
- Android push notifications, home-screen widgets and x.com deep links (platform gaps G5, G10).
- Signed-out browsing of X content.
- Localised UI: English-only labels in this step.
- Any request X's own website would not have made; no prefetching.

## 3. Principles

1. **Native look.** Every screen looks and behaves like the official X Android app: the same layout, sizes, icons in the same places, bottom navigation, drawer, sheets and gestures. The Hacklet shell menu corner is the only foreign element and every top bar leaves it free.
2. **Never the website.** The user never sees x.com, except for sign-in and the short, explicit list of account-security and payment steps in [Pages that open the website](#pages-that-open-the-website). Those controls show the external-arrow cue and pass through one confirmation dialog (DLG-handoff).
3. **Writes through our UI.** Posting, replying, quoting, liking, reposting, bookmarking, following, muting, blocking, reporting, editing the profile, Lists, Communities, Chat and settings changes all start in our own screens. The applet drives X's own controls in the hidden session to do the write and reads X's response as the receipt.
4. **Honest pending and failure states.** A write shows at once with a pending mark. It settles only when the receipt is observed. A failure rolls back and says what happened, with Retry. An unknown outcome is never shown as success and never replayed automatically; the user is asked to check. Success toasts appear only after the receipt.

## 4. Themes

| Theme | Canvas | Use |
| --- | --- | --- |
| Light | #FFFFFF | Default when System resolves to light |
| Dim | #15202B | The "blue" dark theme |
| Lights out | #000000 | Default dark theme for System |
| System | — | Follows Android dark mode, using the dark theme chosen in Appearance |

- The accent is always X blue (#1D9BF0). There is no accent picker; the Appearance screen shows Color: Blue as a read-only row.
- Themes are CSS-variable tokens (design-shared.css §1); every component reads tokens only.
- Theme can be changed from Settings › Appearance (S-set-appearance, SH-theme) and from the drawer's sun icon (SH-display-quick); changes apply instantly with no reload.
- The official Android app offers only light and one dark theme; Dim is added on purpose, matching x.com.
- Android status and navigation bars do not follow the theme today (risk G11).

## 5. Decisions recorded in this PRD

| Topic | Decision |
| --- | --- |
| Grok tab | Kept in the bottom nav with a native placeholder screen (S-grok): "Grok isn't available in this app yet." Per-post Grok buttons are hidden. Never the website. |
| Spaces and Live | Spaces and broadcasts in posts render as native cards; tapping shows SH-space with host and title and "Listening to Spaces isn't available in this app yet." No website. The drawer's Spaces entry opens S-spaces (P2) with the same message. |
| Premium upsells | Every Premium, verification and subscription entry carries the website cue and hands off (S-premium). No native paywall. |
| Calls in Chat | Not shown. Audio and video call buttons are omitted from conversation and info screens. |
| Likes | Shown only on your own profile and as engagement lists on your own posts, matching X's private likes. |
| Edit post | Premium on X; we show "Last edited" and read-only edit history (S-post-edit-history), no edit action. |
| Topics | P2 and shown only if X still serves them on the web. |
| Push notifications | Not delivered in this step; settings still sync to X. |
| Explore settings | One screen (S-explore-settings) reached from the Explore gear and from Settings › Explore. |

## 6. Feature list by area

Priority: **P0** must ship · **P1** should ship · **P2** later. Acceptance criteria are checkable on a phone.

### Design system and components (SYS)

- **SYS-1** · P0 · All colours, type sizes, spacing and motion come from shared tokens; no screen hard-codes a theme colour.
  - Frames: `C-tokens`, `C-type`, `C-spacing-motion`
  - Acceptance:
    - [ ] Switching theme recolours every screen, sheet, dialog and toast with no leftover light or dark patches.
    - [ ] Body text is 15 sp, focal post 17 sp, app bar title 20 sp.
- **SYS-2** · P0 · Icons are the applet's own 24 dp outline set, filled for the active tab and for liked/bookmarked states; the logo is a plain "X" glyph.
  - Frames: `C-icons`
  - Acceptance:
    - [ ] Every icon in the app is from the set; no blank or broken icons on any screen.
- **SYS-3** · P0 · App bars, tab rows, bottom navigation and the compose FAB match the official Android app's sizes and positions, and every top bar leaves the Hacklet menu corner free.
  - Frames: `C-appbars`, `C-tabs`, `C-bottom-bar`, `C-fab`
  - Acceptance:
    - [ ] No tappable control sits under the shell menu corner (top-right 60 px).
    - [ ] Active tab indicator width follows the label.
    - [ ] Bottom nav shows unread dot and counts.
- **SYS-4** · P0 · One post cell renders every post kind: text, images (1–4), video, GIF, quote, poll, link card, repost and pinned context, Community Notes, sensitive media and verification badges.
  - Frames: `C-post-cell`, `C-avatar`, `C-badges`, `C-media-grid`, `C-video-poster`, `C-quote-card`, `C-poll`, `C-link-card`
  - Acceptance:
    - [ ] A feed containing each kind renders without overlap at 360 dp width and at 200% text.
    - [ ] Long names truncate with an ellipsis; handles never overlap the time.
- **SYS-5** · P0 · The action row shows reply, repost, like, views, bookmark and share with counts, and shows on, pending and failed states distinctly.
  - Frames: `C-action-row`
  - Acceptance:
    - [ ] Pending shows a moving underline; failed shows a red mark; neither looks like the settled "on" state.
- **SYS-6** · P0 · Buttons and inputs have primary, outline, accent, grey, danger, text, busy and disabled variants; inputs have label, counter, focus, error and help text.
  - Frames: `C-buttons`, `C-inputs`
  - Acceptance:
    - [ ] Busy buttons keep their width and stay busy at least 800 ms.
    - [ ] After 4 s a busy action reads "Still …".
- **SYS-7** · P0 · Sheets, anchored menus, dialogs and toasts follow one pattern each; back closes the top overlay first.
  - Frames: `C-sheet`, `C-menu`, `C-dialog`, `C-toast`
  - Acceptance:
    - [ ] Android back closes an open sheet/menu/dialog before leaving the screen.
    - [ ] Only one toast shows at a time, above the bottom nav, ~4 s (6 s with an action).
- **SYS-8** · P0 · Shared rows (people, lists, settings, chat bubbles), the pull-to-refresh spinner and the new-posts pill are single components reused everywhere.
  - Frames: `C-list-rows`, `C-settings-rows`, `C-dm-bubbles`, `C-new-posts-pill`, `C-ptr`
  - Acceptance:
    - [ ] Settings rows show icon, label, value and chevron; switch rows show title, description and a switch on the right.
- **SYS-9** · P0 · Skeleton, empty, error and notice components are used for every list (see STATE).
  - Frames: `C-skeleton`, `C-empty-state`, `C-error-state`, `C-notice`
  - Acceptance:
    - [ ] Every list in the app uses these components; no blank white screen while loading.
- **SYS-10** · P0 · Any control that leaves our UI shows the external-arrow cue and the words "opens website".
  - Frames: `C-website-cue`
  - Acceptance:
    - [ ] Every hand-off row in the PRD hand-off list shows the cue; TalkBack reads "opens website".

### Themes (THEME)

- **THEME-1** · P0 · Four theme choices: Light, Dim (blue, #15202b), Lights out (#000) and System. System follows Android and uses the chosen dark theme (default Lights out).
  - Frames: `S-set-appearance`, `SH-theme`, `SH-display-quick`
  - Acceptance:
    - [ ] Picking a theme applies instantly to every open screen without reload.
    - [ ] With System, toggling Android dark mode switches between Light and the chosen dark theme.
    - [ ] The choice survives an app restart.
- **THEME-2** · P0 · The accent colour is always X blue; there is no colour picker. The Color row shows "Blue" and is not tappable.
  - Frames: `S-set-appearance`, `C-tokens`
  - Acceptance:
    - [ ] No screen offers an accent picker.
- **THEME-3** · P1 · Font size has 5 steps with a live preview post; it scales all post and row text.
  - Frames: `S-set-accessibility`
  - Acceptance:
    - [ ] Moving the slider updates the preview immediately and the Home feed on return.

### App shell, drawer and accounts (SHELL)

- **SHELL-1** · P0 · Bottom navigation with Home, Explore, Grok, Notifications and Chat; the bars hide on scroll down and return on scroll up; tapping the active tab scrolls to top.
  - Frames: `C-bottom-bar`, `S-home-foryou`, `S-home-scrolled`
  - Acceptance:
    - [ ] Tapping the active Home tab scrolls to top and then refreshes.
    - [ ] Scrolling down hides the top bar and bottom nav; a small scroll up shows them.
- **SHELL-2** · P0 · Side drawer from the avatar: profile header with counts, Profile, Premium (website), Bookmarks, Lists, Communities, Spaces, Settings and privacy, help and the display sun.
  - Frames: `S-drawer`
  - Acceptance:
    - [ ] Avatar tap or edge swipe opens the drawer; each row opens its screen.
    - [ ] Premium shows the website cue.
- **SHELL-3** · P1 · Account switcher lists signed-in accounts, switches between them and offers "Add an existing account" (website sign-in) and Log out.
  - Frames: `SH-account-switcher`, `S-account-switching`
  - Acceptance:
    - [ ] Switching shows the target account's Home within 2 s when cached.
    - [ ] A failed switch leaves the current account active and shows a toast.
- **SHELL-4** · P1 · Long-press on the FAB opens the speed dial: Post, Photos, GIF (and Spaces as unavailable).
  - Frames: `MN-fab-speed-dial`
  - Acceptance:
    - [ ] Each speed dial option opens the composer in the right mode.

### Home timelines (HOME)

- **HOME-1** · P0 · Home has For you and Following tabs, each an infinite timeline with ads marked "Ad"; the last tab is remembered.
  - Frames: `S-home-foryou`, `S-home-following`
  - Acceptance:
    - [ ] Swiping or tapping switches tabs and keeps each tab's scroll position.
    - [ ] Promoted posts show "Ad".
- **HOME-2** · P1 · Pinned Lists and Communities appear as extra Home tabs; users can pin, unpin and reorder them.
  - Frames: `S-home-pinned-list`, `S-home-manage-tabs`
  - Acceptance:
    - [ ] Pinning a List adds its tab to Home; unpinning removes it.
    - [ ] Reordering persists after restart.
- **HOME-3** · P0 · Pull to refresh, and a "Posted" pill with up to 3 avatars when new posts arrive while the reader is scrolled down. The feed never jumps on its own.
  - Frames: `S-home-refreshing`, `S-home-new-posts`, `C-ptr`, `C-new-posts-pill`
  - Acceptance:
    - [ ] New posts never move the post being read.
    - [ ] Tapping the pill scrolls to top and reveals the new posts.
- **HOME-4** · P0 · Home has skeleton, error, refresh-failed, empty Following and load-more states.
  - Frames: `S-home-skeleton`, `S-home-error`, `S-home-refresh-failed`, `S-home-following-empty`, `S-home-load-more`
  - Acceptance:
    - [ ] First load shows skeletons; with no network and no cache, the error state with Retry.
    - [ ] Failed refresh keeps the feed and shows "Couldn't refresh. Showing the last copy."
- **HOME-5** · P1 · Following tab offers Recent / Popular sort when X offers it.
  - Frames: `SH-following-sort`
  - Acceptance:
    - [ ] Choosing a sort reloads Following in that order and the choice is remembered.
- **HOME-6** · P1 · "Not interested in this post" collapses the post with Undo and "Show fewer from @handle".
  - Frames: `S-home-not-interested`
  - Acceptance:
    - [ ] Undo restores the post in place.

### Post detail, threads and post menus (POST)

- **POST-1** · P0 · Post detail shows the focal post (17 sp, full meta line with time, date and views, large action row) with the thread above and replies below, plus a sticky reply bar.
  - Frames: `S-post-detail`, `S-post-thread`
  - Acceptance:
    - [ ] Opening a reply in a thread shows its parents above, connected by the thread line.
    - [ ] Reply bar opens the reply composer.
- **POST-2** · P0 · Post detail has loading, unavailable (deleted, protected, suspended, withheld) and error states.
  - Frames: `S-post-skeleton`, `S-post-unavailable`, `S-post-error`
  - Acceptance:
    - [ ] A deleted post link shows "This post is unavailable" with no broken layout.
- **POST-3** · P1 · Replies can be sorted (Relevant, Recent, Likes) and hidden replies can be viewed.
  - Frames: `SH-reply-sort`, `S-post-hidden-replies`
  - Acceptance:
    - [ ] Sort choice changes reply order; hidden replies open their own list.
- **POST-4** · P0 · Engagement lists: Quotes, Reposts and Likes (likes only for the user's own posts, as on X).
  - Frames: `S-post-quotes`, `S-post-reposts`, `S-post-likes`
  - Acceptance:
    - [ ] Each list loads, paginates and lets the user follow from the row.
- **POST-5** · P1 · Post analytics shows the metrics X provides to a non-Premium account; Advanced analytics hands off to Premium.
  - Frames: `S-post-analytics`
  - Acceptance:
    - [ ] The screen shows impressions, engagements and the other metrics X returns, or a clear "not available" state.
- **POST-6** · P1 · Edited posts show "Last edited" and open a read-only edit history.
  - Frames: `S-post-edit-history`
  - Acceptance:
    - [ ] Tapping "Last edited" lists every version with its time.
- **POST-7** · P0 · Post overflow: for others' posts — not interested, follow/unfollow, add to Lists, mute, block, report, embed hidden; for own — delete, pin, highlight (website), change who can reply, analytics.
  - Frames: `SH-post-overflow`, `SH-post-overflow-own`
  - Acceptance:
    - [ ] Every item works natively or carries the website cue.
- **POST-8** · P0 · Delete and pin own posts with confirmation and honest outcome.
  - Frames: `DLG-delete-post`, `TST-post-deleted`, `DLG-pin-post`, `TST-pinned`
  - Acceptance:
    - [ ] After delete is observed the post disappears from all lists and a toast confirms.
    - [ ] Pin replaces the previous pinned post on the profile.
- **POST-9** · P0 · Share sheet: copy link, share via Android (text only), send via Chat, bookmark.
  - Frames: `SH-share`, `TST-link-copied`, `SH-share-dm`
  - Acceptance:
    - [ ] Copy link puts the post URL on the clipboard and shows a toast (or a share-sheet fallback if clipboard is unavailable).
    - [ ] Send via Chat delivers to the chosen conversations and reports per-recipient failures.

### Media viewer and video (MEDIA)

- **MEDIA-1** · P0 · Full-screen image viewer with swipe between images, pinch and double-tap zoom, swipe-down close, action pills and Save to Downloads.
  - Frames: `S-media-viewer`, `SH-media-options`, `TST-saved`
  - Acceptance:
    - [ ] Pinch zoom works; swipe down returns to the same scroll position.
    - [ ] Save writes the image to Downloads and shows a toast.
- **MEDIA-2** · P0 · Video player with play/pause, scrub, mute, captions, quality and playback speed.
  - Frames: `S-video-player`, `SH-video-options`
  - Acceptance:
    - [ ] Video plays inline muted and full-screen with sound; scrubbing works.
- **MEDIA-3** · P2 · Vertical swipe to the next suggested video.
  - Frames: `S-video-next`
  - Acceptance:
    - [ ] Swiping up in the player opens the next video.
- **MEDIA-4** · P0 · Inline media honours sensitive-content warnings, ALT badges and the autoplay/data settings.
  - Frames: `C-video-poster`, `C-media-grid`
  - Acceptance:
    - [ ] With Video autoplay "Never", inline videos show a poster with a play button.

### Engagement writes (ACT)

- **ACT-1** · P0 · Like and unlike from any post, optimistic with a pending mark, rolled back with a Retry toast on failure.
  - Frames: `S-like-pending`, `S-like-failed`, `TST-like-failed`, `C-action-row`
  - Acceptance:
    - [ ] Like shows filled heart and +1 immediately with a pending mark that clears only on the observed receipt.
    - [ ] In airplane mode the like rolls back and the error toast offers Retry.
- **ACT-2** · P0 · Repost and undo repost from the repost sheet; Quote opens the composer.
  - Frames: `SH-repost`, `SH-repost-undo`, `S-repost-unknown`
  - Acceptance:
    - [ ] Reposting turns the icon green with +1; undo reverses it.
    - [ ] An unknown outcome keeps the pending mark and offers Check, never a success toast.
- **ACT-3** · P0 · Bookmark and remove bookmark with pending state and a toast with View.
  - Frames: `S-bookmark-pending`, `TST-bookmark-added`, `TST-bookmark-removed`
  - Acceptance:
    - [ ] Bookmark toast "Added to your Bookmarks" appears only after the receipt is observed.
- **ACT-4** · P0 · Every write ends in observed, failed, unknown or cancelled. Unknown is never shown as success and never replayed automatically.
  - Frames: `TST-write-failed`, `TST-unknown-outcome`
  - Acceptance:
    - [ ] Killing the network mid-write produces the unknown toast with Check; the action is not resent without user action.
- **ACT-5** · P1 · Lightweight feedback writes (not interested, post notifications bell) follow the same pending/failure rules.
  - Frames: `S-home-not-interested`, `SH-notify-bell`
  - Acceptance:
    - [ ] Each shows its result only after the receipt.

### Composer (COMPOSE)

- **COMPOSE-1** · P0 · Full-screen composer with audience chip, reply-settings chip, character ring (280 for non-Premium), and Post button that enables only when valid.
  - Frames: `S-compose-empty`, `S-compose-text`, `S-compose-overlimit`
  - Acceptance:
    - [ ] Over 280 characters the ring turns red, the overflow text is highlighted and Post is disabled.
- **COMPOSE-2** · P0 · Attach up to 4 images or 1 video/GIF from the device, with upload progress, remove, and ALT text editing.
  - Frames: `S-compose-media`, `S-compose-alt`
  - Acceptance:
    - [ ] Four images show in a grid; a fifth is refused with a message.
    - [ ] ALT text saves and the ALT badge appears.
- **COMPOSE-3** · P1 · GIF search and pick.
  - Frames: `S-compose-gif`
  - Acceptance:
    - [ ] Searching "cat" shows GIF results; picking attaches one.
- **COMPOSE-4** · P1 · Create a poll with 2–4 choices and a length.
  - Frames: `S-compose-poll`, `SH-poll-length`
  - Acceptance:
    - [ ] Poll posts with the chosen choices and length.
- **COMPOSE-5** · P2 · Emoji picker in the composer (the Android keyboard already covers basic emoji).
  - Frames: `SH-emoji`
  - Acceptance:
    - [ ] Picking an emoji inserts it at the caret.
- **COMPOSE-6** · P2 · Add a location, if X still offers it on the web.
  - Frames: `S-compose-location`
  - Acceptance:
    - [ ] Tagged location shows under the post.
- **COMPOSE-7** · P1 · Schedule a post and manage scheduled posts.
  - Frames: `S-compose-schedule`, `S-scheduled`
  - Acceptance:
    - [ ] A scheduled post appears in Unsent posts › Scheduled and can be edited or deleted.
- **COMPOSE-8** · P1 · Drafts: leaving a non-empty composer asks Save / Discard; drafts open from the composer.
  - Frames: `S-drafts`, `DLG-discard-draft`, `TST-draft-saved`
  - Acceptance:
    - [ ] Back from a non-empty composer shows the dialog; Save adds to Drafts with a toast.
- **COMPOSE-9** · P1 · Write a thread with "+" to add posts, each with its own media, posted in order.
  - Frames: `S-compose-thread`
  - Acceptance:
    - [ ] A 3-post thread posts in order and shows as a thread.
- **COMPOSE-10** · P0 · Choose who can reply (Everyone, Accounts you follow, Verified, Only mentioned) and audience (Everyone or a Community).
  - Frames: `SH-reply-settings`, `SH-audience`
  - Acceptance:
    - [ ] A post made with "Accounts you follow" shows the restriction on the post.
- **COMPOSE-11** · P0 · Reply and quote composers show the post being replied to or quoted.
  - Frames: `S-compose-reply`, `S-compose-quote`
  - Acceptance:
    - [ ] A reply appears under the parent post; a quote shows the quote card.
- **COMPOSE-12** · P1 · @mention and #hashtag typeahead in the composer.
  - Frames: `S-compose-mention`
  - Acceptance:
    - [ ] Typing "@ma" suggests accounts; picking one inserts the handle.
- **COMPOSE-13** · P0 · After Post, a pending row sits at the top of Home until observed; failure keeps the content with Retry / Edit / Discard.
  - Frames: `S-home-post-pending`, `S-home-post-failed`, `TST-post-sent`
  - Acceptance:
    - [ ] Posting offline shows the failed row; Retry posts it once connectivity returns and the user taps Retry.

### Search (SEARCH)

- **SEARCH-1** · P0 · Search with recent searches, typeahead for people and topics, and clear recent.
  - Frames: `S-search-recent`, `S-search-typeahead`, `DLG-clear-recent`
  - Acceptance:
    - [ ] Typing shows suggestions within a second on Wi-Fi; Clear all empties recents after confirmation.
- **SEARCH-2** · P0 · Results tabs: Top, Latest, People, Media, Lists.
  - Frames: `S-search-top`, `S-search-latest`, `S-search-people`, `S-search-media`, `S-search-lists`
  - Acceptance:
    - [ ] Each tab loads and paginates; tapping a person opens the profile.
- **SEARCH-3** · P0 · No-results state with the query shown.
  - Frames: `S-search-empty`
  - Acceptance:
    - [ ] Searching a nonsense string shows "No results for …".
- **SEARCH-4** · P1 · Search filters (people, location), saved searches and advanced search.
  - Frames: `MN-search-overflow`, `SH-search-filters`, `S-search-advanced`
  - Acceptance:
    - [ ] Filters change the results; Advanced search builds the query from fields.

### Explore and trends (EXPL)

- **EXPL-1** · P0 · Explore with For you, Trending, News, Sports and Entertainment tabs.
  - Frames: `S-explore`, `S-explore-trending`, `S-explore-news`, `S-explore-sports`, `S-explore-entertainment`
  - Acceptance:
    - [ ] Each tab loads; tapping a trend opens search results for it.
- **EXPL-2** · P0 · Explore loading and error states.
  - Frames: `S-explore-skeleton`, `S-explore-error`
  - Acceptance:
    - [ ] Offline with no cache shows the error with Retry.
- **EXPL-3** · P1 · Trend overflow: "Not interested" and "This trend is harmful or spammy".
  - Frames: `SH-trend-overflow`
  - Acceptance:
    - [ ] Choosing "Not interested" removes the trend with Undo.
- **EXPL-4** · P1 · Explore settings: content for your location, explore locations, personalised trends.
  - Frames: `S-explore-settings`, `S-explore-location`
  - Acceptance:
    - [ ] Changing location changes the Trending tab.

### Notifications (NOTIF)

- **NOTIF-1** · P0 · Notifications with All, Verified and Mentions tabs; grouped likes/reposts/follows; unread tint.
  - Frames: `S-notif-all`, `S-notif-verified`, `S-notif-mentions`
  - Acceptance:
    - [ ] Opening Notifications clears the tab badge (X marks them read).
    - [ ] Grouped rows show up to 8 avatars and the post preview.
- **NOTIF-2** · P0 · Notifications loading, empty and error states.
  - Frames: `S-notif-skeleton`, `S-notif-empty`, `S-notif-verified-empty`, `S-notif-error`
  - Acceptance:
    - [ ] A new account sees the empty state, not a blank screen.
- **NOTIF-3** · P1 · Notification row options and grouped people list.
  - Frames: `SH-notif-row`, `S-notif-people`
  - Acceptance:
    - [ ] Tapping a grouped row lists the people; "See less often" removes the row with Undo.
- **NOTIF-4** · P2 · Android push notifications are not delivered in this build; settings still apply to X on other devices.
  - Frames: `S-set-notif-push`
  - Acceptance:
    - [ ] The push settings screen states plainly that this app does not show push notifications yet.

### Chat (Direct Messages) (DM)

- **DM-1** · P0 · Chat inbox with unread state, filter (All, Unread, Groups), and search across people and messages.
  - Frames: `S-dm-inbox`, `MN-dm-filter`, `S-dm-search`
  - Acceptance:
    - [ ] Unread conversations are bold with a dot; filter changes the list.
- **DM-2** · P0 · Inbox loading, empty and error states.
  - Frames: `S-dm-inbox-skeleton`, `S-dm-inbox-empty`, `S-dm-inbox-error`
  - Acceptance:
    - [ ] No conversations shows the "Welcome to your inbox" empty state with New message.
- **DM-3** · P0 · Message requests: list, open, accept, delete, block or report.
  - Frames: `S-dm-requests`, `S-dm-request-view`
  - Acceptance:
    - [ ] Accepting moves the conversation to the inbox.
- **DM-4** · P0 · Conversation with bubbles, timestamps, Seen, reactions, reply, copy, delete for you, and attachments (photo, GIF).
  - Frames: `S-dm-conversation`, `S-dm-group`, `SH-dm-message`, `MN-dm-attach`
  - Acceptance:
    - [ ] Long-press a message opens the message sheet; reacting shows the emoji on the bubble.
- **DM-5** · P0 · Sending shows "Sending…"; failure marks the bubble "Not sent. Tap to retry."
  - Frames: `S-dm-sending`, `TST-dm-failed`, `C-dm-bubbles`
  - Acceptance:
    - [ ] Sending in airplane mode shows the failed bubble; tapping it retries once.
- **DM-6** · P0 · New message: pick one person or several for a group.
  - Frames: `S-dm-new`, `S-dm-new-group`
  - Acceptance:
    - [ ] Starting a conversation with a new person opens an empty conversation and sends the first message.
- **DM-7** · P1 · Conversation info: people, mute/snooze, report, block, delete conversation, leave group. Calls are not offered.
  - Frames: `S-dm-info`, `MN-dm-info-more`, `DLG-dm-delete`, `DLG-dm-leave-group`
  - Acceptance:
    - [ ] Deleting a conversation removes it from the inbox after confirmation.
- **DM-8** · P0 · If X Chat requires the encryption passcode, that step hands off to the website, then returns to the inbox.
  - Frames: `S-dm-passcode`
  - Acceptance:
    - [ ] After entering the passcode on the website, the inbox loads natively without restarting the app.

### Profile (PROF)

- **PROF-1** · P0 · Profile header: banner, avatar, name, badge, handle, bio, location, link, joined date, following/followers counts, "Followed by" line and Follow/Following/Edit profile button; header collapses on scroll.
  - Frames: `S-profile-own`, `S-profile-other`, `S-profile-following`, `S-profile-collapsed`
  - Acceptance:
    - [ ] Header collapses into a top bar with the name and post count.
    - [ ] Tapping counts opens Following / Followers.
- **PROF-2** · P0 · Profile tabs: Posts, Replies, Highlights, Articles, Media, and Likes (own profile only).
  - Frames: `S-profile-replies`, `S-profile-highlights`, `S-profile-articles`, `S-profile-media`, `S-profile-likes`
  - Acceptance:
    - [ ] Each tab loads and paginates; Likes is absent on other people's profiles.
- **PROF-3** · P0 · Profile loading, empty tab, not found and suspended states.
  - Frames: `S-profile-skeleton`, `S-profile-empty`, `S-profile-not-found`, `S-profile-suspended`
  - Acceptance:
    - [ ] A non-existent handle shows "This account doesn't exist".
- **PROF-4** · P0 · Protected, follow-request pending, blocked-by and you-blocked profile states.
  - Frames: `S-profile-protected`, `S-profile-pending`, `DLG-cancel-request`, `S-profile-blocked-you`, `S-profile-you-blocked`
  - Acceptance:
    - [ ] Following a protected account shows "Pending"; tapping it offers Cancel request.
- **PROF-5** · P0 · Profile overflow (share, add to Lists, mute, block, report, view Lists) and the post-notifications bell.
  - Frames: `SH-profile-overflow`, `MN-profile-own`, `SH-notify-bell`
  - Acceptance:
    - [ ] Every item works or carries the website cue.

### Follow and follower lists (FOLLOW)

- **FOLLOW-1** · P0 · Followers, Following, Verified followers and Followers you know lists with Follow buttons.
  - Frames: `S-followers`, `S-following`, `S-verified-followers`, `S-followers-you-know`
  - Acceptance:
    - [ ] Each list loads, paginates, and Follow on a row updates that row.
- **FOLLOW-2** · P0 · Follow and unfollow everywhere a Follow button appears; unfollow asks for confirmation.
  - Frames: `DLG-unfollow`, `S-profile-following`, `S-profile-other`
  - Acceptance:
    - [ ] Follow shows "Following" only after X confirms; failure leaves "Follow" and shows a toast.
- **FOLLOW-3** · P1 · Who to follow suggestions and empty follow lists.
  - Frames: `S-connect`, `S-follow-empty`
  - Acceptance:
    - [ ] Who to follow loads from the person+ icon on Home.

### Edit profile (EDIT)

- **EDIT-1** · P0 · Edit profile: avatar, banner (pick and crop), name, bio, location, website.
  - Frames: `S-edit-profile`, `SH-edit-photo`, `S-edit-crop`
  - Acceptance:
    - [ ] Changing the avatar and name and tapping Save updates the profile header.
- **EDIT-2** · P1 · Birth date with visibility options.
  - Frames: `S-edit-birthdate`
  - Acceptance:
    - [ ] Birth date saves and its visibility applies.
- **EDIT-3** · P0 · Save is busy until observed; failure keeps the edits with Retry; leaving with changes asks to discard.
  - Frames: `DLG-edit-discard`, `S-edit-saving`, `S-edit-failed`, `TST-profile-saved`
  - Acceptance:
    - [ ] Saving offline keeps every edit and shows the failure notice.

### Bookmarks (BOOK)

- **BOOK-1** · P0 · Bookmarks list with search, empty state and Clear all.
  - Frames: `S-bookmarks`, `S-bookmarks-empty`, `MN-bookmarks`, `DLG-clear-bookmarks`
  - Acceptance:
    - [ ] Removing a bookmark from the list removes the row with a toast.

### Lists (LIST)

- **LIST-1** · P0 · Your Lists (pinned, owned, subscribed) and a List timeline.
  - Frames: `S-lists`, `S-lists-empty`, `S-list`
  - Acceptance:
    - [ ] Opening a List shows its timeline with a header and member count.
- **LIST-2** · P0 · Create a List (name, description, private), add members, edit and delete.
  - Frames: `S-list-create`, `S-list-add`, `S-list-edit`, `DLG-delete-list`
  - Acceptance:
    - [ ] A new private List appears in Your Lists with the lock icon.
- **LIST-3** · P1 · List members and followers; follow/unfollow and pin/unpin a List.
  - Frames: `S-list-members`, `S-list-followers`, `SH-list-overflow`
  - Acceptance:
    - [ ] Following someone else's List adds it to Your Lists.
- **LIST-4** · P0 · Add or remove an account from your Lists from their profile or a post.
  - Frames: `SH-add-to-lists`, `S-lists-membership`, `TST-list-added`
  - Acceptance:
    - [ ] Checking a List and Save adds the account; a toast confirms.

### Communities (COMM)

- **COMM-1** · P0 · Your Communities timeline and Explore Communities.
  - Frames: `S-communities`, `S-communities-empty`, `S-communities-explore`
  - Acceptance:
    - [ ] Joined communities' posts appear in the Communities timeline.
- **COMM-2** · P0 · Community page with Top/Latest/Media, About (rules), and Members.
  - Frames: `S-community`, `S-community-about`, `S-community-members`, `S-community-empty`
  - Acceptance:
    - [ ] About lists the rules; Members lists moderators first.
- **COMM-3** · P0 · Join (accepting rules) and leave a Community.
  - Frames: `DLG-community-rules`, `DLG-leave-community`
  - Acceptance:
    - [ ] Joining shows the rules dialog; after Agree the button reads "Joined".
- **COMM-4** · P0 · Post into a Community by choosing it as the audience.
  - Frames: `SH-audience`
  - Acceptance:
    - [ ] A post with a Community audience shows the Community context line.

### Topics (TOPIC)

- **TOPIC-1** · P2 · Followed Topics, only if X still serves them on the web; otherwise the entry is hidden.
  - Frames: `S-topics`
  - Acceptance:
    - [ ] If X returns no Topics page, no Topics entry is visible anywhere.

### Spaces and Live (SPACE)

- **SPACE-1** · P1 · Spaces and live broadcasts in posts render as native cards; tapping explains that listening isn't available in this app yet. No website hand-off.
  - Frames: `SH-space`, `S-spaces`
  - Acceptance:
    - [ ] Tapping a Space card shows the sheet with the host and title and the "isn't available yet" message.
- **SPACE-2** · P1 · Spaces setting: allow followers to see which Space you're listening to.
  - Frames: `S-set-spaces`
  - Acceptance:
    - [ ] The switch writes and shows pending/failure.

### Grok (GROK)

- **GROK-1** · P0 · The Grok tab stays in the bottom nav and shows a native placeholder; per-post Grok buttons are hidden.
  - Frames: `S-grok`
  - Acceptance:
    - [ ] Tapping Grok shows the placeholder, never the website.
    - [ ] No post shows a Grok button.

### Premium and creator features (PREM)

- **PREM-1** · P0 · Premium, verification and subscription upsells hand off to the website.
  - Frames: `S-premium`
  - Acceptance:
    - [ ] Every Premium entry shows the website cue and passes through DLG-handoff.
- **PREM-2** · P1 · Creator Studio and monetization hand off to the website.
  - Frames: `S-creator-studio`
  - Acceptance:
    - [ ] Entry shows the website cue.

### Mute, block and report (SAFE)

- **SAFE-1** · P0 · Mute and unmute accounts from posts, profiles and settings, with Undo.
  - Frames: `TST-muted-undo`, `S-set-muted`
  - Acceptance:
    - [ ] After muting, posts from that account leave Home on next refresh; Undo reverses it.
- **SAFE-2** · P0 · Block and unblock with confirmation and Undo.
  - Frames: `DLG-block`, `TST-blocked`, `S-set-blocked`
  - Acceptance:
    - [ ] Blocked profile shows the you-blocked state; unblock restores it.
- **SAFE-3** · P0 · Report posts, accounts and messages natively (reason, detail, submit, follow-up mute/block). If X's report flow cannot be driven, fall back to the website.
  - Frames: `S-report-reason`, `S-report-detail`, `S-report-done`
  - Acceptance:
    - [ ] Submitting a spam report shows the confirmation with Mute and Block options.
- **SAFE-4** · P0 · Muted words with scope (Home, Notifications), audience and duration.
  - Frames: `S-set-muted-words`, `S-set-muted-word-add`
  - Acceptance:
    - [ ] A muted word hides matching posts from Home after refresh.

### Settings and privacy (SET)

- **SET-1** · P0 · Settings and privacy root in the official order with a working settings search.
  - Frames: `S-set-root`, `S-set-search`
  - Acceptance:
    - [ ] Searching "mute" lists Muted words and Muted accounts; tapping opens them.
- **SET-2** · P0 · Your account: username change natively; Account information, password, archive and deactivate hand off.
  - Frames: `S-set-account`, `S-set-username`
  - Acceptance:
    - [ ] Changing username checks availability and saves.
- **SET-3** · P1 · Security and access: sessions and connected apps natively (log out others, revoke apps); 2FA, delegate and parental controls hand off.
  - Frames: `S-set-security`, `S-set-sessions`, `S-set-connected`
  - Acceptance:
    - [ ] Revoking a connected app removes it after the receipt.
- **SET-4** · P0 · Privacy and safety root, Audience and tagging (protect posts with confirmation, protect videos, photo tagging), Your posts and Content you see.
  - Frames: `S-set-privacy`, `S-set-audience`, `S-set-your-posts`, `S-set-content`
  - Acceptance:
    - [ ] Protecting posts shows a lock on the profile after the write is observed.
- **SET-5** · P0 · Mute and block hub and muted notifications filters.
  - Frames: `S-set-mute-block`, `S-set-muted-notifs`
  - Acceptance:
    - [ ] Each checkbox writes and shows pending/failure.
- **SET-6** · P1 · Direct Messages privacy (who can message, quality filter, read receipts) and Chat settings; passcode change hands off.
  - Frames: `S-set-dm-privacy`, `S-set-chat`
  - Acceptance:
    - [ ] Turning off read receipts stops "Seen" for others.
- **SET-7** · P1 · Discoverability, ads preferences, data sharing and About your account.
  - Frames: `S-set-discoverability`, `S-set-ads`, `S-set-data-sharing`, `S-set-about-account`
  - Acceptance:
    - [ ] Each switch writes and reflects X's value on reopen.
- **SET-8** · P1 · Notifications settings: filters, push (applies to other devices) and email.
  - Frames: `S-set-notifications`, `S-set-notif-filters`, `S-set-notif-push`, `S-set-notif-email`
  - Acceptance:
    - [ ] Quality filter toggle writes and survives reopen.
- **SET-9** · P1 · Timeline, Languages and Data usage settings.
  - Frames: `S-set-timeline`, `S-set-languages`, `S-set-data-usage`
  - Acceptance:
    - [ ] Data saver stops video autoplay immediately.
- **SET-10** · P0 · Accessibility: font size, increase contrast, reduce motion, video autoplay, image description reminder.
  - Frames: `S-set-accessibility`
  - Acceptance:
    - [ ] Reduce motion removes animations across the app.
- **SET-11** · P0 · Additional resources (help, terms, policies open the website) and Log out.
  - Frames: `S-set-resources`, `DLG-logout`
  - Acceptance:
    - [ ] Log out asks for confirmation and returns to the signed-out screen.
- **SET-12** · P0 · Every switch, radio and checkbox in Settings that X stores is written through our UI with pending and failure states; local-only settings say so.
  - Frames: `C-settings-rows`
  - Acceptance:
    - [ ] Toggling a setting offline flips it back with a toast.

### Sign-in, sign-out and session (AUTH)

- **AUTH-1** · P0 · Signed-out screen; sign-in and account creation happen on the website; the app returns to native Home as soon as the session is signed in.
  - Frames: `S-signed-out`, `S-signin-handoff`, `S-signing-in`
  - Acceptance:
    - [ ] From a fresh install, signing in on the website lands on native Home with no further taps.
- **AUTH-2** · P0 · If X signs the account out, the app says so, lists writes that may not have gone through, and offers Sign in again.
  - Frames: `S-session-expired`
  - Acceptance:
    - [ ] Revoking the session from another device shows the dialog on next action.
- **AUTH-3** · P0 · Log out clears every cache for that account.
  - Frames: `DLG-logout`, `S-signed-out`
  - Acceptance:
    - [ ] After log out, no screen of the previous account is reachable with back.

### Loading, empty, error and offline states (STATE)

- **STATE-1** · P0 · Every list shows a skeleton after 250 ms and keeps it at least 500 ms.
  - Frames: `S-home-skeleton`, `S-post-skeleton`, `S-notif-skeleton`, `S-dm-inbox-skeleton`, `S-profile-skeleton`, `S-explore-skeleton`, `C-skeleton`
  - Acceptance:
    - [ ] Fast loads (< 250 ms) show no skeleton flash.
- **STATE-2** · P0 · Offline: cached content stays readable with a notice; screens without cache show the offline state; writes are disabled with a reason.
  - Frames: `S-offline`, `S-offline-empty`, `TST-offline`, `TST-back-online`
  - Acceptance:
    - [ ] In airplane mode, previously opened Home, profiles and posts still open.
- **STATE-3** · P0 · Errors show what happened and Retry; rate limits say to wait; failed refresh keeps the last copy.
  - Frames: `S-error-generic`, `S-rate-limited`, `S-refresh-failed`, `C-error-state`, `C-notice`
  - Acceptance:
    - [ ] No list shows a raw error code or a blank screen.
- **STATE-4** · P0 · Every list has a written empty state.
  - Frames: `C-empty-state`, `S-bookmarks-empty`, `S-lists-empty`, `S-communities-empty`, `S-follow-empty`, `S-search-empty`, `S-notif-empty`, `S-dm-inbox-empty`, `S-profile-empty`
  - Acceptance:
    - [ ] Each listed empty state shows a title and one-line explanation.
- **STATE-5** · P0 · Success toasts appear only after the observed receipt.
  - Frames: `TST-reply-sent`, `TST-post-sent`, `TST-profile-saved`
  - Acceptance:
    - [ ] No success toast appears while a write is still pending.

### Website hand-off (HAND)

- **HAND-1** · P0 · One hand-off pattern: cue on the control, a confirm dialog naming the reason, the website, and a return that reloads affected data.
  - Frames: `DLG-handoff`, `C-website-cue`
  - Acceptance:
    - [ ] Every hand-off returns to the screen it came from.
- **HAND-2** · P0 · Only the pages in the PRD hand-off list open the website.
  - Frames: `S-dm-passcode`, `S-premium`, `S-creator-studio`, `S-signin-handoff`, `S-set-account`, `S-set-security`
  - Acceptance:
    - [ ] Walking every screen finds no other path into x.com.

### Primary journeys (FLOW)

- **FLOW-1** · P0 · Read → open post → reply works end to end.
  - Frames: `FL-read-reply`
  - Acceptance:
    - [ ] From Home, open a post, reply, and see the reply under it.
- **FLOW-2** · P0 · Compose with media works end to end, including failure and drafts.
  - Frames: `FL-compose-media`
  - Acceptance:
    - [ ] Post 2 photos with ALT; the post shows both with ALT badges.
- **FLOW-3** · P0 · Repost and quote work end to end.
  - Frames: `FL-repost-quote`
  - Acceptance:
    - [ ] Repost then undo; quote with text.
- **FLOW-4** · P0 · Like and bookmark show pending, observed and failed outcomes.
  - Frames: `FL-like-bookmark`
  - Acceptance:
    - [ ] Like in airplane mode rolls back with Retry.
- **FLOW-5** · P0 · Follow and unfollow end to end.
  - Frames: `FL-follow`
  - Acceptance:
    - [ ] Follow then unfollow an account from its profile.
- **FLOW-6** · P0 · Search end to end.
  - Frames: `FL-search`
  - Acceptance:
    - [ ] Search a word, switch to Latest, open a person.
- **FLOW-7** · P0 · DM send end to end.
  - Frames: `FL-dm-send`
  - Acceptance:
    - [ ] Send a message and see "Sent".
- **FLOW-8** · P0 · Edit profile end to end.
  - Frames: `FL-edit-profile`
  - Acceptance:
    - [ ] Change bio and see it on the profile.
- **FLOW-9** · P0 · Mute, block and report end to end.
  - Frames: `FL-mute-block-report`
  - Acceptance:
    - [ ] Mute and undo; report a post as spam.
- **FLOW-10** · P0 · Sign-out and sign-in end to end.
  - Frames: `FL-signout-signin`
  - Acceptance:
    - [ ] Log out, sign in, land on Home.
- **FLOW-11** · P0 · Website hand-off end to end.
  - Frames: `FL-website-handoff`
  - Acceptance:
    - [ ] Open Change your password, Cancel, then Continue and return.

## 7. Screen and route inventory

Kinds: screen (S-), sheet (SH-), dialog (DLG-), menu (MN-), toast (TST-), flow (FL-), component (C-). Routes are the x.com routes the screen mirrors; "(sheet)" and similar mean an overlay with no route of its own.

| Frame | Kind | x.com route | Purpose | Design file | Requirements |
| --- | --- | --- | --- | --- | --- |
| `C-tokens` | component | — | Colour tokens | design-00-system | SYS-1, THEME-2 |
| `C-type` | component | — | Type scale | design-00-system | SYS-1 |
| `C-spacing-motion` | component | — | Spacing, sizes and motion | design-00-system | SYS-1 |
| `C-icons` | component | — | Icon set (inline SVG, 24 dp outline) | design-00-system | SYS-2 |
| `C-appbars` | component | — | App bars | design-00-system | SYS-3 |
| `C-tabs` | component | — | Tabs | design-00-system | SYS-3 |
| `C-bottom-bar` | component | — | Bottom navigation | design-00-system | SYS-3, SHELL-1 |
| `C-fab` | component | — | Compose FAB | design-00-system | SYS-3 |
| `C-post-cell` | component | — | Post cell | design-00-system | SYS-4 |
| `C-action-row` | component | — | Action row: states | design-00-system | SYS-5, ACT-1 |
| `C-avatar` | component | — | Avatars | design-00-system | SYS-4 |
| `C-badges` | component | — | Verification badges | design-00-system | SYS-4 |
| `C-buttons` | component | — | Buttons | design-00-system | SYS-6 |
| `C-inputs` | component | — | Inputs | design-00-system | SYS-6 |
| `C-list-rows` | component | — | People and list rows | design-00-system | SYS-8 |
| `C-settings-rows` | component | — | Settings rows | design-00-system | SYS-8, SET-12 |
| `C-website-cue` | component | — | Website cue | design-00-system | SYS-10, HAND-1 |
| `C-sheet` | component | — | Bottom sheet | design-00-system | SYS-7 |
| `C-menu` | component | — | Anchored menu | design-00-system | SYS-7 |
| `C-dialog` | component | — | Dialog | design-00-system | SYS-7 |
| `C-toast` | component | — | Toasts | design-00-system | SYS-7 |
| `C-skeleton` | component | — | Skeletons | design-00-system | SYS-9, STATE-1 |
| `C-ptr` | component | — | Pull to refresh | design-00-system | SYS-8, HOME-3 |
| `C-new-posts-pill` | component | — | New posts pill | design-00-system | SYS-8, HOME-3 |
| `C-media-grid` | component | — | Media grid | design-00-system | SYS-4, MEDIA-4 |
| `C-video-poster` | component | — | Video and GIF | design-00-system | SYS-4, MEDIA-4 |
| `C-quote-card` | component | — | Quoted post | design-00-system | SYS-4 |
| `C-poll` | component | — | Poll | design-00-system | SYS-4 |
| `C-link-card` | component | — | Link card | design-00-system | SYS-4 |
| `C-dm-bubbles` | component | — | Chat bubbles | design-00-system | SYS-8, DM-5 |
| `C-empty-state` | component | — | Empty state | design-00-system | SYS-9, STATE-4 |
| `C-error-state` | component | — | Error state | design-00-system | SYS-9, STATE-3 |
| `C-notice` | component | — | Notices | design-00-system | SYS-9, STATE-3 |
| `S-drawer` | screen | `(no route; overlay over any tab root)` | Side drawer | design-01-home-and-post | SHELL-2 |
| `SH-account-switcher` | sheet | `(sheet)` | Accounts sheet | design-01-home-and-post | SHELL-3 |
| `SH-display-quick` | sheet | `(sheet)` | Display quick sheet | design-01-home-and-post | THEME-1 |
| `S-grok` | screen | `/i/grok (not loaded)` | Grok tab (reserved slot) | design-01-home-and-post | GROK-1 |
| `S-home-foryou` | screen | `/home` | Home · For you | design-01-home-and-post | SHELL-1, HOME-1 |
| `S-home-following` | screen | `/home (Following tab)` | Home · Following | design-01-home-and-post | HOME-1 |
| `S-home-pinned-list` | screen | `/home (pinned List tab) → /i/lists/:id` | Home · pinned List tab | design-01-home-and-post | HOME-2 |
| `S-home-manage-tabs` | screen | `/i/lists (Pinned) — web equivalent` | Pinned timelines | design-01-home-and-post | HOME-2 |
| `S-home-skeleton` | screen | `/home` | Home · loading skeleton | design-01-home-and-post | HOME-4, STATE-1 |
| `S-home-refreshing` | screen | `/home` | Home · pull to refresh | design-01-home-and-post | HOME-3 |
| `S-home-new-posts` | screen | `/home` | Home · new posts pill | design-01-home-and-post | HOME-3 |
| `S-home-refresh-failed` | screen | `/home` | Home · refresh failed / offline | design-01-home-and-post | HOME-4 |
| `S-home-error` | screen | `/home` | Home · error, nothing cached | design-01-home-and-post | HOME-4 |
| `S-home-following-empty` | screen | `/home (Following)` | Home · Following empty | design-01-home-and-post | HOME-4 |
| `S-home-load-more` | screen | `/home` | Home · loading more / load-more failed | design-01-home-and-post | HOME-4 |
| `S-home-scrolled` | screen | `/home` | Home · scrolled (chrome hidden) | design-01-home-and-post | SHELL-1 |
| `SH-following-sort` | sheet | `(sheet)` | Following · sort sheet | design-01-home-and-post | HOME-5 |
| `MN-fab-speed-dial` | menu | `(overlay)` | FAB speed dial | design-01-home-and-post | SHELL-4 |
| `S-home-not-interested` | screen | `/home` | Post collapsed after "Not interested" | design-01-home-and-post | HOME-6, ACT-5 |
| `S-post-detail` | screen | `/:handle/status/:id` | Post detail | design-01-home-and-post | POST-1 |
| `S-post-thread` | screen | `/:handle/status/:id` | Self-thread and parent chain | design-01-home-and-post | POST-1 |
| `S-post-skeleton` | screen | `/:handle/status/:id` | Post detail · skeleton | design-01-home-and-post | POST-2, STATE-1 |
| `S-post-unavailable` | screen | `/:handle/status/:id` | Post unavailable | design-01-home-and-post | POST-2 |
| `S-post-error` | screen | `/:handle/status/:id` | Post detail · error | design-01-home-and-post | POST-2 |
| `SH-reply-sort` | sheet | `(sheet)` | Reply sort sheet | design-01-home-and-post | POST-3 |
| `S-post-quotes` | screen | `/:handle/status/:id/quotes` | Quotes | design-01-home-and-post | POST-4 |
| `S-post-reposts` | screen | `/:handle/status/:id/retweets` | Reposted by | design-01-home-and-post | POST-4 |
| `S-post-likes` | screen | `/:handle/status/:id/likes` | Liked by (own posts only) | design-01-home-and-post | POST-4 |
| `S-post-analytics` | screen | `/:handle/status/:id/analytics` | Post analytics | design-01-home-and-post | POST-5 |
| `S-post-hidden-replies` | screen | `/:handle/status/:id/hidden` | Hidden replies | design-01-home-and-post | POST-3 |
| `S-post-edit-history` | screen | `/:handle/status/:id/history` | Edit history | design-01-home-and-post | POST-6 |
| `SH-post-overflow` | sheet | `(sheet)` | Post overflow · someone else's post | design-01-home-and-post | POST-7 |
| `SH-post-overflow-own` | sheet | `(sheet)` | Post overflow · own post | design-01-home-and-post | POST-7 |
| `SH-repost` | sheet | `(sheet)` | Repost sheet | design-01-home-and-post | ACT-2 |
| `SH-repost-undo` | sheet | `(sheet)` | Undo repost sheet | design-01-home-and-post | ACT-2 |
| `SH-share` | sheet | `(sheet)` | Share sheet | design-01-home-and-post | POST-9 |
| `SH-share-dm` | sheet | `(sheet)` | Send post via Chat | design-01-home-and-post | POST-9 |
| `DLG-delete-post` | dialog | `(dialog)` | Delete post? | design-01-home-and-post | POST-8 |
| `DLG-pin-post` | dialog | `(dialog)` | Pin post to your profile? | design-01-home-and-post | POST-8 |
| `DLG-unfollow` | dialog | `(dialog)` | Unfollow? | design-01-home-and-post | FOLLOW-2 |
| `TST-link-copied` | toast | `(toast)` | Toast · Copied to clipboard | design-01-home-and-post | POST-9 |
| `TST-bookmark-added` | toast | `(toast)` | Toast · Added to Bookmarks | design-01-home-and-post | ACT-3 |
| `TST-post-deleted` | toast | `(toast)` | Toast · Post deleted | design-01-home-and-post | POST-8 |
| `TST-pinned` | toast | `(toast)` | Toast · Pinned | design-01-home-and-post | POST-8 |
| `S-media-viewer` | screen | `/:handle/status/:id/photo/:n` | Image viewer | design-01-home-and-post | MEDIA-1 |
| `SH-media-options` | sheet | `(sheet)` | Image options | design-01-home-and-post | MEDIA-1 |
| `S-video-player` | screen | `/:handle/status/:id/video/1` | Video player | design-01-home-and-post | MEDIA-2 |
| `SH-video-options` | sheet | `(sheet)` | Video options | design-01-home-and-post | MEDIA-2 |
| `S-video-next` | screen | `/:handle/status/:id/video/1 (next)` | Vertical video feed | design-01-home-and-post | MEDIA-3 |
| `TST-saved` | toast | `(toast)` | Toast · Saved to Downloads | design-01-home-and-post | MEDIA-1 |
| `S-compose-empty` | screen | `/compose/post` | New post · empty | design-02-compose | COMPOSE-1 |
| `S-compose-text` | screen | `/compose/post` | New post · typing | design-02-compose | COMPOSE-1 |
| `S-compose-overlimit` | screen | `/compose/post` | New post · over the limit | design-02-compose | COMPOSE-1 |
| `S-compose-media` | screen | `/compose/post` | New post · media attached | design-02-compose | COMPOSE-2 |
| `S-compose-alt` | screen | `/compose/post (media edit)` | Edit image · Alt text | design-02-compose | COMPOSE-2 |
| `S-compose-gif` | screen | `/compose/post (GIF search)` | Choose a GIF | design-02-compose | COMPOSE-3 |
| `S-compose-poll` | screen | `/compose/post (poll)` | New post · poll | design-02-compose | COMPOSE-4 |
| `SH-poll-length` | sheet | `(sheet)` | Poll length | design-02-compose | COMPOSE-4 |
| `SH-emoji` | sheet | `(sheet)` | Emoji picker | design-02-compose | COMPOSE-5 |
| `S-compose-location` | screen | `/compose/post (place search)` | Tag location | design-02-compose | COMPOSE-6 |
| `S-compose-schedule` | screen | `/compose/post/schedule` | Schedule post | design-02-compose | COMPOSE-7 |
| `S-scheduled` | screen | `/compose/post/unsent/scheduled` | Unsent posts · Scheduled | design-02-compose | COMPOSE-7 |
| `S-drafts` | screen | `/compose/post/unsent/drafts` | Unsent posts · Drafts | design-02-compose | COMPOSE-8 |
| `S-compose-thread` | screen | `/compose/post (thread)` | Thread composer | design-02-compose | COMPOSE-9 |
| `SH-reply-settings` | sheet | `(sheet)` | Who can reply? | design-02-compose | COMPOSE-10 |
| `SH-audience` | sheet | `(sheet)` | Choose audience | design-02-compose | COMPOSE-10, COMM-4 |
| `S-compose-reply` | screen | `/compose/post?in_reply_to=:id` | Reply composer | design-02-compose | COMPOSE-11 |
| `S-compose-quote` | screen | `/compose/post (quote)` | Quote composer | design-02-compose | COMPOSE-11 |
| `S-compose-mention` | screen | `/compose/post` | Mention typeahead | design-02-compose | COMPOSE-12 |
| `DLG-discard-draft` | dialog | `(dialog)` | Save post? | design-02-compose | COMPOSE-8 |
| `S-home-post-pending` | screen | `/home` | Home · your post is sending | design-02-compose | COMPOSE-13 |
| `S-home-post-failed` | screen | `/home` | Home · post failed / unknown | design-02-compose | COMPOSE-13 |
| `TST-post-sent` | toast | `(toast)` | Toast · Your post was sent | design-02-compose | COMPOSE-13, STATE-5 |
| `TST-draft-saved` | toast | `(toast)` | Toast · Draft saved | design-02-compose | COMPOSE-8 |
| `S-explore` | screen | `/explore` | Explore · For you | design-03-search-explore | EXPL-1 |
| `S-explore-trending` | screen | `/explore/tabs/trending` | Explore · Trending | design-03-search-explore | EXPL-1 |
| `S-explore-news` | screen | `/explore/tabs/news` | Explore · News | design-03-search-explore | EXPL-1 |
| `S-explore-sports` | screen | `/explore/tabs/sports` | Explore · Sports | design-03-search-explore | EXPL-1 |
| `S-explore-entertainment` | screen | `/explore/tabs/entertainment` | Explore · Entertainment | design-03-search-explore | EXPL-1 |
| `S-explore-skeleton` | screen | `/explore` | Explore · skeleton | design-03-search-explore | EXPL-2, STATE-1 |
| `S-explore-error` | screen | `/explore` | Explore · error | design-03-search-explore | EXPL-2 |
| `SH-trend-overflow` | sheet | `(sheet)` | Trend options | design-03-search-explore | EXPL-3 |
| `S-explore-settings` | screen | `/settings/explore` | Explore settings | design-03-search-explore | EXPL-4 |
| `S-explore-location` | screen | `/settings/explore/location` | Change location | design-03-search-explore | EXPL-4 |
| `S-search-recent` | screen | `/search (focused, empty)` | Search · recent | design-03-search-explore | SEARCH-1 |
| `S-search-typeahead` | screen | `/search (typing)` | Search · typeahead | design-03-search-explore | SEARCH-1 |
| `DLG-clear-recent` | dialog | `(dialog)` | Clear all recent searches? | design-03-search-explore | SEARCH-1 |
| `S-search-top` | screen | `/search?q=:q&src=typed_query` | Search · Top | design-03-search-explore | SEARCH-2 |
| `S-search-latest` | screen | `/search?q=:q&f=live` | Search · Latest | design-03-search-explore | SEARCH-2 |
| `S-search-people` | screen | `/search?q=:q&f=user` | Search · People | design-03-search-explore | SEARCH-2 |
| `S-search-media` | screen | `/search?q=:q&f=media` | Search · Media | design-03-search-explore | SEARCH-2 |
| `S-search-lists` | screen | `/search?q=:q&f=list` | Search · Lists | design-03-search-explore | SEARCH-2 |
| `S-search-empty` | screen | `/search?q=:q` | Search · no results | design-03-search-explore | SEARCH-3, STATE-4 |
| `MN-search-overflow` | menu | `(menu)` | Search options menu | design-03-search-explore | SEARCH-4 |
| `SH-search-filters` | sheet | `(sheet)` | Search filters | design-03-search-explore | SEARCH-4 |
| `S-search-advanced` | screen | `/search-advanced` | Advanced search | design-03-search-explore | SEARCH-4 |
| `S-notif-all` | screen | `/notifications` | Notifications · All | design-04-notifications-messages | NOTIF-1 |
| `S-notif-verified` | screen | `/notifications/verified` | Notifications · Verified | design-04-notifications-messages | NOTIF-1 |
| `S-notif-mentions` | screen | `/notifications/mentions` | Notifications · Mentions | design-04-notifications-messages | NOTIF-1 |
| `S-notif-skeleton` | screen | `/notifications` | Notifications · skeleton | design-04-notifications-messages | NOTIF-2, STATE-1 |
| `S-notif-empty` | screen | `/notifications` | Notifications · empty | design-04-notifications-messages | NOTIF-2, STATE-4 |
| `S-notif-verified-empty` | screen | `/notifications/verified` | Notifications · Verified empty | design-04-notifications-messages | NOTIF-2 |
| `S-notif-error` | screen | `/notifications` | Notifications · error | design-04-notifications-messages | NOTIF-2 |
| `SH-notif-row` | sheet | `(sheet)` | Notification options | design-04-notifications-messages | NOTIF-3 |
| `S-notif-people` | screen | `/notifications (group detail)` | Grouped notification people | design-04-notifications-messages | NOTIF-3 |
| `S-dm-passcode` | screen | `/i/chat (passcode gate)` | Chat · passcode needed | design-04-notifications-messages | DM-8, HAND-2 |
| `S-dm-inbox` | screen | `/i/chat` | Chat inbox | design-04-notifications-messages | DM-1 |
| `S-dm-inbox-skeleton` | screen | `/i/chat` | Chat inbox · skeleton | design-04-notifications-messages | DM-2, STATE-1 |
| `S-dm-inbox-empty` | screen | `/i/chat` | Chat inbox · empty | design-04-notifications-messages | DM-2, STATE-4 |
| `S-dm-inbox-error` | screen | `/i/chat` | Chat inbox · error | design-04-notifications-messages | DM-2 |
| `MN-dm-filter` | menu | `(menu)` | Inbox filter menu | design-04-notifications-messages | DM-1 |
| `S-dm-requests` | screen | `/i/chat/requests` | Message requests | design-04-notifications-messages | DM-3 |
| `S-dm-request-view` | screen | `/i/chat/:id (request)` | Request conversation | design-04-notifications-messages | DM-3 |
| `S-dm-search` | screen | `/i/chat/search` | Search messages | design-04-notifications-messages | DM-1 |
| `S-dm-conversation` | screen | `/i/chat/:id` | Conversation | design-04-notifications-messages | DM-4 |
| `S-dm-sending` | screen | `/i/chat/:id` | Conversation · pending and failed | design-04-notifications-messages | DM-5 |
| `S-dm-group` | screen | `/i/chat/:id (group)` | Group conversation | design-04-notifications-messages | DM-4 |
| `SH-dm-message` | sheet | `(sheet)` | Message actions | design-04-notifications-messages | DM-4 |
| `MN-dm-attach` | menu | `(menu)` | Attach menu | design-04-notifications-messages | DM-4 |
| `S-dm-new` | screen | `/i/chat/compose` | New message | design-04-notifications-messages | DM-6 |
| `S-dm-new-group` | screen | `/i/chat/compose (group)` | New group | design-04-notifications-messages | DM-6 |
| `S-dm-info` | screen | `/i/chat/:id/info` | Conversation info | design-04-notifications-messages | DM-7 |
| `MN-dm-info-more` | menu | `(menu)` | Conversation more menu | design-04-notifications-messages | DM-7 |
| `DLG-dm-delete` | dialog | `(dialog)` | Delete conversation? | design-04-notifications-messages | DM-7 |
| `DLG-dm-leave-group` | dialog | `(dialog)` | Leave group? | design-04-notifications-messages | DM-7 |
| `TST-dm-failed` | toast | `(toast)` | Toast · Message not sent | design-04-notifications-messages | DM-5 |
| `S-profile-own` | screen | `/:handle (self)` | Own profile | design-05-profile | PROF-1 |
| `S-profile-other` | screen | `/:handle` | Other profile · not following | design-05-profile | PROF-1, FOLLOW-2 |
| `S-profile-following` | screen | `/:handle` | Other profile · following | design-05-profile | PROF-1, FOLLOW-2 |
| `S-profile-collapsed` | screen | `/:handle` | Profile · scrolled | design-05-profile | PROF-1 |
| `S-profile-replies` | screen | `/:handle/with_replies` | Profile · Replies | design-05-profile | PROF-2 |
| `S-profile-highlights` | screen | `/:handle/highlights` | Profile · Highlights | design-05-profile | PROF-2 |
| `S-profile-articles` | screen | `/:handle/articles` | Profile · Articles | design-05-profile | PROF-2 |
| `S-profile-media` | screen | `/:handle/media` | Profile · Media | design-05-profile | PROF-2 |
| `S-profile-likes` | screen | `/:handle/likes` | Profile · Likes (own only) | design-05-profile | PROF-2 |
| `S-profile-skeleton` | screen | `/:handle` | Profile · skeleton | design-05-profile | PROF-3, STATE-1 |
| `S-profile-empty` | screen | `/:handle` | Profile · empty tab | design-05-profile | PROF-3, STATE-4 |
| `S-profile-not-found` | screen | `/:handle` | Profile · doesn't exist | design-05-profile | PROF-3 |
| `S-profile-suspended` | screen | `/:handle` | Profile · suspended | design-05-profile | PROF-3 |
| `S-profile-protected` | screen | `/:handle` | Profile · protected | design-05-profile | PROF-4 |
| `S-profile-pending` | screen | `/:handle` | Profile · follow request pending | design-05-profile | PROF-4 |
| `S-profile-blocked-you` | screen | `/:handle` | Profile · blocked you | design-05-profile | PROF-4 |
| `S-profile-you-blocked` | screen | `/:handle` | Profile · you blocked | design-05-profile | PROF-4 |
| `SH-profile-overflow` | sheet | `(sheet)` | Profile overflow (other) | design-05-profile | PROF-5 |
| `MN-profile-own` | menu | `(menu)` | Own profile overflow | design-05-profile | PROF-5 |
| `SH-notify-bell` | sheet | `(sheet)` | Post notifications | design-05-profile | ACT-5, PROF-5 |
| `DLG-block` | dialog | `(dialog)` | Block? | design-05-profile | SAFE-2 |
| `DLG-cancel-request` | dialog | `(dialog)` | Cancel follow request? | design-05-profile | PROF-4 |
| `S-followers` | screen | `/:handle/followers` | Followers | design-05-profile | FOLLOW-1 |
| `S-following` | screen | `/:handle/following` | Following | design-05-profile | FOLLOW-1 |
| `S-verified-followers` | screen | `/:handle/verified_followers` | Verified followers | design-05-profile | FOLLOW-1 |
| `S-followers-you-know` | screen | `/:handle/followers_you_follow` | Followers you know | design-05-profile | FOLLOW-1 |
| `S-follow-empty` | screen | `/:handle/followers` | Followers · empty | design-05-profile | FOLLOW-3, STATE-4 |
| `S-connect` | screen | `/i/connect_people` | Who to follow | design-05-profile | FOLLOW-3 |
| `S-edit-profile` | screen | `/settings/profile` | Edit profile | design-05-profile | EDIT-1 |
| `SH-edit-photo` | sheet | `(sheet)` | Change photo | design-05-profile | EDIT-1 |
| `S-edit-crop` | screen | `/settings/profile (crop)` | Crop photo | design-05-profile | EDIT-1 |
| `S-edit-birthdate` | screen | `/settings/profile (birth date)` | Birth date | design-05-profile | EDIT-2 |
| `DLG-edit-discard` | dialog | `(dialog)` | Discard changes? | design-05-profile | EDIT-3 |
| `S-edit-saving` | screen | `/settings/profile` | Edit profile · saving | design-05-profile | EDIT-3 |
| `S-edit-failed` | screen | `/settings/profile` | Edit profile · failed | design-05-profile | EDIT-3 |
| `TST-profile-saved` | toast | `(toast)` | Toast · Profile updated | design-05-profile | EDIT-3, STATE-5 |
| `S-bookmarks` | screen | `/i/bookmarks` | Bookmarks | design-06-library-lists-communities | BOOK-1 |
| `S-bookmarks-empty` | screen | `/i/bookmarks` | Bookmarks · empty | design-06-library-lists-communities | BOOK-1, STATE-4 |
| `MN-bookmarks` | menu | `(menu)` | Bookmarks menu | design-06-library-lists-communities | BOOK-1 |
| `DLG-clear-bookmarks` | dialog | `(dialog)` | Clear all Bookmarks? | design-06-library-lists-communities | BOOK-1 |
| `TST-bookmark-removed` | toast | `(toast)` | Toast · Removed from Bookmarks | design-06-library-lists-communities | ACT-3 |
| `S-lists` | screen | `/:handle/lists` | Lists | design-06-library-lists-communities | LIST-1 |
| `S-lists-empty` | screen | `/:handle/lists` | Lists · empty | design-06-library-lists-communities | LIST-1, STATE-4 |
| `S-list` | screen | `/i/lists/:id` | List timeline | design-06-library-lists-communities | LIST-1 |
| `S-list-members` | screen | `/i/lists/:id/members` | List members | design-06-library-lists-communities | LIST-3 |
| `S-list-followers` | screen | `/i/lists/:id/followers` | List followers | design-06-library-lists-communities | LIST-3 |
| `S-list-create` | screen | `/i/lists/create` | Create a new List | design-06-library-lists-communities | LIST-2 |
| `S-list-add` | screen | `/i/lists/:id/members/suggested` | Add to your List | design-06-library-lists-communities | LIST-2 |
| `S-list-edit` | screen | `/i/lists/:id/info` | Edit List | design-06-library-lists-communities | LIST-2 |
| `DLG-delete-list` | dialog | `(dialog)` | Delete List? | design-06-library-lists-communities | LIST-2 |
| `SH-list-overflow` | sheet | `(sheet)` | List options | design-06-library-lists-communities | LIST-3 |
| `SH-add-to-lists` | sheet | `(sheet)` | Add or remove from Lists | design-06-library-lists-communities | LIST-4 |
| `S-lists-membership` | screen | `/:handle/lists/memberships` | Lists you're on | design-06-library-lists-communities | LIST-4 |
| `TST-list-added` | toast | `(toast)` | Toast · Added to List | design-06-library-lists-communities | LIST-4 |
| `S-communities` | screen | `/:handle/communities` | Communities | design-06-library-lists-communities | COMM-1 |
| `S-communities-empty` | screen | `/:handle/communities` | Communities · empty | design-06-library-lists-communities | COMM-1, STATE-4 |
| `S-communities-explore` | screen | `/i/communities/explore` | Communities · Explore | design-06-library-lists-communities | COMM-1 |
| `S-community` | screen | `/i/communities/:id` | Community | design-06-library-lists-communities | COMM-2 |
| `S-community-about` | screen | `/i/communities/:id/about` | Community · About | design-06-library-lists-communities | COMM-2 |
| `S-community-members` | screen | `/i/communities/:id/members` | Community members | design-06-library-lists-communities | COMM-2 |
| `S-community-empty` | screen | `/i/communities/:id` | Community · no posts | design-06-library-lists-communities | COMM-2 |
| `DLG-community-rules` | dialog | `(dialog)` | Join · rules | design-06-library-lists-communities | COMM-3 |
| `DLG-leave-community` | dialog | `(dialog)` | Leave Community? | design-06-library-lists-communities | COMM-3 |
| `S-topics` | screen | `/:handle/topics` | Topics you follow | design-06-library-lists-communities | TOPIC-1 |
| `SH-space` | sheet | `/i/spaces/:id` | Space card and sheet | design-06-library-lists-communities | SPACE-1 |
| `S-spaces` | screen | `/i/spaces/start (discover)` | Spaces | design-06-library-lists-communities | SPACE-1 |
| `S-premium` | screen | `/i/premium_sign_up` | Premium (hand-off) | design-06-library-lists-communities | PREM-1, HAND-2 |
| `S-creator-studio` | screen | `/i/monetization` | Creator Studio and monetization (hand-off) | design-06-library-lists-communities | PREM-2, HAND-2 |
| `S-set-root` | screen | `/settings` | Settings and privacy | design-07-settings | SET-1 |
| `S-set-search` | screen | `/settings (search)` | Search settings | design-07-settings | SET-1 |
| `S-set-account` | screen | `/settings/account` | Your account | design-07-settings | SET-2, HAND-2 |
| `S-set-username` | screen | `/settings/screen_name` | Change username | design-07-settings | SET-2 |
| `DLG-handoff` | dialog | `(dialog)` | Continue on the website? | design-07-settings | HAND-1 |
| `S-set-security` | screen | `/settings/security_and_account_access` | Security and account access | design-07-settings | SET-3, HAND-2 |
| `S-set-sessions` | screen | `/settings/sessions` | Apps and sessions | design-07-settings | SET-3 |
| `S-set-connected` | screen | `/settings/connected_accounts` | Connected accounts | design-07-settings | SET-3 |
| `S-set-privacy` | screen | `/settings/privacy_and_safety` | Privacy and safety | design-07-settings | SET-4 |
| `S-set-audience` | screen | `/settings/audience_and_tagging` | Audience and tagging | design-07-settings | SET-4 |
| `S-set-your-posts` | screen | `/settings/your_tweets` | Your posts | design-07-settings | SET-4 |
| `S-set-content` | screen | `/settings/content_you_see` | Content you see | design-07-settings | SET-4 |
| `S-set-mute-block` | screen | `/settings/mute_and_block` | Mute and block | design-07-settings | SET-5 |
| `S-set-blocked` | screen | `/settings/blocked/all` | Blocked accounts | design-07-settings | SAFE-2 |
| `S-set-muted` | screen | `/settings/muted/all` | Muted accounts | design-07-settings | SAFE-1 |
| `S-set-muted-words` | screen | `/settings/muted_keywords` | Muted words | design-07-settings | SAFE-4 |
| `S-set-muted-word-add` | screen | `/settings/add_muted_keyword` | Add muted word | design-07-settings | SAFE-4 |
| `S-set-muted-notifs` | screen | `/settings/notifications/advanced_filters` | Muted notifications | design-07-settings | SET-5 |
| `S-set-dm-privacy` | screen | `/settings/direct_messages` | Direct Messages privacy | design-07-settings | SET-6 |
| `S-set-discoverability` | screen | `/settings/contacts` | Discoverability and contacts | design-07-settings | SET-7 |
| `S-set-ads` | screen | `/settings/ads_preferences` | Ads preferences | design-07-settings | SET-7 |
| `S-set-data-sharing` | screen | `/settings/off_twitter_activity` | Data sharing and personalization | design-07-settings | SET-7 |
| `S-set-about-account` | screen | `/settings/about_your_account` | About your account | design-07-settings | SET-7 |
| `S-set-notifications` | screen | `/settings/notifications` | Notifications | design-07-settings | SET-8 |
| `S-set-notif-filters` | screen | `/settings/notifications/filters` | Notification filters | design-07-settings | SET-8 |
| `S-set-notif-push` | screen | `/settings/notifications/push_notifications` | Push notifications | design-07-settings | NOTIF-4, SET-8 |
| `S-set-notif-email` | screen | `/settings/notifications/email_notifications` | Email notifications | design-07-settings | SET-8 |
| `S-set-timeline` | screen | `(applet setting)` | Timeline | design-07-settings | SET-9 |
| `S-set-chat` | screen | `/settings/direct_messages (Chat)` | Chat settings | design-07-settings | SET-6 |
| `S-set-spaces` | screen | `/settings/spaces` | Spaces settings | design-07-settings | SPACE-2 |
| `S-set-accessibility` | screen | `/settings/accessibility` | Accessibility | design-07-settings | THEME-3, SET-10 |
| `S-set-appearance` | screen | `/settings/display` | Appearance | design-07-settings | THEME-1, THEME-2 |
| `SH-theme` | sheet | `(sheet)` | Theme sheet | design-07-settings | THEME-1 |
| `S-set-languages` | screen | `/settings/languages` | Languages | design-07-settings | SET-9 |
| `S-set-data-usage` | screen | `/settings/data` | Data usage | design-07-settings | SET-9 |
| `S-set-resources` | screen | `/settings/about` | Additional resources | design-07-settings | SET-11 |
| `DLG-logout` | dialog | `(dialog)` | Log out? | design-07-settings | SET-11, AUTH-3 |
| `S-signed-out` | screen | `/ (signed out)` | Signed out | design-08-states-and-flows | AUTH-1, AUTH-3 |
| `S-signin-handoff` | screen | `x.com/i/flow/login` | Sign-in on the website (hand-off surface) | design-08-states-and-flows | AUTH-1, HAND-2 |
| `S-signing-in` | screen | `(transition)` | Signing in | design-08-states-and-flows | AUTH-1 |
| `S-session-expired` | screen | `(any)` | Session expired | design-08-states-and-flows | AUTH-2 |
| `S-account-switching` | screen | `(transition)` | Switching account | design-08-states-and-flows | SHELL-3 |
| `S-offline` | screen | `(any list)` | Offline with cached content | design-08-states-and-flows | STATE-2 |
| `S-offline-empty` | screen | `(any list)` | Offline, nothing cached | design-08-states-and-flows | STATE-2 |
| `S-error-generic` | screen | `(any)` | Generic error | design-08-states-and-flows | STATE-3 |
| `S-rate-limited` | screen | `(any)` | Rate limited | design-08-states-and-flows | STATE-3 |
| `S-refresh-failed` | screen | `(any list)` | Refresh failed, last copy shown | design-08-states-and-flows | STATE-3 |
| `S-like-pending` | screen | `(any post)` | Like pending | design-08-states-and-flows | ACT-1 |
| `S-like-failed` | screen | `(any post)` | Like failed | design-08-states-and-flows | ACT-1 |
| `S-bookmark-pending` | screen | `/home` | Bookmark pending in the feed | design-08-states-and-flows | ACT-3 |
| `S-repost-unknown` | screen | `(any post)` | Repost outcome unknown | design-08-states-and-flows | ACT-2 |
| `TST-write-failed` | toast | `(toast)` | Write failed toast | design-08-states-and-flows | ACT-4 |
| `TST-unknown-outcome` | toast | `(toast)` | Unknown outcome toast | design-08-states-and-flows | ACT-4 |
| `TST-like-failed` | toast | `(toast)` | Like failed toast | design-08-states-and-flows | ACT-1 |
| `TST-reply-sent` | toast | `(toast)` | Reply sent | design-08-states-and-flows | STATE-5 |
| `TST-offline` | toast | `(toast)` | You're offline | design-08-states-and-flows | STATE-2 |
| `TST-back-online` | toast | `(toast)` | Back online | design-08-states-and-flows | STATE-2 |
| `TST-muted-undo` | toast | `(toast)` | Muted, with Undo | design-08-states-and-flows | SAFE-1 |
| `TST-blocked` | toast | `(toast)` | Blocked, with Undo | design-08-states-and-flows | SAFE-2 |
| `S-report-reason` | screen | `(report flow)` | Report: what's happening | design-08-states-and-flows | SAFE-3 |
| `S-report-detail` | screen | `(report flow)` | Report: details | design-08-states-and-flows | SAFE-3 |
| `S-report-done` | screen | `(report flow)` | Report: received | design-08-states-and-flows | SAFE-3 |
| `FL-read-reply` | flow | `(flow)` | Read → open post → reply | design-08-states-and-flows | FLOW-1 |
| `FL-compose-media` | flow | `(flow)` | Compose with media | design-08-states-and-flows | FLOW-2 |
| `FL-repost-quote` | flow | `(flow)` | Repost or quote | design-08-states-and-flows | FLOW-3 |
| `FL-like-bookmark` | flow | `(flow)` | Like / bookmark with pending and failure | design-08-states-and-flows | FLOW-4 |
| `FL-follow` | flow | `(flow)` | Follow / unfollow | design-08-states-and-flows | FLOW-5 |
| `FL-search` | flow | `(flow)` | Search | design-08-states-and-flows | FLOW-6 |
| `FL-dm-send` | flow | `(flow)` | DM send | design-08-states-and-flows | FLOW-7 |
| `FL-edit-profile` | flow | `(flow)` | Edit profile | design-08-states-and-flows | FLOW-8 |
| `FL-mute-block-report` | flow | `(flow)` | Mute, block, report | design-08-states-and-flows | FLOW-9 |
| `FL-signout-signin` | flow | `(flow)` | Sign-out and sign-in | design-08-states-and-flows | FLOW-10 |
| `FL-website-handoff` | flow | `(flow)` | Website hand-off | design-08-states-and-flows | FLOW-11 |

## 8. Pages that open the website, and why

Everything else is native. Each item below carries the external-arrow cue ("opens website"), passes through DLG-handoff, and on return the applet reloads what the step may have changed without assuming it succeeded (FL-website-handoff).

| Page | Frames | Why it opens the website |
| --- | --- | --- |
| Sign in, create account, add an existing account | S-signin-handoff, S-signed-out, SH-account-switcher | Account-security step: passwords, 2FA codes, captchas and login challenges must stay in X's own pages. The app returns to native Home once the session is signed in. |
| Account information | S-set-account | X asks for the password before showing email and phone; this is an account-security step. |
| Change your password | S-set-account | Account-security step. |
| Download an archive of your data | S-set-account | Password-gated, and the archive is prepared and delivered by X over email; nothing to rebuild. |
| Deactivate your account | S-set-account | Destructive and password-gated account-security step. |
| Security: two-factor authentication, ID verification, password reset protection; Delegate; Parental controls; connecting a new login provider | S-set-security, S-set-connected | Account-security steps, several needing codes, passkeys or third-party sign-in. |
| X Chat passcode (entry and change) | S-dm-passcode, S-set-chat | The passcode unlocks end-to-end encrypted keys inside X's page; we must not handle it. The rest of Chat is native. |
| Premium, subscriptions, verification upsells, Advanced analytics | S-premium, S-post-analytics, S-drawer | Payment and subscription flows. Per the brief, upsells may open the website. |
| Creator Studio and monetization; "Switch to professional" | S-creator-studio | Payout, tax and professional-account onboarding flows: account and payment steps with low use on a free account. |
| Highlight a post (Premium) | SH-post-overflow-own | Premium-only on X; same as Premium. |
| Help Center, Terms, Privacy policy, Privacy center, Cookie use, Contact us, "Learn more" links | S-set-resources, S-set-privacy | Static legal and help pages of X; they open in the Android browser after the hand-off dialog. |
| Report flow fallback (only if X's report flow can't be driven natively) | S-report-reason, FL-mute-block-report | Native report is the plan (SAFE-3). If the platform cannot drive X's multi-step report form reliably, the last step hands off rather than failing. |
| Your X data | S-set-data-sharing | Password-gated data page. |

## 9. Cross-cutting requirements

### Performance budgets (from the Hacklet guides)
- UI JavaScript under 350 KiB gzip in one bundle; page script under 100 KiB.
- `screen.shown` within 100 ms of a navigation; cached content is shown first.
- Cold start: cached Home visible within about 3 s; live data follows.
- Skeletons appear only after 250 ms and stay at least 500 ms; busy controls stay busy at least 800 ms and read "Still …" after 4 s.
- Lists are virtualized (`VirtualList`); feeds keep at most the guide's records per feed and prune rows X no longer lists.
- No prefetching: load only what the person opens; refresh only on pull, resume or tab reselect (tension T5).
- Start with one primary context plus one lazy context for writes; images, media and fonts are blocked in the hidden page.
- Writes respect the input budget (burst 20, then 1 per second); rapid toggles are coalesced to the final state.

### Accessibility
- Touch targets at least 48 dp; every icon button has an accessible name.
- Text scales to 200% without clipping or overlap; the font-size setting scales on top of it.
- Reduce motion (ours and Android's) turns every animation into a cut.
- Colour is never the only signal: pending, failed and website cues also use shape and text.
- TalkBack reads post cells as one item with actions; website controls announce "opens website".
- Contrast meets WCAG AA in all three themes; "Increase color contrast" raises secondary text.

### Offline
- Every list shows the last copy when offline, with "You're offline. Showing the last copy."
- Screens never opened before show the offline state with Retry.
- Writes are disabled offline with a reason; a write that was in flight when the connection dropped becomes unknown, not success.

### Error handling
- Every list has skeleton, empty, error (Retry) and refresh-failed ("Couldn't refresh. Showing the last copy.") states; no raw error codes.
- Rate limits show a wait message; sign-out by X shows S-session-expired.
- Every write ends in observed, failed, unknown or cancelled (ACT-4).

### Internationalisation stance
- The applet UI is English-only in this step. Dates, numbers and counts use the device locale.
- Post content in any language and right-to-left text render correctly.
- The platform locates X's controls with English labels as a fallback (tension T10); accounts whose X language is not English are a known risk.

### Privacy
- No data leaves the device except to x.com through the hidden session, as the X website itself would send it.
- No analytics, tracking or third-party requests from the applet.
- Caches are per account and are wiped on log out and account switch.
- Downloads go only where the user asked (Downloads folder).
- Design files use invented people and posts only.

## 10. Known platform risks

These are named as risks; solutions are for the planning step.

| Id | Risk |
| --- | --- |
| R1 | **X changes its web app.** Operation names, response shapes and control structure change without notice; feeds can go empty silently and writes can fail to find their control. |
| R2 | **Follow has no proven write.** The old applet never proved a follow write's target; FOLLOW-2 depends on it. |
| R3 | **X Chat passcode gate (T3).** Chat needs X's passcode before messages load; message sending and reading natively depend on unverified response shapes. |
| R4 | **English-only control labels (T10).** Writes may fail for accounts whose X language is not English. |
| R5 | **Mutation names are assumed.** Some writes can only end as unknown until their responses are observed. |
| R6 | **Rich editors may need trusted input.** The composer, reply and DM fields may ignore synthetic typing. |
| R7 | **Opening /notifications marks notifications read.** Visiting the tab changes account state, as on X. |
| R8 | **No clipboard API (G6).** Copy link and copy text rely on the WebView clipboard, unverified on devices. |
| R9 | **System bars don't follow the theme (G11).** Dim and Lights out show mismatched Android bars. |
| R10 | **No in-app browser (G12) and no x.com deep links (G10).** External links leave the app; X links from other apps arrive only via Share to Hacklet. |
| R11 | **Downloads only (G3, T6).** Saved media go to Downloads, not Photos, with no in-app progress; one file per tap (G7). |
| R12 | **Share is text only, at most 4000 characters (G4).** No sharing of images or files. |
| R13 | **No background work (G5).** No push notifications; the applet is retired after 10 minutes suspended. |
| R14 | **Video views not counted.** The applet's player does not register views on X. |
| R15 | **No haptics (G9).** Like and pull-to-refresh have no vibration feedback. |
| R16 | **Memory and context cost (G8).** Each hidden context costs about 300 MB; writes in a second context are slow to start. |
| R17 | **Rate limits.** X's own limits and the platform input budget can stall bursts of actions. |
| R18 | **No prefetch (T5).** Opening a thread or profile always waits for the network on first open. |
| R19 | **Multiple accounts.** Each account needs its own hidden session; switching mid-write can send a write to the wrong account. |
| R20 | **Report flow complexity.** X's multi-step report form may not be drivable natively (SAFE-3 fallback). |

## 11. Open questions

1. **Error states.** Should error states offer "View on website" next to Retry? The design shows Retry only, to keep the never-the-website rule.
2. **Profile tabs.** The official Android app shows Posts, Replies, Highlights, Articles, Media and Likes on your own profile, and Posts, Replies, Highlights and Media on other profiles. The mobile web differs slightly. Is the official set right, and should Articles show on other people's profiles when they have articles?
3. **X Chat passcode.** Is a website hand-off for the passcode acceptable, or should Chat be read-only until a native path is proven?
4. **Emoji and location.** The composer emoji picker and location tagging are P2. Does X's mobile web still offer location on posts?
5. **Video views.** The applet's own video player counts no views on X. Is that acceptable for parity, or should inline video use X's player at a speed and memory cost?
6. **System bars in Dim.** Android status and navigation bars will not match Dim or Lights out until the platform closes G11. Ship anyway?
7. **Copy link.** No clipboard API is guaranteed. Is "Share" as the fallback for Copy link acceptable if the WebView clipboard fails on some devices?
8. **Following sort.** Should the Following tab offer Recent / Popular sort, as X does for some accounts?
9. **Topics.** Are Topics still reachable on x.com? If not, drop TOPIC-1.
10. **Likes privacy.** Likes are private on X; the design shows the Likes tab only on your own profile and post Likes lists only on your own posts. Confirm.
11. **Post analytics for free accounts.** How much of post analytics does X still show non-Premium accounts? The design shows the basic metrics and hands off Advanced analytics.
12. **Report flow.** Native report (SAFE-3) with a website fallback, or website-only reporting for v1?
13. **System theme.** When Theme is System and the phone is dark, should the default dark theme be Lights out (as designed) or Dim?
14. **Spaces.** Spaces render as cards with "Listening to Spaces isn't available in this app yet". Is a no-listen placeholder acceptable, or should Spaces hand off to the website as an exception?
15. **Grok placeholder.** The Grok tab stays with a native placeholder and per-post Grok buttons are hidden. Approve the wording, or remove the tab?
16. **Follow write.** Follow has no proven write path on the website today. Is FOLLOW-2 a P0 that blocks release until proven, or can v1 ship with Follow handing off?
17. **Push notifications.** Android push is not delivered in this build (NOTIF-4). Is in-session badge counting enough for v1?
18. **Account switching.** How many accounts should the switcher support, given each signed-in account needs its own hidden session?

## 12. Sources

- `.specs/investigation-official-app.md` — the official X Android app, screen by screen.
- `.specs/investigation-platform-and-site.md` — Hacklet platform contracts, gaps G1–G14 and tensions T1–T10.
- Hacklet builder guides: `hacklet/factory/applets/guides/` (sdk-reference, page-modules, interactions, ui-kit, services-and-data).

## 13. AI-native layer

> **Placeholder.** This step is official parity only. The next step adds an AI-native layer on top of it.

The structure is ready for it:
- Every screen, sheet and component has a stable id, so the AI step can add its own frames and an `AI` requirement prefix without renumbering.
- The Grok tab (S-grok) is a native placeholder and is the natural home for an assistant surface.
- Post overflow (SH-post-overflow), the share sheet (SH-share) and the composer toolbar have room for new actions.
- Settings has a root row slot for a future section.
- The open platform gaps that the AI layer depends on (G1 secrets, G2 outbound calls, G4 files, G5 background) are listed in the platform investigation.

To be written in the next step.
