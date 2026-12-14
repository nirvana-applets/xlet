# PRD: X applet rebuild — official parity and AI-native layer

Problem id: `x-applet-rebuild` · Spirit animal: 🦉 Owl · Status: draft for review

Design files: [`.specs/design-index.html`](.specs/design-index.html) (502 frames: 44 component, 296 screen, 68 sheet, 15 menu, 32 dialog, 29 toast, 18 flow). Every frame caption lists the requirement ids below, and every requirement lists its frames.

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

Requirements: 262 (P0 183, P1 65, P2 13, P3 1). Parity: 159 (P0 114, P1 41, P2 4, P3 0). AI-native layer: 103 (P0 69, P1 24, P2 9, P3 1).

### Feature map

Every feature in this PRD, by area. Parity requirements are in section 6; AI-native ones in section 7.4.

| Area | Layer | Requirements | Ids |
| --- | --- | --- | --- |
| Design system and components | Parity | 12 | SYS-1, SYS-2, SYS-3, SYS-4, SYS-5, SYS-6, SYS-7, SYS-8, SYS-9, SYS-10, SYS-11, SYS-12 |
| Themes | Parity | 3 | THEME-1, THEME-2, THEME-3 |
| App shell, drawer and accounts | Parity | 6 | SHELL-1, SHELL-2, SHELL-3, SHELL-4, SHELL-5, SHELL-6 |
| Home timelines | Parity | 7 | HOME-1, HOME-2, HOME-3, HOME-4, HOME-5, HOME-6, HOME-7 |
| Post detail, threads and post menus | Parity | 15 | POST-1, POST-2, POST-3, POST-4, POST-5, POST-6, POST-7, POST-8, POST-9, POST-10, POST-11, POST-12, POST-13, POST-14, POST-15 |
| Media viewer and video | Parity | 4 | MEDIA-1, MEDIA-2, MEDIA-3, MEDIA-4 |
| Engagement writes | Parity | 7 | ACT-1, ACT-2, ACT-3, ACT-4, ACT-5, ACT-6, ACT-7 |
| Composer | Parity | 11 | COMPOSE-1, COMPOSE-2, COMPOSE-3, COMPOSE-4, COMPOSE-7, COMPOSE-8, COMPOSE-9, COMPOSE-10, COMPOSE-11, COMPOSE-12, COMPOSE-13 |
| Search | Parity | 4 | SEARCH-1, SEARCH-2, SEARCH-3, SEARCH-4 |
| Explore and trends | Parity | 4 | EXPL-1, EXPL-2, EXPL-3, EXPL-4 |
| Notifications | Parity | 4 | NOTIF-1, NOTIF-2, NOTIF-3, NOTIF-4 |
| Messages (Direct Messages) | Parity | 11 | DM-1, DM-2, DM-3, DM-4, DM-5, DM-6, DM-7, DM-8, DM-9, DM-10, DM-11 |
| Profile | Parity | 7 | PROF-1, PROF-2, PROF-3, PROF-4, PROF-5, PROF-6, PROF-7 |
| Follow and follower lists | Parity | 3 | FOLLOW-1, FOLLOW-2, FOLLOW-3 |
| Edit profile | Parity | 3 | EDIT-1, EDIT-2, EDIT-3 |
| Bookmarks | Parity | 1 | BOOK-1 |
| Lists | Parity | 4 | LIST-1, LIST-2, LIST-3, LIST-4 |
| Communities | Parity | 4 | COMM-1, COMM-2, COMM-3, COMM-4 |
| Spaces and Live | Parity | 3 | SPACE-1, SPACE-2, SPACE-3 |
| Chat tab (replaces Grok) | Parity | 2 | GROK-1, GROK-2 |
| Premium and creator features | Parity | 2 | PREM-1, PREM-2 |
| Mute, block and report | Parity | 4 | SAFE-1, SAFE-2, SAFE-3, SAFE-4 |
| Settings and privacy | Parity | 14 | SET-1, SET-2, SET-3, SET-4, SET-5, SET-6, SET-7, SET-8, SET-9, SET-10, SET-11, SET-12, SET-13, SET-14 |
| Sign-in, sign-out and session | Parity | 4 | AUTH-1, AUTH-2, AUTH-3, AUTH-4 |
| Loading, empty, error and offline states | Parity | 5 | STATE-1, STATE-2, STATE-3, STATE-4, STATE-5 |
| Website hand-off | Parity | 4 | HAND-1, HAND-2, HAND-3, HAND-4 |
| Primary journeys | Parity | 11 | FLOW-1, FLOW-2, FLOW-3, FLOW-4, FLOW-5, FLOW-6, FLOW-7, FLOW-8, FLOW-9, FLOW-10, FLOW-11 |
| Quiet: Videos off (Q) | AI-native | 9 | Q1, Q2, Q3, Q4, Q5, Q6, Q7, Q8, Q9 |
| Keep: Download photos and videos (D) | AI-native | 10 | D1, D2, D3, D4, D5, D6, D7, D8, D9, D10 |
| Keep: Bookmark folders (L) | AI-native | 12 | L1, L2, L3, L4, L5, L6, L7, L8, L9, L10, L11, ARCH-1 |
| Keep: Export (E) | AI-native | 11 | E1, E2, E3, E4, E5, E6, E7, E8, E9, E10, E11 |
| Ask: Providers and keys (A) | AI-native | 10 | A1, A2, A3, A4, A5, A6, A7, A8, A9, A10 |
| Ask: Chat (C) | AI-native | 8 | C1, C2, C3, C4, C5, C6, C7, C8 |
| Ask: Ask about a post (K) | AI-native | 13 | K1, K2, K3, K4, K5, K6, K7, K8, K9, K10, K11, K12, K13 |
| Ask: The aside pill | AI-native | 1 | PILL-1 |
| Verify: AI-writing check (V) | AI-native | 11 | V1, V2, V3, V4, V5, V6, V7, V8, V9, V10, V11 |
| The private row, disclosure and trust | AI-native | 4 | PRIV-1, PRIV-2, PRIV-3, PRIV-4 |
| First run, setup and no-key states | AI-native | 2 | SETUP-1, SETUP-2 |
| AI-layer settings | AI-native | 2 | AISET-1, AISET-2 |
| Stats | AI-native | 1 | STATS-1 |
| Beyond the brief | AI-native | 9 | SUG-1, SEM-1, ASKF-1, DIG-1, BRIEF-1, VTT-1, ACARD-1, PMUTE-1, DRAFT-1 |

## 2. Non-goals

- AI that acts on the account, AI content in the timeline, agents and hosted models (see [What we will not build](#78-what-we-will-not-build)).
- Mixing X's own Grok with Chat. X's Grok entries are a parity item (GROK-2, P2, tracked gap until built); Chat uses the reader's own keys (decision-0014).
- Premium-only features (edit post, longer posts, Highlights, Articles writing, undo post, custom app icons, Premium colours) beyond showing them read-only or handing off.
- Ads management (X for Professionals).

Not non-goals but tracked gaps, shown natively as "not available in this app yet" (section 6.1): listening to and hosting Spaces, audio and video calls, Creator Studio's professional tools and Automate work. Exclusions the user approved: none beyond the brief. The non-goals above that are not in the brief are agent proposals, recorded in section 5 and open to the user's correction.
- Android push notifications (decision 17), home-screen widgets and x.com deep links (G10).
- Topics (decision 9), a custom emoji picker and location tagging (decision 4).
- Signed-out browsing of X content.
- Localised UI: English-only labels in this rebuild.
- Any request X's own website would not have made; no prefetching.
- Sending payment details through our UI: payment is a website step (section 9).
- Platforms other than the Hacklet Android applet.

## 3. Principles

1. **Native look.** Every screen looks and behaves like the official X Android app: the same layout, sizes, icons in the same places, bottom navigation, drawer, sheets and gestures. The Hacklet shell menu corner is the only foreign element and every top bar leaves it free.
2. **Never the website.** The user never sees x.com except for the steps in [Pages that open the website](#9-pages-that-open-the-website-and-why): sign-in and account creation, passwords, codes and challenges, passkeys and third-party sign-in, the X Chat passcode and payment. Those controls show the external-arrow cue and pass through one confirmation dialog (DLG-handoff). The shell's own View website command is the only other way to see the page. Everything else is native or a tracked gap shown natively ("not available in this app yet").
3. **Writes through our UI, one tap one write.** Every X write starts in our own screens, from one tap, and is done through X's own control in the hidden session under the [write contract](#101-write-contract). No loop of X writes from one confirmation; store replay never writes to X.
4. **Honest pending and failure states.** A write shows at once with a pending mark and settles only on a receipt tied to that attempt. A failure rolls back and says what happened, with Retry. An unknown outcome is never shown as success and never replayed: the reader taps Check, which re-reads. Success toasts appear only after the receipt.
5. **One account at a time.** Everything private is partitioned by the verified X account; on identity loss the private UI blanks at once (decision-0011).

## 4. Themes

| Theme | Canvas | Use |
| --- | --- | --- |
| Light | #FFFFFF | Default when System resolves to light |
| Dim | #15202B | The "blue" dark theme |
| Lights out | #000000 | Default dark theme for System |
| System | — | Follows Android dark mode, using the dark theme chosen in Appearance |

- The accent is always X blue (#1D9BF0) for decoration, icons and large text. Normal-size text in blue, and text on blue fills, use tested accent-text and accent-fill tokens that pass 4.5:1 (SYS-12). There is no accent picker; the Appearance screen shows Color: Blue as a read-only row.
- System with a dark phone uses the dark theme the reader chose in Appearance, Lights out by default (decision 13, decision-0002).
- Themes are CSS-variable tokens (design-shared.css §1); every component reads tokens only.
- Theme can be changed from Settings › Appearance (S-set-appearance, SH-theme) and from the drawer's sun icon (SH-display-quick); changes apply instantly with no reload.
- The official Android app offers only light and one dark theme; Dim is added on purpose, matching x.com.
- Android status and navigation bars follow the theme background where the platform allows; until G11 closes they follow light or dark only (decision 6, a platform risk).

## 5. Decisions recorded in this PRD

Decisions 1–18 answer the open questions of the parity draft. The rows after them resolve the product PRD's open questions and settle naming. The rows marked decision-0008 to decision-0020 and the revised decision-0007 come from the review of this PRD (agent choices after review, open to the user's correction); the full records are in `.specs/decisions.md`.

| Topic | Decision |
| --- | --- |
| Error states (decision 1) | Retry only. No "View on website" in error states. |
| Profile tabs (decisions 2 and 10) | As observed: Posts, Replies and Media always; Reposts, Highlights, Articles and Videos when the profile has them. Likes on your own profile only, labelled private, and the same list as History › Likes (decision-0014). |
| X Chat passcode (decision 3) | Setup, entry and change are a website hand-off (S-dm-passcode). The rest of Messages is native; a failed census gives a native locked or unavailable state, not the website (decision-0017). |
| Emoji and location (decision 4) | No custom emoji picker; emoji come from the system keyboard. No location tagging. |
| Video views (decision 5) | Accepted: views in our player may not count on X. |
| System bars (decision 6) | Bars follow the theme background where the platform allows; a platform risk (G11). |
| Copy link (decision 7) | Falls back to the share sheet with the link as text (G6). |
| Following order (decision 8) | The site's own order; no sort control. |
| Topics (decision 9) | Out of scope. |
| Post analytics (decision 11) | A basic native screen built from data the site already returns, P1, read from the post's own analytics control (blocked until the census proves it). Advanced analytics opens the native Premium overview (decision-0015). |
| Report (decision 12, revised by decision-0015) | Native end to end, P1. If the proof fails SAFE-3 is recorded as blocked; there is no routine website fallback. |
| System theme (decision 13, aligned with decision-0002) | System with a dark phone uses the dark theme the reader chose in Appearance (Dim or Lights out), Lights out by default. |
| Spaces (decision 14) | Spaces and broadcasts render as native cards with "Listening to Spaces isn't available in this app yet", a tracked gap. No website. |
| Grok (decision 15, revised by decision-0014) | Chat (your own AI) replaces the Grok tab, as the brief says. X's own Grok entries (Explain this post, Ask on a profile, drawer Grok) are left untouched as parity items: a native Grok conversation through X's own Grok page, P2, tracked gap until built (GROK-2), never mixed with Chat. Grok models are also reachable in Chat with the reader's xAI key (A10). |
| Follow (decision 16) | P0. Its write must be proven during implementation. |
| Push notifications (decision 17) | P2 and out of this rebuild; in-app badges only. |
| Accounts (decision 18) | Switching between accounts already in the web session is native; adding an account opens the website. |
| Platform | The Hacklet Android applet only. |
| Bookmark store | The on-phone bookmarks servelet (Go and SQLite, applets/servelets/bookmarks), started on the first folder action, is the durable local authority: folders and membership stay readable when the remote is unreachable, and the cold case (the service cannot start) has its own state. An optional remote address and token (a G1 secret, bound to its HTTPS host) syncs it (decision-0013). |
| X's own bookmark | Made only when "Also bookmark on X" is on, as its own one-tap write with its own outcome, separate from local filing; never queued offline (decision-0013). |
| Reader archive | A snapshot is an explicitly saved, immutable reader archive with provenance, made only by a reader action (bookmark in our app, file, Import, attach to a chat). Scrolling Bookmarks snapshots nothing. Never used as live data. Needs a platform guidance extension (decision-0013). |
| Chats | Chats, their messages and attached snapshots live in a durable local database on the phone (the applet's own chats servelet); they stay on the device. Sync through the store is a P1 switch, off by default (decision-0019). |
| Pangram thresholds | Follow Pangram's published guidance, kept in one config place. |
| Audience | Personal use. Posts from protected accounts need an extra confirmation before any provider call. |
| Naming | The AI tab is "Chat". X's Direct Messages are "Messages". Bottom bar: Home, Explore, Chat, Notifications, Messages. |
| Ask a folder | One bundle of up to 50 posts, text only; larger folders offer the newest 50 or a hand-picked set. An exception to C4's 10 posts per message. |
| Asks in flight | Up to 5 at once (K13); more queue. |
| Premium (revised by decision-0015) | A native Premium overview with tiers; only the payment step hands off (S-premium). |
| Calls in Messages and the drawer | Tracked gaps shown as native "not available in this app yet" rows and screens (S-calls); the platform cannot carry live calls (decision-0014). |
| Edit post | Premium on X; we show "Last edited" and read-only edit history (S-post-edit-history), no edit action. |
| Explore settings | One screen (S-explore-settings) reached from the Explore gear and from Settings › Explore. |
| Routing (decision-0008) | Exact reserved paths and hand-offs match before parameter patterns; /search handles its query separately; handles are validated; an unmatched same-origin address renders the native S-unavailable-page. The website shows only from DLG-handoff or the shell's View website command. |
| User-paced writes (decision-0009) | One tap is one X write. Multi-select Remove changes only our library; removing X's bookmark is one tap per post or X's own Clear all. Threads use X's Post all as one submission. Store replay never writes to X. |
| Write contract (decision-0010) | Dry run, verified viewer, exact target, one grant per tap, revalidation, an attempt-tied receipt, per-field partial and unknown with Check, an owner-scoped recovery journal (section 10.1). Live writes on the phone follow the recorded authority; the rest stays V-locate. |
| Account boundary (decision-0011) | Everything private is partitioned by the verified X account; only appearance is shared. On identity loss the private UI blanks at once. No copying between accounts. |
| Secrets and logs (decision-0012) | Backups never contain keys (a departure from the brief's "with or without keys" until a secure transfer design exists). The request log keeps bounded metadata: 30 days, at most 500 entries, Clear. Secrets need G1 and are bound to their HTTPS host. |
| Reader archive (decision-0013) | See Reader archive and Bookmark store above; deletion at source is shown only on positive evidence, otherwise "Last saved … · current status unknown". |
| Parity dispositions (decision-0014) | Section 6.1: every observed feature is native, a tracked gap or a hand-off, with who decided. |
| Hand-offs (decision-0015) | Only sign-in, account creation, adding an account, passwords, codes, challenges, passkeys, third-party sign-in, the X Chat passcode and payment (section 9). Outside links open in a browser view (G12), until then Copy link and Share. |
| Read paths (decision-0016) | Articles, pasted links in Chat attach, GIF search, composer suggestions, suggested videos and analytics each have a named source, a bounded feed, a return path and a missing-data state, or are blocked pending the census. |
| Messages and settings (decision-0017) | Every drawn control has a requirement and a write row; no "Seen" or encryption claim without proof. The Messages census is an early gate; failure gives a native locked state and a report to the user. |
| Review details (decision-0018) | Consent from the computed payload, "Saving to Downloads", phase gates, Quiet early-request test, feed contract, post actions, one inset model, contrast tokens and 48 dp hit boxes, matched acceptance, the System theme, short Check, and the destination/landing split. |
| Storage (decision-0019) | Chats in the servelet's durable database on the phone; applet storage keeps only small preferences and bounded metadata; the meaning index is bounded and rebuildable; nothing is pruned silently. |
| Typeahead, Home tabs and import (decision-0020) | Typing stays local and instant; site-backed suggestions only once proven. Home tabs switch at once with separate feeds and recovery per tab. Import is foreground, explicit, read-only and checkpointed. |
| Records (decision-0007, revised) | The two investigations stay annexes in .specs/, an explicit departure from the records guide for size, open to the user's correction. |

## 6. Feature list by area (parity)

Priority: **P0** must ship · **P1** should ship · **P2** later. Acceptance criteria are checkable on a phone. A P0 whose platform capability or proof is missing stays P0 and is reported as blocked; it is never downgraded.

### 6.1 Parity dispositions

Every feature the official app inventory observed is native, native with a tracked gap ("not available in this app yet", shown as a native screen or row, never the website), or a hand-off from section 9. This table lists every feature that is not a plain native screen. "Who decided" separates what the user approved (the brief) from agent proposals, which are open to the user's correction.

| Feature | Disposition | Reason | Frames | Requirements | Who decided |
| --- | --- | --- | --- | --- | --- |
| Grok bottom tab | Replaced by Chat (your own AI) | The brief replaces the Grok tab with Chat | C-bottom-bar-ai, S-chat-recents | GROK-1 | User (brief) |
| X's Grok entries: Explain this post, Ask on a profile, drawer Grok | Native, tracked gap until built (P2) | The brief leaves X's own Grok "untouched", so it stays a parity item: a native Grok conversation through X's own Grok page, never mixed with Chat, which uses the reader's keys | SH-grok-gap, S-grok-x | GROK-2 | Agent proposal (decision-0014) |
| Drafts in the FAB speed dial | Native | Observed in the official app | MN-fab-speed-dial, S-drafts | SHELL-4, COMPOSE-8 | Agent proposal (decision-0014) |
| History with Bookmarks and Likes tabs | Native | Observed at /i/history and /i/history/likes; own Likes is one list reached from History and the profile | S-history-bookmarks, S-history-likes, S-profile-likes | PROF-6 | Agent proposal (decision-0014) |
| Profile tabs Reposts and Videos | Native when the profile has them | Observed in the inventory | S-profile-reposts, S-profile-videos | PROF-2 | Agent proposal (decision-0014) |
| Spaces: listening and hosting | Tracked gap: "not available in this app yet" | The platform cannot carry live audio; Spaces render as native cards | S-spaces, SH-space, MN-fab-speed-dial | SPACE-1, SPACE-3 | Agent proposal (decision-0014) |
| Audio and video calls (drawer Calls, Messages info) | Tracked gap: "not available in this app yet" | The platform cannot carry live audio or video calls | S-calls, S-dm-info | SHELL-2, SPACE-3, DM-7 | Agent proposal (decision-0014) |
| Creator Studio, Automate work, Switch to professional, Creator Subscriptions, Revenue sharing | Native Creator Studio screen; the professional tools are tracked-gap rows | Not website: native rows say "not available in this app yet" | S-creator-studio, S-drawer | PREM-2 | Agent proposal (decision-0014) |
| Premium overview and upsells | Native; only payment hands off | Ruling on hand-offs (decision-0015) | S-premium, S-post-analytics | PREM-1 | Agent proposal (decision-0015) |
| Advanced analytics | Native overview through the Premium screen | Payment is the only website step | S-post-analytics, S-premium | POST-5, PREM-1 | Agent proposal (decision-0015) |
| Report | Native end to end; recorded as blocked if the proof fails | No routine website fallback | S-report-reason, S-report-detail, S-report-done | SAFE-3 | Agent proposal (decision-0015) |
| Delegate, Parental controls | Tracked gap rows | Multi-account and family flows are not proven | S-set-security | SET-3 | Agent proposal (decision-0015) |
| Messages: encryption indicator, request Other view, conversation search, Media/Links/Docs, disappearing messages | Native when observed; no encryption or "Seen" claim without proof; disappearing messages a tracked gap | Messages census gate (decision-0017) | S-dm-conversation, S-dm-request-other, S-dm-conv-search, S-dm-info-media, S-dm-info | DM-3, DM-4, DM-7, DM-11 | Agent proposal (decision-0017) |
| Translation of posts | Native only if X's own control is observed | No provider translation in parity | S-post-translated | POST-15 | Agent proposal (decision-0018) |
| Topics | Out of scope | Decision 9 | — | — | Agent proposal (decision 9) |
| Custom emoji picker, location tagging | Out of scope | Decision 4 | — | — | Agent proposal (decision 4) |
| Android push notifications | Out of this rebuild (P2) | Needs G5; decision 17 | — | NOTIF-4 | Agent proposal (decision 17) |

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
- **SYS-5** · P0 · The action row shows reply, repost, like, views, bookmark and share with counts, and shows on, pending, failed and unknown states distinctly.
  - Frames: `C-action-row`, `TST-unknown-outcome`
  - Acceptance:
    - [ ] Pending shows a moving underline; failed shows a red mark; unknown shows a hollow mark and offers Check (a re-read of the post), never Retry; none of them looks like the settled “on” state.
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
- **SYS-10** · P0 · Only the hand-offs listed in PRD section 9 show the external-arrow cue and the words “opens website”. Outside links (other sites, X help and legal pages) carry their own “outside link” cue and open SH-outside-link (decision-0015).
  - Frames: `C-website-cue`, `SH-outside-link`
  - Acceptance:
    - [ ] Every hand-off row in PRD section 9 shows the cue and TalkBack reads “opens website”; no other control does.
    - [ ] An outside link never shows the website cue.
- **SYS-11** · P0 · One measured bottom inset model stacks, from the bottom: the gesture area, the bottom navigation or the reply/input bar, the keyboard, then the progress strip, the pill, the FAB and the toast, each placed above the measured top of the one below; the top-end shell corner stays free. Back closes the topmost surface; a nested picker that replaced a sheet returns to that sheet with its selection.
  - Frames: `S-inset-combined`, `S-inset-keyboard`, `TST-like-failed`
  - Acceptance:
    - [ ] With the bottom nav, a two-line pill, the FAB and a Retry toast showing together, nothing overlaps at 360 dp and at 200% text.
    - [ ] With the keyboard open in a reply, a failure toast sits above the input bar.
- **SYS-12** · P0 · Contrast and touch: normal-size text passes 4.5:1 against its surface in all three themes. Brand blue #1D9BF0 stays for decoration, icons and large text; text on blue fills and blue link text use the tested text-blue token. Every control has a hit area of at least 48 dp, even when drawn smaller.
  - Frames: `C-hit-areas`, `C-tokens`, `C-buttons`
  - Acceptance:
    - [ ] Every button, toast and link text pair passes 4.5:1 in Light, Dim and Lights out.
    - [ ] The private-row actions, the pill and the viewer pills each have a 48 dp hit area, and labels wrap at 200% text.

### Themes (THEME)

- **THEME-1** · P0 · Four theme choices: Light, Dim (blue, #15202b), Lights out (#000) and System. System follows Android; with a dark phone it uses the dark theme chosen under “Dark theme for System” (Dim or Lights out, default Lights out; decision-0002).
  - Frames: `S-set-appearance`, `SH-theme`, `SH-display-quick`
  - Acceptance:
    - [ ] Picking a theme applies instantly to every open screen without reload.
    - [ ] With System, toggling Android dark mode switches between Light and the chosen dark theme; the preview shows the theme System resolves to now.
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
- **SHELL-2** · P0 · Side drawer from the avatar, as observed in the official app: profile header with counts, Profile, Premium, Calls, Communities, History (Bookmarks and Likes), Lists, Spaces, Creator Studio, Automate work, Settings and privacy, Help Center and the display sun. Each row opens a native screen or a native “not available in this app yet” screen for a tracked gap (PRD section 6.1); Help Center is an outside link (HAND-4). No row opens the website.
  - Frames: `S-drawer`, `S-calls`, `S-unavailable-page`
  - Acceptance:
    - [ ] Avatar tap or edge swipe opens the drawer; each row opens its native screen or its tracked-gap screen.
    - [ ] No drawer row shows the website cue.
- **SHELL-3** · P1 · Account switcher lists the accounts already in the web session and switches between them natively; adding an account opens the website sign-in (decision 18); Log out.
  - Frames: `SH-account-switcher`, `S-account-switching`
  - Acceptance:
    - [ ] Switching shows the target account's Home within 2 s when cached.
    - [ ] A failed switch leaves the current account active and shows a toast.
- **SHELL-4** · P1 · Long-press on the FAB opens the speed dial as observed: Drafts, GIF library and Create a Space (shown as not available in this app yet).
  - Frames: `MN-fab-speed-dial`, `S-drafts`
  - Acceptance:
    - [ ] Drafts opens Unsent posts › Drafts; GIF opens the composer with the GIF picker; Create a Space explains that it is not available yet.
- **SHELL-5** · P0 · Any same-origin x.com address the router does not match opens a native “This page isn’t available in the app yet” screen with Back and Copy link; the website is never shown by fallback (decision-0008).
  - Frames: `S-unavailable-page`
  - Acceptance:
    - [ ] Opening x.com/i/some-unknown-page shows the unavailable screen, not the website.
- **SHELL-6** · P0 · In-app routing: exact reserved paths and hand-offs are matched before parameter patterns; /search is matched with its query handled separately (f optional); handles are validated; media aliases and abbreviated suffixes are expanded. Mentions, hashtags, cashtags and x.com links in posts, bios and messages always route inside the app (decision-0008).
  - Frames: `S-post-entities`, `S-unavailable-page`
  - Acceptance:
    - [ ] /settings opens Settings, not a profile; /i/lists/create opens Create List; /i/chat/compose opens New message.
    - [ ] Shared, redirected and cold-start links land on the same native screen.

### Home timelines (HOME)

- **HOME-1** · P0 · Home has For you and Following tabs, each its own feed with its own stale copy and scroll position. A tap selects the tab natively at once; the applet then selects the same tab on the site and checks that the response matches. Promoted posts stay labelled “Ad”. If the site selection fails, that tab shows its own recovery state; For you is never relabelled as Following and no request is manufactured.
  - Frames: `S-home-foryou`, `S-home-following`, `S-home-tab-recovery`
  - Acceptance:
    - [ ] Swiping or tapping switches tabs at once and keeps each tab’s scroll position.
    - [ ] Promoted posts show “Ad” in both tabs.
    - [ ] With the site selection blocked, Following shows its recovery state with Retry and never shows For you posts.
- **HOME-2** · P1 · Pinned Lists and Communities appear as extra Home tabs; users can pin, unpin and reorder them.
  - Frames: `S-home-pinned-list`, `S-home-manage-tabs`
  - Acceptance:
    - [ ] Pinning a List adds its tab to Home; unpinning removes it.
    - [ ] Reordering persists after restart.
- **HOME-3** · P0 · Pull to refresh, and a “Posted” pill with up to 3 avatars when new posts arrive while the reader is scrolled down. The feed never jumps on its own. New posts are detected only from responses the open feed already receives: no polling for badges.
  - Frames: `S-home-refreshing`, `S-home-new-posts`, `C-ptr`, `C-new-posts-pill`
  - Acceptance:
    - [ ] New posts never move the post being read.
    - [ ] Tapping the pill scrolls to top and reveals the new posts.
    - [ ] An idle Home for 30 s makes no request for badges.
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
- **HOME-7** · P0 · Feed contract: every feed is keyed by account, canonical parameters and filter. Refresh replaces the head and load-more appends; the end of a feed shows only on positive evidence from X; a partial refresh never removes rows; a failed load-more keeps the list with a Retry row; promoted entries stay labelled. A tap that the page missed on either engine is detected from the page and shown as a blocked state.
  - Frames: `S-home-load-more`, `S-home-feed-end`
  - Acceptance:
    - [ ] A refresh that returns fewer posts keeps the older rows.
    - [ ] The end-of-feed row appears only when X reports no more posts.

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
- **POST-5** · P1 · Own-post analytics is a basic native screen opened from the post’s own analytics control on the site (a user-initiated control matched in act), with one bounded read, Back to the post and a missing-data state, built only from metrics X returns to a non-Premium account (decision 11). Until the census proves the source, it is blocked. Advanced analytics opens the native Premium overview (PREM-1).
  - Frames: `S-post-analytics`
  - Acceptance:
    - [ ] The screen shows impressions, engagements and the other metrics X returns, or a clear “not available” state.
    - [ ] Without a proven source the screen says “Analytics aren’t available in this app yet” and POST-5 is reported blocked.
- **POST-6** · P1 · Edited posts show "Last edited" and open a read-only edit history.
  - Frames: `S-post-edit-history`
  - Acceptance:
    - [ ] Tapping "Last edited" lists every version with its time.
- **POST-7** · P0 · Post overflow: for others’ posts — not interested, follow/unfollow, add to Lists, mute, block, report, embed hidden; for own — delete, pin, highlight (a Premium row that opens the native Premium overview), change who can reply, analytics.
  - Frames: `SH-post-overflow`, `SH-post-overflow-own`
  - Acceptance:
    - [ ] Every item works natively, opens a native overview or shows a tracked-gap screen; none opens the website.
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
- **POST-10** · P0 · Poll voting: an open poll shows eligible, selected and pending, voted, closed, failed and unknown states. A vote is confirmed only by observing this viewer’s own vote on that poll and option, never from totals.
  - Frames: `S-post-poll-vote`, `C-poll`
  - Acceptance:
    - [ ] Voting shows the chosen option pending, then the results with a check on it after the receipt.
    - [ ] A vote whose receipt is missing shows unknown with Check.
- **POST-11** · P0 · Show more: long text already loaded expands in place; a post whose text is not loaded opens post detail at once and keeps the feed scroll. A truncated display is marked so it is never exported or sent to a provider as the full text.
  - Frames: `S-post-show-more`
  - Acceptance:
    - [ ] Tapping Show more on a loaded long post expands it in place without moving the feed.
    - [ ] Export of a truncated post is marked incomplete.
- **POST-12** · P1 · Show more replies and the “probable spam” section in post detail expand through X’s own controls, with loading, none-left and failed states.
  - Frames: `S-post-more-replies`
  - Acceptance:
    - [ ] Tapping Show more replies adds replies below without moving the focal post.
- **POST-13** · P1 · Community Notes: the note shows collapsed under the post with its label, and expands to a reading state with its sources as outside links. Rating notes is a tracked gap.
  - Frames: `S-post-community-note`
  - Acceptance:
    - [ ] Tapping a note expands it in place; its sources open SH-outside-link.
- **POST-14** · P0 · Entity taps: a mention opens the profile, a hashtag or cashtag opens search for it (encoded), an x.com link opens its native destination, and an outside link opens SH-outside-link. Tapping an entity never also opens the post.
  - Frames: `S-post-entities`, `SH-outside-link`
  - Acceptance:
    - [ ] Tapping #sourdough opens search for “#sourdough”; tapping @maraquill opens the profile; the post does not open behind them.
    - [ ] Punctuation, right-to-left text and quoted posts are handled the same way.
- **POST-15** · P2 · Translation only where X’s own Translate control and output are observed. Translation by the reader’s AI provider is a separate, disclosed action in Chat.
  - Frames: `S-post-translated`
  - Acceptance:
    - [ ] Without an observed X control, no Translate row is shown.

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
- **MEDIA-3** · P2 · Vertical swipe to the next suggested video, from the player’s own next-video list on the site; blocked until the census proves that source; hidden while Videos is Off (Q2).
  - Frames: `S-video-next`
  - Acceptance:
    - [ ] Swiping up in the player opens the next video.
    - [ ] With Videos Off, swiping up does nothing and no next video loads.
    - [ ] Without a proven source, swiping up does nothing and MEDIA-3 is reported blocked.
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
- **ACT-4** · P0 · Every write follows the write contract (ACT-6) and ends in observed, failed, unknown or cancelled. Unknown is never shown as success, never replayed automatically, and offers Check (a re-read of the target), not Retry. Unknown outcomes survive a restart through the owner-scoped recovery journal.
  - Frames: `TST-write-failed`, `TST-unknown-outcome`, `S-recovery-journal`
  - Acceptance:
    - [ ] Killing the network mid-write produces the unknown toast with Check; Check re-reads the post and settles the mark; the action is not resent.
    - [ ] Killing the app with an unknown write and reopening it under the same account lists that write in the journal; under another account it does not.
- **ACT-5** · P1 · Lightweight feedback writes (not interested, post notifications bell) follow the same pending/failure rules.
  - Frames: `S-home-not-interested`, `SH-notify-bell`
  - Acceptance:
    - [ ] Each shows its result only after the receipt.
- **ACT-6** · P0 · Write contract (PRD section 10.1): each write is prepared as a dry run, checks the verified viewer and the exact target, takes one submission grant per tap, revalidates after preparation, and settles only on a receipt tied to that attempt. Partial and unknown states are per field; unknown offers Check; outcomes survive restart through the owner-scoped journal. Each write lists its verification level: V-locate, V-live or V-user (decision-0010).
  - Frames: `TST-unknown-outcome`, `S-recovery-journal`, `S-edit-failed`
  - Acceptance:
    - [ ] A write whose target changed between preparation and submission is not sent and says why.
    - [ ] Every write row in current.md names its receipt and its verification level.
- **ACT-7** · P0 · User-paced writes: one tap is one X write. Multi-select actions change only our library and folders; X’s own bulk controls are used where they exist (Post all, Clear all, Delete all requests, Mark all as read); otherwise each X write is its own tap. Store replay never issues an X write (decision-0009).
  - Frames: `DLG-remove-bookmarks`, `S-compose-thread`
  - Acceptance:
    - [ ] Removing 5 selected bookmarks makes no X request.
    - [ ] No flow sends two X writes from one tap.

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
- **COMPOSE-3** · P1 · GIF search and pick through the site’s own GIF picker in the composer (a user-initiated site control in act), with a bounded result list, Back to the composer, and no-results and unavailable states; blocked until the census proves it.
  - Frames: `S-compose-gif`
  - Acceptance:
    - [ ] Searching “cat” shows GIF results; picking attaches one.
    - [ ] If the picker is unavailable, the GIF button explains it and the composer keeps its text.
- **COMPOSE-4** · P1 · Create a poll with 2–4 choices and a length.
  - Frames: `S-compose-poll`, `SH-poll-length`
  - Acceptance:
    - [ ] Poll posts with the chosen choices and length.
- **COMPOSE-7** · P1 · Schedule a post and manage scheduled posts.
  - Frames: `S-compose-schedule`, `S-scheduled`
  - Acceptance:
    - [ ] A scheduled post appears in Unsent posts › Scheduled and can be edited or deleted.
- **COMPOSE-8** · P1 · Drafts: leaving a non-empty composer asks Save / Discard; Drafts opens from the FAB speed dial and from the composer. Each draft revision is kept locally until X confirms it saved; deleting a draft is confirmed by re-reading the Drafts list.
  - Frames: `S-drafts`, `DLG-discard-draft`, `TST-draft-saved`, `MN-fab-speed-dial`
  - Acceptance:
    - [ ] Back from a non-empty composer shows the dialog; Save adds to Drafts with a toast only after the Drafts list shows it.
    - [ ] A deleted draft disappears only after the re-read no longer lists it.
- **COMPOSE-9** · P1 · Write a thread with “+” to add posts, each with its own media, submitted once with X’s own “Post all” control (one tap, one submission; decision-0009). Each returned post is matched to its part; parts that are not confirmed stay in the composer marked “Not confirmed”, are never resent automatically, and offer Check.
  - Frames: `S-compose-thread`, `S-compose-thread-partial`
  - Acceptance:
    - [ ] A 3-post thread posts with one tap and shows as a thread.
    - [ ] If 2 of 3 parts are confirmed, the third stays in the composer marked “Not confirmed” with Check, and nothing is resent.
- **COMPOSE-10** · P0 · Choose who can reply (Everyone, Accounts you follow, Verified, Only mentioned) and audience (Everyone or a Community). A change of who can reply on an existing post is confirmed by re-reading that post’s conversation control.
  - Frames: `SH-reply-settings`, `SH-audience`
  - Acceptance:
    - [ ] A post made with “Accounts you follow” shows the restriction on the post.
    - [ ] Changing who can reply shows pending until the re-read shows the new value.
- **COMPOSE-11** · P0 · Reply and quote composers show the post being replied to or quoted. The submission counts as sent only when the returned post names that exact parent (reply) or quoted post (quote).
  - Frames: `S-compose-reply`, `S-compose-quote`
  - Acceptance:
    - [ ] A reply appears under the parent post; a quote shows the quote card.
    - [ ] A response whose parent or quoted id differs from the target is shown as unknown with Check, never as sent.
- **COMPOSE-12** · P1 · @mention and #hashtag typeahead in the composer. Typing stays local and instant; suggestions come from the site’s own composer suggestions (a user-initiated site control), coalesced, with obsolete requests cancelled and stale results dropped. Without a proven source the composer offers no suggestions and inserts what was typed.
  - Frames: `S-compose-mention`
  - Acceptance:
    - [ ] Typing “@ma” suggests accounts; picking one inserts the handle.
    - [ ] Typing fast never shows suggestions for an older prefix.
- **COMPOSE-13** · P0 · After Post, a pending row sits at the top of Home until observed. A known failure keeps the content with Retry / Edit / Discard; an unknown outcome offers Check, not Retry.
  - Frames: `S-home-post-pending`, `S-home-post-failed`, `TST-post-sent`
  - Acceptance:
    - [ ] Posting offline shows the failed row; Retry posts it once, only after the user taps Retry.
    - [ ] A post with an unknown outcome shows Check; when Check finds the post, the row becomes the post.

### Search (SEARCH)

- **SEARCH-1** · P0 · Search with recent searches, typeahead for people and topics, and clear recent. Typing stays local and instant; typeahead requests are coalesced, obsolete ones cancelled and stale results dropped. Recents plus submit without a proven live typeahead is a degraded result, reported as such, not a pass.
  - Frames: `S-search-recent`, `S-search-typeahead`, `DLG-clear-recent`
  - Acceptance:
    - [ ] Typing shows suggestions within a second on Wi-Fi; Clear all empties recents after confirmation.
    - [ ] With typeahead unproven, SEARCH-1 is reported degraded.
- **SEARCH-2** · P0 · Results tabs: Top, Latest, People, Media, Lists.
  - Frames: `S-search-top`, `S-search-latest`, `S-search-people`, `S-search-media`, `S-search-lists`
  - Acceptance:
    - [ ] Each tab loads and paginates; tapping a person opens the profile.
- **SEARCH-3** · P0 · No-results state with the query shown.
  - Frames: `S-search-empty`
  - Acceptance:
    - [ ] Searching a nonsense string shows "No results for …".
- **SEARCH-4** · P1 · Search filters (people, location), saved searches and advanced search. Saving a search is confirmed by re-reading the saved-searches list, not by results arriving.
  - Frames: `MN-search-overflow`, `SH-search-filters`, `S-search-advanced`
  - Acceptance:
    - [ ] Filters change the results; Advanced search builds the query from fields.
    - [ ] A saved search shows as saved only after it appears in the re-read list.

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
    - [ ] Opening Notifications clears the tab badge once X’s own response marks them read; the app never opens Notifications in the background to clear it.
    - [ ] Grouped rows show up to 8 avatars and the post preview.
- **NOTIF-2** · P0 · Notifications loading, empty and error states.
  - Frames: `S-notif-skeleton`, `S-notif-empty`, `S-notif-verified-empty`, `S-notif-error`
  - Acceptance:
    - [ ] A new account sees the empty state, not a blank screen.
- **NOTIF-3** · P1 · Notification row options and grouped people list.
  - Frames: `SH-notif-row`, `S-notif-people`
  - Acceptance:
    - [ ] Tapping a grouped row lists the people; "See less often" removes the row with Undo.
- **NOTIF-4** · P2 · Push-notification parity is P2 and out of this rebuild; the app shows in-app badges only. The push settings screen shows X’s stored values and claims an effect on other devices only after readback proves the setting is account-wide (decision 17).
  - Frames: `S-set-notif-push`
  - Acceptance:
    - [ ] The push settings screen states plainly that this app does not show push notifications yet.

### Messages (Direct Messages) (DM)

- **DM-1** · P0 · Messages inbox with unread state, the observed filter (All, Unread, Direct, Groups), Mark all as read, and search across people and messages from the inbox search pill. Validated by the Messages census (DM-11).
  - Frames: `S-dm-inbox`, `MN-dm-filter`, `S-dm-search`
  - Acceptance:
    - [ ] Unread conversations are bold with a dot; each filter changes the list.
    - [ ] Mark all as read clears the dots only after the inbox re-read shows them read.
- **DM-2** · P0 · Inbox loading, empty and error states.
  - Frames: `S-dm-inbox-skeleton`, `S-dm-inbox-empty`, `S-dm-inbox-error`
  - Acceptance:
    - [ ] No conversations shows the "Welcome to your inbox" empty state with New message.
- **DM-3** · P0 · Message requests: list, open, accept, delete, block or report; the observed “Other” view; and Delete all through X’s own control (one tap, one X write).
  - Frames: `S-dm-requests`, `S-dm-request-view`, `S-dm-request-other`
  - Acceptance:
    - [ ] Accepting moves the conversation to the inbox.
    - [ ] Delete all is confirmed by re-reading an empty requests list.
- **DM-4** · P0 · Conversation with bubbles, timestamps, reactions, reply, copy, delete for you, attachments (photo, GIF) and X’s own encryption indicator as observed (for example “Unencrypted”). “Seen” and any encryption claim show only when X’s response proves them.
  - Frames: `S-dm-conversation`, `S-dm-group`, `SH-dm-message`, `MN-dm-attach`
  - Acceptance:
    - [ ] Long-press a message opens the message sheet; reacting shows the emoji on the bubble.
    - [ ] No bubble shows “Seen” unless X’s response carries it.
- **DM-5** · P0 · Sending shows "Sending…"; failure marks the bubble "Not sent. Tap to retry."
  - Frames: `S-dm-sending`, `TST-dm-failed`, `C-dm-bubbles`
  - Acceptance:
    - [ ] Sending in airplane mode shows the failed bubble; tapping it retries once.
- **DM-6** · P0 · New message: pick one person or several for a group.
  - Frames: `S-dm-new`, `S-dm-new-group`
  - Acceptance:
    - [ ] Starting a conversation with a new person opens an empty conversation and sends the first message.
- **DM-7** · P1 · Conversation info: people, Media / Links / Docs, conversation search, mute, archive, report, block, delete conversation, leave group and group edits (DM-10). Calls, video and disappearing messages show disabled with “not available in this app yet” (tracked gaps).
  - Frames: `S-dm-info`, `MN-dm-info-more`, `DLG-dm-delete`, `DLG-dm-leave-group`, `S-dm-info-media`, `S-dm-conv-search`
  - Acceptance:
    - [ ] Deleting a conversation removes it from the inbox after confirmation and re-read.
    - [ ] Media, Links and Docs each list the conversation’s items.
- **DM-8** · P0 · If X Chat (Messages) requires the passcode, setup, entry or change hands off to the website (decision-0015), then returns to the native inbox. The hand-off grants no authority to show Messages on the website.
  - Frames: `S-dm-passcode`
  - Acceptance:
    - [ ] After entering the passcode on the website, the inbox loads natively without restarting the app.
- **DM-9** · P0 · Inbox actions through X’s own controls: Mark all as read, archive a conversation, and Delete all requests; each is one tap and confirmed by re-reading the inbox or requests.
  - Frames: `MN-dm-filter`, `S-dm-requests`
  - Acceptance:
    - [ ] Archiving a conversation moves it out of the inbox after the re-read.
- **DM-10** · P1 · Group conversations: rename, change photo, add and remove people and leave, each one X write confirmed by readback.
  - Frames: `S-dm-info`, `S-dm-group`
  - Acceptance:
    - [ ] Renaming a group shows the new name after the re-read.
- **DM-11** · P0 · Messages census gate: inbox, requests, older pages, outgoing confirmation and passcode-lock recurrence are each validated before Messages is built. If access fails, Messages shows a native locked or unavailable state, the affected requirements are reported one by one, and a scope decision is asked for; the website never replaces Messages.
  - Frames: `S-dm-unavailable`, `S-dm-passcode`
  - Acceptance:
    - [ ] With the census failed, the Messages tab shows the native unavailable state and no website.

### Profile (PROF)

- **PROF-1** · P0 · Profile header: banner, avatar, name, badge, handle, bio, location, link, joined date, following/followers counts, "Followed by" line and Follow/Following/Edit profile button; header collapses on scroll.
  - Frames: `S-profile-own`, `S-profile-other`, `S-profile-following`, `S-profile-collapsed`
  - Acceptance:
    - [ ] Header collapses into a top bar with the name and post count.
    - [ ] Tapping counts opens Following / Followers.
- **PROF-2** · P0 · Profile tabs as observed: Posts (with Highlights where offered), Replies, Reposts, and Videos or other media tabs where the profile has them; Articles only when the profile has them. The reader’s own Likes are one list, reached from History › Likes and from the own profile (decision-0014).
  - Frames: `S-profile-replies`, `S-profile-highlights`, `S-profile-articles`, `S-profile-media`, `S-profile-likes`, `S-profile-reposts`, `S-profile-videos`
  - Acceptance:
    - [ ] Each tab loads and paginates.
    - [ ] Tabs match what the profile shows on x.com; a profile with no highlights or articles shows no tab for them.
    - [ ] Own Likes opened from History or from the profile is the same list.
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
- **PROF-6** · P1 · History, as in the official app: Bookmarks and Likes tabs with search. Bookmarks is the same list as BOOK-1 and Likes the same list as the own-profile Likes.
  - Frames: `S-history-bookmarks`, `S-history-likes`
  - Acceptance:
    - [ ] History opens from the drawer; each tab loads and paginates.
- **PROF-7** · P1 · Articles reader: an article opens in a native reader from the Articles tab or an article card, read from the article page landed by that tap (matched in primary), with Back to the source, a loading state and a not-available state; blocked until the census proves the source.
  - Frames: `S-article-reader`, `S-profile-articles`
  - Acceptance:
    - [ ] Opening an article shows its title, author and body natively; Back returns to the tab.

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
- **EDIT-3** · P0 · Save is busy until observed. Profile text and images are separate X writes with separate outcomes: each field shows saved, failed (Retry) or unknown (Check). Leaving with changes asks to discard. If X shows a challenge during the save, the applet stops and shows it as a hand-off (HAND-3), then re-reads without resubmitting.
  - Frames: `DLG-edit-discard`, `S-edit-saving`, `S-edit-failed`, `TST-profile-saved`
  - Acceptance:
    - [ ] Saving offline keeps every edit and shows the failure notice.
    - [ ] When the name saves and the avatar upload is unknown, the name shows saved and the avatar shows Check.

### Bookmarks (BOOK)

- **BOOK-1** · P0 · Bookmarks is X’s bookmarks feed joined to the reader’s folders by post id, with search, empty state and the folder rail (folders are L1–L11). Removing X’s bookmark is one tap per post (a row control); X’s own Clear all removes everything in one confirmed action (decision-0009).
  - Frames: `S-bookmarks`, `S-bookmarks-empty`, `MN-bookmarks`, `DLG-clear-bookmarks`, `MN-bookmark-row`
  - Acceptance:
    - [ ] Removing a bookmark from a row removes it after the receipt, with a toast.
    - [ ] Clear all uses X’s own control and is confirmed by re-reading an empty list.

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
- **LIST-4** · P0 · Add or remove an account from your Lists from their profile or a post. Several Lists change in one Save only where X’s own control saves them together; otherwise each List is its own tap (decision-0009).
  - Frames: `SH-add-to-lists`, `S-lists-membership`, `TST-list-added`
  - Acceptance:
    - [ ] Checking a List adds the account after the receipt; a toast confirms.
    - [ ] No single tap issues more than one X write unless X’s own control does.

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
- **SPACE-3** · P1 · Calls (drawer) shows Schedule and Calls as a native “not available in this app yet” screen: the platform cannot carry live audio or video calls (tracked gap).
  - Frames: `S-calls`
  - Acceptance:
    - [ ] Calls opens the native tracked-gap screen; nothing opens the website.

### Chat tab (replaces Grok) (GROK)

- **GROK-1** · P0 · The third tab is Chat, our own AI assistant, in place of the Grok tab. The tab shell, Recents and the not-ready state ship with parity, before Chat itself (C1–C8): until Chat is built the tab says so instead of showing a blank screen. X’s own Grok entries elsewhere stay as parity items (GROK-2).
  - Frames: `C-bottom-bar`, `S-chat-recents`, `S-chat-not-ready`
  - Acceptance:
    - [ ] Tapping the third tab opens Chat Recents or its not-ready state, never Grok or the website.
- **GROK-2** · P2 · X’s own Grok entries (Explain this post, Ask Grok about a profile, Grok in the drawer) stay in place. Each opens a native Grok conversation through X’s own Grok page with the reader’s X account, never the Chat keys; until built, each opens a native “Grok isn’t available in this app yet” sheet (tracked gap). Grok answers never mix with Chat.
  - Frames: `SH-grok-gap`, `S-grok-x`
  - Acceptance:
    - [ ] Tapping Explain this post opens the Grok sheet or the native Grok conversation, never Chat or the website.

### Premium and creator features (PREM)

- **PREM-1** · P0 · Premium is a native overview (plans and benefits as X shows them, read from X’s Premium page); only the payment step hands off to the website. Verification and other upsells open this overview.
  - Frames: `S-premium`, `DLG-handoff`
  - Acceptance:
    - [ ] Premium entries open the native overview; only Subscribe shows the website cue and passes through DLG-handoff.
- **PREM-2** · P1 · Creator Studio is a native overview of the sections X shows (Programs, Tools, Support). Rows the app cannot carry yet (monetization programs, advanced analytics, Automate work) are native “not available in this app yet” rows, not the website.
  - Frames: `S-creator-studio`
  - Acceptance:
    - [ ] Creator Studio opens natively; no row shows the website cue.

### Mute, block and report (SAFE)

- **SAFE-1** · P0 · Mute and unmute accounts from posts, profiles and settings, with Undo.
  - Frames: `TST-muted-undo`, `S-set-muted`
  - Acceptance:
    - [ ] After muting, posts from that account leave Home on next refresh; Undo reverses it.
- **SAFE-2** · P0 · Block and unblock with confirmation and Undo.
  - Frames: `DLG-block`, `TST-blocked`, `S-set-blocked`
  - Acceptance:
    - [ ] Blocked profile shows the you-blocked state; unblock restores it.
- **SAFE-3** · P1 · Report posts, accounts, conversations and messages natively end to end (reason, detail, submit, follow-up mute/block) through X’s own report flow in act. If the flow cannot be proven, SAFE-3 is recorded as blocked; there is no routine website fallback (decision-0015).
  - Frames: `S-report-reason`, `S-report-detail`, `S-report-done`
  - Acceptance:
    - [ ] Submitting a spam report shows the confirmation with Mute and Block options.
    - [ ] No report path opens the website.
- **SAFE-4** · P0 · Muted words with scope (Home, Notifications), audience and duration.
  - Frames: `S-set-muted-words`, `S-set-muted-word-add`
  - Acceptance:
    - [ ] A muted word hides matching posts from Home after refresh.

### Settings and privacy (SET)

- **SET-1** · P0 · Settings and privacy root in the official order, plus our rows (AI and integrations, Bookmarks, Stats), with a working settings search.
  - Frames: `S-set-root`, `S-set-search`
  - Acceptance:
    - [ ] Searching "mute" lists Muted words and Muted accounts; tapping opens them.
- **SET-2** · P0 · Your account: username change, Account information, Download an archive request and Deactivate are native screens; only a password, one-time code or passkey step inside them hands off (HAND-3). Change password hands off as a password step.
  - Frames: `S-set-account`, `S-set-username`
  - Acceptance:
    - [ ] Changing username checks availability and saves.
    - [ ] Account information opens natively; if X asks for the password, only that step opens the website, then the screen re-reads.
- **SET-3** · P1 · Security and access natively: sessions, connected apps, two-factor settings, delegate and parental controls; only password, code and passkey steps hand off.
  - Frames: `S-set-security`, `S-set-sessions`, `S-set-connected`
  - Acceptance:
    - [ ] Revoking a connected app removes it after the receipt.
    - [ ] Turning on two-factor shows the code step as the only website step.
- **SET-4** · P0 · Privacy and safety root, Audience and tagging (protect posts with confirmation, protect videos, photo tagging), Your posts and Content you see.
  - Frames: `S-set-privacy`, `S-set-audience`, `S-set-your-posts`, `S-set-content`
  - Acceptance:
    - [ ] Protecting posts shows a lock on the profile after the write is observed.
- **SET-5** · P0 · Mute and block hub and muted notifications filters.
  - Frames: `S-set-mute-block`, `S-set-muted-notifs`
  - Acceptance:
    - [ ] Each checkbox writes and shows pending/failure.
- **SET-6** · P1 · Direct Messages privacy (who can message, quality filter, read receipts) and the Messages settings tree (SET-13); passcode change hands off (DM-8).
  - Frames: `S-set-dm-privacy`, `S-set-chat`
  - Acceptance:
    - [ ] Turning off read receipts shows the new value after readback; the app makes no claim about what others see.
- **SET-7** · P1 · Discoverability, ads preferences, data sharing and About your account.
  - Frames: `S-set-discoverability`, `S-set-ads`, `S-set-data-sharing`, `S-set-about-account`
  - Acceptance:
    - [ ] Each switch writes and reflects X's value on reopen.
- **SET-8** · P1 · Notifications settings: filters, push and email. Push and email rows show X’s stored values; a claim about other devices needs readback proof.
  - Frames: `S-set-notifications`, `S-set-notif-filters`, `S-set-notif-push`, `S-set-notif-email`
  - Acceptance:
    - [ ] Quality filter toggle writes and survives reopen.
- **SET-9** · P1 · Timeline, Languages and Data usage settings. “Open external links: In-app browser” applies once the platform browser view (G12) exists; until then the row says outside links offer Copy link and Share.
  - **needs platform: G12 (In-app browser)**
  - Frames: `S-set-timeline`, `S-set-languages`, `S-set-data-usage`
  - Acceptance:
    - [ ] Data saver stops video autoplay immediately.
    - [ ] Without G12, the external-links row explains Copy link and Share.
- **SET-10** · P0 · Accessibility: font size, increase contrast, reduce motion, Videos (opens Display › Media), image description reminder.
  - Frames: `S-set-accessibility`
  - Acceptance:
    - [ ] Reduce motion removes animations across the app.
- **SET-11** · P0 · Additional resources: help, terms and policies are outside links (HAND-4): a browser view once G12 exists, until then Copy link / Share. Log out.
  - **needs platform: G12 (In-app browser)**
  - Frames: `S-set-resources`, `DLG-logout`, `SH-outside-link`
  - Acceptance:
    - [ ] Log out asks for confirmation and returns to the signed-out screen.
    - [ ] Tapping Terms of Service offers Copy link and Share and never shows the X session.
- **SET-12** · P0 · Every switch, radio and checkbox in Settings that X stores is written through our UI with pending and failure states; local-only settings say so.
  - Frames: `C-settings-rows`
  - Acceptance:
    - [ ] Toggling a setting offline flips it back with a toast.
- **SET-13** · P1 · The Messages (Chat) settings tree is mapped row by row: Notifications, Message requests, Audio and video calls, Change passcode, Data usage, Storage, Chat history, Privacy features, Home screen widget and Troubleshooting each show X’s observed value, a local preference, or a tracked gap. S-set-chat is the canonical landing (/settings/direct_messages); S-set-dm-privacy is a local subview.
  - Frames: `S-set-chat`, `S-set-dm-privacy`
  - Acceptance:
    - [ ] Every row in S-set-chat is labelled X, local or not available.
- **SET-14** · P1 · Remove all contacts (Discoverability) is a destructive X write: it asks for confirmation naming what is removed, and is confirmed by readback.
  - Frames: `DLG-remove-contacts`, `S-set-discoverability`
  - Acceptance:
    - [ ] After confirming, the contacts row reads “No contacts synced” only after the re-read.

### Sign-in, sign-out and session (AUTH)

- **AUTH-1** · P0 · Signed-out screen. Sign-in, account creation and adding an account happen on the website, with password entry, one-time codes, CAPTCHA and login challenges, passkeys and third-party sign-in; the app returns to native Home as soon as the session is signed in and the viewer is verified.
  - Frames: `S-signed-out`, `S-signin-handoff`, `S-signing-in`
  - Acceptance:
    - [ ] From a fresh install, signing in on the website lands on native Home with no further taps.
- **AUTH-2** · P0 · If X signs the account out or the verified identity is lost, the private UI blanks at once: both contexts are invalidated, late results and pending sends are dropped, caches are forgotten, and only the owner-scoped recovery journal is kept. The app offers Sign in again; when the same verified owner returns, the journal lists writes that may not have gone through, each with Check.
  - Frames: `S-session-expired`, `S-recovery-journal`
  - Acceptance:
    - [ ] Revoking the session from another device blanks the screen on the next response; no cached post stays visible behind the dialog.
    - [ ] Signing back in as the same account lists the journal; signing in as another account does not.
- **AUTH-3** · P0 · Log out forgets that account’s caches and stops its queued work; its private data stays partitioned under that account (AUTH-4).
  - Frames: `DLG-logout`, `S-signed-out`
  - Acceptance:
    - [ ] After log out, no screen of the previous account is reachable with back.
- **AUTH-4** · P0 · Account boundary: drafts, folder view state, chats, check results, the request log, queues, jobs, the recovery journal, provider configuration and keys, and remote-store credentials belong to one verified X account. Only appearance (theme, font size, reduce motion) is shared on the device. Nothing is copied between accounts in this version (decision-0011).
  - Frames: `S-account-switching`, `S-session-expired`
  - Acceptance:
    - [ ] Switching account during an upload, an Ask or an import stops that work under the old account and shows none of its data under the new one.
    - [ ] Cold launch under another account shows none of the previous account’s chats, folders, keys or log; Home and Messages never show before the viewer is verified.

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

- **HAND-1** · P0 · One hand-off pattern: cue on the control, a confirm dialog naming the reason, the website, and a return that re-reads affected data without resubmitting anything.
  - Frames: `DLG-handoff`, `C-website-cue`
  - Acceptance:
    - [ ] Every hand-off returns to the screen it came from.
- **HAND-2** · P0 · The website shows only for: sign-in, account creation, adding an account, password entry or re-check, one-time codes, CAPTCHA and login challenges, passkeys and third-party sign-in, X Chat passcode setup, entry and change, and payment; and when the reader uses the shell’s own View website command. Everything else is native or a tracked gap (decision-0015).
  - Frames: `S-dm-passcode`, `S-premium`, `S-signin-handoff`, `DLG-challenge`, `DLG-handoff`
  - Acceptance:
    - [ ] Walking every screen finds no other path into x.com.
    - [ ] An unmatched x.com link opens the native unavailable page, never the website.
- **HAND-3** · P0 · Challenge during a native edit: if X asks for a password, code or CAPTCHA while a native write runs, the applet stops, marks the write unknown, shows the challenge as a hand-off, and after return re-reads the target without resubmitting.
  - Frames: `DLG-challenge`
  - Acceptance:
    - [ ] A save interrupted by a password check ends with the field re-read, not sent twice.
- **HAND-4** · P0 · Outside links (other sites, X help and legal pages) are not the X session: they open in a platform browser view (G12). Until G12 exists, the link opens SH-outside-link with the full address, Copy link and Share.
  - **needs platform: G12 (In-app browser)**
  - Frames: `SH-outside-link`
  - Acceptance:
    - [ ] Tapping a link to example.org shows its full address with Copy link and Share, and never the X session.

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
    - [ ] Send a message and see it confirmed by X’s response; no “Seen” without proof.
- **FLOW-8** · P0 · Edit profile end to end.
  - Frames: `FL-edit-profile`
  - Acceptance:
    - [ ] Change bio and see it on the profile.
- **FLOW-9** · P0 · Mute, block and report end to end, all native.
  - Frames: `FL-mute-block-report`
  - Acceptance:
    - [ ] Mute and undo; report a post as spam without leaving the app.
- **FLOW-10** · P0 · Sign-out and sign-in end to end.
  - Frames: `FL-signout-signin`
  - Acceptance:
    - [ ] Log out, sign in, land on Home.
- **FLOW-11** · P0 · Website hand-off end to end.
  - Frames: `FL-website-handoff`
  - Acceptance:
    - [ ] Open Change password, Cancel, then Continue and return; the screen re-reads without resubmitting.

## 7. AI-native layer

Design files: `design-09-ai-quiet-and-media`, `design-10-ai-library-and-export`, `design-11-ai-ask-chat-verify`, `design-12-ai-setup-and-settings`, the review additions in `design-13-review-additions`, the AI components in `design-00-system` and seven flows in `design-08-states-and-flows` (FL-ask-aside, FL-save-and-file, FL-export, FL-check, FL-download, FL-first-run, FL-videos-off). 103 requirements (P0 69, P1 24, P2 9, P3 1).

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
| **Read** what the app already loaded | The page script reads only what the hidden x.com session loaded for the screen the reader opened: post payloads, media addresses, author fields, the loaded thread and replies. It never scrolls, opens or pages the hidden site for the layer, except the L8 import: a foreground, explicitly started, read-only pass through X's own Bookmarks pagination with Stop and checkpoints. |
| **Draw** | Every surface is our own React UI. The layer adds a private row, a pill, the Chat tab, folders and settings; it hides nothing X shows except video under Videos Off, and blocks video media in the hidden page. |
| **Store** on the device | The on-phone bookmarks servelet is the durable store for folders, notes and the reader archive (snapshots); chats live in the applet’s own chats servelet (servelets/chats), also a database on the phone; applet storage keeps only small preferences and bounded metadata. Everything private is partitioned by the verified X account. Keys and tokens only in platform secure storage (G1). |
| **Call out** only to services the reader owns | The reader's AI providers, Pangram with the reader's key, and the reader's own store (on the phone, or a remote address the reader sets). Through declared outbound HTTP (G2); never through x.com, never through a server of ours. |

The layer never makes a request to x.com that the website would not have made on that screen, never writes a setting to X, and never produces anything another person can see.

| Feature | Data it needs | Where it comes from | Outside dependency | Platform need |
| --- | --- | --- | --- | --- |
| Videos off | None | Our UI draws stills; the page script blocks video media | None | None |
| Download | Media addresses and variants | The post payload already loaded | None | G3, G7 |
| Folders | Post ids; a snapshot when the reader files, imports or attaches | X's Bookmarks feed, joined to folders by post id; the loaded payload at the moment of the reader's action | The bookmarks servelet | Reader-archive guidance; servelet changes for sync and sub-folders |
| Export | The reader's archive, notes, chats | The store on the phone | None | G4, G13 |
| Chat | The reader's messages | Typed in the app | The reader's provider | G1, G2 |
| Ask about a post | Post, thread, loaded replies | The opened post's own data | The reader's provider | G1, G2, G5 |
| AI-writing check | Post text | The post payload | Pangram | G1, G2 |
| Chat history | Chats, messages, attached snapshots | The servelet's chat store | None | servelet: chat store |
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
- **Q2** · P0 · With Off, no video bytes are fetched until the reader taps a specific video. Only the still frame loads; our UI never mounts a player and the hidden page blocks video media. The promise is tested early: cold start, both engines, GIFs, worker and segment requests, nested quotes, mode changes and website return, with no retry churn. If the first request escapes the page block, Q2 waits on platform-level blocking and is reported blocked. A deliberate download and the shell’s View website are outside the promise and say so.
  - Frames: `S-videos-off-home`, `FL-videos-off`
  - Acceptance:
    - [ ] With Videos Off, scroll Home for 2 minutes: the device network log shows no video segment requests, from cold start, on both engines.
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
- **Q5** · P0 · Off applies everywhere video appears: timeline, opened post, profile Media tab, search, Messages and quoted posts, including nested quotes.
  - Frames: `S-videos-off-detail`, `S-videos-off-quote`, `S-videos-off-profile`, `S-videos-off-search`, `S-videos-off-messages`
  - Acceptance:
    - [ ] Each listed surface shows stills with the label and no player.
    - [ ] The network log for each surface shows no video request on either engine.
- **Q6** · P1 · A sub-switch "Also stop animated GIFs" shows GIFs as a still frame with a "GIF" tap-to-play label.
  - Frames: `S-gif-still`, `S-set-media`
  - Acceptance:
    - [ ] With the switch on, GIFs are still; tapping "GIF" plays that one.
- **Q7** · P1 · A sub-switch "Hide posts that are only a video" removes such posts from timelines we draw.
  - Frames: `S-video-only-hidden`, `S-set-media`
  - Acceptance:
    - [ ] With the switch on, a post with a video and no text does not appear in Home.
- **Q8** · P1 · All layer settings are stored on the device and can be exported to a file and imported on another device. Backups never contain keys or tokens: a recorded departure from the brief’s “with or without keys” until a secure transfer design exists (decision-0012). An import that names a provider asks for its key again.
  - Frames: `S-set-backup`, `SH-backup-export`
  - Acceptance:
    - [ ] Exporting then importing on a fresh install restores Videos, prompts, folders and chats.
    - [ ] No backup contains a key or token.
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
- **D3** · P0 · Videos offer the qualities in the payload with file sizes, or “size unknown” where the payload gives only a bitrate; “Remember my choice” saves it to Data usage › Downloads, where it can be changed (Ask each time, Highest, Data saver).
  - Frames: `SH-download-quality`, `MN-media-longpress-video`, `S-set-downloads`
  - Acceptance:
    - [ ] The first video download shows the quality sheet; the next uses the remembered choice.
    - [ ] A quality with only a bitrate shows “size unknown”.
- **D4** · P0 · A post with several media items offers “This one” or “All 4”. Until the platform can save several files from one request (G7), each file is its own tap.
  - **needs platform: G7 (One action, many files)**
  - Frames: `MN-media-longpress-multi`, `SH-download-pick`
  - Acceptance:
    - [ ] “All 4” saves four files once G7 exists; before that, four taps save four files.
- **D5** · P0 · Files save to Photos where the platform allows, otherwise to Downloads, named handle_postid_index. The media origin is checked against X’s media hosts and the filename made safe before the URL is passed to a download that carries cookies. The toast says “Saving to Downloads” when the save starts; “Saved” and Open appear only on the platform’s completion event.
  - **needs platform: G3 (Save to Photos with progress and cancel)**
  - Frames: `TST-download-saved`, `TST-download-fallback`
  - Acceptance:
    - [ ] A saved file is named like “odelabs_18342…_1.jpg”.
    - [ ] Without Photos support the toast says “Saving to Downloads”, then “Saved to Downloads” only after completion.
    - [ ] A media URL from another host is refused before the download starts.
- **D6** · P0 · Progress, Saved and cancellation follow observed platform events only. Downloads continue when the reader leaves the post where the platform keeps them running, show a progress ring on the media and can be cancelled. Every download ends saved, failed (with Retry), cancelled or unknown; an interrupted save is never shown as saved.
  - **needs platform: G3 (Save to Photos with progress and cancel); needs platform: G5 (Background work and survival)**
  - Frames: `S-download-progress`, `S-download-progress-detail`, `TST-download-failed`, `TST-download-cancelled`, `C-progress-ring`
  - Acceptance:
    - [ ] Leaving the post during a download still produces the saved toast.
    - [ ] Tapping the ring cancels and shows “Download cancelled”.
    - [ ] An interrupted save shows “Download didn’t finish”, never Saved.
- **D7** · P1 · “Download video on Wi-Fi only” defaults to on; on mobile data the reader can download once or wait for Wi-Fi. The network type comes from the platform; when it is unknown, the app asks.
  - Frames: `DLG-download-wifi`, `S-set-downloads`
  - Acceptance:
    - [ ] On mobile data, a video download asks first.
    - [ ] With an unknown network type, the download asks first.
- **D8** · P1 · The post link and author handle are written into the file’s metadata where the platform can write file metadata; this depends on its own platform support, separate from PDF/ZIP. Without it the file is saved without metadata and the details screen says so.
  - **needs platform: G3 (Save to Photos with progress and cancel)**
  - Frames: `S-download-file-details`
  - Acceptance:
    - [ ] A saved file’s details show the post link, or say metadata is not available on this version.
- **D9** · P2 · GIFs can be saved as GIF or as video. The animated conversion needs its own encoder budget, separate from PDF/ZIP.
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
- **L3** · P0 · Bookmarking stays a single tap. Filing (our folders) and X’s bookmark are separate writes with separate outcomes: with “Also bookmark on X” on, one tap makes X’s bookmark and the reader can file the post; with it off, no X write happens. A reader-archive snapshot (ARCH-1) is written only when the reader bookmarks in our app, files, imports or attaches the post to a chat. The “Saved. Add to folder” toast and a long-press on the bookmark icon both open the folder picker. An offline X bookmark is never queued.
  - Frames: `TST-saved-add-folder`, `SH-folder-picker-longpress`, `TST-filed`, `FL-save-and-file`
  - Acceptance:
    - [ ] One tap bookmarks; the toast offers Add to folder for 4 s.
    - [ ] Long-press on the bookmark icon opens the picker directly; filing takes two taps or fewer.
    - [ ] With “Also bookmark on X” off, filing makes no X request.
    - [ ] Offline, filing succeeds locally and the X bookmark shows failed with Retry, not queued.
- **L4** · P0 · The folder picker lists recent folders first, then all, allows several ticks, and creates a folder inline.
  - Frames: `SH-folder-picker`, `SH-folder-picker-new`
  - Acceptance:
    - [ ] Typing a new name in the picker creates and ticks the folder.
- **L5** · P0 · Multi-select in any view supports Move, Add to folder, Remove from folder, Remove bookmark and Export. Multi-select Remove bookmark removes the posts from our library and folders in one action; removing X’s own bookmark is one tap per post (a row control) or X’s own Clear all (decision-0009).
  - Frames: `S-bookmarks-select`, `SH-move-folder`, `DLG-remove-bookmarks`, `MN-bookmark-row`
  - Acceptance:
    - [ ] Selecting 3 posts and Move puts them in the chosen folder only.
    - [ ] Removing 3 bookmarks from the selection makes no X write; each row then offers “Remove from X”.
- **L6** · P0 · The bookmarks store on the phone (the bookmarks servelet) is the durable local authority for folders, membership, notes and archive snapshots: changes apply at once, folders stay readable when the remote is unreachable, and remote sync replays idempotently by revision, showing conflicts. If the store cannot start (cold), Bookmarks lists X’s bookmarks without folders and says why. Store replay never issues an X write.
  - **needs servelet: changes-since; needs servelet: remote address and token**
  - Frames: `SH-folder-picker-offline`, `S-bookmarks-store-offline`, `S-bookmarks-nostore`, `S-set-store-remote`
  - Acceptance:
    - [ ] Filing works in airplane mode and reaches the remote once after reconnecting.
    - [ ] If the store cannot start, Bookmarks still lists X’s bookmarks without folders and says why.
- **L7** · P0 · Search within Bookmarks matches post text, author and folder name.
  - Frames: `S-bookmarks-search`
  - Acceptance:
    - [ ] Searching a folder name lists its posts.
- **L8** · P0 · Import is a foreground, explicitly started, read-only pass through X’s own Bookmarks pages: each step is bounded, waits for new posts, checkpoints and drops duplicates, offers Stop, pauses when the app goes to the background or the account changes, and stops on repeated pages, limits or missing evidence. It never reports complete after a stall. Scrolling Bookmarks files nothing and writes no snapshot (decision-0013).
  - Frames: `S-bookmarks-import`, `S-bookmarks-import-done`
  - Acceptance:
    - [ ] Import shows progress and Stop; leaving the app pauses it and returning offers Resume.
    - [ ] A stall shows “Import stopped at 140 of about 214”, not Done.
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
- **ARCH-1** · P0 · Reader archive: a bookmark snapshot is an explicitly saved, immutable copy made only by a reader action (bookmarking in our app, filing, Import, attaching a post to a chat). It records saved time, source link and account, can be deleted by the reader, exports as the reader’s copy, and is never used as live data: counts and viewer flags come from live feeds when present (decision-0013).
  - **needs guidance: reader archive**
  - Frames: `SH-archive-info`, `S-chat-post-deleted`
  - Acceptance:
    - [ ] Scrolling Bookmarks writes no snapshot.
    - [ ] Archive info on a filed post shows saved time, source link and account, with Delete saved copy.

#### Keep: Export (E)

- **E1** · P0 · Export from a folder, a multi-selection, a single bookmark, a single chat and Recents (the chat entries ship with Chat, phase 2); the sheet asks format, then what to include, with a preview of the first item.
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
- **E6** · P0 · Chats export as Markdown, PDF or JSON; a post chat starts with the post as a quoted block with its link. Ships with Chat (phase 2).
  - **needs platform: G4 (Save and share generated files); needs platform: G13 (Bundle budget for PDF and ZIP)**
  - Frames: `SH-chat-export`
  - Acceptance:
    - [ ] A Markdown export of a post chat starts with the quoted post and link.
- **E7** · P1 · A single answer can be shared as an image card showing the post and the answer together.
  - **needs platform: G4 (Save and share generated files)**
  - Frames: `S-answer-card`
  - Acceptance:
    - [ ] The card shows the post, the answer and the post link.
- **E8** · P0 · Exports run on the device with progress for anything over a second, can be cancelled, and bundle several files into one archive. A degraded format (separate files instead of one archive, Markdown instead of PDF) is marked incomplete in the sheet and in the acceptance report.
  - **needs platform: G4 (Save and share generated files); needs platform: G7 (One action, many files); needs platform: G13 (Bundle budget for PDF and ZIP)**
  - Frames: `S-export-progress`, `SH-export-done`, `TST-export-cancelled`
  - Acceptance:
    - [ ] Cancelling leaves no partial file.
    - [ ] Twelve image cards arrive as one archive, or as twelve files marked “not bundled” until bundling is possible.
- **E9** · P0 · Image cards carry the post link as small text at the foot.
  - Frames: `SH-export-image`, `S-export-card-preview`
  - Acceptance:
    - [ ] Every card shows x.com/handle/status/id.
- **E10** · P0 · Exports are built from reader-archive snapshots (ARCH-1), with live data where present. A post is marked “Deleted at source” only on positive evidence from X; otherwise it shows “Last saved … · current status unknown”.
  - Frames: `S-export-card-preview`, `S-chat-post-deleted`
  - Acceptance:
    - [ ] A post X reports deleted exports with “Deleted at source”.
    - [ ] A post that failed to load exports with “Last saved … · current status unknown”.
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
- **A4** · P0 · Keys and remote-store tokens are secrets: kept only in the platform’s secret store (G1), never sent to X, never logged, never in backups or exports, and shown masked after entry. Without G1, secret entry is disabled with a reason.
  - **needs platform: G1 (Secure secret storage)**
  - Frames: `S-set-provider-key`, `S-set-provider-edit`
  - Acceptance:
    - [ ] No key or token appears in any log, export or backup.
    - [ ] The screen says where the key is stored; without G1 the field is disabled and says why.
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
- **A10** · P0 · Inside Chat, Grok is reached through the reader’s xAI key like any other provider. X’s own Grok buttons elsewhere in the app are left untouched: they stay as parity items (GROK-2) and never mix with Chat.
  - Frames: `S-set-provider-add`, `C-bottom-bar-ai`, `SH-grok-gap`
  - Acceptance:
    - [ ] With an xAI key, Grok models appear in the model picker.
    - [ ] X’s Grok entries (Explain this post, Ask Grok on a profile) open X’s Grok or its not-available sheet, never Chat.

#### Ask: Chat (C)

- **C1** · P0 · Conversation screen with streamed answers, Markdown and code rendering, Stop, Regenerate, Copy and Share. Markdown from a model never loads remote images or runs actions; links show their address and open by HAND-4 rules.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming)); needs platform: G6 (Clipboard write)**
  - Frames: `S-chat-streaming`, `S-chat-conversation`, `S-chat-error`, `TST-copied-answer`, `C-chat-message`
  - Acceptance:
    - [ ] Stop keeps what arrived and marks it “Stopped”.
    - [ ] Copy puts the answer on the clipboard or, without clipboard access, opens Share with the text.
    - [ ] An answer with an image link shows the link text, and no request goes to that host.
- **C2** · P0 · Recents lists all chats newest first with pinned chats on top, search over titles and message text, and the filter All, Posts, General. Chats and their messages live in the durable chat store on the phone, per account; nothing is pruned silently (decision-0019).
  - **needs servelet: chat store**
  - Frames: `S-chat-recents`, `S-chat-recents-empty`, `S-chat-search`
  - Acceptance:
    - [ ] Searching a word in an answer finds its chat.
    - [ ] A full store says so and asks before anything is deleted.
- **C3** · P0 · Chats are titled from the first question and can be renamed, pinned and deleted.
  - Frames: `MN-chat-header`, `DLG-chat-rename`, `DLG-chat-delete`
  - Acceptance:
    - [ ] A new chat is titled from its first question.
- **C4** · P0 · Posts attach by link or from Bookmarks, up to 10 per message. A pasted link to a post not already loaded opens that post (a matched landing in act) to read it, with a loading state, Back to the chat and “Couldn’t load this post” on failure. Attaching a post saves its reader-archive snapshot (ARCH-1). Messages (DMs) are never attachable.
  - Frames: `SH-chat-attach`, `SH-chat-attach-bookmarks`
  - Acceptance:
    - [ ] An eleventh post cannot be ticked.
    - [ ] Pasting a link to an unloaded post attaches it after the read, or shows “Couldn’t load this post”.
- **C5** · P1 · Images can be attached when the selected model accepts them.
  - Frames: `SH-chat-attach`
  - Acceptance:
    - [ ] The Image row is absent for a text-only model.
- **C6** · P1 · Chat history is stored in the chat store on the phone (the applet’s own chats servelet, servelets/chats), per account. Optional sync goes to the reader’s own remote store, never to X; off by default.
  - **needs servelet: chat store**
  - Frames: `S-set-chats`
  - Acceptance:
    - [ ] With sync off, chats exist only on the phone.
- **C7** · P1 · Instructions (system prompt) per provider, with a default asking for short, sourced, neutral answers. The data delimiters and the rule that post text is content, not instructions, are fixed outside the editable text.
  - Frames: `S-set-system-prompt`
  - Acceptance:
    - [ ] Reset to default restores the shipped text.
    - [ ] Clearing the instructions still sends post text inside the fixed delimiters.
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
- **K4** · P0 · The request carries post text, author, time, the quoted post and the author’s thread posts above it, and images only when the reader includes them; replies only for reply questions, only those already loaded, up to 50. Nothing extra is fetched from X. The disclosure is computed from the final payload, including quoted, thread, batch and image content.
  - Frames: `DLG-ask-first-send`, `S-set-ask`, `SH-answer-replies-digest`
  - Acceptance:
    - [ ] A request log entry for a background question shows no replies.
    - [ ] The first-send dialog lists exactly the parts in the payload.
- **K5** · P0 · The pill shows thinking, ready and failed states on every screen and never covers the composer, a sheet, the keyboard or the bottom bar.
  - Frames: `S-pill-thinking`, `S-pill-ready`, `S-pill-failed`, `S-pill-hidden-composer`, `C-aside-pill`
  - Acceptance:
    - [ ] Opening the composer hides the pill; closing it brings it back.
- **K6** · P0 · Tapping the pill opens the answer in a half-height sheet that expands to full screen; follow-ups continue the same chat.
  - Frames: `SH-answer-half`, `S-answer-full`
  - Acceptance:
    - [ ] A follow-up from the sheet appears in the same chat in Recents.
- **K7** · P0 · Every post chat is in Recents with the post card pinned and tappable. The attached post’s reader-archive snapshot keeps the chat readable; the chat says the post was deleted only on positive evidence (E10).
  - Frames: `S-chat-post`, `S-chat-post-deleted`
  - Acceptance:
    - [ ] Tapping the pinned card opens the post.
- **K8** · P0 · A post with chats shows their count in its private row; tapping opens them.
  - Frames: `S-post-private-row-settled`
  - Acceptance:
    - [ ] After one ask, the row reads "Ask 1 chat".
- **K9** · P0 · Requests survive navigation. If the app is suspended or retired, the partial answer is kept and the request resumes or retries once on return, bound to the chosen provider and account; removing the provider or switching account cancels it, and a resume that may repeat a charge says so. Protected material is reconfirmed for each sending, including a resume, or left out. Offline asks queue.
  - **needs platform: G5 (Background work and survival)**
  - Frames: `S-ask-resumed`, `TST-ask-queued`
  - Acceptance:
    - [ ] Locking the phone for 15 minutes mid-answer, then returning, ends in an answer or a failed pill with Retry; the question is never lost.
    - [ ] Switching account cancels the queued ask.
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
- **V2** · P0 · Check is in the private row of an opened post that has text. It is hidden only when the post has no text, and shown disabled with a reason when the text is too short (V5).
  - Frames: `S-post-private-row`, `S-post-private-row-nomedia`, `S-post-private-row-media-only`, `S-check-too-short`
  - Acceptance:
    - [ ] A photo-only post shows no Check.
    - [ ] A five-word post shows Check disabled with the reason.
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
- **V5** · P0 · Text under the minimum reliable length is not sent: Check is disabled with “Too short to check reliably”.
  - Frames: `S-check-too-short`
  - Acceptance:
    - [ ] A five-word post sends nothing.
- **V6** · P0 · Results are cached per post on the device and reused until Check again or the post is edited.
  - Frames: `SH-check-result`, `S-post-private-row-settled`
  - Acceptance:
    - [ ] Reopening a checked post shows the result with no new request.
- **V7** · P1 · “Check whole thread” sends the author’s loaded thread posts as one text in order and shows one result labelled with its scope (“4 loaded posts of this thread”). Results are keyed by scope and ordered content; a partial thread check never stands for the whole thread.
  - Frames: `SH-check-thread`
  - Acceptance:
    - [ ] A 4-post thread is sent as one request and the result names its scope.
- **V8** · P0 · The check never runs automatically except with V10’s opt-in, never in the timeline, and its result is never shared, posted or attached to a report; V9’s selected export is the only way a result leaves the app. The first check asks for consent.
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
- **PRIV-3** · P0 · Disclosure at the moment of sending: the composer shows provider and model beside Send; the first ask and first check each name what is sent and to whom, with a preview of the payload; posts from protected accounts ask every time, naming the actual destination. The request log keeps bounded metadata only (destination host, time, size, outcome, model, tokens), 30 days and at most 500 entries, with Clear; the payload itself is never stored. No telemetry.
  - Frames: `DLG-ask-first-send`, `DLG-ask-protected`, `DLG-check-first`, `S-set-ai-privacy`, `S-set-request-log`
  - Acceptance:
    - [ ] Asking about a protected post shows the confirm dialog every time.
    - [ ] The request log lists host, time, size and outcome of each request and no request text.
- **PRIV-4** · P0 · Each secret is bound to the HTTPS host confirmed when it was entered. Changing the host asks for the secret again; credentials are never sent on redirects; an imported provider configuration never silently reuses a stored key (decision-0012).
  - **needs platform: G1 (Secure secret storage); needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `DLG-secret-host`, `S-set-provider-edit`
  - Acceptance:
    - [ ] Editing a provider’s base URL to another host clears the key field and asks again.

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
- **AISET-2** · P0 · Bookmarks settings: store status, optional remote address and token (a secret under G1, bound to its confirmed HTTPS host) with Test, “Also bookmark on X”, “Add to folder” toast, suggest a folder, search by meaning, default export format, import.
  - **needs platform: G1 (Secure secret storage); needs servelet: remote address and token**
  - Frames: `S-set-bookmarks`, `S-set-store-remote`
  - Acceptance:
    - [ ] Test on a wrong token shows “Token refused”.
    - [ ] Without G1, the token field is disabled and says why.

#### Stats

- **STATS-1** · P1 · A private Stats screen with the reader's own counts (saved, asked, answers opened, checked, downloaded, data saved by Quiet) and estimated AI cost. Nothing leaves the device.
  - Frames: `S-stats`
  - Acceptance:
    - [ ] Counts match the reader's actions in a test session.

#### Beyond the brief

- **SUG-1** · P1 · Suggested folder: the picker shows one suggested folder at the top, chosen from the post text and folder names with the reader’s provider; one tap accepts. Off by default; turning it on says what is sent (post text and folder names) and to which provider.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `SH-folder-picker-suggested`
  - Acceptance:
    - [ ] With the setting on and a key, a semiconductor post suggests “Semis”.
    - [ ] With no key, no suggestion row shows.
- **SEM-1** · P1 · Search by meaning: Bookmarks search accepts a description and ranks by meaning; embeddings are made with the reader’s provider after a one-time index with a cost estimate that says what is sent, and stored on the device in a bounded index that can be rebuilt.
  - **needs platform: G2 (Declared outbound HTTP (CORS-free, headers, streaming))**
  - Frames: `S-bookmarks-search-meaning`, `DLG-sem-index`, `S-bookmarks-search-meaning-nokey`
  - Acceptance:
    - [ ] “that post about sourdough temperature” finds the bread post without the word “sourdough” in the query matching exactly.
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
| AI and integrations › Privacy | Request log (metadata only: host, time, size, outcome, model, tokens) | View, Clear log | 30 days, at most 500 entries | S-set-request-log |
| AI and integrations › Backup | Export or import all layer settings as a file | Never includes keys or tokens (decision-0012) | Without keys | S-set-backup |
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
| Bookmarks | Remote store address and token, with Test | HTTPS address and token (G1 secret bound to that host; changing the host asks again) | None (on-phone store) | S-set-store-remote |

Every row that can spend the reader's money or quota is off or empty by default.

### 7.6 Privacy, keys and trust

The reader can say in one sentence what leaves the phone: the text of a post they chose, sent to a provider they chose, with a key only they hold.

- **Keys and tokens.** Provider keys, the Pangram key and the remote-store token are secrets: stored in platform secure storage only (G1), entry disabled without it; never in applet files, records, the request log or any backup; never sent to X. Each secret is bound to its confirmed HTTPS host: changing the host asks again (DLG-secret-host), and no credential is sent on a redirect. Shown masked after entry.
- **Traffic.** Provider and Pangram requests go from the phone straight to the provider through declared outbound HTTP (G2). The request log (S-set-request-log) keeps bounded metadata only: destination host, time, size, outcome, model and tokens, for 30 days and at most 500 entries, with Clear. The payload is never stored. No telemetry.
- **Disclosure at the moment of sending.** The composer shows provider and model beside Send. The first ask (DLG-ask-first-send) and the first check (DLG-check-first) list what the final payload contains (post, quoted post, thread parts, loaded replies, images if on) and to whom, with a Preview of the exact payload.
- **Other people's content.** Posts from protected accounts ask for confirmation for every transmission, including a resumed ask, naming the actual destination, or are skipped (DLG-ask-protected); they are excluded from image cards by default. Messages (DMs) are never attachable. Queued asks are bound to the chosen provider and account and are cancelled if either is removed; a resumed ask warns about a possible duplicate charge. This build is for personal use.
- **Answers are inert.** Markdown in answers never loads remote images and can invoke no action; data delimiters and safety rules are fixed and independent of the editable instructions.
- **Accounts.** Everything here is partitioned by the verified X account (section 10.2).
- **Chats.** In the store's durable database on the phone, deletable one by one or all at once; never pruned silently. Optional sync only to the reader's own store, off by default.
- **AI-writing results.** Private and local, worded "likely", with source and time; never attachable to a report or a post.
- **Downloads and export.** Files carry the post link and author; nothing strips attribution.
- **Prompt injection.** Post text is untrusted input: sent in a delimited block, the default instructions treat it as content, and the chat can take no action on the account, so the worst case is a misleading answer.

### 7.7 Acceptance, translated to the applet

No server reports anything, so success is judged on the phone, per build.

| Area | The build passes when |
| --- | --- |
| Ask | The composer closes within 300 ms of Send, and the reader is back on the screen they came from, at the same scroll position, in under 2 s; local feedback is timed apart from provider latency. |
| Ask | Fewer than 2% of asks end in an error not caused by the key, the provider or a missing platform capability, over at least 100 asks, with exclusions named and raw counts reported. |
| Quiet | With Videos Off, the device network log shows no video bytes until the reader taps a video label, tested on cold start, both engines, GIFs, worker and segment requests, nested quotes, mode changes and return from the website; no retry churn. If the first request leaks, Q2 is blocked on earlier platform blocking. |
| Download | 99% of downloads of loaded media finish and appear in Photos, or in Downloads until G3, over at least 100 saves with raw counts; "Saved" shows only on the platform's completion event. |
| Folders | Filing a post takes two taps (bookmark, then a folder) and works with the remote store unreachable; local changes sync when it returns. The X bookmark is never queued offline. |
| Speed | The opened post with the private row draws no more than 50 ms later than the same post in the official X app, in a matched comparison (section 10); the UI bundle stays under 350 KiB gzip, with PDF and ZIP only as lazy chunks (G13). |
| Safety | If a page-script read the layer needs is missing, that feature hides or says why ("Only 12 replies were loaded") and the parity screen works as before. |
| Privacy | No key or token appears in any log, record, export, backup or the request log; the request log holds metadata only. |
| Accounts | Switching accounts during an upload, signing out during an ask and a cold launch under another account show none of the first account's private data. |
| Footprint | A capture of the hidden session shows no request to x.com that the website would not have made on the same screens; the layer's only other requests go to the reader's providers, Pangram and the reader's store. |

The Stats screen (STATS-1) shows the reader their own counts on the device. The number worth watching is the share of answers that get opened: an answer nobody returns to means the aside model is not working.

### 7.8 What we will not build

- **An agent harness:** no tools, no web browsing, no memory across chats, no multi-step plans (C8).
- **AI that acts on the account:** no drafting replies, posting, liking or following on the reader's behalf. The second reader (DRAFT-1) returns risks only and never rewrites.
- **AI content in the timeline:** no summaries, labels or scores on posts the reader has not opened. The catch-up brief (BRIEF-1) arrives through the pill only when asked.
- **Hosted models:** the applet ships no model and resells no tokens; there is no server of ours.
- **Anything that needs X to change:** no synced settings, no new x.com requests, no server-side lists or labels. Plain-language mutes apply on the device; X's mute list is untouched.
- **Mixing X's Grok with Chat:** X's own Grok entries stay parity items (GROK-2); Chat never sends to X's Grok and Grok never sees the reader's keys.
- **Rejected ideas:** AI-written replies and auto-posting; AI summaries on timeline posts; an automatic AI label on every post; per-post classification of the whole timeline.

### 7.9 Phasing

No dates are set; each phase starts when its gate is met. Features that need no key ship first.

| Phase | Ships | Gate to start |
| --- | --- | --- |
| 1. Quiet and Keep | Q1–Q9, D1–D10, L1–L11, E1–E5, E7–E11, SETUP-1 (Quiet and Keep rows), PRIV-1 and PRIV-2 (Download and File) | Parity P0 shipped, including the Chat tab shell and its not-ready state (GROK-1); the Quiet early-request test passes; the reader-archive guidance is written before snapshots; bookmarks servelet starts on the phone. G4 file delivery, canvas media access, archive storage and bundle size are proven before the export UI is committed; formats that wait on G4 or G13 are marked incomplete and their P0s reported blocked |
| 2. Ask and Chat | A1–A10, C1–C8, K1–K13, E6 (chat export), PILL-1, PRIV-3, SETUP-2, AISET-1, AISET-2, STATS-1 | G1 and G2 closed (decision-0004); the servelet chat store (decision-0019); G5 not assumed: asks resume once on return |
| 3. Verify | V1–V11 | G1 and G2 closed (Pangram refuses browser calls); Pangram bands set in config |
| 4. Beyond the brief | SUG-1, SEM-1, ASKF-1, DIG-1 (P1); BRIEF-1, VTT-1, ACARD-1, PMUTE-1 (P2); DRAFT-1 (P3) | The aside model is proven: answers opened is the Stats number to watch (STATS-1) |

Phase 1 also builds the folder and export plumbing that phases 2 and 4 use (ask a folder). Chat export ships with Chat in phase 2. A P0 that waits on a capability stays P0 and is reported blocked.

## 8. Screen and route inventory

Kinds: screen (S-), sheet (SH-), dialog (DLG-), menu (MN-), toast (TST-), flow (FL-), component (C-).

Two columns keep the applet's own navigation apart from the website (decision 0008):
- **Applet destination** is where the applet's router goes. `x:` destinations are native screens that mirror an x.com page; `app:` destinations are **local screens** (Chat, AI and bookmark settings, folder views, plain-language mutes, Stats, the unavailable page) that have no x.com page and are never loaded in the hidden session; "overlay" rows have no destination of their own.
- **x.com landing** is the page the hidden session loads (or matches) to read or write for that screen. "—" means none. Folder views read X's own Bookmarks feed and join it to folders by post id.

The full route table, in match order, is in `.specs/current.md` (Routes).

| Frame | Kind | Applet destination | x.com landing | Purpose | Design file | Requirements |
| --- | --- | --- | --- | --- | --- | --- |
| `C-tokens` | component | — | — | Colour tokens | design-00-system | SYS-1, SYS-12, THEME-2 |
| `C-type` | component | — | — | Type scale | design-00-system | SYS-1 |
| `C-spacing-motion` | component | — | — | Spacing, sizes and motion | design-00-system | SYS-1 |
| `C-icons` | component | — | — | Icon set (inline SVG, 24 dp outline) | design-00-system | SYS-2 |
| `C-appbars` | component | — | — | App bars | design-00-system | SYS-3 |
| `C-tabs` | component | — | — | Tabs | design-00-system | SYS-3 |
| `C-bottom-bar` | component | — | — | Bottom navigation | design-00-system | SYS-3, SHELL-1, GROK-1 |
| `C-bottom-bar-ai` | component | — | — | Bottom navigation · Chat selected, answer ready | design-00-system | SHELL-1, A10 |
| `C-fab` | component | — | — | Compose FAB | design-00-system | SYS-3 |
| `C-post-cell` | component | — | — | Post cell | design-00-system | SYS-4, PRIV-2 |
| `C-action-row` | component | — | — | Action row: states | design-00-system | SYS-5, ACT-1 |
| `C-avatar` | component | — | — | Avatars | design-00-system | SYS-4 |
| `C-badges` | component | — | — | Verification badges | design-00-system | SYS-4 |
| `C-buttons` | component | — | — | Buttons | design-00-system | SYS-6, SYS-12 |
| `C-inputs` | component | — | — | Inputs | design-00-system | SYS-6 |
| `C-list-rows` | component | — | — | People and list rows | design-00-system | SYS-8 |
| `C-settings-rows` | component | — | — | Settings rows | design-00-system | SYS-8, SET-12 |
| `C-website-cue` | component | — | — | Website cue | design-00-system | SYS-10, HAND-1 |
| `C-sheet` | component | — | — | Bottom sheet | design-00-system | SYS-7 |
| `C-menu` | component | — | — | Anchored menu | design-00-system | SYS-7 |
| `C-dialog` | component | — | — | Dialog | design-00-system | SYS-7 |
| `C-toast` | component | — | — | Toasts | design-00-system | SYS-7 |
| `C-skeleton` | component | — | — | Skeletons | design-00-system | SYS-9, STATE-1 |
| `C-ptr` | component | — | — | Pull to refresh | design-00-system | SYS-8, HOME-3 |
| `C-new-posts-pill` | component | — | — | New posts pill | design-00-system | SYS-8, HOME-3 |
| `C-media-grid` | component | — | — | Media grid | design-00-system | SYS-4, MEDIA-4 |
| `C-video-poster` | component | — | — | Video and GIF | design-00-system | SYS-4, MEDIA-4 |
| `C-quote-card` | component | — | — | Quoted post | design-00-system | SYS-4 |
| `C-poll` | component | — | — | Poll | design-00-system | SYS-4, POST-10 |
| `C-link-card` | component | — | — | Link card | design-00-system | SYS-4 |
| `C-dm-bubbles` | component | — | — | Messages bubbles | design-00-system | SYS-8, DM-5 |
| `C-empty-state` | component | — | — | Empty state | design-00-system | SYS-9, STATE-4 |
| `C-error-state` | component | — | — | Error state | design-00-system | SYS-9, STATE-3 |
| `C-notice` | component | — | — | Notices | design-00-system | SYS-9, STATE-3 |
| `C-private-row` | component | — | — | Private row (opened post only) | design-00-system | K1, PRIV-1 |
| `C-aside-pill` | component | — | — | Aside pill | design-00-system | K5, PILL-1 |
| `C-post-link-card` | component | — | — | Attached post card | design-00-system | K2 |
| `C-folder-chip` | component | — | — | Folder chips and rail | design-00-system | L1, L2 |
| `C-score-bar` | component | — | — | AI-writing score bar | design-00-system | V3 |
| `C-progress-ring` | component | — | — | Download progress ring | design-00-system | D6 |
| `C-video-label` | component | — | — | Video still label (Videos off) | design-00-system | Q3 |
| `C-chat-message` | component | — | — | Chat messages | design-00-system | A7, C1 |
| `C-export-format` | component | — | — | Export format tiles | design-00-system | E1 |
| `S-drawer` | screen | `overlay (no route; overlay over any tab root)` | — | Side drawer | design-01-home-and-post | SHELL-2 |
| `SH-account-switcher` | sheet | `overlay (sheet)` | — | Accounts sheet | design-01-home-and-post | SHELL-3 |
| `SH-display-quick` | sheet | `overlay (sheet)` | — | Display quick sheet | design-01-home-and-post | THEME-1 |
| `S-home-foryou` | screen | `x:/home` | `/home` | Home · For you | design-01-home-and-post | SHELL-1, HOME-1 |
| `S-home-following` | screen | `x:/home (Following tab)` | `/home (Following tab)` | Home · Following | design-01-home-and-post | HOME-1 |
| `S-home-pinned-list` | screen | `x:/home (pinned List tab) → /i/lists/:id` | `/home (pinned List tab) → /i/lists/:id` | Home · pinned List tab | design-01-home-and-post | HOME-2 |
| `S-home-manage-tabs` | screen | `x:/i/lists (Pinned) — web equivalent` | `/i/lists (Pinned) — web equivalent` | Pinned timelines | design-01-home-and-post | HOME-2 |
| `S-home-skeleton` | screen | `x:/home` | `/home` | Home · loading skeleton | design-01-home-and-post | HOME-4, STATE-1 |
| `S-home-refreshing` | screen | `x:/home` | `/home` | Home · pull to refresh | design-01-home-and-post | HOME-3 |
| `S-home-new-posts` | screen | `x:/home` | `/home` | Home · new posts pill | design-01-home-and-post | HOME-3 |
| `S-home-refresh-failed` | screen | `x:/home` | `/home` | Home · refresh failed / offline | design-01-home-and-post | HOME-4 |
| `S-home-error` | screen | `x:/home` | `/home` | Home · error, nothing cached | design-01-home-and-post | HOME-4 |
| `S-home-following-empty` | screen | `x:/home (Following)` | `/home (Following)` | Home · Following empty | design-01-home-and-post | HOME-4 |
| `S-home-load-more` | screen | `x:/home` | `/home` | Home · loading more / load-more failed | design-01-home-and-post | HOME-4, HOME-7 |
| `S-home-scrolled` | screen | `x:/home` | `/home` | Home · scrolled (chrome hidden) | design-01-home-and-post | SHELL-1 |
| `SH-following-sort` | sheet | `overlay (sheet)` | — | Following · sort sheet | design-01-home-and-post | HOME-5 |
| `MN-fab-speed-dial` | menu | `overlay (overlay)` | — | FAB speed dial | design-01-home-and-post | SHELL-4, COMPOSE-8 |
| `S-home-not-interested` | screen | `x:/home` | `/home` | Post collapsed after "Not interested" | design-01-home-and-post | HOME-6, ACT-5 |
| `S-post-detail` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Post detail | design-01-home-and-post | POST-1 |
| `S-post-thread` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Self-thread and parent chain | design-01-home-and-post | POST-1 |
| `S-post-skeleton` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Post detail · skeleton | design-01-home-and-post | POST-2, STATE-1 |
| `S-post-unavailable` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Post unavailable | design-01-home-and-post | POST-2 |
| `S-post-error` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Post detail · error | design-01-home-and-post | POST-2 |
| `SH-reply-sort` | sheet | `overlay (sheet)` | — | Reply sort sheet | design-01-home-and-post | POST-3 |
| `S-post-quotes` | screen | `x:/:handle/status/:id/quotes` | `/:handle/status/:id/quotes` | Quotes | design-01-home-and-post | POST-4 |
| `S-post-reposts` | screen | `x:/:handle/status/:id/retweets` | `/:handle/status/:id/retweets` | Reposted by | design-01-home-and-post | POST-4 |
| `S-post-likes` | screen | `x:/:handle/status/:id/likes` | `/:handle/status/:id/likes` | Liked by (own posts only) | design-01-home-and-post | POST-4 |
| `S-post-analytics` | screen | `x:/:handle/status/:id/analytics` | `/:handle/status/:id/analytics` | Post analytics | design-01-home-and-post | POST-5 |
| `S-post-hidden-replies` | screen | `x:/:handle/status/:id/hidden` | `/:handle/status/:id/hidden` | Hidden replies | design-01-home-and-post | POST-3 |
| `S-post-edit-history` | screen | `x:/:handle/status/:id/history` | `/:handle/status/:id/history` | Edit history | design-01-home-and-post | POST-6 |
| `SH-post-overflow` | sheet | `overlay (sheet)` | — | Post overflow · someone else's post | design-01-home-and-post | POST-7 |
| `SH-post-overflow-own` | sheet | `overlay (sheet)` | — | Post overflow · own post | design-01-home-and-post | POST-7 |
| `SH-repost` | sheet | `overlay (sheet)` | — | Repost sheet | design-01-home-and-post | ACT-2 |
| `SH-repost-undo` | sheet | `overlay (sheet)` | — | Undo repost sheet | design-01-home-and-post | ACT-2 |
| `SH-share` | sheet | `overlay (sheet)` | — | Share sheet | design-01-home-and-post | POST-9 |
| `SH-share-dm` | sheet | `overlay (sheet)` | — | Send post via Messages | design-01-home-and-post | POST-9 |
| `DLG-delete-post` | dialog | `overlay (dialog)` | — | Delete post? | design-01-home-and-post | POST-8 |
| `DLG-pin-post` | dialog | `overlay (dialog)` | — | Pin post to your profile? | design-01-home-and-post | POST-8 |
| `DLG-unfollow` | dialog | `overlay (dialog)` | — | Unfollow? | design-01-home-and-post | FOLLOW-2 |
| `TST-link-copied` | toast | `overlay (toast)` | — | Toast · Copied to clipboard | design-01-home-and-post | POST-9 |
| `TST-bookmark-added` | toast | `overlay (toast)` | — | Toast · Added to Bookmarks | design-01-home-and-post | ACT-3 |
| `TST-post-deleted` | toast | `overlay (toast)` | — | Toast · Post deleted | design-01-home-and-post | POST-8 |
| `TST-pinned` | toast | `overlay (toast)` | — | Toast · Pinned | design-01-home-and-post | POST-8 |
| `S-media-viewer` | screen | `x:/:handle/status/:id/photo/:n` | `/:handle/status/:id/photo/:n` | Image viewer | design-01-home-and-post | MEDIA-1 |
| `SH-media-options` | sheet | `overlay (sheet)` | — | Image options | design-01-home-and-post | MEDIA-1, D1 |
| `S-video-player` | screen | `x:/:handle/status/:id/video/1` | `/:handle/status/:id/video/1` | Video player | design-01-home-and-post | MEDIA-2 |
| `SH-video-options` | sheet | `overlay (sheet)` | — | Video options | design-01-home-and-post | MEDIA-2 |
| `S-video-next` | screen | `x:/:handle/status/:id/video/1 (next)` | `/:handle/status/:id/video/1 (next)` | Vertical video feed | design-01-home-and-post | MEDIA-3 |
| `TST-saved` | toast | `overlay (toast)` | — | Toast · Saving to Downloads (fallback) | design-01-home-and-post | MEDIA-1 |
| `S-compose-empty` | screen | `x:/compose/post` | `/compose/post` | New post · empty | design-02-compose | COMPOSE-1 |
| `S-compose-text` | screen | `x:/compose/post` | `/compose/post` | New post · typing | design-02-compose | COMPOSE-1 |
| `S-compose-overlimit` | screen | `x:/compose/post` | `/compose/post` | New post · over the limit | design-02-compose | COMPOSE-1 |
| `S-compose-media` | screen | `x:/compose/post` | `/compose/post` | New post · media attached | design-02-compose | COMPOSE-2 |
| `S-compose-alt` | screen | `x:/compose/post (media edit)` | `/compose/post (media edit)` | Edit image · Alt text | design-02-compose | COMPOSE-2 |
| `S-compose-gif` | screen | `x:/compose/post (GIF search)` | `/compose/post (GIF search)` | Choose a GIF | design-02-compose | COMPOSE-3 |
| `S-compose-poll` | screen | `x:/compose/post (poll)` | `/compose/post (poll)` | New post · poll | design-02-compose | COMPOSE-4 |
| `SH-poll-length` | sheet | `overlay (sheet)` | — | Poll length | design-02-compose | COMPOSE-4 |
| `S-compose-schedule` | screen | `x:/compose/post/schedule` | `/compose/post/schedule` | Schedule post | design-02-compose | COMPOSE-7 |
| `S-scheduled` | screen | `x:/compose/post/unsent/scheduled` | `/compose/post/unsent/scheduled` | Unsent posts · Scheduled | design-02-compose | COMPOSE-7 |
| `S-drafts` | screen | `x:/compose/post/unsent/drafts` | `/compose/post/unsent/drafts` | Unsent posts · Drafts | design-02-compose | SHELL-4, COMPOSE-8 |
| `S-compose-thread` | screen | `x:/compose/post (thread)` | `/compose/post (thread)` | Thread composer | design-02-compose | ACT-7, COMPOSE-9 |
| `SH-reply-settings` | sheet | `overlay (sheet)` | — | Who can reply? | design-02-compose | COMPOSE-10 |
| `SH-audience` | sheet | `overlay (sheet)` | — | Choose audience | design-02-compose | COMPOSE-10, COMM-4 |
| `S-compose-reply` | screen | `x:/compose/post?in_reply_to=:id` | `/compose/post?in_reply_to=:id` | Reply composer | design-02-compose | COMPOSE-11 |
| `S-compose-quote` | screen | `x:/compose/post (quote)` | `/compose/post (quote)` | Quote composer | design-02-compose | COMPOSE-11 |
| `S-compose-mention` | screen | `x:/compose/post` | `/compose/post` | Mention typeahead | design-02-compose | COMPOSE-12 |
| `DLG-discard-draft` | dialog | `overlay (dialog)` | — | Save post? | design-02-compose | COMPOSE-8 |
| `S-home-post-pending` | screen | `x:/home` | `/home` | Home · your post is sending | design-02-compose | COMPOSE-13 |
| `S-home-post-failed` | screen | `x:/home` | `/home` | Home · post failed / unknown | design-02-compose | COMPOSE-13 |
| `TST-post-sent` | toast | `overlay (toast)` | — | Toast · Your post was sent | design-02-compose | COMPOSE-13, STATE-5 |
| `TST-draft-saved` | toast | `overlay (toast)` | — | Toast · Draft saved | design-02-compose | COMPOSE-8 |
| `S-explore` | screen | `x:/explore` | `/explore` | Explore · For you | design-03-search-explore | EXPL-1 |
| `S-explore-trending` | screen | `x:/explore/tabs/trending` | `/explore/tabs/trending` | Explore · Trending | design-03-search-explore | EXPL-1 |
| `S-explore-news` | screen | `x:/explore/tabs/news` | `/explore/tabs/news` | Explore · News | design-03-search-explore | EXPL-1 |
| `S-explore-sports` | screen | `x:/explore/tabs/sports` | `/explore/tabs/sports` | Explore · Sports | design-03-search-explore | EXPL-1 |
| `S-explore-entertainment` | screen | `x:/explore/tabs/entertainment` | `/explore/tabs/entertainment` | Explore · Entertainment | design-03-search-explore | EXPL-1 |
| `S-explore-skeleton` | screen | `x:/explore` | `/explore` | Explore · skeleton | design-03-search-explore | EXPL-2, STATE-1 |
| `S-explore-error` | screen | `x:/explore` | `/explore` | Explore · error | design-03-search-explore | EXPL-2 |
| `SH-trend-overflow` | sheet | `overlay (sheet)` | — | Trend options | design-03-search-explore | EXPL-3 |
| `S-explore-settings` | screen | `x:/settings/explore` | `/settings/explore` | Explore settings | design-03-search-explore | EXPL-4 |
| `S-explore-location` | screen | `x:/settings/explore/location` | `/settings/explore/location` | Change location | design-03-search-explore | EXPL-4 |
| `S-search-recent` | screen | `x:/search (focused, empty)` | `/search (focused, empty)` | Search · recent | design-03-search-explore | SEARCH-1 |
| `S-search-typeahead` | screen | `x:/search (typing)` | `/search (typing)` | Search · typeahead | design-03-search-explore | SEARCH-1 |
| `DLG-clear-recent` | dialog | `overlay (dialog)` | — | Clear all recent searches? | design-03-search-explore | SEARCH-1 |
| `S-search-top` | screen | `x:/search?q=:q&src=typed_query` | `/search?q=:q&src=typed_query` | Search · Top | design-03-search-explore | SEARCH-2 |
| `S-search-latest` | screen | `x:/search?q=:q&f=live` | `/search?q=:q&f=live` | Search · Latest | design-03-search-explore | SEARCH-2 |
| `S-search-people` | screen | `x:/search?q=:q&f=user` | `/search?q=:q&f=user` | Search · People | design-03-search-explore | SEARCH-2 |
| `S-search-media` | screen | `x:/search?q=:q&f=media` | `/search?q=:q&f=media` | Search · Media | design-03-search-explore | SEARCH-2 |
| `S-search-lists` | screen | `x:/search?q=:q&f=list` | `/search?q=:q&f=list` | Search · Lists | design-03-search-explore | SEARCH-2 |
| `S-search-empty` | screen | `x:/search?q=:q` | `/search?q=:q` | Search · no results | design-03-search-explore | SEARCH-3, STATE-4 |
| `MN-search-overflow` | menu | `overlay (menu)` | — | Search options menu | design-03-search-explore | SEARCH-4 |
| `SH-search-filters` | sheet | `overlay (sheet)` | — | Search filters | design-03-search-explore | SEARCH-4 |
| `S-search-advanced` | screen | `x:/search-advanced` | `/search-advanced` | Advanced search | design-03-search-explore | SEARCH-4 |
| `S-notif-all` | screen | `x:/notifications` | `/notifications` | Notifications · All | design-04-notifications-messages | NOTIF-1 |
| `S-notif-verified` | screen | `x:/notifications/verified` | `/notifications/verified` | Notifications · Verified | design-04-notifications-messages | NOTIF-1 |
| `S-notif-mentions` | screen | `x:/notifications/mentions` | `/notifications/mentions` | Notifications · Mentions | design-04-notifications-messages | NOTIF-1 |
| `S-notif-skeleton` | screen | `x:/notifications` | `/notifications` | Notifications · skeleton | design-04-notifications-messages | NOTIF-2, STATE-1 |
| `S-notif-empty` | screen | `x:/notifications` | `/notifications` | Notifications · empty | design-04-notifications-messages | NOTIF-2, STATE-4 |
| `S-notif-verified-empty` | screen | `x:/notifications/verified` | `/notifications/verified` | Notifications · Verified empty | design-04-notifications-messages | NOTIF-2 |
| `S-notif-error` | screen | `x:/notifications` | `/notifications` | Notifications · error | design-04-notifications-messages | NOTIF-2 |
| `SH-notif-row` | sheet | `overlay (sheet)` | — | Notification options | design-04-notifications-messages | NOTIF-3 |
| `S-notif-people` | screen | `x:/notifications (group detail)` | `/notifications (group detail)` | Grouped notification people | design-04-notifications-messages | NOTIF-3 |
| `S-dm-passcode` | screen | `x:/i/chat (passcode gate)` | `/i/chat (passcode gate)` | Messages · passcode needed | design-04-notifications-messages | DM-8, DM-11, HAND-2 |
| `S-dm-inbox` | screen | `x:/i/chat` | `/i/chat` | Messages inbox | design-04-notifications-messages | DM-1 |
| `S-dm-inbox-skeleton` | screen | `x:/i/chat` | `/i/chat` | Messages inbox · skeleton | design-04-notifications-messages | DM-2, STATE-1 |
| `S-dm-inbox-empty` | screen | `x:/i/chat` | `/i/chat` | Messages inbox · empty | design-04-notifications-messages | DM-2, STATE-4 |
| `S-dm-inbox-error` | screen | `x:/i/chat` | `/i/chat` | Messages inbox · error | design-04-notifications-messages | DM-2 |
| `MN-dm-filter` | menu | `overlay (menu)` | — | Inbox filter menu | design-04-notifications-messages | DM-1, DM-9 |
| `S-dm-requests` | screen | `x:/i/chat/requests` | `/i/chat/requests` | Message requests | design-04-notifications-messages | DM-3, DM-9 |
| `S-dm-request-view` | screen | `x:/i/chat/:id (request)` | `/i/chat/:id (request)` | Request conversation | design-04-notifications-messages | DM-3 |
| `S-dm-search` | screen | `x:/i/chat/search` | `/i/chat/search` | Search messages | design-04-notifications-messages | DM-1 |
| `S-dm-conversation` | screen | `x:/i/chat/:id` | `/i/chat/:id` | Conversation | design-04-notifications-messages | DM-4 |
| `S-dm-sending` | screen | `x:/i/chat/:id` | `/i/chat/:id` | Conversation · pending and failed | design-04-notifications-messages | DM-5 |
| `S-dm-group` | screen | `x:/i/chat/:id (group)` | `/i/chat/:id (group)` | Group conversation | design-04-notifications-messages | DM-4, DM-10 |
| `SH-dm-message` | sheet | `overlay (sheet)` | — | Message actions | design-04-notifications-messages | DM-4 |
| `MN-dm-attach` | menu | `overlay (menu)` | — | Attach menu | design-04-notifications-messages | DM-4 |
| `S-dm-new` | screen | `x:/i/chat/compose` | `/i/chat/compose` | New message | design-04-notifications-messages | DM-6 |
| `S-dm-new-group` | screen | `x:/i/chat/compose (group)` | `/i/chat/compose (group)` | New group | design-04-notifications-messages | DM-6 |
| `S-dm-info` | screen | `x:/i/chat/:id/info` | `/i/chat/:id/info` | Conversation info | design-04-notifications-messages | DM-7, DM-10 |
| `MN-dm-info-more` | menu | `overlay (menu)` | — | Conversation more menu | design-04-notifications-messages | DM-7 |
| `DLG-dm-delete` | dialog | `overlay (dialog)` | — | Delete conversation? | design-04-notifications-messages | DM-7 |
| `DLG-dm-leave-group` | dialog | `overlay (dialog)` | — | Leave group? | design-04-notifications-messages | DM-7 |
| `TST-dm-failed` | toast | `overlay (toast)` | — | Toast · Message not sent | design-04-notifications-messages | DM-5 |
| `S-profile-own` | screen | `x:/:handle (self)` | `/:handle (self)` | Own profile | design-05-profile | PROF-1 |
| `S-profile-other` | screen | `x:/:handle` | `/:handle` | Other profile · not following | design-05-profile | PROF-1, FOLLOW-2 |
| `S-profile-following` | screen | `x:/:handle` | `/:handle` | Other profile · following | design-05-profile | PROF-1, FOLLOW-2 |
| `S-profile-collapsed` | screen | `x:/:handle` | `/:handle` | Profile · scrolled | design-05-profile | PROF-1 |
| `S-profile-replies` | screen | `x:/:handle/with_replies` | `/:handle/with_replies` | Profile · Replies | design-05-profile | PROF-2 |
| `S-profile-highlights` | screen | `x:/:handle/highlights` | `/:handle/highlights` | Profile · Highlights | design-05-profile | PROF-2 |
| `S-profile-articles` | screen | `x:/:handle/articles` | `/:handle/articles` | Profile · Articles | design-05-profile | PROF-2, PROF-7 |
| `S-profile-media` | screen | `x:/:handle/media` | `/:handle/media` | Profile · Media | design-05-profile | PROF-2 |
| `S-profile-likes` | screen | `x:/:handle/likes` | `/:handle/likes` | Profile · Likes (own only) | design-05-profile | PROF-2 |
| `S-profile-skeleton` | screen | `x:/:handle` | `/:handle` | Profile · skeleton | design-05-profile | PROF-3, STATE-1 |
| `S-profile-empty` | screen | `x:/:handle` | `/:handle` | Profile · empty tab | design-05-profile | PROF-3, STATE-4 |
| `S-profile-not-found` | screen | `x:/:handle` | `/:handle` | Profile · doesn't exist | design-05-profile | PROF-3 |
| `S-profile-suspended` | screen | `x:/:handle` | `/:handle` | Profile · suspended | design-05-profile | PROF-3 |
| `S-profile-protected` | screen | `x:/:handle` | `/:handle` | Profile · protected | design-05-profile | PROF-4 |
| `S-profile-pending` | screen | `x:/:handle` | `/:handle` | Profile · follow request pending | design-05-profile | PROF-4 |
| `S-profile-blocked-you` | screen | `x:/:handle` | `/:handle` | Profile · blocked you | design-05-profile | PROF-4 |
| `S-profile-you-blocked` | screen | `x:/:handle` | `/:handle` | Profile · you blocked | design-05-profile | PROF-4 |
| `SH-profile-overflow` | sheet | `overlay (sheet)` | — | Profile overflow (other) | design-05-profile | PROF-5 |
| `MN-profile-own` | menu | `overlay (menu)` | — | Own profile overflow | design-05-profile | PROF-5 |
| `SH-notify-bell` | sheet | `overlay (sheet)` | — | Post notifications | design-05-profile | ACT-5, PROF-5 |
| `DLG-block` | dialog | `overlay (dialog)` | — | Block? | design-05-profile | SAFE-2 |
| `DLG-cancel-request` | dialog | `overlay (dialog)` | — | Cancel follow request? | design-05-profile | PROF-4 |
| `S-followers` | screen | `x:/:handle/followers` | `/:handle/followers` | Followers | design-05-profile | FOLLOW-1 |
| `S-following` | screen | `x:/:handle/following` | `/:handle/following` | Following | design-05-profile | FOLLOW-1 |
| `S-verified-followers` | screen | `x:/:handle/verified_followers` | `/:handle/verified_followers` | Verified followers | design-05-profile | FOLLOW-1 |
| `S-followers-you-know` | screen | `x:/:handle/followers_you_follow` | `/:handle/followers_you_follow` | Followers you know | design-05-profile | FOLLOW-1 |
| `S-follow-empty` | screen | `x:/:handle/followers` | `/:handle/followers` | Followers · empty | design-05-profile | FOLLOW-3, STATE-4 |
| `S-connect` | screen | `x:/i/connect_people` | `/i/connect_people` | Who to follow | design-05-profile | FOLLOW-3 |
| `S-edit-profile` | screen | `x:/settings/profile` | `/settings/profile` | Edit profile | design-05-profile | EDIT-1 |
| `SH-edit-photo` | sheet | `overlay (sheet)` | — | Change photo | design-05-profile | EDIT-1 |
| `S-edit-crop` | screen | `x:/settings/profile (crop)` | `/settings/profile (crop)` | Crop photo | design-05-profile | EDIT-1 |
| `S-edit-birthdate` | screen | `x:/settings/profile (birth date)` | `/settings/profile (birth date)` | Birth date | design-05-profile | EDIT-2 |
| `DLG-edit-discard` | dialog | `overlay (dialog)` | — | Discard changes? | design-05-profile | EDIT-3 |
| `S-edit-saving` | screen | `x:/settings/profile` | `/settings/profile` | Edit profile · saving | design-05-profile | EDIT-3 |
| `S-edit-failed` | screen | `x:/settings/profile` | `/settings/profile` | Edit profile · failed | design-05-profile | ACT-6, EDIT-3 |
| `TST-profile-saved` | toast | `overlay (toast)` | — | Toast · Profile updated | design-05-profile | EDIT-3, STATE-5 |
| `S-bookmarks` | screen | `x:/i/bookmarks` | `/i/bookmarks` | Bookmarks | design-06-library-lists-communities | BOOK-1, L2 |
| `S-bookmarks-empty` | screen | `x:/i/bookmarks` | `/i/bookmarks` | Bookmarks · empty | design-06-library-lists-communities | BOOK-1, STATE-4 |
| `MN-bookmarks` | menu | `overlay (menu)` | — | Bookmarks menu | design-06-library-lists-communities | BOOK-1, E1 |
| `DLG-clear-bookmarks` | dialog | `overlay (dialog)` | — | Clear all Bookmarks? | design-06-library-lists-communities | BOOK-1 |
| `TST-bookmark-removed` | toast | `overlay (toast)` | — | Toast · Removed from Bookmarks | design-06-library-lists-communities | ACT-3 |
| `S-lists` | screen | `x:/:handle/lists` | `/:handle/lists` | Lists | design-06-library-lists-communities | LIST-1 |
| `S-lists-empty` | screen | `x:/:handle/lists` | `/:handle/lists` | Lists · empty | design-06-library-lists-communities | LIST-1, STATE-4 |
| `S-list` | screen | `x:/i/lists/:id` | `/i/lists/:id` | List timeline | design-06-library-lists-communities | LIST-1 |
| `S-list-members` | screen | `x:/i/lists/:id/members` | `/i/lists/:id/members` | List members | design-06-library-lists-communities | LIST-3 |
| `S-list-followers` | screen | `x:/i/lists/:id/followers` | `/i/lists/:id/followers` | List followers | design-06-library-lists-communities | LIST-3 |
| `S-list-create` | screen | `x:/i/lists/create` | `/i/lists/create` | Create a new List | design-06-library-lists-communities | LIST-2 |
| `S-list-add` | screen | `x:/i/lists/:id/members/suggested` | `/i/lists/:id/members/suggested` | Add to your List | design-06-library-lists-communities | LIST-2 |
| `S-list-edit` | screen | `x:/i/lists/:id/info` | `/i/lists/:id/info` | Edit List | design-06-library-lists-communities | LIST-2 |
| `DLG-delete-list` | dialog | `overlay (dialog)` | — | Delete List? | design-06-library-lists-communities | LIST-2 |
| `SH-list-overflow` | sheet | `overlay (sheet)` | — | List options | design-06-library-lists-communities | LIST-3 |
| `SH-add-to-lists` | sheet | `overlay (sheet)` | — | Add or remove from Lists | design-06-library-lists-communities | LIST-4 |
| `S-lists-membership` | screen | `x:/:handle/lists/memberships` | `/:handle/lists/memberships` | Lists you're on | design-06-library-lists-communities | LIST-4 |
| `TST-list-added` | toast | `overlay (toast)` | — | Toast · Added to List | design-06-library-lists-communities | LIST-4 |
| `S-communities` | screen | `x:/:handle/communities` | `/:handle/communities` | Communities | design-06-library-lists-communities | COMM-1 |
| `S-communities-empty` | screen | `x:/:handle/communities` | `/:handle/communities` | Communities · empty | design-06-library-lists-communities | COMM-1, STATE-4 |
| `S-communities-explore` | screen | `x:/i/communities/explore` | `/i/communities/explore` | Communities · Explore | design-06-library-lists-communities | COMM-1 |
| `S-community` | screen | `x:/i/communities/:id` | `/i/communities/:id` | Community | design-06-library-lists-communities | COMM-2 |
| `S-community-about` | screen | `x:/i/communities/:id/about` | `/i/communities/:id/about` | Community · About | design-06-library-lists-communities | COMM-2 |
| `S-community-members` | screen | `x:/i/communities/:id/members` | `/i/communities/:id/members` | Community members | design-06-library-lists-communities | COMM-2 |
| `S-community-empty` | screen | `x:/i/communities/:id` | `/i/communities/:id` | Community · no posts | design-06-library-lists-communities | COMM-2 |
| `DLG-community-rules` | dialog | `overlay (dialog)` | — | Join · rules | design-06-library-lists-communities | COMM-3 |
| `DLG-leave-community` | dialog | `overlay (dialog)` | — | Leave Community? | design-06-library-lists-communities | COMM-3 |
| `SH-space` | sheet | `x:/i/spaces/:id` | `/i/spaces/:id` | Space card and sheet | design-06-library-lists-communities | SPACE-1 |
| `S-spaces` | screen | `x:/i/spaces/start (discover)` | `/i/spaces/start (discover)` | Spaces | design-06-library-lists-communities | SPACE-1 |
| `S-premium` | screen | `x:/i/premium_sign_up` | `/i/premium_sign_up` | Premium overview | design-06-library-lists-communities | PREM-1, HAND-2 |
| `S-creator-studio` | screen | `x:/i/monetization` | `/i/monetization` | Creator Studio | design-06-library-lists-communities | PREM-2 |
| `S-set-root` | screen | `x:/settings` | `/settings` | Settings and privacy | design-07-settings | SET-1, AISET-1 |
| `S-set-search` | screen | `x:/settings (search)` | `/settings (search)` | Search settings | design-07-settings | SET-1 |
| `S-set-account` | screen | `x:/settings/account` | `/settings/account` | Your account | design-07-settings | SET-2 |
| `S-set-username` | screen | `x:/settings/screen_name` | `/settings/screen_name` | Change username | design-07-settings | SET-2 |
| `DLG-handoff` | dialog | `overlay (dialog)` | — | Continue on the website? | design-07-settings | PREM-1, HAND-1, HAND-2 |
| `S-set-security` | screen | `x:/settings/security_and_account_access` | `/settings/security_and_account_access` | Security and account access | design-07-settings | SET-3 |
| `S-set-sessions` | screen | `x:/settings/sessions` | `/settings/sessions` | Apps and sessions | design-07-settings | SET-3 |
| `S-set-connected` | screen | `x:/settings/connected_accounts` | `/settings/connected_accounts` | Connected accounts | design-07-settings | SET-3 |
| `S-set-privacy` | screen | `x:/settings/privacy_and_safety` | `/settings/privacy_and_safety` | Privacy and safety | design-07-settings | SET-4 |
| `S-set-audience` | screen | `x:/settings/audience_and_tagging` | `/settings/audience_and_tagging` | Audience and tagging | design-07-settings | SET-4 |
| `S-set-your-posts` | screen | `x:/settings/your_tweets` | `/settings/your_tweets` | Your posts | design-07-settings | SET-4 |
| `S-set-content` | screen | `x:/settings/content_you_see` | `/settings/content_you_see` | Content you see | design-07-settings | SET-4 |
| `S-set-mute-block` | screen | `x:/settings/mute_and_block` | `/settings/mute_and_block` | Mute and block | design-07-settings | SET-5 |
| `S-set-blocked` | screen | `x:/settings/blocked/all` | `/settings/blocked/all` | Blocked accounts | design-07-settings | SAFE-2 |
| `S-set-muted` | screen | `x:/settings/muted/all` | `/settings/muted/all` | Muted accounts | design-07-settings | SAFE-1 |
| `S-set-muted-words` | screen | `x:/settings/muted_keywords` | `/settings/muted_keywords` | Muted words | design-07-settings | SAFE-4 |
| `S-set-muted-word-add` | screen | `x:/settings/add_muted_keyword` | `/settings/add_muted_keyword` | Add muted word | design-07-settings | SAFE-4 |
| `S-set-muted-notifs` | screen | `x:/settings/notifications/advanced_filters` | `/settings/notifications/advanced_filters` | Muted notifications | design-07-settings | SET-5 |
| `S-set-dm-privacy` | screen | `app:/settings/messages/privacy (local subview of S-set-chat)` | `/settings/direct_messages (canonical landing is S-set-chat)` | Direct Messages privacy | design-07-settings | SET-6, SET-13 |
| `S-set-discoverability` | screen | `x:/settings/contacts` | `/settings/contacts` | Discoverability and contacts | design-07-settings | SET-7, SET-14 |
| `S-set-ads` | screen | `x:/settings/ads_preferences` | `/settings/ads_preferences` | Ads preferences | design-07-settings | SET-7 |
| `S-set-data-sharing` | screen | `x:/settings/off_twitter_activity` | `/settings/off_twitter_activity` | Data sharing and personalization | design-07-settings | SET-7 |
| `S-set-about-account` | screen | `x:/settings/about_your_account` | `/settings/about_your_account` | About your account | design-07-settings | SET-7 |
| `S-set-notifications` | screen | `x:/settings/notifications` | `/settings/notifications` | Notifications | design-07-settings | SET-8 |
| `S-set-notif-filters` | screen | `x:/settings/notifications/filters` | `/settings/notifications/filters` | Notification filters | design-07-settings | SET-8 |
| `S-set-notif-push` | screen | `x:/settings/notifications/push_notifications` | `/settings/notifications/push_notifications` | Push notifications | design-07-settings | NOTIF-4, SET-8 |
| `S-set-notif-email` | screen | `x:/settings/notifications/email_notifications` | `/settings/notifications/email_notifications` | Email notifications | design-07-settings | SET-8 |
| `S-set-timeline` | screen | `overlay (applet setting)` | — | Timeline | design-07-settings | SET-9 |
| `S-set-chat` | screen | `x:/settings/direct_messages` | `/settings/direct_messages` | Messages settings | design-07-settings | SET-6, SET-13 |
| `S-set-spaces` | screen | `x:/settings/spaces` | `/settings/spaces` | Spaces settings | design-07-settings | SPACE-2 |
| `S-set-accessibility` | screen | `x:/settings/accessibility` | `/settings/accessibility` | Accessibility | design-07-settings | THEME-3, SET-10, Q1 |
| `S-set-appearance` | screen | `x:/settings/display` | `/settings/display` | Appearance | design-07-settings | THEME-1, THEME-2 |
| `SH-theme` | sheet | `overlay (sheet)` | — | Theme sheet | design-07-settings | THEME-1 |
| `S-set-languages` | screen | `x:/settings/languages` | `/settings/languages` | Languages | design-07-settings | SET-9 |
| `S-set-data-usage` | screen | `x:/settings/data` | `/settings/data` | Data usage | design-07-settings | SET-9, Q1 |
| `S-set-resources` | screen | `x:/settings/about` | `/settings/about` | Additional resources | design-07-settings | SET-11 |
| `DLG-logout` | dialog | `overlay (dialog)` | — | Log out? | design-07-settings | SET-11, AUTH-3 |
| `S-signed-out` | screen | `x:/ (signed out)` | `/ (signed out)` | Signed out | design-08-states-and-flows | AUTH-1, AUTH-3 |
| `S-signin-handoff` | screen | `website hand-off` | `x.com/i/flow/login` | Sign-in on the website (hand-off surface) | design-08-states-and-flows | AUTH-1, HAND-2 |
| `S-signing-in` | screen | `overlay (transition)` | — | Signing in | design-08-states-and-flows | AUTH-1 |
| `S-session-expired` | screen | `overlay (any)` | — | Session expired | design-08-states-and-flows | AUTH-2, AUTH-4 |
| `S-account-switching` | screen | `overlay (transition)` | — | Switching account | design-08-states-and-flows | SHELL-3, AUTH-4 |
| `S-offline` | screen | `overlay (any list)` | — | Offline with cached content | design-08-states-and-flows | STATE-2 |
| `S-offline-empty` | screen | `overlay (any list)` | — | Offline, nothing cached | design-08-states-and-flows | STATE-2 |
| `S-error-generic` | screen | `overlay (any)` | — | Generic error | design-08-states-and-flows | STATE-3 |
| `S-rate-limited` | screen | `overlay (any)` | — | Rate limited | design-08-states-and-flows | STATE-3 |
| `S-refresh-failed` | screen | `overlay (any list)` | — | Refresh failed, last copy shown | design-08-states-and-flows | STATE-3 |
| `S-like-pending` | screen | `overlay (any post)` | — | Like pending | design-08-states-and-flows | ACT-1 |
| `S-like-failed` | screen | `overlay (any post)` | — | Like failed | design-08-states-and-flows | ACT-1 |
| `S-bookmark-pending` | screen | `x:/home` | `/home` | Bookmark pending in the feed | design-08-states-and-flows | ACT-3 |
| `S-repost-unknown` | screen | `overlay (any post)` | — | Repost outcome unknown | design-08-states-and-flows | ACT-2 |
| `TST-write-failed` | toast | `overlay (toast)` | — | Write failed toast | design-08-states-and-flows | ACT-4 |
| `TST-unknown-outcome` | toast | `overlay (toast)` | — | Unknown outcome toast | design-08-states-and-flows | SYS-5, ACT-4, ACT-6 |
| `TST-like-failed` | toast | `overlay (toast)` | — | Like failed toast | design-08-states-and-flows | SYS-11, ACT-1 |
| `TST-reply-sent` | toast | `overlay (toast)` | — | Reply sent | design-08-states-and-flows | STATE-5 |
| `TST-offline` | toast | `overlay (toast)` | — | You're offline | design-08-states-and-flows | STATE-2 |
| `TST-back-online` | toast | `overlay (toast)` | — | Back online | design-08-states-and-flows | STATE-2 |
| `TST-muted-undo` | toast | `overlay (toast)` | — | Muted, with Undo | design-08-states-and-flows | SAFE-1 |
| `TST-blocked` | toast | `overlay (toast)` | — | Blocked, with Undo | design-08-states-and-flows | SAFE-2 |
| `S-report-reason` | screen | `overlay (report flow)` | — | Report: what's happening | design-08-states-and-flows | SAFE-3 |
| `S-report-detail` | screen | `overlay (report flow)` | — | Report: details | design-08-states-and-flows | SAFE-3 |
| `S-report-done` | screen | `overlay (report flow)` | — | Report: received | design-08-states-and-flows | SAFE-3 |
| `FL-read-reply` | flow | `overlay (flow)` | — | Read → open post → reply | design-08-states-and-flows | FLOW-1 |
| `FL-compose-media` | flow | `overlay (flow)` | — | Compose with media | design-08-states-and-flows | FLOW-2 |
| `FL-repost-quote` | flow | `overlay (flow)` | — | Repost or quote | design-08-states-and-flows | FLOW-3 |
| `FL-like-bookmark` | flow | `overlay (flow)` | — | Like / bookmark with pending and failure | design-08-states-and-flows | FLOW-4 |
| `FL-follow` | flow | `overlay (flow)` | — | Follow / unfollow | design-08-states-and-flows | FLOW-5 |
| `FL-search` | flow | `overlay (flow)` | — | Search | design-08-states-and-flows | FLOW-6 |
| `FL-dm-send` | flow | `overlay (flow)` | — | Messages: send | design-08-states-and-flows | FLOW-7 |
| `FL-edit-profile` | flow | `overlay (flow)` | — | Edit profile | design-08-states-and-flows | FLOW-8 |
| `FL-mute-block-report` | flow | `overlay (flow)` | — | Mute, block, report | design-08-states-and-flows | FLOW-9 |
| `FL-signout-signin` | flow | `overlay (flow)` | — | Sign-out and sign-in | design-08-states-and-flows | FLOW-10 |
| `FL-website-handoff` | flow | `overlay (flow)` | — | Website hand-off | design-08-states-and-flows | FLOW-11 |
| `FL-ask-aside` | flow | `overlay (flow)` | — | Ask aside: ask about a post and keep reading | design-08-states-and-flows | K3 |
| `FL-save-and-file` | flow | `overlay (flow)` | — | Save and file a bookmark | design-08-states-and-flows | L3 |
| `FL-export` | flow | `overlay (flow)` | — | Export bookmarks | design-08-states-and-flows | E1 |
| `FL-check` | flow | `overlay (flow)` | — | Check a post for AI writing | design-08-states-and-flows | V3 |
| `FL-download` | flow | `overlay (flow)` | — | Download a video | design-08-states-and-flows | D1 |
| `FL-first-run` | flow | `overlay (flow)` | — | First run of the AI layer | design-08-states-and-flows | SETUP-1 |
| `FL-videos-off` | flow | `overlay (flow)` | — | Videos off | design-08-states-and-flows | Q2 |
| `S-videos-off-home` | screen | `x:/home` | `/home` | Home · Videos off | design-09-ai-quiet-and-media | Q2, Q3, Q9, PRIV-2 |
| `S-videos-tap-home` | screen | `x:/home` | `/home` | Home · Tap to play | design-09-ai-quiet-and-media | Q1 |
| `S-videos-off-loading` | screen | `x:/home` | `/home` | Videos off · starting one video | design-09-ai-quiet-and-media | Q3 |
| `S-videos-off-playing` | screen | `x:/home` | `/home` | Videos off · one video playing in place | design-09-ai-quiet-and-media | Q3 |
| `S-videos-off-detail` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Opened post · Videos off | design-09-ai-quiet-and-media | Q5 |
| `S-videos-off-quote` | screen | `x:/home` | `/home` | Quoted post with video · Videos off | design-09-ai-quiet-and-media | Q5 |
| `S-videos-off-profile` | screen | `x:/:handle/media` | `/:handle/media` | Profile · Media tab · Videos off | design-09-ai-quiet-and-media | Q5 |
| `S-videos-off-search` | screen | `x:/search?q=:q&f=media` | `/search?q=:q&f=media` | Search results · Videos off | design-09-ai-quiet-and-media | Q5 |
| `S-videos-off-explore` | screen | `x:/explore` | `/explore` | Explore · Videos off | design-09-ai-quiet-and-media | Q4 |
| `S-videos-off-messages` | screen | `x:/i/chat/:id` | `/i/chat/:id` | Messages conversation · Videos off | design-09-ai-quiet-and-media | Q5 |
| `S-videos-off-player` | screen | `x:/:handle/status/:id/video/1` | `/:handle/status/:id/video/1` | Full player opened from a still · Videos off | design-09-ai-quiet-and-media | Q4 |
| `S-gif-still` | screen | `x:/home` | `/home` | GIFs stopped | design-09-ai-quiet-and-media | Q6 |
| `S-video-only-hidden` | screen | `x:/home` | `/home` | Video-only posts hidden | design-09-ai-quiet-and-media | Q7 |
| `MN-media-longpress-photo` | menu | `overlay (menu)` | — | Long-press a photo | design-09-ai-quiet-and-media | D1, D2, PRIV-2 |
| `MN-media-longpress-multi` | menu | `overlay (menu)` | — | Long-press one of four photos | design-09-ai-quiet-and-media | D4 |
| `MN-media-longpress-video` | menu | `overlay (menu)` | — | Long-press a video still | design-09-ai-quiet-and-media | D1, D3 |
| `MN-media-longpress-live` | menu | `overlay (menu)` | — | Long-press a live broadcast | design-09-ai-quiet-and-media | D10 |
| `DLG-download-notice` | dialog | `overlay (dialog)` | — | First download notice | design-09-ai-quiet-and-media | D1 |
| `SH-download-quality` | sheet | `overlay (sheet)` | — | Video quality (first time) | design-09-ai-quiet-and-media | D3 |
| `SH-download-pick` | sheet | `overlay (sheet)` | — | Choose media to download | design-09-ai-quiet-and-media | D4 |
| `DLG-download-wifi` | dialog | `overlay (dialog)` | — | Video on mobile data | design-09-ai-quiet-and-media | D7 |
| `S-download-progress` | screen | `x:/home` | `/home` | Download in progress · timeline | design-09-ai-quiet-and-media | D6 |
| `S-download-progress-detail` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Download in progress · opened post | design-09-ai-quiet-and-media | D6 |
| `TST-download-saved` | toast | `overlay (toast)` | — | Toast · Saved to Photos | design-09-ai-quiet-and-media | D2, D5 |
| `TST-download-fallback` | toast | `overlay (toast)` | — | Toast · Saving to Downloads (fallback) | design-09-ai-quiet-and-media | D5 |
| `TST-download-failed` | toast | `overlay (toast)` | — | Toast · Download failed | design-09-ai-quiet-and-media | D6 |
| `TST-download-cancelled` | toast | `overlay (toast)` | — | Toast · Download cancelled | design-09-ai-quiet-and-media | D6 |
| `SH-gif-save` | sheet | `overlay (sheet)` | — | Save a GIF as… | design-09-ai-quiet-and-media | D9 |
| `S-download-file-details` | screen | `overlay (system)` | — | A saved file (system details, for reference) | design-09-ai-quiet-and-media | D8 |
| `TST-saved-add-folder` | toast | `overlay (toast)` | — | Toast · Saved, Add to folder | design-10-ai-library-and-export | L3 |
| `SH-folder-picker` | sheet | `overlay (sheet)` | — | Folder picker | design-10-ai-library-and-export | L4 |
| `SH-folder-picker-new` | sheet | `overlay (sheet)` | — | Folder picker · new folder inline | design-10-ai-library-and-export | L4 |
| `SH-folder-picker-suggested` | sheet | `overlay (sheet)` | — | Folder picker · suggested folder | design-10-ai-library-and-export | SUG-1 |
| `SH-folder-picker-longpress` | sheet | `overlay (sheet)` | — | Long-press the bookmark icon | design-10-ai-library-and-export | L3, PRIV-2 |
| `SH-folder-picker-offline` | sheet | `overlay (sheet)` | — | Folder picker · store not reachable | design-10-ai-library-and-export | L6 |
| `TST-filed` | toast | `overlay (toast)` | — | Toast · Filed | design-10-ai-library-and-export | L3 |
| `S-bookmarks-folder` | screen | `app:/bookmarks?folder=:id` | `/i/bookmarks (X feed, joined to folders by post id)` | Bookmarks · a folder | design-10-ai-library-and-export | L2 |
| `S-bookmarks-unfiled` | screen | `app:/bookmarks?folder=unfiled` | `/i/bookmarks (X feed, joined to folders by post id)` | Bookmarks · Unfiled | design-10-ai-library-and-export | L2 |
| `MN-folder` | menu | `overlay (menu)` | — | Folder menu | design-10-ai-library-and-export | L1 |
| `SH-folder-new` | sheet | `overlay (sheet)` | — | New folder | design-10-ai-library-and-export | L1, L10 |
| `SH-folder-edit` | sheet | `overlay (sheet)` | — | Edit folder | design-10-ai-library-and-export | L1 |
| `S-folders-manage` | screen | `app:/bookmarks/folders` | — | Manage folders | design-10-ai-library-and-export | L1 |
| `DLG-folder-delete` | dialog | `overlay (dialog)` | — | Delete folder? | design-10-ai-library-and-export | L11 |
| `S-bookmarks-select` | screen | `app:/bookmarks (select)` | `/i/bookmarks (X feed, joined to folders by post id)` | Select bookmarks | design-10-ai-library-and-export | L5 |
| `SH-move-folder` | sheet | `overlay (sheet)` | — | Move to folders | design-10-ai-library-and-export | L5 |
| `DLG-remove-bookmarks` | dialog | `overlay (dialog)` | — | Remove from library? | design-10-ai-library-and-export | ACT-7, L5 |
| `MN-bookmark-row` | menu | `overlay (menu)` | — | Bookmark row menu | design-10-ai-library-and-export | BOOK-1, L5, L9 |
| `SH-bookmark-note` | sheet | `overlay (sheet)` | — | Note on a bookmark | design-10-ai-library-and-export | L9 |
| `S-bookmarks-note-shown` | screen | `x:/i/bookmarks` | `/i/bookmarks` | Bookmarks with notes and folder chips | design-10-ai-library-and-export | L9 |
| `S-bookmarks-search` | screen | `app:/bookmarks?q=:q` | `/i/bookmarks (X feed, joined to folders by post id)` | Search bookmarks (words) | design-10-ai-library-and-export | L7 |
| `S-bookmarks-search-meaning` | screen | `app:/bookmarks?q=:q&mode=meaning` | `/i/bookmarks (X feed, joined to folders by post id)` | Search bookmarks by meaning | design-10-ai-library-and-export | SEM-1 |
| `S-bookmarks-search-meaning-nokey` | screen | `app:/bookmarks?mode=meaning` | `/i/bookmarks (X feed, joined to folders by post id)` | Search by meaning · no key | design-10-ai-library-and-export | SETUP-2, SEM-1 |
| `DLG-sem-index` | dialog | `overlay (dialog)` | — | Build the meaning index? | design-10-ai-library-and-export | SEM-1 |
| `S-bookmarks-import` | screen | `app:/bookmarks/import` | `/i/bookmarks (X feed, joined to folders by post id)` | Import from X | design-10-ai-library-and-export | L8 |
| `S-bookmarks-import-done` | screen | `app:/bookmarks/import` | `/i/bookmarks (X feed, joined to folders by post id)` | Import done | design-10-ai-library-and-export | L8 |
| `S-bookmarks-store-offline` | screen | `x:/i/bookmarks` | `/i/bookmarks` | Bookmarks · store not reachable | design-10-ai-library-and-export | L6 |
| `S-bookmarks-nostore` | screen | `x:/i/bookmarks` | `/i/bookmarks` | Bookmarks · store starting or can't start | design-10-ai-library-and-export | L6 |
| `SH-export` | sheet | `overlay (sheet)` | — | Export · choose a format | design-10-ai-library-and-export | E1 |
| `SH-export-links` | sheet | `overlay (sheet)` | — | Export · Links | design-10-ai-library-and-export | E2 |
| `SH-export-data` | sheet | `overlay (sheet)` | — | Export · Data | design-10-ai-library-and-export | E3, V9 |
| `SH-export-image` | sheet | `overlay (sheet)` | — | Export · Image card | design-10-ai-library-and-export | E4, E9, V9 |
| `S-export-card-preview` | screen | `overlay (preview)` | — | Image cards · light and dark, with media and deleted | design-10-ai-library-and-export | E4, E9, E10 |
| `SH-export-document` | sheet | `overlay (sheet)` | — | Export · Document | design-10-ai-library-and-export | E5 |
| `S-export-progress` | screen | `overlay (sheet)` | — | Export in progress | design-10-ai-library-and-export | E8 |
| `S-export-background` | screen | `x:/home` | `/home` | Export continues while browsing | design-10-ai-library-and-export | E11 |
| `SH-export-done` | sheet | `overlay (sheet)` | — | Export ready | design-10-ai-library-and-export | E8 |
| `TST-export-cancelled` | toast | `overlay (toast)` | — | Toast · Export cancelled | design-10-ai-library-and-export | E8 |
| `S-ask-folder` | screen | `app:/chat/:id (folder)` | — | Ask a folder | design-10-ai-library-and-export | ASKF-1 |
| `SH-ask-folder-large` | sheet | `overlay (sheet)` | — | Ask a large folder | design-10-ai-library-and-export | ASKF-1 |
| `S-post-private-row` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Opened post · private row, first time | design-11-ai-ask-chat-verify | D1, K1, V2, PRIV-1 |
| `S-post-private-row-settled` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Private row · settled, with results | design-11-ai-ask-chat-verify | K8, V6, PRIV-1 |
| `S-post-private-row-nomedia` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Private row · text-only post | design-11-ai-ask-chat-verify | V2, PRIV-1 |
| `S-post-private-row-media-only` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Private row · media-only post | design-11-ai-ask-chat-verify | V2, PRIV-1 |
| `S-post-private-row-nokey` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Private row · no keys set | design-11-ai-ask-chat-verify | SETUP-2 |
| `SH-ask-composer` | sheet | `overlay (sheet)` | — | Ask composer | design-11-ai-ask-chat-verify | K2 |
| `SH-ask-composer-typed` | sheet | `overlay (sheet)` | — | Ask composer · typed, Stay here on | design-11-ai-ask-chat-verify | K10 |
| `SH-ask-nokey` | sheet | `overlay (sheet)` | — | Ask · no AI provider | design-11-ai-ask-chat-verify | SETUP-2 |
| `DLG-ask-first-send` | dialog | `overlay (dialog)` | — | First send · what leaves the phone | design-11-ai-ask-chat-verify | K4, PRIV-3 |
| `DLG-ask-protected` | dialog | `overlay (dialog)` | — | Protected post · confirm | design-11-ai-ask-chat-verify | PRIV-3 |
| `TST-asked` | toast | `overlay (toast)` | — | Toast · Asked | design-11-ai-ask-chat-verify | K3 |
| `TST-ask-queued` | toast | `overlay (toast)` | — | Toast · Queued (offline) | design-11-ai-ask-chat-verify | K9 |
| `S-ask-resumed` | screen | `x:/home` | `/home` | Answer re-asked after a long pause | design-11-ai-ask-chat-verify | K9 |
| `S-pill-thinking` | screen | `x:/home` | `/home` | Pill · thinking | design-11-ai-ask-chat-verify | K5, PILL-1 |
| `S-pill-ready` | screen | `x:/home` | `/home` | Pill · answer ready (first words) | design-11-ai-ask-chat-verify | K5, PILL-1 |
| `S-pill-failed` | screen | `x:/home` | `/home` | Pill · failed | design-11-ai-ask-chat-verify | K5, PILL-1 |
| `S-pill-count` | screen | `x:/home` | `/home` | Pill · several answers | design-11-ai-ask-chat-verify | K13, PILL-1 |
| `S-pill-hidden-composer` | screen | `x:/compose/post` | `/compose/post` | Pill · hidden while writing | design-11-ai-ask-chat-verify | K5 |
| `SH-answer-half` | sheet | `overlay (sheet)` | — | Answer · half sheet | design-11-ai-ask-chat-verify | K6 |
| `S-answer-full` | screen | `app:/chat/:id` | — | Answer · full screen | design-11-ai-ask-chat-verify | K6 |
| `SH-answer-failed` | sheet | `overlay (sheet)` | — | Answer · failed | design-11-ai-ask-chat-verify | PILL-1 |
| `SH-answer-replies-digest` | sheet | `overlay (sheet)` | — | Digest · what the replies say | design-11-ai-ask-chat-verify | K4, DIG-1 |
| `S-chat-recents` | screen | `app:/chat` | — | Chat · Recents | design-11-ai-ask-chat-verify | GROK-1, C2 |
| `S-chat-recents-empty` | screen | `app:/chat` | — | Chat · empty | design-11-ai-ask-chat-verify | C2 |
| `S-chat-recents-nokey` | screen | `app:/chat` | — | Chat · no AI provider | design-11-ai-ask-chat-verify | SETUP-2 |
| `S-chat-search` | screen | `app:/chat?q=:q` | — | Chat · search | design-11-ai-ask-chat-verify | C2 |
| `S-chat-new` | screen | `app:/chat/new` | — | New chat | design-11-ai-ask-chat-verify | A6 |
| `S-chat-streaming` | screen | `app:/chat/:id` | — | Chat · answer streaming | design-11-ai-ask-chat-verify | C1 |
| `S-chat-conversation` | screen | `app:/chat/:id` | — | Chat · conversation | design-11-ai-ask-chat-verify | C1, C8 |
| `S-chat-error` | screen | `app:/chat/:id` | — | Chat · error in a conversation | design-11-ai-ask-chat-verify | C1 |
| `SH-model-picker` | sheet | `overlay (sheet)` | — | Model picker | design-11-ai-ask-chat-verify | A6 |
| `MN-chat-header` | menu | `overlay (menu)` | — | Chat header menu | design-11-ai-ask-chat-verify | C3 |
| `DLG-chat-rename` | dialog | `overlay (dialog)` | — | Rename chat | design-11-ai-ask-chat-verify | C3 |
| `DLG-chat-delete` | dialog | `overlay (dialog)` | — | Delete chat? | design-11-ai-ask-chat-verify | C3 |
| `SH-chat-attach` | sheet | `overlay (sheet)` | — | Attach posts | design-11-ai-ask-chat-verify | C4, C5 |
| `SH-chat-attach-bookmarks` | sheet | `overlay (sheet)` | — | Attach from Bookmarks | design-11-ai-ask-chat-verify | C4 |
| `S-chat-post` | screen | `app:/chat/:id (post)` | — | Post chat · pinned post | design-11-ai-ask-chat-verify | K7 |
| `S-chat-post-deleted` | screen | `app:/chat/:id (post)` | — | Post chat · post status unknown | design-11-ai-ask-chat-verify | ARCH-1, E10, K7 |
| `SH-chat-export` | sheet | `overlay (sheet)` | — | Export chat | design-11-ai-ask-chat-verify | E6 |
| `S-answer-card` | screen | `overlay (preview)` | — | Answer image card | design-11-ai-ask-chat-verify | E7 |
| `TST-copied-answer` | toast | `overlay (toast)` | — | Toast · Answer copied | design-11-ai-ask-chat-verify | C1 |
| `S-check-running` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Check · running | design-11-ai-ask-chat-verify | V3, V8 |
| `S-check-human` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Check · Likely human | design-11-ai-ask-chat-verify | V3 |
| `S-check-mixed` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Check · Mixed | design-11-ai-ask-chat-verify | V3 |
| `S-check-ai` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Check · Likely AI-written | design-11-ai-ask-chat-verify | V3 |
| `SH-check-result` | sheet | `overlay (sheet)` | — | Check result | design-11-ai-ask-chat-verify | V4, V6 |
| `S-check-too-short` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Check · too short | design-11-ai-ask-chat-verify | V2, V5 |
| `SH-check-nokey` | sheet | `overlay (sheet)` | — | Check · no Pangram key | design-11-ai-ask-chat-verify | V1, SETUP-2 |
| `DLG-check-first` | dialog | `overlay (dialog)` | — | First check · consent | design-11-ai-ask-chat-verify | V8, PRIV-3 |
| `SH-check-thread` | sheet | `overlay (sheet)` | — | Check whole thread | design-11-ai-ask-chat-verify | V7 |
| `S-check-failed` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Check · failed or quota | design-11-ai-ask-chat-verify | V3 |
| `S-catchup-button` | screen | `x:/home` | `/home` | Catch-up brief · entry | design-11-ai-ask-chat-verify | BRIEF-1 |
| `SH-catchup-brief` | sheet | `overlay (sheet)` | — | Catch-up brief | design-11-ai-ask-chat-verify | BRIEF-1 |
| `MN-video-summarise` | menu | `overlay (menu)` | — | Video to text | design-11-ai-ask-chat-verify | VTT-1 |
| `SH-author-card` | sheet | `overlay (sheet)` | — | Author context card | design-11-ai-ask-chat-verify | ACARD-1 |
| `S-plain-mute-input` | screen | `app:/settings/muted/plain` | — | Plain-language mutes | design-11-ai-ask-chat-verify | PMUTE-1 |
| `S-plain-mute-review` | screen | `app:/settings/muted/plain/review` | — | Plain-language mutes · review rules, and a hidden post | design-11-ai-ask-chat-verify | PMUTE-1 |
| `SH-second-reader` | sheet | `overlay (sheet)` | — | Second reader for drafts | design-11-ai-ask-chat-verify | DRAFT-1 |
| `S-firstrun-card` | screen | `x:/home` | `/home` | First-run card on Home | design-12-ai-setup-and-settings | SETUP-1 |
| `S-setup` | screen | `app:/settings/ai/setup` | — | Setup | design-12-ai-setup-and-settings | SETUP-1 |
| `S-set-ai` | screen | `app:/settings/ai` | — | AI and integrations | design-12-ai-setup-and-settings | AISET-1 |
| `S-set-providers` | screen | `app:/settings/ai/providers` | — | AI providers | design-12-ai-setup-and-settings | A1 |
| `S-set-provider-add` | screen | `app:/settings/ai/providers/add` | — | Add a provider | design-12-ai-setup-and-settings | A1, A10 |
| `S-set-provider-key` | screen | `app:/settings/ai/providers/:id` | — | Provider · enter key | design-12-ai-setup-and-settings | A2, A4 |
| `S-set-provider-test-ok` | screen | `app:/settings/ai/providers/:id` | — | Provider · test passed | design-12-ai-setup-and-settings | A3 |
| `S-set-provider-test-fail` | screen | `app:/settings/ai/providers/:id` | — | Provider · test failed | design-12-ai-setup-and-settings | A3 |
| `S-set-provider-edit` | screen | `app:/settings/ai/providers/:id` | — | Provider · edit | design-12-ai-setup-and-settings | A2, A4, PRIV-4 |
| `DLG-provider-remove` | dialog | `overlay (dialog)` | — | Remove provider? | design-12-ai-setup-and-settings | A9 |
| `SH-default-model` | sheet | `overlay (sheet)` | — | Default model | design-12-ai-setup-and-settings | A6 |
| `S-set-ask` | screen | `app:/settings/ai/ask` | — | Ask | design-12-ai-setup-and-settings | K4, K10, K12, AISET-1 |
| `S-set-prompts` | screen | `app:/settings/ai/prompts` | — | Prompts | design-12-ai-setup-and-settings | K11 |
| `SH-prompt-edit` | sheet | `overlay (sheet)` | — | Edit prompt | design-12-ai-setup-and-settings | K11 |
| `S-set-usage` | screen | `app:/settings/ai/usage` | — | Usage | design-12-ai-setup-and-settings | A7 |
| `SH-soft-limit` | sheet | `overlay (sheet)` | — | Soft monthly limit | design-12-ai-setup-and-settings | A8 |
| `DLG-soft-limit-warn` | dialog | `overlay (dialog)` | — | Soft limit reached | design-12-ai-setup-and-settings | A8 |
| `S-set-chats` | screen | `app:/settings/ai/chats` | — | Chats | design-12-ai-setup-and-settings | C6, AISET-1 |
| `DLG-delete-all-chats` | dialog | `overlay (dialog)` | — | Delete all chats? | design-12-ai-setup-and-settings | AISET-1 |
| `S-set-system-prompt` | screen | `app:/settings/ai/chats/instructions` | — | Instructions per provider | design-12-ai-setup-and-settings | C7 |
| `S-set-check` | screen | `app:/settings/ai/check` | — | AI-writing check | design-12-ai-setup-and-settings | V1, V10, V11 |
| `S-set-ai-privacy` | screen | `app:/settings/ai/privacy` | — | Privacy and what is sent | design-12-ai-setup-and-settings | A5, PRIV-3 |
| `S-set-request-log` | screen | `app:/settings/ai/privacy/log` | — | Request log | design-12-ai-setup-and-settings | PRIV-3 |
| `S-set-backup` | screen | `app:/settings/ai/backup` | — | Backup and restore | design-12-ai-setup-and-settings | Q8 |
| `SH-backup-export` | sheet | `overlay (sheet)` | — | Export a backup | design-12-ai-setup-and-settings | Q8 |
| `S-set-media` | screen | `app:/settings/display/media` | — | Display › Media | design-12-ai-setup-and-settings | Q1, Q6, Q7 |
| `S-set-downloads` | screen | `app:/settings/data/downloads` | — | Data usage › Downloads | design-12-ai-setup-and-settings | D3, D7 |
| `S-set-bookmarks` | screen | `app:/settings/bookmarks` | — | Bookmarks settings | design-12-ai-setup-and-settings | AISET-2 |
| `S-set-store-remote` | screen | `app:/settings/bookmarks/store` | — | Bookmarks store · remote | design-12-ai-setup-and-settings | L6, AISET-2 |
| `S-stats` | screen | `app:/settings/stats` | — | Stats | design-12-ai-setup-and-settings | STATS-1 |
| `S-unavailable-page` | screen | `app:/unavailable?from=:path` | `— (no x.com page is loaded)` | This page isn't available in the app yet | design-13-review-additions | SHELL-2, SHELL-5, SHELL-6 |
| `S-post-entities` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Entity taps in a post | design-13-review-additions | SHELL-6, POST-14 |
| `SH-outside-link` | sheet | `overlay (sheet)` | — | Outside link | design-13-review-additions | SYS-10, POST-14, SET-11, HAND-4 |
| `S-home-tab-recovery` | screen | `x:/home (Following)` | `/home (Following)` | Following tab · selection failed | design-13-review-additions | HOME-1 |
| `S-home-feed-end` | screen | `x:/home` | `/home` | Feed end and failed load-more | design-13-review-additions | HOME-7 |
| `S-post-poll-vote` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Poll vote states | design-13-review-additions | POST-10 |
| `S-post-show-more` | screen | `x:/home` | `/home` | Show more expanded | design-13-review-additions | POST-11 |
| `S-post-more-replies` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | More replies and probable spam | design-13-review-additions | POST-12 |
| `S-post-community-note` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Community Note expanded | design-13-review-additions | POST-13 |
| `S-post-translated` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Translated by X | design-13-review-additions | POST-15 |
| `S-recovery-journal` | screen | `app:/settings/unconfirmed` | — | Unconfirmed actions | design-13-review-additions | ACT-4, ACT-6, AUTH-2 |
| `S-compose-thread-partial` | screen | `x:/compose/post (thread)` | `/compose/post (thread)` | Thread · parts not confirmed | design-13-review-additions | COMPOSE-9 |
| `DLG-challenge` | dialog | `overlay (dialog)` | — | X asks to confirm it's you | design-13-review-additions | HAND-2, HAND-3 |
| `S-dm-request-other` | screen | `x:/i/chat/requests (Other)` | `/i/chat/requests (Other)` | Requests · Other | design-13-review-additions | DM-3 |
| `S-dm-info-media` | screen | `x:/i/chat/:id/info (media)` | `/i/chat/:id/info (media)` | Conversation · Media, Links, Docs | design-13-review-additions | DM-7 |
| `S-dm-conv-search` | screen | `x:/i/chat/:id/search` | `/i/chat/:id/search` | Search in conversation | design-13-review-additions | DM-7 |
| `S-dm-unavailable` | screen | `x:/i/chat` | `/i/chat` | Messages unavailable | design-13-review-additions | DM-11 |
| `S-profile-reposts` | screen | `x:/:handle (Reposts)` | `/:handle (Reposts)` | Profile · Reposts | design-13-review-additions | PROF-2 |
| `S-profile-videos` | screen | `x:/:handle (Videos)` | `/:handle (Videos)` | Profile · Videos | design-13-review-additions | PROF-2 |
| `S-history-bookmarks` | screen | `x:/i/history` | `/i/history (observed)` | History · Bookmarks | design-13-review-additions | PROF-6 |
| `S-history-likes` | screen | `x:/i/history/likes` | `/i/history/likes (observed)` | History · Likes | design-13-review-additions | PROF-6 |
| `S-article-reader` | screen | `x:/:handle/article/:id` | `/:handle/article/:id` | Article reader | design-13-review-additions | PROF-7 |
| `S-calls` | screen | `x:/i/calls` | `/i/calls` | Calls (tracked gap) | design-13-review-additions | SHELL-2, SPACE-3 |
| `SH-grok-gap` | sheet | `overlay (sheet)` | — | Grok isn't available yet | design-13-review-additions | GROK-2, A10 |
| `S-grok-x` | screen | `x:/i/grok` | `/i/grok` | Grok (X's own) | design-13-review-additions | GROK-2 |
| `S-chat-not-ready` | screen | `app:/chat` | — | Chat · not ready | design-13-review-additions | GROK-1 |
| `S-inset-combined` | screen | `x:/home` | `/home` | Combined bottom stack | design-13-review-additions | SYS-11 |
| `S-inset-keyboard` | screen | `x:/:handle/status/:id` | `/:handle/status/:id` | Keyboard with a failure toast | design-13-review-additions | SYS-11 |
| `C-hit-areas` | component | — | — | Hit areas and contrast | design-13-review-additions | SYS-12 |
| `DLG-remove-contacts` | dialog | `overlay (dialog)` | — | Remove all contacts? | design-13-review-additions | SET-14 |
| `SH-archive-info` | sheet | `overlay (sheet)` | — | Saved copy | design-13-review-additions | ARCH-1 |
| `DLG-secret-host` | dialog | `overlay (dialog)` | — | New address · enter the key again | design-13-review-additions | PRIV-4 |

## 9. Pages that open the website, and why

The website shows only for the steps below (decision-0015), and through the shell's own View website command. Everything else is native or a tracked gap shown natively; low use, static content or a hard form is not a reason to show X. Each item carries the external-arrow cue ("opens website"), passes through DLG-handoff, and on return the applet re-reads what the step may have changed without resubmitting or assuming success (FL-website-handoff). An unmatched same-origin address opens the native S-unavailable-page, never the website (SHELL-5).

| Step | Frames | Why it opens the website |
| --- | --- | --- |
| Sign in, create an account, add an existing account | S-signin-handoff, S-signed-out, SH-account-switcher | Sign-in and account creation belong to X's own pages. The app returns to native Home once the verified session is signed in (AUTH-1, AUTH-4). |
| Password entry and password re-checks | S-set-account, S-set-data-sharing, DLG-challenge | X asks for the password before account information, Change password, Download your data, Deactivate and Your X data. Only the password step is shown; the screens around it stay native and re-read after return. |
| One-time codes, CAPTCHA and login challenges | DLG-challenge, S-set-security | If X shows a challenge during any native edit, the applet stops, shows the challenge as a hand-off, then re-reads the target without resubmitting (FL-website-handoff). |
| Passkeys and third-party sign-in (Google, Apple) | S-set-connected, S-set-security | Platform credential prompts and third-party sign-in run inside X's own pages. |
| X Chat passcode setup, entry and change | S-dm-passcode, S-set-chat | The passcode unlocks end-to-end encrypted keys inside X's page; we must not handle it. The rest of Messages is native (decision 3); the passcode grants no authority to replace Messages with the website. |
| Payment | S-premium | The payment step of a subscription only. The Premium overview, tiers and upsell are native (PREM-1). |

### 9.1 Outside links

X's help and legal pages and links to other sites are not the X session and are not hand-offs. They open in a platform browser view (G12, required platform work). Until G12 exists the row shows the outside-link cue and opens SH-outside-link with Copy link and Share; HTTPS `openExternal` is not used because it opens only a claiming app (HAND-4). Mentions, hashtags, cashtags and x.com links always route inside the app (POST-14, SHELL-6).

| Destination | Frames |
| --- | --- |
| Help Center, Terms of Service, Privacy policy, Privacy center, Cookie use, Accessibility, Ads info, Contact us, "Learn more" links | S-set-resources, S-set-privacy, S-drawer, SH-outside-link |
| Links in posts, bios and cards that leave x.com | S-post-entities, SH-outside-link, C-link-card |

## 10. Cross-cutting requirements

### 10.1 Write contract

Every X write, parity or AI layer, follows one contract (decision-0010, ACT-4, ACT-6, ACT-7).

1. **Dry run.** The write is prepared without submitting: the control is located in the hidden page and the target is read back.
2. **Verified viewer.** The signed-in account is checked against the account the reader sees (its identity epoch); a mismatch cancels the write.
3. **Exact target.** Post id, account id, List id, conversation id or setting key, and the desired end state (for example "liked", not "toggle").
4. **One submission grant per tap.** One tap grants exactly one X submission. Multi-select, folder actions and store replay never issue X writes. X's own bulk controls (Post all, Clear all bookmarks, Mark all as read, Delete all requests, add to several Lists in one sheet) are one tap and one submission; where X has none, each X write is its own tap.
5. **Revalidation after preparation.** Just before submitting, viewer and target are checked again; if either changed, the write is cancelled, not retargeted.
6. **A receipt tied to that attempt.** Success is evidence that this attempt produced the end state: the returned object's id and fields, or a re-read of the target. A response name alone never settles a write.
7. **Partial and unknown per field.** A write with parts settles each part: a profile edit settles images and text separately; a thread settles each returned post. Unknown parts show **Check** (re-read), never Retry. Draft revisions are kept until the submission is confirmed.
8. **Survives restart.** Unconfirmed writes are kept in an owner-scoped recovery journal (S-recovery-journal) that shows what was sent and offers Check; it is never replayed. Only unsent, reversible changes (a like toggled twice before submission) are coalesced.
9. **Challenges stop the write.** A password, code or CAPTCHA during a native write marks it unknown, shows the challenge as a hand-off, then re-reads without resubmitting (HAND-3).
10. **Offline.** An X write is never queued offline; the control is disabled with a reason. Local writes (folders, notes) are durable on the phone and sync later.

Receipts that need care:

| Write | Receipt |
| --- | --- |
| Save a search | The saved search appears when X's saved-search list is re-read (results arriving prove nothing) |
| Delete a draft | The draft is gone when X's draft list is re-read; the local revision is kept until then |
| Change who can reply | The post's reply setting, re-read from the post |
| Reply and quote | The returned post's parent id or quoted post id equals the target; a generic compose page is not proof |
| Edit profile | Each field (name, bio, location, website, avatar, header) re-read and settled on its own |
| Follow, mute, block | The relationship flags of that account, re-read |
| Poll vote | This viewer's own vote on that poll, observed; totals prove nothing |

Verification levels, per the platform's verification guide:
- **V-locate:** the control and target are found and the dry run passes; nothing is submitted.
- **V-live:** the write is submitted on the phone and its receipt observed.
- **V-user:** the user performs or confirms the write themselves.

Live-write authority for this project: the user authorized liking, commenting, sharing and creating posts on the phone during the UI exploration. Reversible, self-contained writes on the owner's own account (bookmark and unbookmark, delete an own post, create and delete an own List, follow then unfollow, edit then restore the own profile, toggle then restore a setting) are treated as covered. Messages to other people, blocks, mutes of real accounts beyond a reversible check, reports and anything irreversible stay at V-locate unless the user says otherwise. A product request alone does not authorize test posts, follows or messages beyond this.

### 10.2 Account partition

Everything private is partitioned by the verified X account (decision-0011, AUTH-2, AUTH-3, AUTH-4): drafts, folder view state, chats, check results, the request log, queues, jobs, the recovery journal, provider configuration and keys, and remote-store credentials. Only appearance (theme, font size, reduce motion) is shared on the device. On identity loss the private UI blanks at once; both contexts are invalidated, late results and pending sends are dropped, caches are forgotten, and only the owner-scoped recovery journal is kept for the returning owner. Personalised Home or Messages are never shown before the identity is known. Nothing is copied between accounts in this version.

### 10.3 Feed contract

Every feed is keyed by account, canonical parameters and filter (HOME-7, STATE-1–4). Refresh replaces the head; load-more appends. "End of feed" shows only on positive evidence from X; a partial refresh never drops rows, and stale rows are kept, marked, until X lists the feed again. Load-more failure keeps the list and shows Retry at the end. Promoted entries keep their "Ad" label. A missed tap on either engine is recorded with DOM evidence or the action shows a blocked state. No polling for badges and no speculative visit to Notifications (which marks them read).

### 10.4 Bottom insets, contrast and hit areas

- One measured bottom inset model (SYS-11): from the bottom, the gesture area, the bottom navigation or the reply/input bar, the keyboard, the progress strip, the toast, the aside pill, then the FAB. Each layer reads the stack below it; the FAB rises above a toast and a pill (S-inset-combined, S-inset-keyboard). The top-right 60 px shell corner stays free.
- Contrast (SYS-12): normal-size text passes 4.5:1 against its surface in all three themes. Brand blue #1D9BF0 stays for decoration, icons and large text; normal text on a blue fill and blue links use the tested accent-text and accent-fill tokens (design-shared.css).
- Every control has a 48 dp hit box, even when it draws smaller (the 36 px private actions, the 40 px pill, the 32 px viewer pills) (C-hit-areas).

### Performance budgets (from the Hacklet guides)
- UI JavaScript under 350 KiB gzip in one bundle; page script under 100 KiB.
- `screen.shown` within 100 ms of a navigation; cached content is shown first.
- Cold start: cached Home visible within about 3 s; live data follows.
- Skeletons appear only after 250 ms and stay at least 500 ms; busy controls stay busy at least 800 ms and read "Still …" after 4 s.
- Lists are virtualized (`VirtualList`); feeds keep at most the guide's records per feed, under the feed contract (10.3).
- No prefetching: load only what the person opens; refresh only on pull, resume or tab reselect (tension T5).
- Start with one primary context plus one lazy context for writes; images, media and fonts are blocked in the hidden page.
- Writes respect the input budget (burst 20, then 1 per second); rapid toggles are coalesced to the final state.

### Acceptance and measurement

Native feel is judged against the official X Android app, not against an earlier build of ours (decision-0018):
- **Matched comparisons:** the same phone, the same account and content, cache state stated (cold or warm), at least 10 repetitions per measure, recorded at the same points (tap, first frame, content painted). Outliers are kept in the raw counts and any exclusion is named.
- **Per milestone:** the performance guide's measures: long tasks (longMs), frames after navigation, fling smoothness, 20 cold opens, a 30-second idle, and tap-to-paint for each primary action. Provider latency is timed apart from local feedback.
- **Rates** (ask errors, completed downloads) report sample size, exclusions and raw counts.
- **Blocked is a result:** a requirement whose capability or proof is missing is reported blocked with its reason, never passed on a fallback.

### Accessibility
- Touch targets at least 48 dp (10.4); every icon button has an accessible name.
- Text scales to 200% without clipping or overlap; the font-size setting scales on top of it.
- Reduce motion (ours and Android's) turns every animation into a cut.
- Colour is never the only signal: pending, failed, website and outside-link cues also use shape and text.
- Text at 200% wraps counts and long labels without overlap in all three themes (C-hit-areas).
- TalkBack reads post cells as one item with actions; website controls announce "opens website".
- Contrast meets WCAG AA in all three themes; "Increase color contrast" raises secondary text.

### Offline
- Every list shows the last copy when offline, with "You're offline. Showing the last copy."
- Screens never opened before show the offline state with Retry.
- X writes are disabled offline with a reason and never queued; a write that was in flight when the connection dropped becomes unknown, with Check. Folder and note changes are durable on the phone (decision-0013).

### Error handling
- Every list has skeleton, empty, error (Retry) and refresh-failed ("Couldn't refresh. Showing the last copy.") states; no raw error codes.
- Rate limits show a wait message; sign-out by X shows S-session-expired.
- Every write ends in observed, failed, unknown or cancelled (ACT-4); unknown offers Check, not Retry (10.1).
- An unmatched x.com address shows the native S-unavailable-page (SHELL-5).

### Internationalisation stance
- The applet UI is English-only in this step. Dates, numbers and counts use the device locale.
- Post content in any language and right-to-left text render correctly.
- The platform locates X's controls with English labels as a fallback (tension T10); accounts whose X language is not English are a known risk.

### Privacy
- Parity screens send data only to x.com through the hidden session, as the X website itself would send it.
- The AI-native layer adds exactly three destinations, all chosen by the reader: their AI providers, Pangram, and their own bookmarks store (on the phone, or a remote address they set). Nothing is sent without a tap, and nothing goes through a server of ours ([Privacy, keys and trust](#76-privacy-keys-and-trust)).
- No analytics, tracking or other third-party requests from the applet.
- Everything private is per account (10.2); caches are wiped on log out.
- The request log keeps metadata only (host, time, size, outcome, model, tokens) for 30 days and at most 500 entries; payloads are previewed before sending, never stored. Backups never contain keys (decision-0012).
- Downloads go only where the user asked: Photos, or Downloads until G3.
- Design files use invented people and posts only.

## 11. Platform dependencies

One table for every capability the applet waits on: the platform gaps G1–G14 from `.specs/investigation-platform-and-site.md`, the bookmarks servelet changes and the platform guidance extension for the reader archive. G1 (all secrets, remote-store tokens included) and G12 (outside links) are required platform work; the user has authorized platform and guidance work for this applet (decision-0004). Requirements carrying a tag are designed in full; the last column is what ships until the capability lands.

| Capability | Requirements | Without it |
| --- | --- | --- |
| G1 Secure secret storage | A4, V1, PRIV-4, AISET-2 | Secret entry is disabled (provider keys, the Pangram key and the remote-store token): Ask, Chat, Check and remote sync stay in their no-key state with "Secure key storage is not available in this version". No secret is written to applet storage, a servelet or records (tension T1, decision-0012). Verify needs G1 as well as G2. |
| G2 Declared outbound HTTP (CORS-free, headers, streaming) | A5, C1, K3, V1, V3, PRIV-4, SUG-1, SEM-1, ASKF-1, DIG-1, BRIEF-1, VTT-1, ACARD-1, PMUTE-1, DRAFT-1 | No request to AI providers or Pangram leaves the phone: Ask, Chat and Check show "Not available in this version yet" with the reason in one sentence. Direct UI fetch is not used because it is unsanctioned (T2) and Pangram refuses browser calls. |
| G3 Save to Photos with progress and cancel | D5, D6, D8 | Files save to Downloads; the toast says "Saved to Downloads" (TST-download-fallback, T6). Progress and cancel still show in our UI for the part we control. |
| G4 Save and share generated files | E4, E5, E6, E7, E8, POST-9 | Text formats (Links, Markdown, JSON) are delivered in parts through text share; image cards, PDF and archives are not offered (T7). |
| G5 Background work and survival | D6, E11, K9, K12, K13, NOTIF-4 | Asks and exports run while the app is open. On return, a cut answer is kept, labelled and resumed once with the same provider and account; exports resume from their last part (T4, T8). Import is foreground only by design and pauses in the background (L8). No notifications. |
| G6 Clipboard write | C1, POST-9 | Copy falls back to the share sheet with the text (decision 7). |
| G7 One action, many files | D4, E8 | One file per tap: "All 4" becomes four quick taps in the download sheet. |
| G8 Context release | ACT-1 | Writes start more slowly in a second context; no AI feature depends on it. |
| G9 Haptics | ACT-1 | No vibration on like, repost and pull. |
| G10 x.com deep links | SHELL-1 | X links from other apps arrive only through Share to Hacklet. |
| G11 System bars follow the theme | THEME-1 | Android bars follow light or dark only, not Dim or Lights out (decision 6). |
| G12 In-app browser | SET-9, SET-11, HAND-4, HAND-4, POST-14 | Required platform work (decision-0015). Until it lands, outside links (other sites, X help and legal pages) open SH-outside-link with Copy link and Share. HTTPS openExternal is not used: it opens only a claiming app. |
| G13 Bundle budget for PDF and ZIP | D9, E5, E6, E8 | No PDF and no archives; Markdown is the document format. |
| G14 Live and HLS save | D10 | Live broadcasts offer no download (D10). Out of scope. |
| Bookmarks servelet: changes-since | L6 | Sync with a remote store is full-list on open, not incremental; the remote row shows "Sync is a full refresh". |
| Bookmarks servelet: remote address and token | L6, AISET-2 | The store is on-phone only; the remote row is hidden. |
| Bookmarks servelet: sub-folders | L10 | Folders are flat (L10 waits). |
| Chats servelet (the applet’s own): chat store | C2, C6 | Chats, their messages and attached snapshots have no durable database: Chat stays in its not-ready state (decision-0019). With the store, chats stay on the device; sync is the P1 switch (C6). |
| Platform guidance: reader archive | ARCH-1 | Snapshots are not written: folders hold post ids only and read live data from X's Bookmarks feed; export and attach say "Snapshot not available yet". Needs an explicit extension to the platform's "no second website database" guidance (decision-0013), a gate for the plan. |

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
| R10 | **No in-app browser (G12) and no x.com deep links (G10).** Until G12 lands, outside links offer only Copy link and Share; X links from other apps arrive only via Share to Hacklet. |
| R11 | **Downloads only (G3, T6).** Saved media go to Downloads, not Photos, until G3; one file per tap until G7. |
| R12 | **Share is text only, at most 4000 characters (G4).** No sharing of images or files. |
| R13 | **No background work (G5).** No push notifications; the applet is retired after 10 minutes suspended, which cuts asks in flight (T8). |
| R14 | **Video views not counted.** The applet's player does not register views on X. |
| R15 | **No haptics (G9).** Like and pull-to-refresh have no vibration feedback. |
| R16 | **Memory and context cost (G8).** Each hidden context costs about 300 MB; writes in a second context are slow to start. |
| R17 | **Rate limits.** X's own limits and the platform input budget can stall bursts of actions. |
| R18 | **No prefetch (T5).** Opening a thread or profile always waits for the network on first open. |
| R19 | **Multiple accounts.** Each account needs its own hidden session; switching mid-write can send a write to the wrong account. |
| R20 | **Report flow complexity.** X's multi-step report form may not be drivable natively; SAFE-3 is then reported blocked, with no website fallback. |
| R21 | **AI calls wait on the platform (G1, G2, T1, T2).** Without secure storage and declared outbound HTTP, Ask, Chat and Check stay in their not-available state; Pangram refuses browser calls outright. |
| R22 | **A key leaks.** Keys are only in secure storage, never logged or exported by default, and sent only to their own provider. |
| R23 | **A human author is flagged as AI.** Results are private, worded "likely", show source and score, and cannot be posted or attached to a report. |
| R24 | **The data a feature needs was not loaded.** The feature degrades and says why, for example "Only 12 replies were loaded". |
| R25 | **The bookmarks store is down.** The store on the phone is the local authority: folders stay readable when the remote is unreachable; the cold case (the service cannot start) has its own state. Remote replay is idempotent and never writes to X. |
| R26 | **Downloaded media is reposted without permission.** A one-time notice on first download; file names and metadata carry the author and post link. |
| R27 | **Prompt injection through post text.** Post text is delimited and treated as content; the chat can take no action, so the worst case is a misleading answer. |
| R28 | **Spend.** Readers pay their provider; the soft limit warns but never blocks, and every answer shows its tokens. |
| R29 | **Unmatched routes.** X adds paths; an unmatched address shows S-unavailable-page, which can hide a working page until the route table catches up. |
| R30 | **Receipts are hard to tie to an attempt.** Writes without an attempt-specific receipt end as unknown and stay blocked as P0 until proven (10.1). |
| R31 | **Account mix-ups.** A switch during an upload, an ask or a cold launch under another account could leak private data; the partition (10.2) must be tested on each. |
| R32 | **Reader archive and platform guidance.** Snapshots need an explicit extension to the platform's "no second website database" guidance (decision-0013); folders cannot ship snapshots until it is written. |
| R33 | **Quiet leaks early bytes.** Requests made before blocking takes effect, or by retrying players, can break the zero-byte promise; Quiet needs an early-request test and may need earlier platform blocking (Q2). |
| R34 | **Messages census.** If inbox, requests, paging or send confirmation cannot be read, Messages shows a native locked or unavailable state and the affected P0s are reported individually (DM-11). |

## 13. Open questions

1. **Agent proposals in section 6.1.** The dispositions marked "agent proposal" (Grok entries as P2 tracked gap, Spaces and calls as tracked gaps, Creator Studio tools as gap rows, Delegate and Parental controls as gap rows, Topics, emoji and location out of scope) are open to the user's correction. Confirm or change them.
2. **Live-write authority beyond V-locate.** Messages to other people, blocks, mutes of real accounts beyond a reversible check, and reports stay at V-locate (dry run). Which of them, if any, may be proven live on the phone, and with which test accounts?
3. **Keys out of backups.** The brief allows backups "with or without keys"; this PRD never puts keys in a backup until a secure transfer design exists (decision-0012). Confirm, or ask for the transfer design.
4. **Reader archive guidance.** Snapshots need an explicit extension to the platform's "no second website database" guidance (decision-0013). The user authorized platform guidance work; confirm the extension's scope (reader-initiated, immutable, with provenance, owner-scoped) before it is written.

## 14. Sources

- `.specs/investigation-official-app.md` — the official X Android app, screen by screen.
- `.specs/investigation-platform-and-site.md` — Hacklet platform contracts, gaps G1–G14 and tensions T1–T10.
- `.evidence/ai-native-x-prd.md` — the product PRD for the AI-native layer.
- `applets/servelets/bookmarks` — the on-phone bookmarks servelet.
- Hacklet builder guides: `hacklet/factory/applets/guides/` (sdk-reference, page-modules, interactions, ui-kit, services-and-data).
- Generator and checks: `.evidence/design-gen/` (see its README).
