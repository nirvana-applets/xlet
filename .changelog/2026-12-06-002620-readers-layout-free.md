# Readers take names, counts and headings without layout (UI performance, stage 3)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: a watch batch no longer lays out X's page to read names, trends and headers.
- Changes: `lines` in `src/adapter/read.ts` reads through the SDK's `textOf`, layout-free unless `{ rendered: true }`. Layout-free: the quote author in `readPost`, `readTrend`, `readProfileHeader`, the `empty` fallback, `quotedPost`'s author. Rendered, with the reason in a comment: `readNotice`, `readPerson`, `quotedPost`'s text, `editorText`.
- Decisions: decision-0073.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check at gate 3: names, handles, trends, the profile header and empty states read the same as before.
