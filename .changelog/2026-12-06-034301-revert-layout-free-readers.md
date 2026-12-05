# Revert the layout-free readers (UI performance final review)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: take out the applet side of stage 3's publish changes, which failed their rule on the phone (final review instruction X-1).
- Changes: `83b056f` reverts `0a9c8b5` (readers name `{ rendered: false }`) and `8b2940b` reverts `ccca0c7` (names, trends, headers and the quoted author read without layout). `lines`, `empty`, `quotedPost` and `editorText` read `innerText` again, as before stage 3. Let reverted layout-free `textOf`, scoped observation and the first value without the quiet window at the same time. The records of both original changes stay as history.
- Decisions: decision-0073 is withdrawn, its heading kept. The lead's call: publish p90 was 140 ms cold and 115 ms in the journey against a rule of under 40 ms, and the journey got worse (79 ms in the baseline); no gain was measured and this was the riskiest code on the branch.
- Verification: the readers compile without `{ rendered: false }` against the reverted Let: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device.
