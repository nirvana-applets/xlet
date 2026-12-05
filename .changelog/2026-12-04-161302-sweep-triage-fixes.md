# Fixes from the page-sweep triage of applet load performance

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly; the X applet shows the website unasked and wrong empty states

- Goal: fix the X applet's parts of the sweep bugs 3, 4, 6, 7, 8, 9, 10, 13 and 19, and narrow the stray-click guard of `689c6a8`, against the SDK's new `waitWhen` and tab-select cancel (let `fe9aca7`).
- Changes: profile Media holds its page until tiles, posts or X's empty state, and a post X counts replies for holds its page while none are read, at most 10 s per post, with a "Loading replies" spinner; "No replies yet." shows once that state has held 1.5 s. The `openQuote` page command clicks X's quote box, so a text-only quote on a row read from X's page opens; saved rows without the address stay disabled. `PostRow` takes `onOpen`, so a Library row's text and time open its keep on the finger's lift. Library search keeps its words and chips per screen key until Cancel. List rows draw the short time from `dateTime`. The tab bar reads the primary context's shown URL. The stray-click guard acts only after a tap that opened, and a new press elsewhere ends it.
- Decisions: none new.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. No unit tests (the applet has none). Not run on a device; the triage's phone checks cover each bug.
