# X diagnostics shell

- Goal. Verify that the rebuild can run a small diagnostic screen before studying the live site.
- Changes. The existing manifest now loads a new foreground entry and an empty page module. The debug screen lists enabled host flags on request. A normal build displays an unavailable state. The old modules remain on disk until the census.
- Decisions. Follow decision-0006. Keep the website hidden and leave the second context idle. No probe runs on startup.
- Verification. Applet check, typecheck and both builds passed. The normal foreground and page scripts measured 93,926 and 29,089 bytes gzip. Only the debug output contained the marker. The development app accepted revision 21. Another session held the phone through the launch retry, so opening the screen and checking the account remain unverified.
