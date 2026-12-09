/**
 * Stub, filled by X2: a profile's header (`profile`, a value keyed by the lower-case handle) and its Posts, Replies and Media lists, routed by the request's userId through a users table, else by the page's location.
 * The feed declarations are final; `receive` does nothing yet.
 */
import { FEEDS } from "../shared/feeds.ts";
import { defineSurface } from "./registry.ts";

export const profile = defineSurface({
  name: "profile",
  feeds: [
    { name: FEEDS.profile, shape: "value", keyed: true },
    { name: FEEDS.profilePosts, keyed: true },
    { name: FEEDS.profileReplies, keyed: true },
    { name: FEEDS.profileMedia, keyed: true },
  ],
  operations: ["UserByScreenName", "UserOriginalsTimeline", "UserTweets", "UserRepliesTimeline", "UserTweetsAndReplies", "UserVideoTimeline", "UserMedia"],
  receive() {
    // Filled by X2.
  },
});
