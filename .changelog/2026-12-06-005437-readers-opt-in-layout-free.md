# Layout-free readers name the option; rendered is the default again (UI performance review)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: follow the SDK, whose `textOf` reads `innerText` by default again and reads without layout only when asked (code review finding L1).
- Changes: `lines` in `src/adapter/read.ts` follows `textOf`'s default. The layout-free readers pass `{ rendered: false }`: the quote author in `readPost`, `readTrend`, `readProfileHeader`, the `empty` fallback in `src/adapter/pages.ts` and `quotedPost`'s author in `src/adapter/compose.ts`. The rendered readers drop `{ rendered: true }`: `readNotice`, `readPerson`, `quotedPost`'s text, `editorText`. Each keeps its comment saying why.
- Decisions: decision-0073, revised.
- Verification: `link-framework`, `npm run check` and `npm run build` pass with no warnings. Not run on a device; the gate 3 check in decision-0073 still applies.
