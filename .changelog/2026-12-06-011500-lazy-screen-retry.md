# A screen whose chunk fails to load offers Try again (UI performance review)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: one failed chunk load no longer leaves the stage blank until the applet restarts (code review finding X5).
- Changes: `lazyScreen` in `src/ui/lazy.tsx` tries a failed `import()` once more at once; when that fails, it makes a new `React.lazy` for the next render, since one keeps its failure. New `ScreenBoundary` holds the `Suspense` of the screen and sheet stages in `src/app.tsx` and, on an error, shows "This screen didn't load" with Try again, which renders the screen again; a change of screen starts clean. The first run's boundary shows nothing on an error. The boundary also keeps a screen's render error to its stage.
- Decisions: decision-0074, revised.
- Verification: `npm run check` and `npm run build` pass with no warnings. Not run on a device; the split build itself has still not run on an emulator, which the review asks for before keeping `"split": true`.
