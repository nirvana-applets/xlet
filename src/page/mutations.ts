/**
 * Stub, filled by X5: tapped write responses as the `mutations` log (max 20, published with `replace: false`, keys `<at>-<seq>`), which `act` waits on.
 * The feed declarations are final; `receive` does nothing yet.
 */
import { FEEDS, MUTATIONS_MAX } from "../shared/feeds.ts";
import { defineSurface } from "./registry.ts";

export const mutations = defineSurface({
  name: "mutations",
  feeds: [
    { name: FEEDS.mutations, max: MUTATIONS_MAX },
  ],
  operations: ["FavoriteTweet", "UnfavoriteTweet", "CreateRetweet", "DeleteRetweet", "CreateBookmark", "DeleteBookmark", "CreateTweet", "CreateNoteTweet", "DeleteTweet"],
  receive() {
    // Filled by X5.
  },
});
