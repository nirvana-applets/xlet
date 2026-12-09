/**
 * Stub, filled by X4: the notifications list (`notifications`, keys `n:<id>` for a notice, `p:<post id>` for a post).
 * The feed declarations are final; `receive` does nothing yet.
 */
import { FEEDS } from "../shared/feeds.ts";
import { defineSurface } from "./registry.ts";

export const notifications = defineSurface({
  name: "notifications",
  feeds: [
    { name: FEEDS.notifications, persist: true },
  ],
  operations: ["NotificationsTimeline"],
  receive() {
    // Filled by X4.
  },
});
