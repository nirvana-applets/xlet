# A cold start paints a whole frame

Problem ID: `ui-review-fixes` · Problem: Fix the broken and unfinished elements the UI review found on the phone

- Goal: the first frame after the splash shows the whole frame with placeholders, not a half-painted screen (review X-2).
- Changes: the tab bar is there in the first frame and rises only when it comes back over a screen; an inline video's box is the skeleton colour until its poster loads, not black; an avatar or image the browser already holds decoded shows at once instead of fading in again. The version is unchanged.
- Decisions: none.
- Verification: `npm run check` and `npm run build` pass. On the phone, rapid screenshots after a force-stop show the splash and then Home with the header, tab strip, rows with counts and the tab bar in the same frame; before, the first frame had no tab bar and a black video box.
