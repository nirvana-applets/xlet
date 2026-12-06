# A recycled row's long press belongs to its post (UI performance review)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: no state of one post or chat carries into the next key a recycled row shows (code review finding X6).
- Changes: the review named `useBusy`, which no recycled row uses: a row's in-flight write (`writing`), its pending like and repost (`usePendingCall`), its pops, its video and its settled record are already kept by post id. The state that did carry over was `useLongPress`: a hold under way when the row's slot went to another key ran the new key's action, and a swallowed click could catch the new key's tap. `useLongPress` in `src/ui/press.ts` takes the row's key as `of` and drops both when it changes. The post bar's bookmark hold, the Library and search rows and the chat rows pass it.
- Decisions: none new.
- Verification: `npm run check` and `npm run build` pass with no warnings. Not run on a device.
