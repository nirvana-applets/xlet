# Decisions

Material choices of the rebuild. Current behaviour belongs in [the current spec](current.md); the product decisions table is in [the PRD](../PRD.md), section 5. Decisions of the 0.6.0 applet are on the branch `backup/v0.6.0` and no longer apply unless restated here.

## decision-0001: Rebuild from scratch, keep the history

- Date and origin: 2026-12-15; user instruction.
- Choice and rationale: The applet is rebuilt from scratch against a new PRD. The earlier work is ignored as a design, the git history is kept, and the 0.6.0 version is preserved on the branch `backup/v0.6.0`. The applet id stays `x-bookmarks` so an installed applet updates in place.
- Evidence and supersession: The user's brief. Supersedes every decision of the 0.6.0 applet.

## decision-0002: Three themes and System

- Date and origin: 2026-12-15; user instruction ("white/dark/blue"), detail chosen by the agent.
- Choice and rationale: Light, Dim (#15202B, the "blue") and Lights out (#000000), plus System, where a dark phone means Lights out. The official Android app today has only light and one dark theme; Dim is added on purpose to meet the brief. The accent is always X blue and there is no accent picker.
- Evidence and supersession: The official app inventory, palette section. None superseded.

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
  - Bookmarks servelet: this rebuild owns its changes, in the order remote address and token, changes-since, chat store (if the plan puts chats there), sub-folders.
  - Pangram bands and minimum length: taken from Pangram's published guidance when the check is built, recorded here with the source and date, kept in one config place.
- Evidence and supersession: PRD section 13. None superseded.

## decision-0006: A fresh census and proofs before dependent code

- Date and origin: 2026-12-15; agent choice from inherited evidence.
- Choice and rationale: X's operation names, response shapes and controls change without notice, and several are unobserved (mutations, messages, badges, follow). Before code depends on a read or a write, it is observed on the phone and recorded in the current spec. A write whose receipt cannot be observed can only end as unknown and does not ship as P0; the user is told which requirement that affects.
- Evidence and supersession: Platform and site brief, site knowledge and lessons. None superseded.

## decision-0007: Records of the rebuild

- Date and origin: 2026-12-15; agent choice.
- Choice and rationale: `PRD.md` at the applet root is the feature list the user asked for. `.specs/` holds the current spec, these decisions, the design files, two investigation annexes and reviews. The investigations stay separate files because of their size; the current spec links to them.
- Evidence and supersession: The user's brief asks for `PRD.md`; the records guide. None superseded.
