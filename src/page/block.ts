/**
 * What the hidden page does not load. The applet draws X's images and videos itself from the URLs
 * in X's responses, so the hidden page needs none of them: no images, no media, no fonts, and no
 * `video.twimg.com`, which X's player fetches over XHR, out of reach of the `media` type. Hacklet
 * lifts the rule while it shows the website (signed out, "Open on X", a page the applet has no
 * screen for), so a website the person sees is complete.
 *
 * X's own player is the one exception: it plays a video full screen over the applet without the
 * website being shown, so the rule is lifted for that video and put back when it ends.
 */
import type { BlockRule, PageRuntime } from "@nirvanacp/sdk/page";

const HIDDEN: BlockRule = { types: ["image", "media", "font"], urls: ["https://video.twimg.com/*"] };
const NONE: BlockRule = {};

let net: PageRuntime["net"] | null = null;

/** Starts blocking for this document's page. */
export function startBlocking(page: PageRuntime) {
  net = page.net;
  net.block(HIDDEN);
}

/** Lifts the rule while X's player plays a video full screen, and puts it back after. */
export function allowVideo(on: boolean) {
  net?.block(on ? NONE : HIDDEN);
}
