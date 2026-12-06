# The first screen's code loads first; other screens load on first use (UI performance, stage 5)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: less JavaScript to read and compile before Home shows.
- Changes: `applet.json` sets `build.foreground.split`. `src/ui/lazy.tsx` adds `lazyScreen`, a screen loaded with `import()` that renders without suspending once its module is in, and `prefetchScreens`, which fetches the lazy chunks one at a time at idle 1.5 s after the first screen shows. `src/app.tsx` makes compose, media, settings, Chat and its menu, conversation, answer, Ask, provider, refused key, Export, Download, Add to folder, folder, bookmark, keep and Repost lazy under `Suspense` with no fallback, and renders the first run lazily only while it is due.
- Sizes (gzip by Node's default level): before, `foreground.js` 574,447 bytes, 183,454 gzip. After, first load (`foreground.js` 47,495 / 15,853 and the 15 chunks it imports) 463,437 / 157,282, of which the shared React and SDK chunk is 317,875 / 103,014; 19 lazy chunks 121,868 / 46,763, the largest Export at 24,972 / 9,289.
- Decisions: decision-0074.
- Verification: `npm run check` and `npm run build` pass with no warnings. Not run on a device. Keep or revert at gate 5: `foreground.shown` must improve by 300 ms or more at the median over 10 opens.
