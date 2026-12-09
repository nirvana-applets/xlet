/**
 * Stub, filled by X2: a post's conversation: the focal post, its ancestors and replies, keyed by the focal post id. `TweetResultByRestId` publishes the focal row alone while the key has no rows. Its own `more` scrolls, then clicks X's show-more-replies control.
 * The feed declarations are final; `receive` does nothing yet.
 */
import { FEEDS } from "../shared/feeds.ts";
import { defineSurface } from "./registry.ts";

export const thread = defineSurface({
  name: "thread",
  feeds: [
    { name: FEEDS.thread, keyed: true },
  ],
  operations: ["TweetDetail", "TweetResultByRestId"],
  receive() {
    // Filled by X2.
  },
});
