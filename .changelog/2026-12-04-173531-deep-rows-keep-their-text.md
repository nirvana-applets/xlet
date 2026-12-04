# Rows deep in a held list keep their own text after Back (X1 follow-up)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly; the X applet shows the website unasked and wrong empty states

- Goal: fix X1's failure in run D: rows reached after about 25 swipes on Home showed the opened post's whole text after Back, with no Show more, and never corrected (3 of 3; rows 2 and 3 passed).
- Changes: `useListFields` kept a row's list fields in a per-mount ref, so after Back the remounted list knew only the rows in Home's watch (X's first screen), while the held order kept the deep rows; their `text` was null and `FeedRow` drew the entity, which held the post page's read. The list fields now live with the held list by list id (16 lists, forgotten on sign-out), so deep rows also keep their note and place. As a guarantee, `FeedRow` draws text only from a list read: its list's, else any list's (kept by post id), else a list-filed record with text. The post page marks the record of its post, and a row whose only text could come from that record draws no text.
- Decisions: none new.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check: on Home swipe about 25 times, open a row whose text shows Show more, go Back; the row shows the excerpt and Show more at 0, 2, 5 and 9 s; repeat for 3 rows, and once for rows 2 and 3 of the first page.
