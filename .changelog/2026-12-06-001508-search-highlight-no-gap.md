# A search match is highlighted without a gap in the word (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: a Library search match inside a word does not split the word (bug 11).
- Changes: `src/theme.css` drops the side padding of `.search-row mark` and narrows its radius to 3 px.
- Decisions: decision-0068.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check: search the Library for part of a word; the word reads whole with the part tinted.
