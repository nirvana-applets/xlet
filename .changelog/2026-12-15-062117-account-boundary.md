# gate private work on fresh viewer evidence

Problem ID: x-applet-rebuild
Problem: Rebuild the X applet as a full native-looking X client with an AI-native layer
Spirit animal: 🦉 Owl

- Goal. Prevent a previous account’s data and pending work from reaching a new viewer.
- Changes. Added a nonpersistent identity feed, fresh watch checks, revocable account generations, cancellation for registered transfers and requests, and storage cleanup hooks. Both contexts retire their inputs and forget cached pages on loss of identity. The account sheet distinguishes unverified from signed out.
- Decisions. Only the viewer’s response id can unlock private data. Never visit Messages to obtain it. Future private stores must register their own erasers.
- Verification. Static checks and install passed. Gzip sizes were 105,175 and 29,603 bytes. In-memory simulations passed stale, switch, sign-out, returning owner, late resource and failed erase cases. WebView Home remained unverified. No account was signed out. Same-account recovery, a second account and real store erasure remain blocked. No live write.
