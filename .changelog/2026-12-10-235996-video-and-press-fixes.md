# Video and press fixes

Problem ID: `applet-revamp` · Problem: Revamp every applet with the native-feel guidance

- Goal: the video player and rows behave as the review asked: no grey poster, no blank box, the right position and sound, and no press lost to a row.
- Changes: a press on a control inside a row stays that control's, and the row's handlers no longer clear it (X1). The player keeps the position as it plays, so Back finds it whatever order the screens change in (X2); the row keeps its poster until the frame at that position is drawn (X3). The player pauses when covered, when the website shows or when the applet is hidden (X4). A row reads the sound choice when its video starts, not when it mounted (X5). A video that the visibility rule stopped at once is not played anyway (X6). A row or player that leaves lets its video's data go (X7). Videos carry a clear poster, so the WebView's grey poster with a large glyph never covers the post's poster (bug-hunt #7).
- Decisions: none.
- Verification: `npm run check`, `npm test` and `npm run build` pass. On the phone: the player shows the post's poster 0.4 s after the tap; Back after 5 s leaves the row at 7.3 s with its poster shown.
