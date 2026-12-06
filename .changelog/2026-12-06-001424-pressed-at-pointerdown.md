# A tap draws its pressed look at pointerdown (UI performance, stage 2)

Problem ID: `applet-load-performance` · Problem: Applets open, navigate and return too slowly, and scrolling stutters

- Goal: the pressed state shows within one frame of the finger landing.
- Changes: `src/ui/press.ts` adds and removes a `pressed` class in `tap`; `src/theme.css` draws it for the elements `tap` serves, without a fade in.
- Decisions: decision-0066.
- Verification: `npm run typecheck`, `npm run check` and `npm run build` pass with no warnings. Not run on a device. Phone check: a trend, a person, a notification and a media tile darken the frame after touch; a scroll that starts on a row does not leave it pressed.
