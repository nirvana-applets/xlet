/**
 * Stub, filled by X3: Explore's trends (`trends`, keys `t:<name lower case>`, always complete). `GenericTimelineById` counts only while the page's location is under `/explore`.
 * The feed declarations are final; `receive` does nothing yet.
 */
import { FEEDS } from "../shared/feeds.ts";
import { defineSurface } from "./registry.ts";

export const explore = defineSurface({
  name: "explore",
  feeds: [
    { name: FEEDS.trends, persist: true },
  ],
  operations: ["ExplorePage", "GenericTimelineById"],
  receive() {
    // Filled by X3.
  },
});
