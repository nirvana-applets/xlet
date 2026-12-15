# remove the 0.6.0 sources and lay out the rebuild

Problem ID: x-applet-rebuild
Problem: Rebuild the X applet as a full native-looking X client with an AI-native layer
Spirit animal: 🦉 Owl

- Goal. Start the replacement applet on a clean source tree while keeping the existing install and diagnostic entry.
- Changes. Removed the old applet, legacy backend and obsolete tests. Added the router, React provider, kit feedback and states, a native unavailable screen and X blue shell accent.
- Decisions. Decision 0021 covers the test removal. The existing test script has no remaining files but neither the workflow nor the applet checks invoke it. The package, manifest versions and published files stay unchanged.
- Verification. Check, typecheck, build and development install passed. Foreground and page scripts compressed to 98,724 and 29,129 bytes without the census markers. Revision 28 opened the native fallback with Back and Copy link on the phone. No write or account change.
