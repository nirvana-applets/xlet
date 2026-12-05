# The progress bar runs on a full-width track (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: the delayed progress bar reads as progress, not as a tab underline (F).
- Changes: `src/theme.css` gives `.progress-bar` a faint accent track across the width and drops the moving segment's rounded ends.
- Decisions: decision-0067.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check: refresh Search and Home on a slow load; the bar reads as loading, in light and dark themes.
