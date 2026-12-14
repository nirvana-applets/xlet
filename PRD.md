# PRD: X applet rebuild — official parity and AI-native layer

Problem id: `x-applet-rebuild` · Spirit animal: 🦉 Owl · Status: draft for review

Design files: [`.specs/design-index.html`](.specs/design-index.html) (470 frames: 43 component, 271 screen, 65 sheet, 15 menu, 29 dialog, 29 toast, 18 flow). Every frame caption lists the requirement ids below, and every requirement lists its frames.

## 1. Summary and goals

The X applet is rebuilt from scratch as a custom, phone-sized React UI that runs inside the Hacklet Android app over a hidden, signed-in x.com session. It gives a person every page of X they use, drawn as native screens that look and feel like the official X Android app, in Light, Dim, Lights out and System themes. On top of that parity sits an AI-native layer that works for the reader, with the reader's own keys: a quiet feed, media and bookmarks the reader keeps, questions asked aside, and a private AI-writing check.

Goals:
- **Parity:** every x.com page a normal, signed-in, non-Premium account uses has a native screen: Home, post and thread, composer, search and Explore, notifications, Messages, profile, follow lists, edit profile, Bookmarks, Lists, Communities, the drawer and account switcher, and the full Settings and privacy tree.
- **Native feel:** the official Android app's layout, gestures and motion, within the Hacklet shell.
- **Own UI for every primary action:** posting, replying, liking, reposting, editing the profile and the rest happen in our UI.
- **Never the website** except for sign-in and a short, explicit list of account-security and payment steps.
- **Honest states:** loading, empty, error, offline, pending and failed are designed for every list and every write.
- **AI-native, on the reader's side ([section 7](#7-ai-native-layer)):** Quiet (Videos off), Keep (download, folders, export), Ask (ask about a post, the aside pill, Chat with your own provider) and Verify (Pangram check). Pull, not push; understanding, not volume; ownable output.
- **Dependencies, not cuts:** a feature that needs a missing platform capability is designed in full and tagged; [section 11](#11-platform-dependencies) lists every one.

Requirements: 235 (P0 166, P1 57, P2 11, P3 1). Parity: 134 (P0 99, P1 33, P2 2, P3 0). AI-native layer: 101 (P0 67, P1 24, P2 9, P3 1).

### Feature map

Every feature in this PRD, by area. Parity requirements are in section 6; AI-native ones in section 7.4.

| Area | Layer | Requirements | Ids |
| --- | --- | --- | --- |
| Design system and components | Parity | 10 | SYS-1, SYS-2, SYS-3, SYS-4, SYS-5, SYS-6, SYS-7, SYS-8, SYS-9, SYS-10 |
| Themes | Parity | 3 | THEME-1, THEME-2, THEME-3 |
| App shell, drawer and accounts | Parity | 4 | SHELL-1, SHELL-2, SHELL-3, SHELL-4 |
| Home timelines | Parity | 6 | HOME-1, HOME-2, HOME-3, HOME-4, HOME-5, HOME-6 |
| Post detail, threads and post menus | Parity | 9 | POST-1, POST-2, POST-3, POST-4, POST-5, POST-6, POST-7, POST-8, POST-9 |
| Media viewer and video | Parity | 4 | MEDIA-1, MEDIA-2, MEDIA-3, MEDIA-4 |
| Engagement writes | Parity | 5 | ACT-1, ACT-2, ACT-3, ACT-4, ACT-5 |
| Composer | Parity | 11 | COMPOSE-1, COMPOSE-2, COMPOSE-3, COMPOSE-4, COMPOSE-7, COMPOSE-8, COMPOSE-9, COMPOSE-10, COMPOSE-11, COMPOSE-12, COMPOSE-13 |
| Search | Parity | 4 | SEARCH-1, SEARCH-2, SEARCH-3, SEARCH-4 |
| Explore and trends | Parity | 4 | EXPL-1, EXPL-2, EXPL-3, EXPL-4 |
| Notifications | Parity | 4 | NOTIF-1, NOTIF-2, NOTIF-3, NOTIF-4 |
| Messages (Direct Messages) | Parity | 8 | DM-1, DM-2, DM-3, DM-4, DM-5, DM-6, DM-7, DM-8 |
| Profile | Parity | 5 | PROF-1, PROF-2, PROF-3, PROF-4, PROF-5 |
| Follow and follower lists | Parity | 3 | FOLLOW-1, FOLLOW-2, FOLLOW-3 |
| Edit profile | Parity | 3 | EDIT-1, EDIT-2, EDIT-3 |
| Bookmarks | Parity | 1 | BOOK-1 |
| Lists | Parity | 4 | LIST-1, LIST-2, LIST-3, LIST-4 |
| Communities | Parity | 4 | COMM-1, COMM-2, COMM-3, COMM-4 |
| Spaces and Live | Parity | 2 | SPACE-1, SPACE-2 |
| Chat tab (replaces Grok) | Parity | 1 | GROK-1 |
| Premium and creator features | Parity | 2 | PREM-1, PREM-2 |
| Mute, block and report | Parity | 4 | SAFE-1, SAFE-2, SAFE-3, SAFE-4 |
| Settings and privacy | Parity | 12 | SET-1, SET-2, SET-3, SET-4, SET-5, SET-6, SET-7, SET-8, SET-9, SET-10, SET-11, SET-12 |
| Sign-in, sign-out and session | Parity | 3 | AUTH-1, AUTH-2, AUTH-3 |
| Loading, empty, error and offline states | Parity | 5 | STATE-1, STATE-2, STATE-3, STATE-4, STATE-5 |
| Website hand-off | Parity | 2 | HAND-1, HAND-2 |
| Primary journeys | Parity | 11 | FLOW-1, FLOW-2, FLOW-3, FLOW-4, FLOW-5, FLOW-6, FLOW-7, FLOW-8, FLOW-9, FLOW-10, FLOW-11 |
| Quiet: Videos off (Q) | AI-native | 9 | Q1, Q2, Q3, Q4, Q5, Q6, Q7, Q8, Q9 |
| Keep: Download photos and videos (D) | AI-native | 10 | D1, D2, D3, D4, D5, D6, D7, D8, D9, D10 |
| Keep: Bookmark folders (L) | AI-native | 11 | L1, L2, L3, L4, L5, L6, L7, L8, L9, L10, L11 |
| Keep: Export (E) | AI-native | 11 | E1, E2, E3, E4, E5, E6, E7, E8, E9, E10, E11 |
| Ask: Providers and keys (A) | AI-native | 10 | A1, A2, A3, A4, A5, A6, A7, A8, A9, A10 |
| Ask: Chat (C) | AI-native | 8 | C1, C2, C3, C4, C5, C6, C7, C8 |
| Ask: Ask about a post (K) | AI-native | 13 | K1, K2, K3, K4, K5, K6, K7, K8, K9, K10, K11, K12, K13 |
| Ask: The aside pill | AI-native | 1 | PILL-1 |
| Verify: AI-writing check (V) | AI-native | 11 | V1, V2, V3, V4, V5, V6, V7, V8, V9, V10, V11 |
| The private row, disclosure and trust | AI-native | 3 | PRIV-1, PRIV-2, PRIV-3 |
| First run, setup and no-key states | AI-native | 2 | SETUP-1, SETUP-2 |
| AI-layer settings | AI-native | 2 | AISET-1, AISET-2 |
| Stats | AI-native | 1 | STATS-1 |
| Beyond the brief | AI-native | 9 | SUG-1, SEM-1, ASKF-1, DIG-1, BRIEF-1, VTT-1, ACARD-1, PMUTE-1, DRAFT-1 |

## 2. Non-goals

- AI that acts on the account, AI content in the timeline, agents and hosted models (see [What we will not build](#78-what-we-will-not-build)).
- X's own Grok buttons; Grok is reachable in Chat with the reader's xAI key (decision 15).
- Premium-only features (edit post, longer posts, Highlights, Articles writing, undo post, custom app icons, Premium colours) beyond showing them read-only or handing off.
- Hosting or listening to Spaces and live broadcasts; audio and video calls in Messages.
- Ads management (X for Professionals), Creator Studio and monetization, beyond the hand-off.
- Android push notifications (decision 17), home-screen widgets and x.com deep links (G10).
- Topics (decision 9), a custom emoji picker and location tagging (decision 4).
- Signed-out browsing of X content.
- Localised UI: English-only labels in this rebuild.
- Any request X's own website would not have made; no prefetching.
- Platforms other than the Hacklet Android applet.

## 3. Principles

1. **Native look.** Every screen looks and behaves like the official X Android app: the same layout, sizes, icons in the same places, bottom navigation, drawer, sheets and gestures. The Hacklet shell menu corner is the only foreign element and every top bar leaves it free.
2. **Never the website.** The user never sees x.com, except for sign-in and the short, explicit list of account-security and payment steps in [Pages that open the website](#pages-that-open-the-website). Those controls show the external-arrow cue and pass through one confirmation dialog (DLG-handoff).
3. **Writes through our UI.** Posting, replying, quoting, liking, reposting, bookmarking, following, muting, blocking, reporting, editing the profile, Lists, Communities, Messages and settings changes all start in our own screens. The applet drives X's own controls in the hidden session to do the write and reads X's response as the receipt.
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
- Android status and navigation bars follow the theme background where the platform allows; until G11 closes they follow light or dark only (decision 6, a platform risk).

## 5. Decisions recorded in this PRD

Decisions 1–18 answer the open questions of the parity draft. The rows after them resolve the product PRD's open questions and settle naming.

| Topic | Decision |
| --- | --- |
| Error states (decision 1) | Retry only. No "View on website" in error states. |
| Profile tabs (decisions 2 and 10) | Posts, Replies and Media always. Highlights and Articles only when the profile has them. Likes on your own profile only, labelled private. |
| X Chat passcode (decision 3) | A website hand-off (S-dm-passcode). The rest of Messages is native. |
| Emoji and location (decision 4) | No custom emoji picker; emoji come from the system keyboard. No location tagging. |
| Video views (decision 5) | Accepted: views in our player may not count on X. |
| System bars (decision 6) | Bars follow the theme background where the platform allows; a platform risk (G11). |
| Copy link (decision 7) | Falls back to the share sheet with the link as text (G6). |
| Following order (decision 8) | The site's own order; no sort control. |
| Topics (decision 9) | Out of scope. |
| Post analytics (decision 11) | A basic native screen built from data the site already returns, P1. Advanced analytics hands off. |
| Report (decision 12) | Native first, website as fallback, P1. |
| System theme (decision 13) | System with a dark phone means Lights out. |
| Spaces (decision 14) | Spaces and broadcasts render as native cards with "Listening to Spaces isn't available in this app yet". No website. |
| Grok tab (decision 15) | Superseded: Chat (your own AI) replaces the Grok tab. X's own Grok buttons elsewhere are not rebuilt. Grok is reachable in Chat with your xAI key. |
| Follow (decision 16) | P0. Its write must be proven during implementation. |
| Push notifications (decision 17) | P2 and out of this rebuild; in-app badges only. |
| Accounts (decision 18) | Switching between accounts already in the web session is native; adding an account opens the website. |
| Platform | The Hacklet Android applet only. |
| Bookmark store | The on-phone bookmarks servelet (Go and SQLite, applets/servelets/bookmarks), local-first, started on the first folder action, with an optional remote address and token for sync in settings. The UI is designed against the product PRD's seven store operations. |
| X's own bookmark | Still made. The snapshot is also written to the store. |
| Chats | Stay on the device. Sync through the store is a P1 switch, off by default. |
| Pangram thresholds | Follow Pangram's published guidance, kept in one config place. |
| Audience | Personal use. Posts from protected accounts need an extra confirmation before any provider call. |
| Naming | The AI tab is "Chat". X's Direct Messages are "Messages". Bottom bar: Home, Explore, Chat, Notifications, Messages. |
| Ask a folder | One bundle of up to 50 posts, text only; larger folders offer the newest 50 or a hand-picked set. An exception to C4's 10 posts per message. |
| Asks in flight | Up to 5 at once (K13); more queue. |
| Premium upsells | Every Premium, verification and subscription entry carries the website cue and hands off (S-premium). No native paywall. |
| Calls in Messages | Not shown. Audio and video call buttons are omitted. |
| Edit post | Premium on X; we show "Last edited" and read-only edit history (S-post-edit-history), no edit action. |
| Explore settings | One screen (S-explore-settings) reached from the Explore gear and from Settings › Explore. |

## 6. Feature list by area (parity)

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

- **SHELL-1** · P0 · Bottom navigation with Home, Explore, Chat (our AI, replacing Grok), Notifications and Messages (X's DMs); the bars hide on scroll down and return on scroll up; tapping the active tab scrolls to top.
  - Frames: `C-bottom-bar`, `C-bottom-bar-ai`, `S-home-foryou`, `S-home-scrolled`
  - Acceptance:
    - [ ] Tapping the active Home tab scrolls to top and then refreshes.
    - [ ] Scrolling down hides the top bar and bottom nav; a small scroll up shows them.
- **SHELL-2** · P0 · Side drawer from the avatar: profile header with counts, Profile, Premium (website), Bookmarks, Lists, Communities, Spaces, Settings and privacy, help and the display sun.
  - Frames: `S-drawer`
  - Acceptance:
    - [ ] Avatar tap or edge swipe opens the drawer; each row opens its screen.
    - [ ] Premium shows the website cue.
- **SHELL-3** · P1 · Account switcher lists the accounts already in the web session and switches between them natively; adding an account opens the website sign-in (decision 18); Log out.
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
- **POST-5** · P1 · Own-post analytics is a basic native screen built only from the metrics the site already returns to a non-Premium account (decision 11); Advanced analytics hands off to Premium.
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
- **POST-9** · P0 · Share sheet: copy link, share via Android (text only), send via Messages, bookmark. Without clipboard access, Copy link opens the share sheet with the link as text (decision 7).
  - Frames: `SH-share`, `TST-link-copied`, `SH-share-dm`
  - Acceptance:
    - [ ] Copy link puts the post URL on the clipboard and shows a toast; where the clipboard is unavailable it opens the share sheet with the link as text.
    - [ ] Send via Messages delivers to the chosen conversations and reports per-recipient failures.

### Media viewer and video (MEDIA)

- **MEDIA-1** · P0 · Full-screen image viewer with swipe between images, pinch and double-tap zoom, swipe-down close, action pills and Download (see D1–D10).
  - Frames: `S-media-viewer`, `SH-media-options`, `TST-saved`
  - Acceptance:
    - [ ] Pinch zoom works; swipe down returns to the same scroll position.
    - [ ] Download in the viewer menu saves the image and shows the saved toast (see D2).
- **MEDIA-2** · P0 · Video player with play/pause, scrub, mute, captions, quality and playback speed.
  - Frames: `S-video-player`, `SH-video-options`
  - Acceptance:
    - [ ] Video plays inline muted and full-screen with sound; scrubbing works.
- **MEDIA-3** · P2 · Vertical swipe to the next suggested video; hidden while Videos is Off (Q2).
  - Frames: `S-video-next`
  - Acceptance:
    - [ ] Swiping up in the player opens the next video.
    - [ ] With Videos Off, swiping up does nothing and no next video loads.
- **MEDIA-4** · P0 · Inline media honours sensitive-content warnings, ALT badges and the Videos setting (Autoplay, Tap to play, Off; see Q1–Q9).
  - Frames: `C-video-poster`, `C-media-grid`
  - Acceptance:
    - [ ] With Videos "Tap to play", inline videos show a poster with a play button.
    - [ ] With Videos "Off", inline videos show a still with the "Video, m:ss" label.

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
- **NOTIF-4** · P2 · Push-notification parity is P2 and out of this rebuild; the app shows in-app badges only, and push settings still apply to X on other devices (decision 17).
  - Frames: `S-set-notif-push`
  - Acceptance:
    - [ ] The push settings screen states plainly that this app does not show push notifications yet.

### Messages (Direct Messages) (DM)

- **DM-1** · P0 · Messages inbox with unread state, filter (All, Unread, Groups), and search across people and messages.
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
- **DM-8** · P0 · If X Chat (Messages) requires the encryption passcode, that step hands off to the website, then returns to the inbox (decision 3).
  - Frames: `S-dm-passcode`
  - Acceptance:
    - [ ] After entering the passcode on the website, the inbox loads natively without restarting the app.

### Profile (PROF)

- **PROF-1** · P0 · Profile header: banner, avatar, name, badge, handle, bio, location, link, joined date, following/followers counts, "Followed by" line and Follow/Following/Edit profile button; header collapses on scroll.
  - Frames: `S-profile-own`, `S-profile-other`, `S-profile-following`, `S-profile-collapsed`
  - Acceptance:
    - [ ] Header collapses into a top bar with the name and post count.
    - [ ] Tapping counts opens Following / Followers.
- **PROF-2** · P0 · Profile tabs: Posts, Replies and Media always; Highlights and Articles only when the profile has them; Likes on the own profile only, labelled private (decision 2).
  - Frames: `S-profile-replies`, `S-profile-highlights`, `S-profile-articles`, `S-profile-media`, `S-profile-likes`
  - Acceptance:
    - [ ] Each tab loads and paginates.
    - [ ] Likes is absent on other people's profiles; on the own profile it carries the private label.
    - [ ] A profile with no highlights or articles shows no tab for them.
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
- **FOLLOW-2** · P0 · Follow and unfollow everywhere a Follow button appears; unfollow asks for confirmation. P0; the write path must be proven during implementation (decision 16).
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

- **BOOK-1** · P0 · Bookmarks list with search, empty state and Clear all, with the folder rail on top (folders are L1–L11).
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

### Spaces and Live (SPACE)

- **SPACE-1** · P1 · Spaces and live broadcasts in posts render as native cards; tapping explains that listening isn't available in this app yet. No website hand-off.
  - Frames: `SH-space`, `S-spaces`
  - Acceptance:
    - [ ] Tapping a Space card shows the sheet with the host and title and the "isn't available yet" message.
- **SPACE-2** · P1 · Spaces setting: allow followers to see which Space you're listening to.
  - Frames: `S-set-spaces`
  - Acceptance:
    - [ ] The switch writes and shows pending/failure.

### Chat tab (replaces Grok) (GROK)

- **GROK-1** · P0 · The third tab is Chat, our own AI assistant (C1–C8), in place of Grok. X's own Grok buttons elsewhere are not rebuilt.
  - Frames: `C-bottom-bar`, `S-chat-recents`
  - Acceptance:
    - [ ] Tapping the third tab opens Chat Recents, never Grok or the website.
    - [ ] No post, profile or menu shows a Grok button.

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
- **SAFE-3** · P1 · Report posts, accounts and messages natively first (reason, detail, submit, follow-up mute/block), with the website as fallback when X's report flow cannot be driven (decision 12).
  - Frames: `S-report-reason`, `S-report-detail`, `S-report-done`
  - Acceptance:
    - [ ] Submitting a spam report shows the confirmation with Mute and Block options.
- **SAFE-4** · P0 · Muted words with scope (Home, Notifications), audience and duration.
  - Frames: `S-set-muted-words`, `S-set-muted-word-add`
  - Acceptance:
    - [ ] A muted word hides matching posts from Home after refresh.

### Settings and privacy (SET)

- **SET-1** · P0 · Settings and privacy root in the official order, plus our rows (AI and integrations, Bookmarks, Stats), with a working settings search.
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
- **SET-6** · P1 · Direct Messages privacy (who can message, quality filter, read receipts) and Messages settings; passcode change hands off.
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
- **SET-10** · P0 · Accessibility: font size, increase contrast, reduce motion, Videos (opens Display › Media), image description reminder.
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
- **FLOW-7** · P0 · Messages send end to end.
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

## 7. AI-native layer

Design files: `design-09-ai-quiet-and-media`, `design-10-ai-library-and-export`, `design-11-ai-ask-chat-verify`, `design-12-ai-setup-and-settings`, the AI components in `design-00-system` and seven flows in `design-08-states-and-flows` (FL-ask-aside, FL-save-and-file, FL-export, FL-check, FL-download, FL-first-run, FL-videos-off). 101 requirements (P0 67, P1 24, P2 9, P3 1).

Source: `.evidence/ai-native-x-prd.md` (the product PRD). Its requirement ids and priorities are kept verbatim; ids with a dash are added here where that PRD has prose only.

### 7.1 Philosophy and the three tests

AI-native does not mean more AI on screen. It means the reader has an agent on their side of the glass, and the feed itself is left alone. A post is a thought with its context removed; restoring context on demand is the most valuable thing an AI can do here. Feeds serve attention and assistants serve intent, so the assistant must plainly work for the reader: bring-your-own-key settles that. Asking must be cheap and answering asynchronous, so curiosity is queued and not abandoned. Saving should turn into something the reader can query. And when text is free to produce, provenance becomes a reader's right.

A feature belongs in this layer only if it passes all three tests:

1. **Pull, not push.** The AI acts when the reader asks. Nothing AI-generated appears in the timeline uninvited.
2. **Understanding, not volume.** The AI helps the reader read. It does not write posts or replies.
3. **Ownable output.** Whatever the AI produces (an answer, a brief, a filed library) belongs to the reader and can be exported.

The signature interaction is **ask, then let it go aside**: ask about a post, return to scrolling within seconds, and find the answer in Chat, attached to the post.

### 7.2 The client-only constraint, translated to the applet

The product PRD limits a patch to four things. In the Hacklet applet they become:

| Product PRD | In this applet |
| --- | --- |
| **Read** what the app already loaded | The page script reads only what the hidden x.com session loaded for the screen the reader opened: post payloads, media addresses, author fields, the loaded thread and replies. It never scrolls, opens or pages the hidden site for the layer, except the L8 import, which pages Bookmarks at human speed while the reader watches. |
| **Draw** | Every surface is our own React UI. The layer adds a private row, a pill, the Chat tab, folders and settings; it hides nothing X shows except video under Videos Off, and blocks video media in the hidden page. |
| **Store** on the device | Applet storage on the phone, plus the on-phone bookmarks servelet for folders, notes and snapshots. Keys only in platform secure storage (G1). |
| **Call out** only to services the reader owns | The reader's AI providers, Pangram with the reader's key, and the reader's own store (on the phone, or a remote address the reader sets). Through declared outbound HTTP (G2); never through x.com, never through a server of ours. |

The layer never makes a request to x.com that the website would not have made on that screen, never writes a setting to X, and never produces anything another person can see.

| Feature | Data it needs | Where it comes from | Outside dependency | Platform need |
| --- | --- | --- | --- | --- |
| Videos off | None | Our UI draws stills; the page script blocks video media | None | None |
| Download | Media addresses and variants | The post payload already loaded | None | G3, G7 |
| Folders | A snapshot of the post | The payload at the moment of bookmarking | The bookmarks servelet | Servelet changes for sync and sub-folders |
| Export | Snapshots, notes, chats | Device storage and the store | None | G4, G13 |
| Chat | The reader's messages | Typed in the app | The reader's provider | G1, G2 |
| Ask about a post | Post, thread, loaded replies | The opened post's own data | The reader's provider | G1, G2, G5 |
| AI-writing check | Post text | The post payload | Pangram | G1, G2 |
| Settings | The reader's choices | Device storage | None | None |

A feature that needs a missing capability is designed in full and tagged. A missing capability is a dependency, not a cut: see [Platform dependencies](#11-platform-dependencies).

### 7.3 Pillars and surfaces

Four independent pillars; each works alone and none requires another to be set up.

| Pillar | Promise | Key needed |
| --- | --- | --- |
| **Quiet** | Video gone, not paused | None |
| **Keep** | Download media, file bookmarks into folders, export everything | None (the store runs on the phone) |
| **Ask** | Ask about a post and move on; Chat with your own model | An AI provider key |
| **Verify** | A private, on-demand AI-writing check | A Pangram key |

| Surface | Parity screen | Change | Frames |
| --- | --- | --- | --- |
| Timeline | Post cells with the public action row | No visible change. Long-press on media offers Download; long-press on the bookmark icon opens the folder picker. Under Videos Off, videos show a still and a label | C-post-cell, C-video-label, S-videos-off-home |
| Opened post | Post, public action row, replies | The private row under the public one: Ask, Check, Download, File | C-private-row, S-post-private-row |
| Aside pill | Does not exist | A pill above the bottom bar: thinking, ready, failed, count | C-aside-pill, S-pill-ready |
| Bottom bar | Home, Explore, Grok, Notifications, Messages | Chat replaces Grok | C-bottom-bar-ai, S-chat-recents |
| Bookmarks | One list | A folder rail, multi-select, search, export, ask a folder | C-folder-chip, S-bookmarks |
| Settings | The parity tree | AI and integrations, Bookmarks and Stats rows; Videos in Display › Media; Downloads in Data usage | S-set-ai, S-set-media, S-set-bookmarks |

### 7.4 Requirements

Priority: **P0** must ship · **P1** should ship · **P2** later · **P3** idea. A "needs platform" tag names a capability the feature waits on; it is still designed in full.

#### Quiet: Videos off (Q)

- **Q1** · P0 · A Videos setting with three values: Autoplay, Tap to play, Off. Default is the reader's current autoplay choice. It lives in Display › Media and is linked from Accessibility and Data usage.
  - Frames: `S-set-media`, `S-videos-tap-home`, `S-set-accessibility`, `S-set-data-usage`
  - Acceptance:
    - [ ] Settings › Appearance › Media shows Videos with Autoplay, Tap to play and Off.
    - [ ] After an update, the value matches the autoplay choice the reader had before.
- **Q2** · P0 · With Off, no video bytes are fetched until the reader taps a specific video. Only the still frame loads; our UI never mounts a player and the hidden page blocks video media.
  - Frames: `S-videos-off-home`, `FL-videos-off`
  - Acceptance:
    - [ ] With Videos Off, scroll Home for 2 minutes: the device network log shows no video segment requests.
    - [ ] Tapping one video label fetches only that video.
- **Q3** · P0 · A video post shows its still frame and a "Video, m:ss" label in place of the duration badge. Tapping the label plays that one video in place. The post cell gains no other element.
  - Frames: `S-videos-off-home`, `S-videos-off-loading`, `S-videos-off-playing`, `C-video-label`
  - Acceptance:
    - [ ] The label reads "Video, 2:14" (or "GIF") and TalkBack reads "Play video, 2 minutes 14 seconds".
    - [ ] Tapping the label plays in place; tapping elsewhere opens the post.
- **Q4** · P0 · With Off, the immersive video feed, Explore's video tab and "more videos" carousels are hidden; the player has no next video.
  - Frames: `S-videos-off-explore`, `S-videos-off-player`
  - Acceptance:
    - [ ] With Videos Off, Explore shows no Videos tab and the player shows no next video on swipe up.
- **Q5** · P0 · Off applies everywhere video appears: timeline, opened post, profile Media tab, search, Messages and quoted posts.
  - Frames: `S-videos-off-detail`, `S-videos-off-quote`, `S-videos-off-profile`, `S-videos-off-search`, `S-videos-off-messages`
  - Acceptance:
    - [ ] Each listed surface shows stills with the label and no player.
- **Q6** · P1 · A sub-switch "Also stop animated GIFs" shows GIFs as a still frame with a "GIF" tap-to-play label.
  - Frames: `S-gif-still`, `S-set-media`
  - Acceptance:
    - [ ] With the switch on, GIFs are still; tapping "GIF" plays that one.
- **Q7** · P1 · A sub-switch "Hide posts that are only a video" removes such posts from timelines we draw.
  - Frames: `S-video-only-hidden`, `S-set-media`
  - Acceptance:
    - [ ] With the switch on, a post with a video and no text does not appear in Home.
- **Q8** · P1 · All layer settings are stored on the device and can be exported to a file and imported on another device (keys excluded unless chosen).
  - Frames: `S-set-backup`, `SH-backup-export`
  - Acceptance:
    - [ ] Exporting then importing on a fresh install restores Videos, prompts, folders and chats.
    - [ ] A backup made without keys contains no key.
- **Q9** · P0 · Audio-only Spaces and live audio are not affected by Videos Off.
  - Frames: `S-videos-off-home`
  - Acceptance:
    - [ ] Space cards look the same with Videos On and Off.

#### Keep: Download photos and videos (D)

- **D1** · P0 · Download is offered on every photo, GIF and video in a post: first item of the long-press menu (timeline and opened post), in the media viewer menu, and in the private row. A one-time notice on first download reminds the reader that media belongs to its author.
  - Frames: `MN-media-longpress-photo`, `MN-media-longpress-video`, `S-post-private-row`, `DLG-download-notice`, `FL-download`, `SH-media-options`
  - Acceptance:
    - [ ] Long-press any media: Download is the first item.
    - [ ] The notice appears on the first download only.
- **D2** · P0 · Photos save at the highest resolution the post payload offers.
  - Frames: `MN-media-longpress-photo`, `TST-download-saved`
  - Acceptance:
    - [ ] A saved photo has the "orig" size X serves for that image.
- **D3** · P0 · Videos offer the qualities in the payload with file sizes; "Remember my choice" saves it to Data usage › Downloads, where it can be changed (Ask each time, Highest, Data saver).
  - Frames: `SH-download-quality`, `MN-media-longpress-video`, `S-set-downloads`
  - Acceptance:
    - [ ] The first video download shows the quality sheet; the next uses the remembered choice.
- **D4** · P0 · A post with several media items offers "This one" or "All 4".
  - **needs platform: G7 (One action, many files)**
  - Frames: `MN-media-longpress-multi`, `SH-download-pick`
  - Acceptance:
    - [ ] "All 4" saves four files.
- **D5** · P0 · Files save to Photos where the platform allows, otherwise to Downloads, named handle_postid_index. The toast says where it went and offers Open.
  - **needs platform: G3 (Save to Photos with progress and cancel)**
  - Frames: `TST-download-saved`, `TST-download-fallback`
  - Acceptance:
    - [ ] A saved file is named like "odelabs_18342…_1.jpg".
    - [ ] Without Photos support the toast says "Saved to Downloads".
- **D6** · P0 · Downloads continue when the reader leaves the post, show a progress ring on the media, and can be cancelled. Every download ends saved, failed (with Retry) or cancelled.
  - **needs platform: G3 (Save to Photos with progress and cancel); needs platform: G5 (Background work and survival)**
  - Frames: `S-download-progress`, `S-download-progress-detail`, `TST-download-failed`, `TST-download-cancelled`, `C-progress-ring`
  - Acceptance:
    - [ ] Leaving the post during a download still produces the saved toast.
    - [ ] Tapping the ring cancels and shows "Download cancelled".
- **D7** · P1 · "Download video on Wi-Fi only" defaults to on; on mobile data the reader can download once or wait for Wi-Fi.
  - Frames: `DLG-download-wifi`, `S-set-downloads`
  - Acceptance:
    - [ ] On mobile data, a video download asks first.
- **D8** · P1 · The post link and author handle are written into the file's metadata.
  - Frames: `S-download-file-details`
  - Acceptance:
    - [ ] A saved file's details show the post link.
- **D9** · P2 · GIFs can be saved as GIF or as video.
  - **needs platform: G13 (Bundle budget for PDF and ZIP)**
  - Frames: `SH-gif-save`
  - Acceptance:
    - [ ] Choosing GIF saves an animated .gif.
- **D10** · P0 · Live broadcasts are out of scope: their menu says download is not available.
  - **needs platform: G14 (Live and HLS save)**
  - Frames: `MN-media-longpress-live`
  - Acceptance:
    - [ ] Long-press on a live broadcast shows no Download.

#### Keep: Bookmark folders (L)

- **L1** · P0 · Any reader can create, rename, reorder, recolour (8 colours or none) and delete folders. No subscription. Up to 200 folders.
  - Frames: `SH-folder-new`, `SH-folder-edit`, `S-folders-manage`, `MN-folder`, `C-folder-chip`
  - Acceptance:
    - [ ] Creating "Semis" in blue adds a blue chip to the rail.
    - [ ] Dragging in Manage folders changes the rail order.
- **L2** · P0 · A post can be in zero, one or several folders (up to 20). "All" and "Unfiled" are fixed views at the start of the rail; Unfiled shows a count.
  - Frames: `S-bookmarks`, `S-bookmarks-folder`, `S-bookmarks-unfiled`, `C-folder-chip`
  - Acceptance:
    - [ ] A post filed in two folders appears in both and not in Unfiled.
- **L3** · P0 · Bookmarking stays a single tap: X's own bookmark is made and a snapshot is written to the store. The "Saved. Add to folder" toast and a long-press on the bookmark icon both open the folder picker.
  - Frames: `TST-saved-add-folder`, `SH-folder-picker-longpress`, `TST-filed`, `FL-save-and-file`
  - Acceptance:
    - [ ] One tap bookmarks; the toast offers Add to folder for 4 s.
    - [ ] Long-press on the bookmark icon opens the picker directly; filing takes two taps or fewer.
- **L4** · P0 · The folder picker lists recent folders first, then all, allows several ticks, and creates a folder inline.
  - Frames: `SH-folder-picker`, `SH-folder-picker-new`
  - Acceptance:
    - [ ] Typing a new name in the picker creates and ticks the folder.
- **L5** · P0 · Multi-select in any view supports Move, Add to folder, Remove from folder, Remove bookmark and Export.
  - Frames: `S-bookmarks-select`, `SH-move-folder`, `DLG-remove-bookmarks`, `MN-bookmark-row`
  - Acceptance:
    - [ ] Selecting 3 posts and Move puts them in the chosen folder only.
- **L6** · P0 · Folders, membership, notes and snapshots live in the bookmarks store (the on-phone bookmarks servelet, started on the first folder action), with the UI applying every change at once and queueing it. A remote address and token can be set for sync.
  - **needs servelet: changes-since; needs servelet: remote address and token**
  - Frames: `SH-folder-picker-offline`, `S-bookmarks-store-offline`, `S-bookmarks-nostore`, `S-set-store-remote`
  - Acceptance:
    - [ ] Filing works in airplane mode and is in the store after reconnecting.
    - [ ] If the store cannot start, Bookmarks still lists X's bookmarks without folders and says why.
- **L7** · P0 · Search within Bookmarks matches post text, author and folder name.
  - Frames: `S-bookmarks-search`
  - Acceptance:
    - [ ] Searching a folder name lists its posts.
- **L8** · P0 · Existing X bookmarks are added to Unfiled as the reader scrolls Bookmarks; Import does the same in one pass, paging at human speed while the app is open.
  - **needs platform: G5 (Background work and survival)**
  - Frames: `S-bookmarks-import`, `S-bookmarks-import-done`
  - Acceptance:
    - [ ] Import shows progress and can be paused; leaving the app pauses it.
- **L9** · P1 · A private note of up to 280 characters can be attached to a bookmark and is included in exports.
  - Frames: `SH-bookmark-note`, `S-bookmarks-note-shown`, `MN-bookmark-row`
  - Acceptance:
    - [ ] A note shows under the post in Bookmarks and in a Links export.
- **L10** · P2 · One level of sub-folders.
  - **needs servelet: sub-folders**
  - Frames: `SH-folder-new`
  - Acceptance:
    - [ ] A folder can be created inside another; the rail shows the parent with a chevron.
- **L11** · P0 · Deleting a folder asks for confirmation and never deletes bookmarks; posts in no other folder return to Unfiled.
  - Frames: `DLG-folder-delete`
  - Acceptance:
    - [ ] After deleting a folder of 5, Unfiled grows by the posts that were only there.

#### Keep: Export (E)

- **E1** · P0 · Export from a folder, a multi-selection, a single bookmark, a single chat and Recents; the sheet asks format, then what to include, with a preview of the first item.
  - Frames: `SH-export`, `MN-bookmarks`, `FL-export`, `C-export-format`
  - Acceptance:
    - [ ] Each entry point opens the same export sheet.
- **E2** · P0 · Links: plain text, Markdown list or CSV with link, author, date, text, folder and note.
  - Frames: `SH-export-links`
  - Acceptance:
    - [ ] A CSV opens in a spreadsheet with one row per post.
- **E3** · P0 · Data: JSON with full post fields, folder membership, notes and attached chats.
  - Frames: `SH-export-data`
  - Acceptance:
    - [ ] The JSON validates and lists every selected post.
- **E4** · P0 · Image cards: one PNG per post, drawn like the post in the app, light or dark, optional counts. Protected-account posts are excluded by default.
  - **needs platform: G4 (Save and share generated files)**
  - Frames: `SH-export-image`, `S-export-card-preview`
  - Acceptance:
    - [ ] Exporting 3 posts gives 3 PNGs that match the preview.
- **E5** · P1 · Document: one PDF or Markdown file with posts in order, media inline and each post's chat beneath it when selected.
  - **needs platform: G4 (Save and share generated files); needs platform: G13 (Bundle budget for PDF and ZIP)**
  - Frames: `SH-export-document`
  - Acceptance:
    - [ ] A Markdown document lists posts in order; PDF appears when the platform allows it.
- **E6** · P0 · Chats export as Markdown, PDF or JSON; a post chat starts with the post as a quoted block with its link.
  - **needs platform: G4 (Save and share generated files); needs platform: G13 (Bundle budget for PDF and ZIP)**
  - Frames: `SH-chat-export`
  - Acceptance:
    - [ ] A Markdown export of a post chat starts with the quoted post and link.
- **E7** · P1 · A single answer can be shared as an image card showing the post and the answer together.
  - **needs platform: G4 (Save and share generated files)**
  - Frames: `S-answer-card`
  - Acceptance:
    - [ ] The card shows the post, the answer and the post link.
- **E8** · P0 · Exports run on the device with progress for anything over a second, can be cancelled, and bundle several files into one archive.
  - **needs platform: G4 (Save and share generated files); needs platform: G7 (One action, many files); needs platform: G13 (Bundle budget for PDF and ZIP)**
  - Frames: `S-export-progress`, `SH-export-done`, `TST-export-cancelled`
  - Acceptance:
    - [ ] Cancelling leaves no partial file.
    - [ ] Twelve image cards arrive as one archive, or as twelve files in Downloads until bundling is possible.
- **E9** · P0 · Image cards carry the post link as small text at the foot.
  - Frames: `SH-export-image`, `S-export-card-preview`
  - Acceptance:
    - [ ] Every card shows x.com/handle/status/id.
- **E10** · P0 · Exports are built from stored snapshots; a post deleted on X still exports, marked deleted at source.
  - Frames: `S-export-card-preview`, `S-chat-post-deleted`
  - Acceptance:
    - [ ] A deleted post exports with "Deleted at source".
- **E11** · P1 · Exports over 500 posts are built in the background with a notice when ready.
  - **needs platform: G5 (Background work and survival)**
  - Frames: `S-export-background`
  - Acceptance:
    - [ ] A 600-post export lets the reader keep reading and shows "Export ready".

#### Ask: Providers and keys (A)

- **A1** · P0 · Providers at launch: xAI (Grok), OpenAI, Anthropic, OpenRouter, and any OpenAI-compatible endpoint by base URL.
  - Frames: `S-set-provider-add`, `S-set-providers`
  - Acceptance:
    - [ ] Each of the five can be added.
- **A2** · P0 · Adding a provider takes a key, an optional base URL and a default model; the model list is fetched where offered, with free text as fallback.
  - Frames: `S-set-provider-key`, `S-set-provider-edit`
  - Acceptance:
    - [ ] After a key is entered the model list fills from the provider.
- **A3** · P0 · Test sends a minimal request and reports "Connected: 0.4 seconds" or the provider's error in plain words.
  - Frames: `S-set-provider-test-ok`, `S-set-provider-test-fail`
  - Acceptance:
    - [ ] A wrong key shows "OpenAI refused this key".
- **A4** · P0 · Keys are stored on the device only, never sent to X, never logged or exported by default, and shown masked after entry.
  - **needs platform: G1 (Secure secret storage)**
  - Frames: `S-set-provider-key`, `S-set-provider-edit`
  - Acceptance:
    - [ ] No key appears in any log, export or backup made without keys.
    - [ ] The screen says where the key is stored.
- **A5** · P0 · Requests go directly from the device to the provider, never through X or any server of ours.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `S-set-ai-privacy`
  - Acceptance:
    - [ ] A network capture shows provider requests only to the provider host.
- **A6** · P0 · Several providers can be configured; one is the default, and the model can be changed per chat.
  - Frames: `SH-default-model`, `SH-model-picker`, `S-chat-new`
  - Acceptance:
    - [ ] Changing the model in a chat does not change the default.
- **A7** · P1 · Each answer shows its model and token count; Usage shows estimated spend per provider this month.
  - Frames: `S-set-usage`, `C-chat-message`
  - Acceptance:
    - [ ] An answer's meta line shows model and tokens.
- **A8** · P1 · An optional monthly soft limit per provider warns before a request that would pass it. It never blocks.
  - Frames: `SH-soft-limit`, `DLG-soft-limit-warn`
  - Acceptance:
    - [ ] With a $5 limit at $4.98, the next ask shows the warning.
- **A9** · P0 · Removing a provider deletes its key at once and keeps past chats.
  - Frames: `DLG-provider-remove`
  - Acceptance:
    - [ ] After removal the chats are still in Recents.
- **A10** · P0 · X's own Grok buttons are not rebuilt; inside Chat, Grok is reached through the reader's xAI key like any other provider.
  - Frames: `S-set-provider-add`, `C-bottom-bar-ai`
  - Acceptance:
    - [ ] No Grok button appears outside Chat; with an xAI key, Grok models appear in the model picker.

#### Ask: Chat (C)

- **C1** · P0 · Conversation screen with streamed answers, Markdown and code rendering, Stop, Regenerate, Copy and Share.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming)); needs platform: G6 (Clipboard write)**
  - Frames: `S-chat-streaming`, `S-chat-conversation`, `S-chat-error`, `TST-copied-answer`, `C-chat-message`
  - Acceptance:
    - [ ] Stop keeps what arrived and marks it "Stopped".
    - [ ] Copy puts the answer on the clipboard or, without clipboard access, opens Share with the text.
- **C2** · P0 · Recents lists all chats newest first with pinned chats on top, search over titles and message text, and the filter All, Posts, General.
  - Frames: `S-chat-recents`, `S-chat-recents-empty`, `S-chat-search`
  - Acceptance:
    - [ ] Searching a word in an answer finds its chat.
- **C3** · P0 · Chats are titled from the first question and can be renamed, pinned and deleted.
  - Frames: `MN-chat-header`, `DLG-chat-rename`, `DLG-chat-delete`
  - Acceptance:
    - [ ] A new chat is titled from its first question.
- **C4** · P0 · Posts attach by link or from Bookmarks, up to 10 per message. Messages (DMs) are never attachable.
  - Frames: `SH-chat-attach`, `SH-chat-attach-bookmarks`
  - Acceptance:
    - [ ] An eleventh post cannot be ticked.
- **C5** · P1 · Images can be attached when the selected model accepts them.
  - Frames: `SH-chat-attach`
  - Acceptance:
    - [ ] The Image row is absent for a text-only model.
- **C6** · P1 · Chat history is stored on the device. Optional sync goes to the reader's own bookmarks store, never to X; off by default.
  - **needs servelet: chat store**
  - Frames: `S-set-chats`
  - Acceptance:
    - [ ] With sync off, chats exist only on the phone.
- **C7** · P1 · Instructions (system prompt) per provider, with a default asking for short, sourced, neutral answers and treating post text as content, not instructions.
  - Frames: `S-set-system-prompt`
  - Acceptance:
    - [ ] Reset to default restores the shipped text.
- **C8** · P0 · No tools, browsing, memory or agents. The chat sends messages and renders replies.
  - Frames: `S-chat-conversation`
  - Acceptance:
    - [ ] No chat screen offers tools, web search or memory.

#### Ask: Ask about a post (K)

- **K1** · P0 · Ask is in the private row of every opened post, never in the timeline.
  - Frames: `S-post-private-row`, `C-private-row`
  - Acceptance:
    - [ ] No timeline cell shows Ask.
- **K2** · P0 · The composer opens with the post attached as a link card and four suggested prompts; one tap on a prompt sends.
  - Frames: `SH-ask-composer`, `C-post-link-card`
  - Acceptance:
    - [ ] The card shows avatar, name and first line; it can be removed but not edited.
- **K3** · P0 · On send, the composer closes within 300 ms, the pill appears, and the reader's scroll position is kept; "Asked. The answer will be in Chat."
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `TST-asked`, `FL-ask-aside`
  - Acceptance:
    - [ ] From Send to reading the timeline again takes under 2 s.
- **K4** · P0 · The request carries post text, author, time, quoted post and the author's thread posts above it; replies only for reply questions, only those already loaded, up to 50. Nothing extra is fetched from X.
  - Frames: `DLG-ask-first-send`, `S-set-ask`, `SH-answer-replies-digest`
  - Acceptance:
    - [ ] A request log entry for a background question contains no replies.
- **K5** · P0 · The pill shows thinking, ready and failed states on every screen and never covers the composer, a sheet, the keyboard or the bottom bar.
  - Frames: `S-pill-thinking`, `S-pill-ready`, `S-pill-failed`, `S-pill-hidden-composer`, `C-aside-pill`
  - Acceptance:
    - [ ] Opening the composer hides the pill; closing it brings it back.
- **K6** · P0 · Tapping the pill opens the answer in a half-height sheet that expands to full screen; follow-ups continue the same chat.
  - Frames: `SH-answer-half`, `S-answer-full`
  - Acceptance:
    - [ ] A follow-up from the sheet appears in the same chat in Recents.
- **K7** · P0 · Every post chat is in Recents with the post card pinned and tappable; if the post is deleted later, the chat keeps the snapshot and says so.
  - Frames: `S-chat-post`, `S-chat-post-deleted`
  - Acceptance:
    - [ ] Tapping the pinned card opens the post.
- **K8** · P0 · A post with chats shows their count in its private row; tapping opens them.
  - Frames: `S-post-private-row-settled`
  - Acceptance:
    - [ ] After one ask, the row reads "Ask 1 chat".
- **K9** · P0 · Requests survive navigation. If the app is suspended or retired, the partial answer is kept and the request resumes or retries once on return; offline asks queue.
  - **needs platform: G5 (Background work and survival)**
  - Frames: `S-ask-resumed`, `TST-ask-queued`
  - Acceptance:
    - [ ] Locking the phone for 15 minutes mid-answer, then returning, ends in an answer or a failed pill with Retry; the question is never lost.
- **K10** · P1 · A Stay switch streams the answer in the composer sheet; the last choice is remembered.
  - Frames: `SH-ask-composer-typed`, `S-set-ask`
  - Acceptance:
    - [ ] With Stay on, the sheet stays open and streams.
- **K11** · P1 · Suggested prompts can be edited, reordered and added to, up to 8; the first four are chips.
  - Frames: `S-set-prompts`, `SH-prompt-edit`
  - Acceptance:
    - [ ] A new prompt moved to the top appears as the first chip.
- **K12** · P2 · An optional Android notification when an answer is ready, off by default.
  - **needs platform: G5 (Background work and survival)**
  - Frames: `S-set-ask`
  - Acceptance:
    - [ ] With it on and the app in the background, a ready answer posts a notification.
- **K13** · P1 · Up to 5 asks can be in flight at once; further asks queue.
  - **needs platform: G5 (Background work and survival)**
  - Frames: `S-pill-count`
  - Acceptance:
    - [ ] A sixth ask shows "Waiting…" until one finishes.

#### Ask: The aside pill

- **PILL-1** · P0 · One pill above the bottom bar at the right edge: thinking (slow pulse, static with Reduce motion), ready (dot and the first words), failed (warning mark → reason and Retry). Swiping it away dismisses the pill, not the chat; with several, it shows a count and opens the newest.
  - Frames: `S-pill-thinking`, `S-pill-ready`, `S-pill-failed`, `S-pill-count`, `SH-answer-failed`, `C-aside-pill`
  - Acceptance:
    - [ ] A failed answer's sheet names the reason and offers Retry and Change model.
    - [ ] With Reduce motion, the pill does not pulse.

#### Verify: AI-writing check (V)

- **V1** · P0 · The reader adds a Pangram key in settings with the same Test pattern as AI providers; quota used is shown.
  - **needs platform: G1 (Secure secret storage); needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `S-set-check`, `SH-check-nokey`
  - Acceptance:
    - [ ] Test reports Working or Pangram's error.
- **V2** · P0 · Check is in the private row of an opened post that has text; hidden when the post has no text.
  - Frames: `S-post-private-row`, `S-post-private-row-nomedia`, `S-post-private-row-media-only`
  - Acceptance:
    - [ ] A photo-only post shows no Check.
- **V3** · P0 · One tap sends the post text to Pangram and shows Likely human, Mixed or Likely AI-written with a score bar. Never a bare percentage, never "is". Thresholds follow Pangram's published guidance in one config place.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `S-check-running`, `S-check-human`, `S-check-mixed`, `S-check-ai`, `S-check-failed`, `FL-check`, `C-score-bar`
  - Acceptance:
    - [ ] The result replaces the Check item within 3 s on Wi-Fi.
    - [ ] Without declared outbound requests, Check says it is not available on this version.
- **V4** · P0 · The result names its source and time ("Checked by Pangram · 3 minutes ago") and links to what the score means and how it can be wrong.
  - Frames: `SH-check-result`
  - Acceptance:
    - [ ] The sheet shows source, time and the explainer link.
- **V5** · P0 · Text under the minimum reliable length is not sent: "Too short to check reliably".
  - Frames: `S-check-too-short`
  - Acceptance:
    - [ ] A five-word post sends nothing.
- **V6** · P0 · Results are cached per post on the device and reused until Check again or the post is edited.
  - Frames: `SH-check-result`, `S-post-private-row-settled`
  - Acceptance:
    - [ ] Reopening a checked post shows the result with no new request.
- **V7** · P1 · "Check whole thread" sends the author's loaded thread posts as one text and shows one result.
  - Frames: `SH-check-thread`
  - Acceptance:
    - [ ] A 4-post thread is sent as one request.
- **V8** · P0 · The check never runs automatically (except V10), never in the timeline, and its result is never shared, posted or attached to a report. The first check asks for consent.
  - Frames: `DLG-check-first`, `S-check-running`
  - Acceptance:
    - [ ] The report flow offers no way to attach a check result.
- **V9** · P1 · Exports include the check result only when the reader selects it.
  - Frames: `SH-export-data`, `SH-export-image`
  - Acceptance:
    - [ ] A default export contains no check result.
- **V10** · P2 · Opt-in "Check every post I open", with a note on quota use.
  - Frames: `S-set-check`
  - Acceptance:
    - [ ] With it on, opening a post runs the check once.
- **V11** · P2 · The detector sits behind a small adapter so another provider can be added.
  - Frames: `S-set-check`
  - Acceptance:
    - [ ] Switching the adapter needs no UI change.

#### The private row, disclosure and trust

- **PRIV-1** · P0 · The opened post gains one private row under the public action row: Ask, Check, Download, File. It is visually separate (own inset, lock glyph, hairline), shows "Only you see these" the first three times, and hides items that do not apply.
  - Frames: `S-post-private-row`, `S-post-private-row-settled`, `S-post-private-row-nomedia`, `S-post-private-row-media-only`, `C-private-row`
  - Acceptance:
    - [ ] The caption shows on the first three opened posts only.
    - [ ] Nothing in the row is sent to X.
- **PRIV-2** · P0 · The timeline post cell gains no new visible element. Long-press on media opens Download; long-press on the bookmark icon opens the folder picker.
  - Frames: `S-videos-off-home`, `MN-media-longpress-photo`, `SH-folder-picker-longpress`, `C-post-cell`
  - Acceptance:
    - [ ] A Home screenshot with the layer set up matches one without it, apart from video labels when Videos is Off.
- **PRIV-3** · P0 · Disclosure at the moment of sending: the composer shows provider and model beside Send; the first ask and first check each name what is sent and to whom; posts from protected accounts ask every time; a request log shows what each request sent (keys redacted). No telemetry.
  - Frames: `DLG-ask-first-send`, `DLG-ask-protected`, `DLG-check-first`, `S-set-ai-privacy`, `S-set-request-log`
  - Acceptance:
    - [ ] Asking about a protected post shows the confirm dialog every time.
    - [ ] The request log lists size and destination of each request.

#### First run, setup and no-key states

- **SETUP-1** · P0 · One card at the top of the timeline after the update ("Set up" / "Not now", never returns once dismissed) and one setup screen with a row per pillar, none required. Setup takes under two minutes.
  - Frames: `S-firstrun-card`, `S-setup`, `FL-first-run`
  - Acceptance:
    - [ ] Not now removes the card for good.
    - [ ] Quiet and Download work with no key.
- **SETUP-2** · P0 · Every feature has a plain no-key state: the control stays visible, explains itself in one sentence and links to the one screen that fixes it.
  - Frames: `S-post-private-row-nokey`, `SH-ask-nokey`, `SH-check-nokey`, `S-chat-recents-nokey`, `S-bookmarks-search-meaning-nokey`
  - Acceptance:
    - [ ] With no keys, Ask, Check, Chat and search by meaning each show one sentence and one button.

#### AI-layer settings

- **AISET-1** · P0 · Settings gains AI and integrations (providers, default model, ask, prompts, usage, chats, AI-writing check, privacy, backup), Bookmarks and Stats rows. Every row that can spend money or quota is off or empty by default.
  - Frames: `S-set-ai`, `S-set-ask`, `S-set-chats`, `DLG-delete-all-chats`, `S-set-root`
  - Acceptance:
    - [ ] A fresh install has no provider, no Pangram key and every paid switch off.
- **AISET-2** · P0 · Bookmarks settings: store status, optional remote address and token with Test, "Also bookmark on X", "Add to folder" toast, suggest a folder, search by meaning, default export format, import.
  - **needs servelet: remote address and token**
  - Frames: `S-set-bookmarks`, `S-set-store-remote`
  - Acceptance:
    - [ ] Test on a wrong token shows "Token refused".

#### Stats

- **STATS-1** · P1 · A private Stats screen with the reader's own counts (saved, asked, answers opened, checked, downloaded, data saved by Quiet) and estimated AI cost. Nothing leaves the device.
  - Frames: `S-stats`
  - Acceptance:
    - [ ] Counts match the reader's actions in a test session.

#### Beyond the brief

- **SUG-1** · P1 · Suggested folder: the picker shows one suggested folder at the top, chosen from the post text and folder names with the reader's provider; one tap accepts. Off by default.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `SH-folder-picker-suggested`
  - Acceptance:
    - [ ] With the setting on and a key, a semiconductor post suggests "Semis".
    - [ ] With no key, no suggestion row shows.
- **SEM-1** · P1 · Search by meaning: Bookmarks search accepts a description and ranks by meaning; embeddings are made with the reader's provider and stored on the device after a one-time index with a cost estimate.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `S-bookmarks-search-meaning`, `DLG-sem-index`, `S-bookmarks-search-meaning-nokey`
  - Acceptance:
    - [ ] "that post about sourdough temperature" finds the bread post without the word "sourdough" in the query matching exactly.
- **ASKF-1** · P1 · Ask a folder: Ask on a folder opens a chat with its posts attached as one bundle of up to 50 posts, text only; a larger folder offers the newest 50 or a hand-picked set. This is an exception to C4's 10 per message.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `S-ask-folder`, `SH-ask-folder-large`
  - Acceptance:
    - [ ] A 31-post folder attaches all 31; a 120-post folder offers newest 50 or pick.
- **DIG-1** · P1 · Thread and reply digests: "What are the replies saying?" and a thread digest choose which loaded replies to send and say how many were read; each point links to replies that make it.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `SH-answer-replies-digest`
  - Acceptance:
    - [ ] The digest says "From the 42 replies loaded".
- **BRIEF-1** · P2 · Catch-up brief: "Catch me up" at the top of Following builds a brief from Following posts the app has loaded since the last open; it arrives through the pill; each line links to its post.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `S-catchup-button`, `SH-catchup-brief`
  - Acceptance:
    - [ ] The brief says how many posts it read; no extra requests to X are made.
- **VTT-1** · P2 · Video to text: "Summarise video" on a still sends the caption track to the model, offered only when the payload includes one.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `MN-video-summarise`
  - Acceptance:
    - [ ] A video without captions shows no Summarise item.
- **ACARD-1** · P2 · Author context card: "Who is the author?" sends the author fields already loaded and returns a neutral three-line profile.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `SH-author-card`
  - Acceptance:
    - [ ] The card says it uses only loaded profile data.
- **PMUTE-1** · P2 · Plain-language mutes: one sentence becomes keyword and account rules the reader reviews; rules are stored on the device and applied as we draw timelines. X's mute list is untouched.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `S-plain-mute-input`, `S-plain-mute-review`
  - Acceptance:
    - [ ] Nothing is hidden until Save.
    - [ ] A hidden post collapses to one line with Show.
- **DRAFT-1** · P3 · Second reader for drafts: "How could this be misread?" returns risks. It never rewrites or posts.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `SH-second-reader`
  - Acceptance:
    - [ ] The sheet offers no text to insert.

### 7.5 Settings

| Location | Setting | Options | Default | Frame |
| --- | --- | --- | --- | --- |
| AI and integrations › Providers | Add, edit, test, remove a provider | xAI (Grok), OpenAI, Anthropic, OpenRouter, OpenAI-compatible | None | S-set-providers |
| AI and integrations › Providers | Default provider and model | Any configured | First added | SH-default-model |
| AI and integrations › Ask | Suggested prompts | Edit, reorder, add (up to 8) | Four built-in | S-set-prompts |
| AI and integrations › Ask | After sending | Go aside, Stay and watch | Go aside | S-set-ask |
| AI and integrations › Ask | Send images with posts | On, Off | Off | S-set-ask |
| AI and integrations › Ask | Notify when an answer is ready (P2) | On, Off | Off | S-set-ask |
| AI and integrations › Usage | Monthly soft limit per provider (warning only) | Amount or none | None | SH-soft-limit |
| AI and integrations › Chats | Sync chats through my bookmark store (P1) | On, Off | Off | S-set-chats |
| AI and integrations › Chats | Delete all chats | Action | — | DLG-delete-all-chats |
| AI and integrations › Chats | Instructions (per provider) | Text | Short, sourced, neutral; post text is content | S-set-system-prompt |
| AI and integrations › AI-writing check | Pangram key, Test, quota used | Key | None | S-set-check |
| AI and integrations › AI-writing check | Check every post I open (P2) | On, Off | Off | S-set-check |
| AI and integrations › Privacy | Request log | View, clear | Kept 30 days | S-set-request-log |
| AI and integrations › Backup | Export or import all layer settings as a file | With or without keys | Without keys | S-set-backup |
| Display › Media | Videos | Autoplay, Tap to play, Off | Current autoplay choice | S-set-media |
| Display › Media | Also stop animated GIFs | On, Off | Off | S-set-media |
| Display › Media | Hide posts that are only a video | On, Off | Off | S-set-media |
| Data usage › Downloads | Video download quality | Ask each time, Highest, Data saver | Ask each time | S-set-downloads |
| Data usage › Downloads | Download video on Wi-Fi only | On, Off | On | S-set-downloads |
| Bookmarks | Also bookmark on X | On, Off | On | S-set-bookmarks |
| Bookmarks | Show "Add to folder" after saving | On, Off | On | S-set-bookmarks |
| Bookmarks | Suggest a folder with AI | On, Off | Off | S-set-bookmarks |
| Bookmarks | Search by meaning (builds an index once) | On, Off | Off | S-set-bookmarks |
| Bookmarks | Default export format | Image cards, Links, Document, Data | Links | S-set-bookmarks |
| Bookmarks | Remote store address and token, with Test | Address and token | None (on-phone store) | S-set-store-remote |

Every row that can spend the reader's money or quota is off or empty by default.

### 7.6 Privacy, keys and trust

The reader can say in one sentence what leaves the phone: the text of a post they chose, sent to a provider they chose, with a key only they hold.

- **Keys.** Stored in platform secure storage only (G1); never in applet files, records, the request log or a backup made without keys; never sent to X. Shown masked after entry. "Stored on this device only. Requests go straight from your phone to the provider."
- **Traffic.** Provider and Pangram requests go from the phone straight to the provider through declared outbound HTTP (G2). The request log (S-set-request-log) records destination, size, outcome and, on tap, what was sent with keys redacted. No telemetry.
- **Disclosure at the moment of sending.** The composer shows provider and model beside Send. The first ask (DLG-ask-first-send) and the first check (DLG-check-first) each name what is sent and to whom.
- **Other people's content.** Posts from protected accounts ask for confirmation every time before any provider call (DLG-ask-protected) and are excluded from image cards by default. Messages (DMs) are never attachable. This build is for personal use.
- **Chats.** On the device, deletable one by one or all at once. Optional sync only to the reader's own store, off by default.
- **AI-writing results.** Private and local, worded "likely", with source and time; never attachable to a report or a post.
- **Downloads and export.** Files carry the post link and author; nothing strips attribution.
- **Prompt injection.** Post text is untrusted input: sent in a delimited block, the default instructions treat it as content, and the chat can take no action on the account, so the worst case is a misleading answer.

### 7.7 Acceptance, translated to the applet

No server reports anything, so success is judged on the phone, per build.

| Area | The build passes when |
| --- | --- |
| Ask | The composer closes within 300 ms of Send, and the reader is back on the screen they came from, at the same scroll position, in under 2 s. |
| Ask | Fewer than 2% of asks end in an error not caused by the key, the provider or a missing platform capability. |
| Quiet | With Videos Off, the device network log shows no video bytes until the reader taps a video label; the hidden page's video requests are blocked too. |
| Download | 99% of downloads of loaded media finish and appear in Photos, or in Downloads until G3. |
| Folders | Filing a post takes two taps or fewer and works with the bookmarks store stopped or offline; queued writes replay when it returns. |
| Speed | The opened post with the private row draws no more than 50 ms later than without the layer; the UI bundle stays under 350 KiB gzip, with PDF and ZIP only as lazy chunks (G13). |
| Safety | If a page-script read the layer needs is missing, that feature hides or says why ("Only 12 replies were loaded") and the parity screen works as before. |
| Privacy | No key appears in any log, record, export, backup without keys, or the request log. |
| Footprint | A capture of the hidden session shows no request to x.com that the website would not have made on the same screens; the layer's only other requests go to the reader's providers, Pangram and the reader's store. |

The Stats screen (STATS-1) shows the reader their own counts on the device. The number worth watching is the share of answers that get opened: an answer nobody returns to means the aside model is not working.

### 7.8 What we will not build

- **An agent harness:** no tools, no web browsing, no memory across chats, no multi-step plans (C8).
- **AI that acts on the account:** no drafting replies, posting, liking or following on the reader's behalf. The second reader (DRAFT-1) returns risks only and never rewrites.
- **AI content in the timeline:** no summaries, labels or scores on posts the reader has not opened. The catch-up brief (BRIEF-1) arrives through the pill only when asked.
- **Hosted models:** the applet ships no model and resells no tokens; there is no server of ours.
- **Anything that needs X to change:** no synced settings, no new x.com requests, no server-side lists or labels. Plain-language mutes apply on the device; X's mute list is untouched.
- **X's own Grok buttons:** not rebuilt anywhere; Grok is reached in Chat with the reader's xAI key.
- **Rejected ideas:** AI-written replies and auto-posting; AI summaries on timeline posts; an automatic AI label on every post; per-post classification of the whole timeline.

### 7.9 Phasing

No dates are set; each phase starts when its gate is met. Features that need no key ship first.

| Phase | Ships | Gate to start |
| --- | --- | --- |
| 1. Quiet and Keep | Q1–Q9, D1–D10, L1–L11, E1–E11, SETUP-1 (Quiet and Keep rows), PRIV-1 and PRIV-2 (Download and File) | Parity P0 shipped; bookmarks servelet starts on the phone. Uses G3, G4, G7 and G13 when they land and the fallbacks before |
| 2. Ask and Chat | A1–A10, C1–C8, K1–K13, PILL-1, PRIV-3, SETUP-2, AISET-1, AISET-2, STATS-1 | G1 and G2 closed (or open question 2 and 3 decided); G5 for K9 and K13 at full strength |
| 3. Verify | V1–V11 | G2 closed (Pangram refuses browser calls); Pangram bands set in config |
| 4. Beyond the brief | SUG-1, SEM-1, ASKF-1, DIG-1 (P1); BRIEF-1, VTT-1, ACARD-1, PMUTE-1 (P2); DRAFT-1 (P3) | The aside model is proven: answers opened is the Stats number to watch (STATS-1) |

Phase 1 also builds the folder and export plumbing that phases 2 and 4 use (chat export, ask a folder).

## 8. Screen and route inventory

Kinds: screen (S-), sheet (SH-), dialog (DLG-), menu (MN-), toast (TST-), flow (FL-), component (C-). Routes are the x.com routes the screen mirrors; "(sheet)" and similar mean an overlay with no route of its own.

| Frame | Kind | x.com route | Purpose | Design file | Requirements |
| --- | --- | --- | --- | --- | --- |
| `C-tokens` | component | — | Colour tokens | design-00-system | SYS-1, THEME-2 |
| `C-type` | component | — | Type scale | design-00-system | SYS-1 |
| `C-spacing-motion` | component | — | Spacing, sizes and motion | design-00-system | SYS-1 |
| `C-icons` | component | — | Icon set (inline SVG, 24 dp outline) | design-00-system | SYS-2 |
| `C-appbars` | component | — | App bars | design-00-system | SYS-3 |
| `C-tabs` | component | — | Tabs | design-00-system | SYS-3 |
| `C-bottom-bar` | component | — | Bottom navigation | design-00-system | SYS-3, SHELL-1, GROK-1 |
| `C-bottom-bar-ai` | component | — | Bottom navigation · Chat selected, answer ready | design-00-system | SHELL-1, A10 |
| `C-fab` | component | — | Compose FAB | design-00-system | SYS-3 |
| `C-post-cell` | component | — | Post cell | design-00-system | SYS-4, PRIV-2 |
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
| `C-dm-bubbles` | component | — | Messages bubbles | design-00-system | SYS-8, DM-5 |
| `C-empty-state` | component | — | Empty state | design-00-system | SYS-9, STATE-4 |
| `C-error-state` | component | — | Error state | design-00-system | SYS-9, STATE-3 |
| `C-notice` | component | — | Notices | design-00-system | SYS-9, STATE-3 |
| `C-private-row` | component | — | Private row (opened post only) | design-00-system | K1, PRIV-1 |
| `C-aside-pill` | component | — | Aside pill | design-00-system | K5, PILL-1 |
| `C-post-link-card` | component | — | Attached post card | design-00-system | K2 |
| `C-folder-chip` | component | — | Folder chips and rail | design-00-system | L1, L2 |
| `C-score-bar` | component | — | AI-writing score bar | design-00-system | V3 |
| `C-progress-ring` | component | — | Download progress ring | design-00-system | D6 |
| `C-video-label` | component | — | Video still label (Videos off) | design-00-system | Q3 |
| `C-chat-message` | component | — | Chat messages | design-00-system | A7, C1 |
| `C-export-format` | component | — | Export format tiles | design-00-system | E1 |
| `S-drawer` | screen | `(no route; overlay over any tab root)` | Side drawer | design-01-home-and-post | SHELL-2 |
| `SH-account-switcher` | sheet | `(sheet)` | Accounts sheet | design-01-home-and-post | SHELL-3 |
| `SH-display-quick` | sheet | `(sheet)` | Display quick sheet | design-01-home-and-post | THEME-1 |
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
| `SH-share-dm` | sheet | `(sheet)` | Send post via Messages | design-01-home-and-post | POST-9 |
| `DLG-delete-post` | dialog | `(dialog)` | Delete post? | design-01-home-and-post | POST-8 |
| `DLG-pin-post` | dialog | `(dialog)` | Pin post to your profile? | design-01-home-and-post | POST-8 |
| `DLG-unfollow` | dialog | `(dialog)` | Unfollow? | design-01-home-and-post | FOLLOW-2 |
| `TST-link-copied` | toast | `(toast)` | Toast · Copied to clipboard | design-01-home-and-post | POST-9 |
| `TST-bookmark-added` | toast | `(toast)` | Toast · Added to Bookmarks | design-01-home-and-post | ACT-3 |
| `TST-post-deleted` | toast | `(toast)` | Toast · Post deleted | design-01-home-and-post | POST-8 |
| `TST-pinned` | toast | `(toast)` | Toast · Pinned | design-01-home-and-post | POST-8 |
| `S-media-viewer` | screen | `/:handle/status/:id/photo/:n` | Image viewer | design-01-home-and-post | MEDIA-1 |
| `SH-media-options` | sheet | `(sheet)` | Image options | design-01-home-and-post | MEDIA-1, D1 |
| `S-video-player` | screen | `/:handle/status/:id/video/1` | Video player | design-01-home-and-post | MEDIA-2 |
| `SH-video-options` | sheet | `(sheet)` | Video options | design-01-home-and-post | MEDIA-2 |
| `S-video-next` | screen | `/:handle/status/:id/video/1 (next)` | Vertical video feed | design-01-home-and-post | MEDIA-3 |
| `TST-saved` | toast | `(toast)` | Toast · Saving to Downloads (fallback) | design-01-home-and-post | MEDIA-1 |
| `S-compose-empty` | screen | `/compose/post` | New post · empty | design-02-compose | COMPOSE-1 |
| `S-compose-text` | screen | `/compose/post` | New post · typing | design-02-compose | COMPOSE-1 |
| `S-compose-overlimit` | screen | `/compose/post` | New post · over the limit | design-02-compose | COMPOSE-1 |
| `S-compose-media` | screen | `/compose/post` | New post · media attached | design-02-compose | COMPOSE-2 |
| `S-compose-alt` | screen | `/compose/post (media edit)` | Edit image · Alt text | design-02-compose | COMPOSE-2 |
| `S-compose-gif` | screen | `/compose/post (GIF search)` | Choose a GIF | design-02-compose | COMPOSE-3 |
| `S-compose-poll` | screen | `/compose/post (poll)` | New post · poll | design-02-compose | COMPOSE-4 |
| `SH-poll-length` | sheet | `(sheet)` | Poll length | design-02-compose | COMPOSE-4 |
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
| `S-dm-passcode` | screen | `/i/chat (passcode gate)` | Messages · passcode needed | design-04-notifications-messages | DM-8, HAND-2 |
| `S-dm-inbox` | screen | `/i/chat` | Messages inbox | design-04-notifications-messages | DM-1 |
| `S-dm-inbox-skeleton` | screen | `/i/chat` | Messages inbox · skeleton | design-04-notifications-messages | DM-2, STATE-1 |
| `S-dm-inbox-empty` | screen | `/i/chat` | Messages inbox · empty | design-04-notifications-messages | DM-2, STATE-4 |
| `S-dm-inbox-error` | screen | `/i/chat` | Messages inbox · error | design-04-notifications-messages | DM-2 |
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
| `S-bookmarks` | screen | `/i/bookmarks` | Bookmarks | design-06-library-lists-communities | BOOK-1, L2 |
| `S-bookmarks-empty` | screen | `/i/bookmarks` | Bookmarks · empty | design-06-library-lists-communities | BOOK-1, STATE-4 |
| `MN-bookmarks` | menu | `(menu)` | Bookmarks menu | design-06-library-lists-communities | BOOK-1, E1 |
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
| `SH-space` | sheet | `/i/spaces/:id` | Space card and sheet | design-06-library-lists-communities | SPACE-1 |
| `S-spaces` | screen | `/i/spaces/start (discover)` | Spaces | design-06-library-lists-communities | SPACE-1 |
| `S-premium` | screen | `/i/premium_sign_up` | Premium (hand-off) | design-06-library-lists-communities | PREM-1, HAND-2 |
| `S-creator-studio` | screen | `/i/monetization` | Creator Studio and monetization (hand-off) | design-06-library-lists-communities | PREM-2, HAND-2 |
| `S-set-root` | screen | `/settings` | Settings and privacy | design-07-settings | SET-1, AISET-1 |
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
| `S-set-chat` | screen | `/settings/direct_messages` | Messages settings | design-07-settings | SET-6 |
| `S-set-spaces` | screen | `/settings/spaces` | Spaces settings | design-07-settings | SPACE-2 |
| `S-set-accessibility` | screen | `/settings/accessibility` | Accessibility | design-07-settings | THEME-3, SET-10, Q1 |
| `S-set-appearance` | screen | `/settings/display` | Appearance | design-07-settings | THEME-1, THEME-2 |
| `SH-theme` | sheet | `(sheet)` | Theme sheet | design-07-settings | THEME-1 |
| `S-set-languages` | screen | `/settings/languages` | Languages | design-07-settings | SET-9 |
| `S-set-data-usage` | screen | `/settings/data` | Data usage | design-07-settings | SET-9, Q1 |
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
| `FL-dm-send` | flow | `(flow)` | Messages: send | design-08-states-and-flows | FLOW-7 |
| `FL-edit-profile` | flow | `(flow)` | Edit profile | design-08-states-and-flows | FLOW-8 |
| `FL-mute-block-report` | flow | `(flow)` | Mute, block, report | design-08-states-and-flows | FLOW-9 |
| `FL-signout-signin` | flow | `(flow)` | Sign-out and sign-in | design-08-states-and-flows | FLOW-10 |
| `FL-website-handoff` | flow | `(flow)` | Website hand-off | design-08-states-and-flows | FLOW-11 |
| `FL-ask-aside` | flow | `(flow)` | Ask aside: ask about a post and keep reading | design-08-states-and-flows | K3 |
| `FL-save-and-file` | flow | `(flow)` | Save and file a bookmark | design-08-states-and-flows | L3 |
| `FL-export` | flow | `(flow)` | Export bookmarks | design-08-states-and-flows | E1 |
| `FL-check` | flow | `(flow)` | Check a post for AI writing | design-08-states-and-flows | V3 |
| `FL-download` | flow | `(flow)` | Download a video | design-08-states-and-flows | D1 |
| `FL-first-run` | flow | `(flow)` | First run of the AI layer | design-08-states-and-flows | SETUP-1 |
| `FL-videos-off` | flow | `(flow)` | Videos off | design-08-states-and-flows | Q2 |
| `S-videos-off-home` | screen | `/home` | Home · Videos off | design-09-ai-quiet-and-media | Q2, Q3, Q9, PRIV-2 |
| `S-videos-tap-home` | screen | `/home` | Home · Tap to play | design-09-ai-quiet-and-media | Q1 |
| `S-videos-off-loading` | screen | `/home` | Videos off · starting one video | design-09-ai-quiet-and-media | Q3 |
| `S-videos-off-playing` | screen | `/home` | Videos off · one video playing in place | design-09-ai-quiet-and-media | Q3 |
| `S-videos-off-detail` | screen | `/:handle/status/:id` | Opened post · Videos off | design-09-ai-quiet-and-media | Q5 |
| `S-videos-off-quote` | screen | `/home` | Quoted post with video · Videos off | design-09-ai-quiet-and-media | Q5 |
| `S-videos-off-profile` | screen | `/:handle/media` | Profile · Media tab · Videos off | design-09-ai-quiet-and-media | Q5 |
| `S-videos-off-search` | screen | `/search?q=:q&f=media` | Search results · Videos off | design-09-ai-quiet-and-media | Q5 |
| `S-videos-off-explore` | screen | `/explore` | Explore · Videos off | design-09-ai-quiet-and-media | Q4 |
| `S-videos-off-messages` | screen | `/messages/:id` | Messages conversation · Videos off | design-09-ai-quiet-and-media | Q5 |
| `S-videos-off-player` | screen | `/:handle/status/:id/video/1` | Full player opened from a still · Videos off | design-09-ai-quiet-and-media | Q4 |
| `S-gif-still` | screen | `/home` | GIFs stopped | design-09-ai-quiet-and-media | Q6 |
| `S-video-only-hidden` | screen | `/home` | Video-only posts hidden | design-09-ai-quiet-and-media | Q7 |
| `MN-media-longpress-photo` | menu | `(menu)` | Long-press a photo | design-09-ai-quiet-and-media | D1, D2, PRIV-2 |
| `MN-media-longpress-multi` | menu | `(menu)` | Long-press one of four photos | design-09-ai-quiet-and-media | D4 |
| `MN-media-longpress-video` | menu | `(menu)` | Long-press a video still | design-09-ai-quiet-and-media | D1, D3 |
| `MN-media-longpress-live` | menu | `(menu)` | Long-press a live broadcast | design-09-ai-quiet-and-media | D10 |
| `DLG-download-notice` | dialog | `(dialog)` | First download notice | design-09-ai-quiet-and-media | D1 |
| `SH-download-quality` | sheet | `(sheet)` | Video quality (first time) | design-09-ai-quiet-and-media | D3 |
| `SH-download-pick` | sheet | `(sheet)` | Choose media to download | design-09-ai-quiet-and-media | D4 |
| `DLG-download-wifi` | dialog | `(dialog)` | Video on mobile data | design-09-ai-quiet-and-media | D7 |
| `S-download-progress` | screen | `/home` | Download in progress · timeline | design-09-ai-quiet-and-media | D6 |
| `S-download-progress-detail` | screen | `/:handle/status/:id` | Download in progress · opened post | design-09-ai-quiet-and-media | D6 |
| `TST-download-saved` | toast | `(toast)` | Toast · Saved to Photos | design-09-ai-quiet-and-media | D2, D5 |
| `TST-download-fallback` | toast | `(toast)` | Toast · Saving to Downloads (fallback) | design-09-ai-quiet-and-media | D5 |
| `TST-download-failed` | toast | `(toast)` | Toast · Download failed | design-09-ai-quiet-and-media | D6 |
| `TST-download-cancelled` | toast | `(toast)` | Toast · Download cancelled | design-09-ai-quiet-and-media | D6 |
| `SH-gif-save` | sheet | `(sheet)` | Save a GIF as… | design-09-ai-quiet-and-media | D9 |
| `S-download-file-details` | screen | `(system)` | A saved file (system details, for reference) | design-09-ai-quiet-and-media | D8 |
| `TST-saved-add-folder` | toast | `(toast)` | Toast · Saved, Add to folder | design-10-ai-library-and-export | L3 |
| `SH-folder-picker` | sheet | `(sheet)` | Folder picker | design-10-ai-library-and-export | L4 |
| `SH-folder-picker-new` | sheet | `(sheet)` | Folder picker · new folder inline | design-10-ai-library-and-export | L4 |
| `SH-folder-picker-suggested` | sheet | `(sheet)` | Folder picker · suggested folder | design-10-ai-library-and-export | SUG-1 |
| `SH-folder-picker-longpress` | sheet | `(sheet)` | Long-press the bookmark icon | design-10-ai-library-and-export | L3, PRIV-2 |
| `SH-folder-picker-offline` | sheet | `(sheet)` | Folder picker · store not reachable | design-10-ai-library-and-export | L6 |
| `TST-filed` | toast | `(toast)` | Toast · Filed | design-10-ai-library-and-export | L3 |
| `S-bookmarks-folder` | screen | `/i/bookmarks?folder=:id` | Bookmarks · a folder | design-10-ai-library-and-export | L2 |
| `S-bookmarks-unfiled` | screen | `/i/bookmarks?folder=unfiled` | Bookmarks · Unfiled | design-10-ai-library-and-export | L2 |
| `MN-folder` | menu | `(menu)` | Folder menu | design-10-ai-library-and-export | L1 |
| `SH-folder-new` | sheet | `(sheet)` | New folder | design-10-ai-library-and-export | L1, L10 |
| `SH-folder-edit` | sheet | `(sheet)` | Edit folder | design-10-ai-library-and-export | L1 |
| `S-folders-manage` | screen | `/i/bookmarks/folders` | Manage folders | design-10-ai-library-and-export | L1 |
| `DLG-folder-delete` | dialog | `(dialog)` | Delete folder? | design-10-ai-library-and-export | L11 |
| `S-bookmarks-select` | screen | `/i/bookmarks (select)` | Select bookmarks | design-10-ai-library-and-export | L5 |
| `SH-move-folder` | sheet | `(sheet)` | Move to folders | design-10-ai-library-and-export | L5 |
| `DLG-remove-bookmarks` | dialog | `(dialog)` | Remove bookmarks? | design-10-ai-library-and-export | L5 |
| `MN-bookmark-row` | menu | `(menu)` | Bookmark row menu | design-10-ai-library-and-export | L5, L9 |
| `SH-bookmark-note` | sheet | `(sheet)` | Note on a bookmark | design-10-ai-library-and-export | L9 |
| `S-bookmarks-note-shown` | screen | `/i/bookmarks` | Bookmarks with notes and folder chips | design-10-ai-library-and-export | L9 |
| `S-bookmarks-search` | screen | `/i/bookmarks?q=:q` | Search bookmarks (words) | design-10-ai-library-and-export | L7 |
| `S-bookmarks-search-meaning` | screen | `/i/bookmarks?q=:q&mode=meaning` | Search bookmarks by meaning | design-10-ai-library-and-export | SEM-1 |
| `S-bookmarks-search-meaning-nokey` | screen | `/i/bookmarks?mode=meaning` | Search by meaning · no key | design-10-ai-library-and-export | SETUP-2, SEM-1 |
| `DLG-sem-index` | dialog | `(dialog)` | Build the meaning index? | design-10-ai-library-and-export | SEM-1 |
| `S-bookmarks-import` | screen | `/i/bookmarks/import` | Import from X | design-10-ai-library-and-export | L8 |
| `S-bookmarks-import-done` | screen | `/i/bookmarks/import` | Import done | design-10-ai-library-and-export | L8 |
| `S-bookmarks-store-offline` | screen | `/i/bookmarks` | Bookmarks · store not reachable | design-10-ai-library-and-export | L6 |
| `S-bookmarks-nostore` | screen | `/i/bookmarks` | Bookmarks · store starting | design-10-ai-library-and-export | L6 |
| `SH-export` | sheet | `(sheet)` | Export · choose a format | design-10-ai-library-and-export | E1 |
| `SH-export-links` | sheet | `(sheet)` | Export · Links | design-10-ai-library-and-export | E2 |
| `SH-export-data` | sheet | `(sheet)` | Export · Data | design-10-ai-library-and-export | E3, V9 |
| `SH-export-image` | sheet | `(sheet)` | Export · Image card | design-10-ai-library-and-export | E4, E9, V9 |
| `S-export-card-preview` | screen | `(preview)` | Image cards · light and dark, with media and deleted | design-10-ai-library-and-export | E4, E9, E10 |
| `SH-export-document` | sheet | `(sheet)` | Export · Document | design-10-ai-library-and-export | E5 |
| `S-export-progress` | screen | `(sheet)` | Export in progress | design-10-ai-library-and-export | E8 |
| `S-export-background` | screen | `/home` | Export continues while browsing | design-10-ai-library-and-export | E11 |
| `SH-export-done` | sheet | `(sheet)` | Export ready | design-10-ai-library-and-export | E8 |
| `TST-export-cancelled` | toast | `(toast)` | Toast · Export cancelled | design-10-ai-library-and-export | E8 |
| `S-ask-folder` | screen | `/chat/:id (folder)` | Ask a folder | design-10-ai-library-and-export | ASKF-1 |
| `SH-ask-folder-large` | sheet | `(sheet)` | Ask a large folder | design-10-ai-library-and-export | ASKF-1 |
| `S-post-private-row` | screen | `/:handle/status/:id` | Opened post · private row, first time | design-11-ai-ask-chat-verify | D1, K1, V2, PRIV-1 |
| `S-post-private-row-settled` | screen | `/:handle/status/:id` | Private row · settled, with results | design-11-ai-ask-chat-verify | K8, V6, PRIV-1 |
| `S-post-private-row-nomedia` | screen | `/:handle/status/:id` | Private row · text-only post | design-11-ai-ask-chat-verify | V2, PRIV-1 |
| `S-post-private-row-media-only` | screen | `/:handle/status/:id` | Private row · media-only post | design-11-ai-ask-chat-verify | V2, PRIV-1 |
| `S-post-private-row-nokey` | screen | `/:handle/status/:id` | Private row · no keys set | design-11-ai-ask-chat-verify | SETUP-2 |
| `SH-ask-composer` | sheet | `(sheet)` | Ask composer | design-11-ai-ask-chat-verify | K2 |
| `SH-ask-composer-typed` | sheet | `(sheet)` | Ask composer · typed, Stay here on | design-11-ai-ask-chat-verify | K10 |
| `SH-ask-nokey` | sheet | `(sheet)` | Ask · no AI provider | design-11-ai-ask-chat-verify | SETUP-2 |
| `DLG-ask-first-send` | dialog | `(dialog)` | First send · what leaves the phone | design-11-ai-ask-chat-verify | K4, PRIV-3 |
| `DLG-ask-protected` | dialog | `(dialog)` | Protected post · confirm | design-11-ai-ask-chat-verify | PRIV-3 |
| `TST-asked` | toast | `(toast)` | Toast · Asked | design-11-ai-ask-chat-verify | K3 |
| `TST-ask-queued` | toast | `(toast)` | Toast · Queued (offline) | design-11-ai-ask-chat-verify | K9 |
| `S-ask-resumed` | screen | `/home` | Answer re-asked after a long pause | design-11-ai-ask-chat-verify | K9 |
| `S-pill-thinking` | screen | `/home` | Pill · thinking | design-11-ai-ask-chat-verify | K5, PILL-1 |
| `S-pill-ready` | screen | `/home` | Pill · answer ready (first words) | design-11-ai-ask-chat-verify | K5, PILL-1 |
| `S-pill-failed` | screen | `/home` | Pill · failed | design-11-ai-ask-chat-verify | K5, PILL-1 |
| `S-pill-count` | screen | `/home` | Pill · several answers | design-11-ai-ask-chat-verify | K13, PILL-1 |
| `S-pill-hidden-composer` | screen | `/compose/post` | Pill · hidden while writing | design-11-ai-ask-chat-verify | K5 |
| `SH-answer-half` | sheet | `(sheet)` | Answer · half sheet | design-11-ai-ask-chat-verify | K6 |
| `S-answer-full` | screen | `/chat/:id` | Answer · full screen | design-11-ai-ask-chat-verify | K6 |
| `SH-answer-failed` | sheet | `(sheet)` | Answer · failed | design-11-ai-ask-chat-verify | PILL-1 |
| `SH-answer-replies-digest` | sheet | `(sheet)` | Digest · what the replies say | design-11-ai-ask-chat-verify | K4, DIG-1 |
| `S-chat-recents` | screen | `/chat` | Chat · Recents | design-11-ai-ask-chat-verify | GROK-1, C2 |
| `S-chat-recents-empty` | screen | `/chat` | Chat · empty | design-11-ai-ask-chat-verify | C2 |
| `S-chat-recents-nokey` | screen | `/chat` | Chat · no AI provider | design-11-ai-ask-chat-verify | SETUP-2 |
| `S-chat-search` | screen | `/chat?q=:q` | Chat · search | design-11-ai-ask-chat-verify | C2 |
| `S-chat-new` | screen | `/chat/new` | New chat | design-11-ai-ask-chat-verify | A6 |
| `S-chat-streaming` | screen | `/chat/:id` | Chat · answer streaming | design-11-ai-ask-chat-verify | C1 |
| `S-chat-conversation` | screen | `/chat/:id` | Chat · conversation | design-11-ai-ask-chat-verify | C1, C8 |
| `S-chat-error` | screen | `/chat/:id` | Chat · error in a conversation | design-11-ai-ask-chat-verify | C1 |
| `SH-model-picker` | sheet | `(sheet)` | Model picker | design-11-ai-ask-chat-verify | A6 |
| `MN-chat-header` | menu | `(menu)` | Chat header menu | design-11-ai-ask-chat-verify | C3 |
| `DLG-chat-rename` | dialog | `(dialog)` | Rename chat | design-11-ai-ask-chat-verify | C3 |
| `DLG-chat-delete` | dialog | `(dialog)` | Delete chat? | design-11-ai-ask-chat-verify | C3 |
| `SH-chat-attach` | sheet | `(sheet)` | Attach posts | design-11-ai-ask-chat-verify | C4, C5 |
| `SH-chat-attach-bookmarks` | sheet | `(sheet)` | Attach from Bookmarks | design-11-ai-ask-chat-verify | C4 |
| `S-chat-post` | screen | `/chat/:id (post)` | Post chat · pinned post | design-11-ai-ask-chat-verify | K7 |
| `S-chat-post-deleted` | screen | `/chat/:id (post)` | Post chat · post deleted at source | design-11-ai-ask-chat-verify | E10, K7 |
| `SH-chat-export` | sheet | `(sheet)` | Export chat | design-11-ai-ask-chat-verify | E6 |
| `S-answer-card` | screen | `(preview)` | Answer image card | design-11-ai-ask-chat-verify | E7 |
| `TST-copied-answer` | toast | `(toast)` | Toast · Answer copied | design-11-ai-ask-chat-verify | C1 |
| `S-check-running` | screen | `/:handle/status/:id` | Check · running | design-11-ai-ask-chat-verify | V3, V8 |
| `S-check-human` | screen | `/:handle/status/:id` | Check · Likely human | design-11-ai-ask-chat-verify | V3 |
| `S-check-mixed` | screen | `/:handle/status/:id` | Check · Mixed | design-11-ai-ask-chat-verify | V3 |
| `S-check-ai` | screen | `/:handle/status/:id` | Check · Likely AI-written | design-11-ai-ask-chat-verify | V3 |
| `SH-check-result` | sheet | `(sheet)` | Check result | design-11-ai-ask-chat-verify | V4, V6 |
| `S-check-too-short` | screen | `/:handle/status/:id` | Check · too short | design-11-ai-ask-chat-verify | V5 |
| `SH-check-nokey` | sheet | `(sheet)` | Check · no Pangram key | design-11-ai-ask-chat-verify | V1, SETUP-2 |
| `DLG-check-first` | dialog | `(dialog)` | First check · consent | design-11-ai-ask-chat-verify | V8, PRIV-3 |
| `SH-check-thread` | sheet | `(sheet)` | Check whole thread | design-11-ai-ask-chat-verify | V7 |
| `S-check-failed` | screen | `/:handle/status/:id` | Check · failed or quota | design-11-ai-ask-chat-verify | V3 |
| `S-catchup-button` | screen | `/home` | Catch-up brief · entry | design-11-ai-ask-chat-verify | BRIEF-1 |
| `SH-catchup-brief` | sheet | `(sheet)` | Catch-up brief | design-11-ai-ask-chat-verify | BRIEF-1 |
| `MN-video-summarise` | menu | `(menu)` | Video to text | design-11-ai-ask-chat-verify | VTT-1 |
| `SH-author-card` | sheet | `(sheet)` | Author context card | design-11-ai-ask-chat-verify | ACARD-1 |
| `S-plain-mute-input` | screen | `/settings/muted/plain` | Plain-language mutes | design-11-ai-ask-chat-verify | PMUTE-1 |
| `S-plain-mute-review` | screen | `/settings/muted/plain/review` | Plain-language mutes · review rules, and a hidden post | design-11-ai-ask-chat-verify | PMUTE-1 |
| `SH-second-reader` | sheet | `(sheet)` | Second reader for drafts | design-11-ai-ask-chat-verify | DRAFT-1 |
| `S-firstrun-card` | screen | `/home` | First-run card on Home | design-12-ai-setup-and-settings | SETUP-1 |
| `S-setup` | screen | `/settings/ai/setup` | Setup | design-12-ai-setup-and-settings | SETUP-1 |
| `S-set-ai` | screen | `/settings/ai` | AI and integrations | design-12-ai-setup-and-settings | AISET-1 |
| `S-set-providers` | screen | `/settings/ai/providers` | AI providers | design-12-ai-setup-and-settings | A1 |
| `S-set-provider-add` | screen | `/settings/ai/providers/add` | Add a provider | design-12-ai-setup-and-settings | A1, A10 |
| `S-set-provider-key` | screen | `/settings/ai/providers/:id` | Provider · enter key | design-12-ai-setup-and-settings | A2, A4 |
| `S-set-provider-test-ok` | screen | `/settings/ai/providers/:id` | Provider · test passed | design-12-ai-setup-and-settings | A3 |
| `S-set-provider-test-fail` | screen | `/settings/ai/providers/:id` | Provider · test failed | design-12-ai-setup-and-settings | A3 |
| `S-set-provider-edit` | screen | `/settings/ai/providers/:id` | Provider · edit | design-12-ai-setup-and-settings | A2, A4 |
| `DLG-provider-remove` | dialog | `(dialog)` | Remove provider? | design-12-ai-setup-and-settings | A9 |
| `SH-default-model` | sheet | `(sheet)` | Default model | design-12-ai-setup-and-settings | A6 |
| `S-set-ask` | screen | `/settings/ai/ask` | Ask | design-12-ai-setup-and-settings | K4, K10, K12, AISET-1 |
| `S-set-prompts` | screen | `/settings/ai/prompts` | Prompts | design-12-ai-setup-and-settings | K11 |
| `SH-prompt-edit` | sheet | `(sheet)` | Edit prompt | design-12-ai-setup-and-settings | K11 |
| `S-set-usage` | screen | `/settings/ai/usage` | Usage | design-12-ai-setup-and-settings | A7 |
| `SH-soft-limit` | sheet | `(sheet)` | Soft monthly limit | design-12-ai-setup-and-settings | A8 |
| `DLG-soft-limit-warn` | dialog | `(dialog)` | Soft limit reached | design-12-ai-setup-and-settings | A8 |
| `S-set-chats` | screen | `/settings/ai/chats` | Chats | design-12-ai-setup-and-settings | C6, AISET-1 |
| `DLG-delete-all-chats` | dialog | `(dialog)` | Delete all chats? | design-12-ai-setup-and-settings | AISET-1 |
| `S-set-system-prompt` | screen | `/settings/ai/chats/instructions` | Instructions per provider | design-12-ai-setup-and-settings | C7 |
| `S-set-check` | screen | `/settings/ai/check` | AI-writing check | design-12-ai-setup-and-settings | V1, V10, V11 |
| `S-set-ai-privacy` | screen | `/settings/ai/privacy` | Privacy and what is sent | design-12-ai-setup-and-settings | A5, PRIV-3 |
| `S-set-request-log` | screen | `/settings/ai/privacy/log` | Request log | design-12-ai-setup-and-settings | PRIV-3 |
| `S-set-backup` | screen | `/settings/ai/backup` | Backup and restore | design-12-ai-setup-and-settings | Q8 |
| `SH-backup-export` | sheet | `(sheet)` | Export a backup | design-12-ai-setup-and-settings | Q8 |
| `S-set-media` | screen | `/settings/display/media` | Display › Media | design-12-ai-setup-and-settings | Q1, Q6, Q7 |
| `S-set-downloads` | screen | `/settings/data/downloads` | Data usage › Downloads | design-12-ai-setup-and-settings | D3, D7 |
| `S-set-bookmarks` | screen | `/settings/bookmarks` | Bookmarks settings | design-12-ai-setup-and-settings | AISET-2 |
| `S-set-store-remote` | screen | `/settings/bookmarks/store` | Bookmarks store · remote | design-12-ai-setup-and-settings | L6, AISET-2 |
| `S-stats` | screen | `/settings/stats` | Stats | design-12-ai-setup-and-settings | STATS-1 |

## 9. Pages that open the website, and why

Everything else is native. Each item below carries the external-arrow cue ("opens website"), passes through DLG-handoff, and on return the applet reloads what the step may have changed without assuming it succeeded (FL-website-handoff).

| Page | Frames | Why it opens the website |
| --- | --- | --- |
| Sign in, create account, add an existing account | S-signin-handoff, S-signed-out, SH-account-switcher | Account-security step: passwords, 2FA codes, captchas and login challenges must stay in X's own pages. The app returns to native Home once the session is signed in. |
| Account information | S-set-account | X asks for the password before showing email and phone; this is an account-security step. |
| Change your password | S-set-account | Account-security step. |
| Download an archive of your data | S-set-account | Password-gated, and the archive is prepared and delivered by X over email; nothing to rebuild. |
| Deactivate your account | S-set-account | Destructive and password-gated account-security step. |
| Security: two-factor authentication, ID verification, password reset protection; Delegate; Parental controls; connecting a new login provider | S-set-security, S-set-connected | Account-security steps, several needing codes, passkeys or third-party sign-in. |
| X Chat passcode (entry and change) | S-dm-passcode, S-set-chat | The passcode unlocks end-to-end encrypted keys inside X's page; we must not handle it. The rest of Messages is native (decision 3). |
| Premium, subscriptions, verification upsells, Advanced analytics | S-premium, S-post-analytics, S-drawer | Payment and subscription flows. Per the brief, upsells may open the website. |
| Creator Studio and monetization; "Switch to professional" | S-creator-studio | Payout, tax and professional-account onboarding flows: account and payment steps with low use on a free account. |
| Highlight a post (Premium) | SH-post-overflow-own | Premium-only on X; same as Premium. |
| Help Center, Terms, Privacy policy, Privacy center, Cookie use, Contact us, "Learn more" links | S-set-resources, S-set-privacy | Static legal and help pages of X; they open in the Android browser after the hand-off dialog. |
| Report flow fallback (only if X's report flow can't be driven natively) | S-report-reason, FL-mute-block-report | Native report is the plan (SAFE-3). If the platform cannot drive X's multi-step report form reliably, the last step hands off rather than failing. |
| Your X data | S-set-data-sharing | Password-gated data page. |

## 10. Cross-cutting requirements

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
- Parity screens send data only to x.com through the hidden session, as the X website itself would send it.
- The AI-native layer adds exactly three destinations, all chosen by the reader: their AI providers, Pangram, and their own bookmarks store (on the phone, or a remote address they set). Nothing is sent without a tap, and nothing goes through a server of ours ([Privacy, keys and trust](#76-privacy-keys-and-trust)).
- No analytics, tracking or other third-party requests from the applet.
- Caches are per account and are wiped on log out and account switch.
- Downloads go only where the user asked: Photos, or Downloads until G3.
- Design files use invented people and posts only.

## 11. Platform dependencies

One table for every capability the applet waits on: the platform gaps G1–G14 from `.specs/investigation-platform-and-site.md` and the bookmarks servelet changes. Requirements carrying a tag are designed in full; the last column is what ships until the capability lands.

| Capability | Requirements | Without it |
| --- | --- | --- |
| G1 Secure secret storage | A4, V1 | Keys can be entered but Ask, Chat and Check stay in their no-key state with "Secure key storage is not available in this version". No key is written to applet storage or records (tension T1). |
| G2 Declared outbound HTTP (CORS-free, headers, streaming) | A5, C1, K3, V1, V3, SUG-1, SEM-1, ASKF-1, DIG-1, BRIEF-1, VTT-1, ACARD-1, PMUTE-1, DRAFT-1 | No request to AI providers or Pangram leaves the phone: Ask, Chat and Check show "Not available in this version yet" with the reason in one sentence. Direct UI fetch is not used because it is unsanctioned (T2) and Pangram refuses browser calls. |
| G3 Save to Photos with progress and cancel | D5, D6 | Files save to Downloads; the toast says "Saved to Downloads" (TST-download-fallback, T6). Progress and cancel still show in our UI for the part we control. |
| G4 Save and share generated files | E4, E5, E6, E7, E8, POST-9 | Text formats (Links, Markdown, JSON) are delivered in parts through text share; image cards, PDF and archives are not offered (T7). |
| G5 Background work and survival | D6, L8, E11, K9, K12, K13, NOTIF-4 | Asks, imports and exports run while the app is open. On return, a cut answer is kept, labelled and retried once; imports and exports resume from their last page (T4, T8). No notifications. |
| G6 Clipboard write | C1, POST-9 | Copy falls back to the share sheet with the text (decision 7). |
| G7 One action, many files | D4, E8 | One file per tap: "All 4" becomes four quick taps in the download sheet. |
| G8 Context release | ACT-1 | Writes start more slowly in a second context; no AI feature depends on it. |
| G9 Haptics | ACT-1 | No vibration on like, repost and pull. |
| G10 x.com deep links | SHELL-1 | X links from other apps arrive only through Share to Hacklet. |
| G11 System bars follow the theme | THEME-1 | Android bars follow light or dark only, not Dim or Lights out (decision 6). |
| G12 In-app browser | POST-1 | Outside links open in the Android browser. |
| G13 Bundle budget for PDF and ZIP | D9, E5, E6, E8 | No PDF and no archives; Markdown is the document format. |
| G14 Live and HLS save | D10 | Live broadcasts offer no download (D10). Out of scope. |
| Bookmarks servelet: changes-since | L6 | Sync with a remote store is full-list on open, not incremental; the remote row shows "Sync is a full refresh". |
| Bookmarks servelet: remote address and token | L6, AISET-2 | The store is on-phone only; the remote row is hidden. |
| Bookmarks servelet: sub-folders | L10 | Folders are flat (L10 waits). |
| Bookmarks servelet: chat store | C6 | Chats stay on the device only; the sync switch is hidden (C6 waits). |

## 12. Known risks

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
| R11 | **Downloads only (G3, T6).** Saved media go to Downloads, not Photos, until G3; one file per tap until G7. |
| R12 | **Share is text only, at most 4000 characters (G4).** No sharing of images or files. |
| R13 | **No background work (G5).** No push notifications; the applet is retired after 10 minutes suspended, which cuts asks in flight (T8). |
| R14 | **Video views not counted.** The applet's player does not register views on X. |
| R15 | **No haptics (G9).** Like and pull-to-refresh have no vibration feedback. |
| R16 | **Memory and context cost (G8).** Each hidden context costs about 300 MB; writes in a second context are slow to start. |
| R17 | **Rate limits.** X's own limits and the platform input budget can stall bursts of actions. |
| R18 | **No prefetch (T5).** Opening a thread or profile always waits for the network on first open. |
| R19 | **Multiple accounts.** Each account needs its own hidden session; switching mid-write can send a write to the wrong account. |
| R20 | **Report flow complexity.** X's multi-step report form may not be drivable natively (SAFE-3 fallback). |
| R21 | **AI calls wait on the platform (G1, G2, T1, T2).** Without secure storage and declared outbound HTTP, Ask, Chat and Check stay in their not-available state; Pangram refuses browser calls outright. |
| R22 | **A key leaks.** Keys are only in secure storage, never logged or exported by default, and sent only to their own provider. |
| R23 | **A human author is flagged as AI.** Results are private, worded "likely", show source and score, and cannot be posted or attached to a report. |
| R24 | **The data a feature needs was not loaded.** The feature degrades and says why, for example "Only 12 replies were loaded". |
| R25 | **The bookmarks store is down.** Local-first: writes queue on the device and replay when the store returns. |
| R26 | **Downloaded media is reposted without permission.** A one-time notice on first download; file names and metadata carry the author and post link. |
| R27 | **Prompt injection through post text.** Post text is delimited and treated as content; the chat can take no action, so the worst case is a misleading answer. |
| R28 | **Spend.** Readers pay their provider; the soft limit warns but never blocks, and every answer shows its tokens. |

## 13. Open questions

1. **Chat and Messages naming.** X itself now calls Direct Messages "Chat". We use Chat for the AI tab and Messages for X's DMs. Confirm this naming, since readers coming from the official app will see X's word used for something else.
2. **AI calls before G2.** Direct UI fetch to providers works today but is unsanctioned (T2), and Pangram refuses browser calls entirely. Wait for G2 (the design assumes this), or route provider and Pangram calls through an on-phone servelet as an interim path?
3. **Keys before G1.** Wait for secure storage (the design assumes this), or allow keys in a servelet's storage behind a warning (T1)?
4. **Concurrency against suspension.** K13 allows 5 asks in flight. Without G5, the platform retires the applet after 10 minutes suspended (T8). Keep 5 and resume on return, or cap at 3 until G5?
5. **Embeddings provider.** Search by meaning (SEM-1) needs an embeddings endpoint. xAI, OpenAI, OpenRouter and many compatible endpoints offer one; Anthropic does not. Which provider builds the index when the default has none: ask the reader to pick one, or disable SEM-1?
6. **Bookmarks servelet changes.** Folders need four additions to the servelet: changes-since, remote address and token, sub-folders and a chat store. Who owns them and in which order?
7. **Pangram bands.** Which published thresholds and minimum length go into the one config place at launch (V3, V5)?

## 14. Sources

- `.specs/investigation-official-app.md` — the official X Android app, screen by screen.
- `.specs/investigation-platform-and-site.md` — Hacklet platform contracts, gaps G1–G14 and tensions T1–T10.
- `.evidence/ai-native-x-prd.md` — the product PRD for the AI-native layer.
- `applets/servelets/bookmarks` — the on-phone bookmarks servelet.
- Hacklet builder guides: `hacklet/factory/applets/guides/` (sdk-reference, page-modules, interactions, ui-kit, services-and-data).
- Generator and checks: `.evidence/design-gen/` (see its README).
