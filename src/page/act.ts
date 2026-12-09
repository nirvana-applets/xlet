/**
 * Stub, filled by X5: the `act` command (like, repost, bookmark, quote) in `primary` or context `act`, and its `dryRun`. Publishes no feed of its own.
 * The feed declarations are final; `receive` does nothing yet.
 */
import { defineSurface } from "./registry.ts";

export const act = defineSurface({
  name: "act",
  feeds: [],
  operations: [],
  receive() {
    // Filled by X5.
  },
});
