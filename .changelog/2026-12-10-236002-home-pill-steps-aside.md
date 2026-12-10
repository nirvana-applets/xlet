# Home's new-posts pill steps aside and its count only grows

Problem ID: `applet-revamp` · Problem: Revamp every applet with the native-feel guidance

- Goal: Home's new-posts pill should behave like the held list's pill: step aside while reading down, come back on scroll up, and never show a count that drops.
- Changes: a shared `NewerPill` in [src/components/lists.tsx](../src/components/lists.tsx) watches the screen's scroll direction and carries the `away` class; the held list and Home both use it. Home keeps the highest count seen for the current tab until the new posts are shown.
- Decisions: the count resets when the tab changes or the new posts are shown, so it never mixes tabs.
- Verification: `check`, typecheck, 30 tests and the build pass; installed on the phone. No new posts arrived during the phone session, so the pill itself was not seen there.
