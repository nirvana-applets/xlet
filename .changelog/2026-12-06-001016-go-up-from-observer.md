# The go-up button follows the scroll only far down a list (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: no go-up scroll handler in the first screens of a list.
- Changes: `src/components/lists.tsx` puts a mark at the held list's top; `GoUp` observes it with an `IntersectionObserver` and attaches its scroll handler only while the mark is more than three screens up.
- Decisions: decision-0062.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check (gate 2): the button shows when scrolling up far down Home and hides near the top; frames over 33 ms on the 60-fling scroll.
