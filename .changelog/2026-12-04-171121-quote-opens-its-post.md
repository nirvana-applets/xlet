# A list row's quote opens its post when X dropped the cell (X2, Q1)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly; the X applet shows the website unasked and wrong empty states

- Goal: fix run C's Q1: tapping a text-only quote on a Home row ended `openQuote` with NOT_FOUND after 3.9 s and only a toast, because the row's cell had left X's DOM and `reachPost` could not bring it back in time.
- Changes: `QuoteButton` takes `focus`. When `openQuote` ends neither `observed` nor `cancelled` on a list row, the row opens its own post (`post.url`), where X's quote box opens (Q3c, 0.9 s). The focused post keeps the toast, since it is already that page.
- Decisions: none new.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check: scroll Home far down, wait for the page to rest, go back up to a row with a text-only quote and tap the quote; the post opens (no toast), and tapping its quote there opens the quoted post.
