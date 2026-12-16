# Decisions

Material choices of the rebuild. Current behaviour belongs in [the current spec](current.md); the product decisions table is in [the PRD](../PRD.md), section 5. Decisions of the 0.6.0 applet are on the branch `backup/v0.6.0` and no longer apply unless restated here.

## decision-0001: Rebuild from scratch, keep the history

- Date and origin: 2026-12-15; user instruction.
- Choice and rationale: The applet is rebuilt from scratch against a new PRD. The earlier work is ignored as a design, the git history is kept, and the 0.6.0 version is preserved on the branch `backup/v0.6.0`. The applet id stays `x-bookmarks` so an installed applet updates in place.
- Evidence and supersession: The user's brief. Supersedes every decision of the 0.6.0 applet.

## decision-0002: Three themes and System

- Date and origin: 2026-12-15; user instruction ("white/dark/blue"), detail chosen by the agent.
- Choice and rationale: Light, Dim (#15202B, the "blue") and Lights out (#000000), plus System. With a dark phone, System uses the dark theme the reader chose in Appearance (Dim or Lights out), Lights out by default; the Appearance control, its preview and the design files' System select follow this. The official Android app today has only light and one dark theme; Dim is added on purpose to meet the brief. The accent is always X blue for decoration; normal-size text in blue and text on blue fills use tested tokens that pass 4.5:1 (decision-0018). There is no accent picker.
- Evidence and supersession: The official app inventory, palette section; review finding 23 (2026-12-15) aligned the System rule with PRD decision 13. None superseded.

## decision-0003: One page context plus one lazy context for writes

- Date and origin: 2026-12-15; agent choice from inherited evidence.
- Choice and rationale: `primary` carries Home, Explore, Notifications and Messages as tab roots, each drawn at once from its kept feed. `act` is lazy and runs writes whose target no open page shows, including the composer. Each extra context is a live website of about 300 MB; the 0.6.0 applet's records show more contexts made the phone trim memory. Chat, the composer, the media viewer and our own settings are overlay screens with no page.
- Evidence and supersession: Platform and site brief, lessons section; the navigation guide's lazy-context rules. None superseded.

## decision-0004: Missing platform capabilities are built, not worked around

- Date and origin: 2026-12-15; user instruction (runtime and hacklet may be improved for this applet), detail chosen by the agent.
- Choice and rationale: Secure key storage (G1) and declared outbound HTTP with streaming (G2) are built in the platform before Ask, Chat and Check ship. There is no interim path: no keys in applet storage or a servelet, no unsanctioned fetch from the UI, no provider calls routed through a servelet. Save to Photos (G3), file save and share (G4), clipboard (G6) and the other small gaps are platform work too, and the applet tests for each capability and falls back to the PRD's "without it" behaviour. Background work (G5) is not assumed: asks, imports and exports are built to be cut and resumed. Any change to a platform version, compatibility table or schema version is put to the user first.
- Evidence and supersession: PRD sections 11 and 13 (questions 2 and 3). None superseded.

## decision-0005: Remaining open questions of the PRD

- Date and origin: 2026-12-15; agent choices, open to the user's correction.
- Choice and rationale:
  - Naming: the AI tab is "Chat" and X's direct messages are "Messages", although X now calls its own messages "Chat". Two things named Chat in one app would be worse.
  - Asks in flight: 5 at once (K13), each built to resume once after a cut.
  - Search by meaning (SEM-1): when the default provider has no embeddings endpoint, the reader is asked to pick one that has; otherwise the feature stays off and says why.
  - Bookmarks servelet: this rebuild owns its changes, in the order remote address and token, changes-since, sub-folders. The chat store is not among them (decision-0019).
  - Pangram bands and minimum length: taken from Pangram's published guidance when the check is built, recorded here with the source and date, kept in one config place.
- Evidence and supersession: PRD section 13. None superseded.

## decision-0006: A fresh census and proofs before dependent code

- Date and origin: 2026-12-15; agent choice from inherited evidence.
- Choice and rationale: X's operation names, response shapes and controls change without notice, and several are unobserved (mutations, messages, badges, follow). Before code depends on a read or a write, it is observed on the phone and recorded in the current spec. A write whose receipt cannot be observed can only end as unknown and does not ship as P0; the user is told which requirement that affects.
- Evidence and supersession: Platform and site brief, site knowledge and lessons. None superseded.

## decision-0007: Records of the rebuild

- Date and origin: 2026-12-15; agent choice.
- Choice and rationale: `PRD.md` at the applet root is the feature list the user asked for. `.specs/` holds the current spec, these decisions, the design files, two investigation annexes and reviews. The investigations stay separate files, linked from the current spec as annexes, because of their size. This departs from the records guide, which puts investigations in the current spec; it is an explicit exception, open to the user's correction (review point 11, 2026-12-15).
- Evidence and supersession: The user's brief asks for `PRD.md`; the records guide; review point 11. None superseded.

## decision-0008: Routing, and the page that is not available yet

- Date and origin: 2026-12-15; agent choice after review, open to the user's correction.
- Choice and rationale: The router matches exact reserved paths and hand-offs first, then parameter patterns: `/`, `/home`, `/explore`, `/search` (query handled apart, `f` optional), `/notifications`, `/messages` and `/i/chat/…`, `/i/bookmarks`, `/i/history`, `/i/history/likes`, `/i/lists/create` before `/i/lists/:id`, `/i/chat/compose` before `/i/chat/:id`, `/settings/…` before `/:handle`, `/i/web/status/:id` and `/:handle/status/:id` with their media aliases (`/photo/:n`, `/video/:n`), `/hashtag/:tag`. Handles are validated (1–15 letters, digits or underscores, not a reserved word). A final same-origin catch-all renders the native "This page isn't available in the app yet" screen (S-unavailable-page, SHELL-5) with Back and Copy link. The website shows only from DLG-handoff or the shell's own View website command. Redirected, shared and cold landings, including unknown paths, are tested. PRD section 8 splits the applet destination from the x.com landing and marks local screens.
- Evidence and supersession: Review findings 1 and 25; site investigation section 4.1. Supersedes the "unmatched URL shows the website" rule of the earlier current spec.

## decision-0009: User-paced writes

- Date and origin: 2026-12-15; agent choice after review, open to the user's correction.
- Choice and rationale: One tap is one X write. Multi-select "Remove" removes posts from our library and folders in one local action; removing X's own bookmark is one tap per post (a per-row control) or X's own Clear all. A thread is submitted with X's own "Post all" as one submission; each returned post is matched to its part, and unconfirmed parts are kept without replay (S-compose-thread-partial). Adding an account to several Lists and inbox bulk actions use X's own bulk control where it exists, otherwise one tap each. Store replay never issues an X write (ACT-7).
- Evidence and supersession: Review finding 2; interactions guide, User-paced writes. Supersedes the sequential removal in the earlier DLG-remove-bookmarks.

## decision-0010: The write contract and live-write authority

- Date and origin: 2026-12-15; agent choice after review, open to the user's correction.
- Choice and rationale: Every X write follows PRD section 10.1: dry run, verified viewer, exact target and desired end state, one submission grant per tap, revalidation after preparation, a receipt tied to that attempt, partial and unknown per field (profile text and images settle apart) with Check (re-read) instead of Retry, and an owner-scoped recovery journal that survives restart and never replays. Fixed receipts: a saved search is proven by X's saved-search list, not by results; a draft delete by the draft list; reply permissions by the post's setting; replies and quotes by the returned post's parent or quoted id. Verification levels follow the verification guide: V-locate (dry run), V-live (submitted and observed on the phone), V-user (the user performs or confirms). Live-write authority: the user authorized liking, commenting, sharing and creating posts on the phone during the UI exploration; reversible self-contained writes on the owner's own account (bookmark, own post delete, own List create and delete, follow then unfollow, own profile edit then restore, settings toggle then restore) are treated as covered. Messages to other people, blocks, mutes of real accounts beyond a reversible check, reports and anything irreversible stay V-locate unless the user says otherwise.
- Evidence and supersession: Review finding 3; decision-0006. Refines decision-0006.

## decision-0011: One account at a time

- Date and origin: 2026-12-15; agent choice after review, open to the user's correction.
- Choice and rationale: Everything private is partitioned by the verified X account: drafts, folder view state, chats, check results, the request log, queues, jobs, the recovery journal, provider configuration and keys, and remote-store credentials. Only appearance (theme, font size, reduce motion) is shared on the device. On identity loss the private UI blanks at once (S-session-expired), both contexts are invalidated, late results and pending sends are dropped, and caches are forgotten; only the owner-scoped recovery journal stays for the returning owner. Personalised Home and Messages are never shown before the identity is known. Nothing is copied between accounts in this version. Tests: a switch during upload, sign-out during an ask, a cold launch under another account.
- Evidence and supersession: Review finding 4 and point 5. None superseded.

## decision-0012: Secrets, backups and the request log

- Date and origin: 2026-12-15; agent choice after review, open to the user's correction.
- Choice and rationale: Backups never contain keys or tokens. This departs from the brief's "with or without keys" and stands until a secure transfer design exists. The request log keeps bounded metadata only (destination host, time, size, outcome, model, tokens) for 30 days and at most 500 entries, with Clear; the payload is shown in a preview before sending and never stored. Remote-store tokens are secrets under G1 like provider keys; secret entry is disabled without G1. Each secret is bound to its confirmed HTTPS host: changing the host asks again (DLG-secret-host), no credential is sent on a redirect, and an imported setting never silently reuses a key for a new host.
- Evidence and supersession: Review finding 5; the AI brief's privacy section. Supersedes the "with or without keys" backup option of the earlier PRD.

## decision-0013: The reader archive and the store's authority

- Date and origin: 2026-12-15; agent choice after review, open to the user's correction.
- Choice and rationale: A bookmark snapshot is an explicitly saved, immutable reader archive, created only by a reader action (bookmarking in our app, filing, Import, attaching a post to a chat), with provenance (saved time, source link, account), deletable by the reader, exported as the reader's copy and never used as live data: counts and viewer flags always come from live feeds when present. Scrolling X's Bookmarks snapshots nothing: the list is X's feed joined to folders by post id. "Deleted at source" shows only on positive evidence; otherwise "Last saved … · current status unknown". This needs an explicit extension to the platform's "no second website database" guidance: a gate for the plan; the user has authorized platform guidance work. The store on the phone is the durable local authority: folders and membership stay readable when the remote is unreachable, and the cold case (the service cannot start) has its own state (S-bookmarks-nostore). Local filing and the X bookmark write have separate outcomes; with "Also bookmark on X" off there is no X write; an X write is never queued offline. Remote replay is idempotent.
- Evidence and supersession: Review findings 6 and 13, point 8; services and data guide, Choosing the store. Supersedes "the snapshot is written at bookmarking" of the earlier PRD.

## decision-0014: Parity dispositions

- Date and origin: 2026-12-15; agent choice after review, open to the user's correction.
- Choice and rationale: PRD section 6.1 gives every observed feature a disposition: native, native with a tracked gap, or hand-off, with who decided. Drafts in the FAB speed dial are native. History with Bookmarks and Likes tabs is native, and own Likes is one list reached from History and the profile. Profile tabs are as observed, Reposts and Videos included when the profile has them. Spaces and calls are tracked gaps ("not available in this app yet"; the platform cannot carry live audio or video). X's own Grok entries (Explain on a post, Ask on a profile, drawer Grok) are left untouched as the brief says, so they are a parity item: a native Grok conversation through X's own Grok page, P2, tracked gap until built (GROK-2), never mixed with Chat. A10's wording is corrected back to the brief's meaning. Creator Studio's professional tools and Automate work are native "not available in this app yet" rows. Exclusions the user approved: none beyond the brief; every other exclusion is an agent proposal.
- Evidence and supersession: Review finding 7; official app inventory sections 3.3–3.17. Supersedes PRD decision 15's "X's own Grok buttons are not rebuilt".

## decision-0015: Hand-offs and outside links

- Date and origin: 2026-12-15; agent choice after review, open to the user's correction.
- Choice and rationale: The website shows only for sign-in, account creation, adding an account, password entry or re-check, one-time codes, CAPTCHA and login challenges, passkeys and third-party sign-in, X Chat passcode setup, entry and change, and payment. Everything else is native or a tracked gap. Report is native end to end; if its proof fails SAFE-3 is recorded as blocked, with no routine website fallback. Premium is a native overview with only payment handed off. Ordinary settings are native. A challenge during a native edit stops the write, shows the challenge as a hand-off, then re-reads without resubmitting (HAND-3). X's help and legal pages and other sites are not the X session: they open in a browser view, which needs G12, now required platform work; until then the row offers Copy link and Share (HAND-4). Mentions, hashtags, cashtags and x.com links always route inside the app.
- Evidence and supersession: Review findings 8 and 9; interactions guide, Open in another app. Supersedes PRD decision 12's website fallback and the earlier Premium, Creator Studio and help hand-offs.

## decision-0016: Read paths for overlay features

- Date and origin: 2026-12-15; agent choice after review, open to the user's correction.
- Choice and rationale: Each of these gets a named source, a bounded feed, a return path and a missing-data state, or is blocked pending the census: the Articles reader (the article page landed by the tap, in `primary`; S-article-reader), a pasted post link in Chat attach (the post page matched in `act`, bounded to one post), GIF search (X's GIF picker opened by the reader's tap in `act`), composer suggestions (X's mention and hashtag typeahead in `act`, once proven), suggested videos (blocked until a source is observed), and analytics (the post's own analytics control, matched in `act`). Destinations open at once, before the asynchronous read. X is never fetched directly.
- Evidence and supersession: Review finding 10. None superseded.

## decision-0017: Messages and settings census gates

- Date and origin: 2026-12-15; agent choice after review, open to the user's correction.
- Choice and rationale: Every drawn Messages and settings control has a requirement and a write row, or is removed. Dispositions: the encryption indicator and "Seen" are shown only when observed (otherwise "Sent"); the request "Other" view, conversation search and Media/Links/Docs are native; disappearing messages and calls are tracked gaps. The Messages census (inbox, requests, older pages, outgoing confirmation, lock recurrence) is an early gate; a failed gate gives a native locked or unavailable state (S-dm-unavailable) and a report to the user of each affected P0, never a website replacement. The Chat settings tree is mapped row by row to an X value, a local preference or a documented gap, with one canonical landing and local subviews; scope claims (such as "all devices") need readback. Remove all contacts is a destructive write with confirmation (SET-14).
- Evidence and supersession: Review findings 11 and 12, point 10. None superseded.

## decision-0018: Review details

- Date and origin: 2026-12-15; agent choice after review, open to the user's correction.
- Choice and rationale: Applied as the review recommends: consent computed from the final payload with a preview, protected posts reconfirmed per transmission including resume, queued asks bound to provider and account, inert Markdown (finding 14); "Saving to Downloads" until the platform confirms, one tap per file until G7, validated media origins and file names (15); phase gates without circles: the Chat tab shell ships with parity, chat export with Chat, Verify needs G1, degraded formats are marked incomplete and P0s reported blocked (16); an early Quiet request test across engines and modes (17); the feed contract in PRD section 10.3 (18); poll voting, Show more, more replies, probable spam, Community Notes reading, entity taps, and translation only if X's control is observed (19); one measured bottom inset model, with the combined cases drawn (20); tested text tokens and 48 dp hit boxes, brand blue kept for decoration (21); acceptance against the official app in matched comparisons with the performance guide's measures (22); the System theme rule in decision-0002 (23); Check hidden only with no text, disabled with a reason for short text, and unknown with Check in the action row (24). Opt-in automatic checks (V10) and the selected private export (V9) are the only exceptions to V8, and both are covered by the first-check consent.
- Evidence and supersession: Review findings 14–24. None superseded.

## decision-0019: Storage for chats and the index

- Date and origin: 2026-12-15; agent choice after review, open to the user's correction.
- Choice and rationale: Chats, their messages and attached snapshots live in a durable local database on the phone: the applet gets its own servelet for them (`servelets/chats` in this repository), and chats still stay on the device. The shared bookmarks servelet is not given a chat store: it validates its own fields strictly, serves other applets, and chats are not bookmarks. Applet storage keeps only small preferences, identifiers and bounded metadata. The meaning index is bounded and rebuildable. Nothing is pruned silently. Tests: quota exhaustion, partial-stream recovery, deletion and database start failure. The feed cache budget stays separate.
- Evidence and supersession: Review point 4. The platform research of 2026-12-15 (the bookmarks servelet's limits and field validation). Refines decision-0005: the chat store is the applet's own servelet and is needed before Chat ships. Applet document storage has no total cap but holds 32 KiB a document, so it is not the place for chats.

## decision-0020: Typeahead, Home tabs and import

- Date and origin: 2026-12-15; agent choice after review, open to the user's correction.
- Choice and rationale: Typeahead: typing stays local and instant; changes are coalesced, obsolete work cancelled and stale results rejected; live site suggestions are promised only once a site-backed search box is proven, and recents plus submit is reported as a degraded SEARCH-1, not a pass. Home tabs: the native selection moves at once, each tab keeps its own feed and scroll, the site tab and its response are verified after, and a failed selection shows recovery for that tab (S-home-tab-recovery); For you is never relabelled as Following and no request is manufactured. Import: foreground, explicitly started, read-only through X's own pagination; each step bounded, waits for new posts, checkpoints and deduplicates, offers Stop, pauses on background or account change, stops on repeated pages, limits or missing evidence, and never reports complete after a stall or replays X writes.
- Evidence and supersession: Review points 6, 7 and 9. None superseded.

## decision-0021: The developer's decisions of 15 December

- Date and origin: 2026-12-15; the user, answering the plan's open questions.
- Choice and rationale: (1) The account on the phone is a test account: any action needed to test may be performed on it, reversible or not, except terminal ones such as deleting the account. This replaces the narrower live-write authority of decision-0010. Actions that affect other people (reports, blocks, messages to strangers) are still only prepared, an agent's caution within that authority. (2) Reader-initiated snapshots are allowed, and the platform guidance is extended for them (decision-0013's gate is lifted). (3) The 0.6.0 test files are removed with the code they tested; no new tests are written. (4) The manifest schema number stays 6 on the branch; the release numbering is decided at release.
- Evidence and supersession: Supersedes the live-write part of decision-0010 and the gate in decision-0013.

## decision-0022: Verify the viewer from the current X document

- Date and origin: 2026-12-15, orchestrator ruling after Home verification failed.
- Prefer the numeric viewer id, then the bootstrap session id with its matching user. Otherwise accept one lower-case handle from signed-in Profile navigation or the account menu. Numeric handles have a separate namespace. Correlate the two forms only within the same document. Conflicting evidence invalidates that document.
- Home on mobile exposes the handle inside the account dialog. Read it through X's Account menu and Close controls. Never use an author or open another destination to infer identity. This extends the evidence for decision-0011 without changing retention.

## decision-0023: Home and engagement verification

- 2026-12-15, orchestrator ruling. The verified WebView viewer plus synthetic revocation and account-change checks allow engagement verification. Live sign-out and return still need the developer. Never sign out to test.
- Set both Android bars on theme and surface changes even when the development host advertises no bars support. An unavailable answer leaves the host default.

## decision-0024: Keep the verified session across ordinary X navigation

- 2026-12-15, requested navigation fix. Opening a relationship row can replace the document. A missing menu on the destination gives no evidence of sign-out. Retain the verified session for reading on internal routes until contrary evidence, and let a replacement page scope its reads to that session. Commands that change the site still need independent page proof. A website handoff invalidates the session on return as before.
- Extends decision-0022 for reads only. Cold starts have no inherited session.

## decision-0025: Immutable local snapshots

2026-12-15, developer approval and implementation choice. Use the local bookmarks service with create-only snapshot PUT and revision-checked edits to separate fields. The archive never refreshes from browsing. Keep metadata and export files exclude viewer flags, media addresses and secrets. Import reads only the open History Bookmarks tab. A stalled page is not completion. See the Keep storage mapping in current.md.

## decision-0026 · 2026-12-15 · Private writing estimates

Implementation choice for V3–V8. Follow [Pangram’s task API](https://pangram.readthedocs.io/en/latest/api/rest.html) and [short-text guidance](https://www.pangram.com/blog/is-pangram-accurate). A single authorized submission may need bounded status reads. Use the service’s segment fractions, with mixed or assisted writing in the middle category. The minimum is 50 words. Always confirm transmission since protection status can be missing. No earlier decision is superseded.

## decision-0027 · 2026-12-15 · Numeric account partitions

A1 and A7 supersede the handle fallback in 0022 and inherited reads in 0024. Keep numeric partitions. Abandon legacy handle-only test records without migrating or deleting them because a reassigned handle cannot prove ownership. Read the current viewer handle independently. When Home supplies only a verified handle, resolve it from X’s own profile response in the lazy context. Keep that association for the lease only. Never attach a replacement document to a previous account without its own proof. Back can show retained rows while a new document waits for proof.

## decision-0028 · 2026-12-15 · Internal document continuity

The approved usability plan extends 0024 and supersedes the per-document requirement in 0022 and 0027. Keep numeric account partitions. On this WebView, full Home, profile, search, Notifications and post documents lacked the initial session field. Prove a numeric owner once at startup. A covered internal document can use that live lease until a website handoff, sign-out, switch or conflicting viewer evidence. This weakens independent document proof. A public profile alone still cannot identify the viewer. Keep feeds in memory under 0011. Never replay an uncertain write.

## decision-0029 · 2026-12-15 · Preparation and local dismissal

The owner requested recovery from failed preparation and per-entry dismissal. A replaced document can interrupt a read before a control is ready. Reacquire the document and verify the viewer and exact target during preparation only. Once activation begins, never replay it. Dismiss removes a single inactive journal entry for the current lease and its unknown marker. It makes no claim about the remote outcome and sends nothing to X.

## decision-0030 · 2026-12-15 · Menu scope and report safety

Read the website menu for one exact post or profile under the current lease. Only expose mapped actions. For account changes require a unique handle, matching operation and target evidence. A later Check reads the reopened menu without clicking the action again.

The owner prohibited report submission. Revision 230 violated that constraint during verification. The website submitted immediately on Next after a category selection. Treat every advancement as potentially final. Remove Report and the preparation and advancement commands. Do not probe further on a live account. A safe implementation needs an isolated fixture or an explicitly non-submitting environment.

## decision-0031 · 2026-12-15 · Explicit report submission

The owner restores Report after 0030. Open only the live menu item for the current target. The applet keeps each choice local until the person taps Submit report. Each advancement may be final, even if X labels it Next. Do not replay an unclear outcome. Agents may open and close the category sheet only. Use isolated synthetic pages for selection and submission.

## decision-0032 · 2026-12-15 · Overlap the two startup documents

The primary Home document still proves the handle and the owner’s profile still proves the numeric id. Start the secondary site's scripts on the settings index while Home loads. Use same-document profile navigation only from that index, with one fresh read on failure. Never put personalized rows on disk or display them before verification.

## decision-0033 · 2026-12-15 · Composer additions

Use the existing private editor and submission grant. A thread requires X’s own Post all control and a linked receipt for each part. A poll requires the exact choices in the editor. Never fall back to sending a plain post or retry a partial thread. Use the system picker for a local GIF. A saved local draft must retain its poll or second part.

### Settings and message privacy

Read mute and block rows from the selected X settings pane. The account menu and logout confirmation are separate decisions. A switch returns through account verification. Limit the no-reload exception to an explicit unlock visit that stays on X Chat with the same account lease. Keep message content in memory, including drafts and write validation.

### Profile text edits

Read only the public profile text controls X offers in the verified owner’s editor. Compare every original before filling and each new value before the single Save. Keep the payload in memory and require the returned profile to match all changed values.

### Missing video variants

A DOM poster alone does not identify a stream. Only after Play, use the serialized secondary context to read X’s own detail feed. Match both the post id and the media poster path, and share the result across inline and full screen for this account only.

### Muted words

Read the keyword list only on the matching settings page. A new phrase uses X’s own editor defaults, and removing a phrase requires the exact row and confirmation. Do not infer success from a timeout or auto-repeat a change.

## decision-0034 · 2026-12-16 · Timeline poster sizes

Implementation choice for Home. Two windowing experiments still missed frames during sustained flings. Keep the existing virtual window and reuse text height estimates while the same rows and estimator are in use. Measured heights still win. For inline media, apply the existing small image policy to plain file URLs as well as named sizes on the approved image host. Preserve originals for fallback and leave full-screen selection alone. No change to site commands or feed ownership.

## decision-0035 · 2026-12-16 · Daily use checks

Implementation choice for Messages and site controls. Distinguish reading a selected chat from authority to send or react. Keep message projections in memory. Offer only actions backed by a working site control or an explicit website visit. Keep confirmation tied to the selected target and current owner. No automatic replay.

### x-rebuild-providers · 2026-12-16

The owner requested offline Demo, provider recovery and the earlier local features. Demo runs entirely on the device. Keep the host’s strict UTF-8 and response limits and use JSON Converse for Bedrock. Each region has an independent native secret binding. A missing provider opens setup before reviewing any outgoing content. Never replay a submission against a different host without a fresh decision. Copy legacy Keep data only on request. Export only allowlisted preferences.

### x-rebuild-local-transfer · 2026-12-16

Implementation choice for the requested local tools. Settings backup is shareable text because the installed file picker returns handles without a general byte reader. Reconstruct only the selected preference fields on export and restore. Keep migration uses the verified handle and a namespace revision checkpoint. Existing copies win. PNG cards use local text and initials because the rebuilt snapshot omits image URLs. Android notifications use generic text and only existing feeds, avoiding speculative visits that mark activity read. Phone and synthetic evidence is separated in the current spec.

## decision-0036 · 2026-12-16 · Startup, evidence and local limits

The review request makes the second context eager at the settings index and starts local service health checks alongside Home. This changes the lazy startup in decisions 0003 and 0032. Read owner settings, including mutes, after numeric profile proof while the primary binding finishes. Preserve decision 0011 and keep feeds in memory. Every website return needs fresh proof, even after unlock.

The requested monthly limit blocks new sends at recorded spend. Estimates cannot guarantee a provider invoice. Keep the archive immutable under decision 0025. PNG export can reuse a decoded poster held by the current lease without fetching or archiving its URL. See the review fixes section of the current spec for checks and remaining limits.

## decision-0037 · 2026-12-16 · Flow review

The owner wants a bounded wait on every X read. Replace pending skeletons after ten seconds or offline, retry reads on reconnect and preserve loaded rows. Omit unresolved subscription links. Back must retain Home and settings position within the current lease. A delayed write may trigger a fresh observation only. Never repeat the action. Preserve Dim alongside the official light and dark treatments.

Keep restored Home rows per lease and tab, merge refreshed values by post ID, and hold new rows behind the new-posts control. Keep the startup proof intact. The large variance was mostly before X exposed an interactive menu. An earlier menu attempt failed verification. No feed is written to disk.

Treat a conversation without a verifiable destination as read-only. Use the stable post permalink for repost preparation. An unknown toggle gets one observation and no repeated click. Restrict membership controls to a unique collection header and settings changes to an exact page and label. Leave missing or ambiguous controls unavailable.

Reuse X’s editors for site-only menu actions and for GIFs and drafts from an empty composer. A handoff must not silently discard a populated local draft. Return from the action context to the primary context and repeat account verification. Local profile image previews do not save images. Default to muted visible playback at the highest offered bitrate while preserving explicit media preferences.

## decision-0038 · 2026-12-16 · Phone comparison

Use full post rows for Media search per the owner's phone comparison. Keep searches scoped to the exact query and selected tab. A new document may show verified matching page rows even if account binding missed the response. Never reuse a previous query's document rows on an in-page transition. Preserve explicit playback preferences and keep feeds in memory. Share may open a conversation but cannot send.


For a confirmed empty GIF filter, preserve the exact search and offer a separate query only on tap. A cursor alone is not a post. Prefer a smaller offered rendition for inline previews, leaving explicit playback choices intact. Use a live matching post to enrich a saved copy without storing new account or media fields. Keep account checks during startup even when the profile read is slow.
