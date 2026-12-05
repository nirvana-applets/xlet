# Go-up shows only far down a list (UI performance review)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: the go-up button never follows the scroll near a list's top (code review finding X3).
- Changes: `GoUp` in `src/components/lists.tsx` counts the list as far down only when its top mark is out of reach and above it: the mark's `boundingClientRect.top` is above the observer's `rootBounds.top`, which includes the `GO_UP_SCREENS` margin. A mark below the screen, as under a header taller than the screen, no longer turns the scroll handler on.
- Decisions: none new.
- Verification: `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check: on a profile with a tall header, scrolling up near the top shows no go-up; three screens down it shows as before.
