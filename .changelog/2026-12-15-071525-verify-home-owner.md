# Verify the account on mobile Home

Problem ID: x-applet-rebuild · 🦉 Owl
Problem: Rebuild X with native screens and reader-controlled AI.

- **Goal** Unlock the signed-in Home session without mistaking a post author for the viewer.
- **Changes** Read X's viewer response, bootstrap session or signed-in controls. On mobile, wait for site activity, open the account menu once and match its handle to the Profile path. Close the dialog after its entrance. Keep local Settings over the verified page so opening recovery retains the owner.
- **Decisions** Decision-0022 separates numeric handles from ids. Conflicts retire the document. No cross-document aliases or account values enter logs.
- **Verification** Check, typecheck and normal build passed. Gzip sizes were 110,171 bytes for the UI and 31,407 for the page. WebView revisions 54 and 55 verified Home. The Accounts sheet and empty recovery journal worked across three palettes. The Android status bar stayed light. Synthetic checks covered conflicting identities and revocation. No live writes, sign-out, second account, signed-in GeckoView or performance series.
