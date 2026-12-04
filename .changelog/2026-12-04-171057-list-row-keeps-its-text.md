# A list row keeps its own text after its post opens (X1, N-d)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly; the X applet shows the website unasked and wrong empty states

- Goal: fix run C's N-d, a regression of this branch: after a post was opened and Back pressed, its Home row showed the post page's whole text, because the thread files the focused post under entity kind `item`, the same kind and key as list rows, and the entity store keeps the newest record.
- Changes: `FeedRow` takes the text, text state and short time from its own list's read (`ListFields.text`, beside the note and place), so the post page's read reaches a row only through shared fields such as counts and media. A list read without text keeps the list's earlier text. Thread replies pass their own read the same way. The thread stays filed under `item`, so `useKnownPost` still seeds the post screen; the row time still comes from `dateTime`.
- Decisions: of the review's two options, rows read their own list's text; filing the focused post under a separate kind would need a second entity kind per watch, which the SDK does not offer.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings against the linked SDK. Not run on a device. Phone check: open a long post from Home, go Back; the row shows the excerpt with Show more at once.
