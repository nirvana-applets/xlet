# Compose button leaves with the bars

Problem ID: `ui-review-fixes` · Problem: Fix the broken and unfinished elements the UI review found on the phone

- Goal: the compose button no longer sits half-faded over the posts while the reader scrolls down, and the last row clears it (review X-7).
- Changes: with the bars away, `.fab` fades out and shrinks and takes no taps; a screen with the button keeps room below its last row.
- Decisions: none.
- Verification: On the phone, a scroll down on Home hides the button with the tab bar and a scroll up brings both back, in light and dark.
