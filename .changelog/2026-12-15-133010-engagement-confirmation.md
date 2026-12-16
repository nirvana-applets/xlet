# 🦉 x-applet-rebuild · engagement-confirmation

- Goal. Resolve A5 without attributing a scalar response to either of two overlapping Likes.
- Changes. Check the acting document’s inverse control and targeted response. When the response cannot identify the post, automatically verify the exact post and viewer in a fresh document. Bind after status redirects, before reading the state.
- Decision. Serialize fresh reads. Retain Check on insufficient evidence. Never retry the write. This costs time on the second action.
- Verification. Check, typecheck and build passed. Revision 181 confirmed 22 writes on the phone, including overlapping Likes and Unlikes. Each change was undone. See current for timing and the revision 180 failure.
