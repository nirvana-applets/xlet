# read standalone membership pages and explicit empty results

Problem ID: x-applet-rebuild · 🦉 Owl
Problem: Rebuild X with native screens and reader-controlled AI.

- Goal. Replace Retry on a recognized empty Member of page.
- Changes. Require the membership heading and use the site’s dialog or main region. Recognize its explicit empty sentence and project it to the membership tab. Exclude the discovery surface and preserve errors when the site gives no evidence.
- Decision. A zero count of links never proves emptiness. No List write and no inferred ownership.
- Verification. Applet check, typecheck, build and install passed. WebView revision 130 showed the empty state and Back in System light, Dim and Lights out. Profile Media empty also passed all three. Restored System. Revision 132 gzip UI/page 131305/45979 bytes. Nonempty memberships and pixel comparison remain unverified.
