/**
 * Stub, filled by X4: signed in or out from tapped statuses (a 200 on an account-only operation means in; a 401 or 403 on a home operation or `ViewerBadgeCounts`, or a sign-in URL, means out), and the viewer's handle from one DOM read per document in `onDocument`. `json` is null for any status but 200.
 * The feed declarations are final; `receive` does nothing yet.
 */
import { FEEDS } from "../shared/feeds.ts";
import { defineSurface } from "./registry.ts";

export const session = defineSurface({
  name: "session",
  feeds: [
    { name: FEEDS.session, shape: "value", persist: true },
  ],
  operations: ["HomeTimeline", "HomeLatestTimeline", "ViewerBadgeCounts"],
  receive() {
    // Filled by X4.
  },
});
