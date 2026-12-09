/**
 * Stub, filled by X4: X's own bookmarks (`x-bookmarks`) and the account's likes (`x-likes`). X redirects to `/i/history` and `/i/history/likes`; both locations count.
 * The feed declarations are final; `receive` does nothing yet.
 */
import { FEEDS } from "../shared/feeds.ts";
import { defineSurface } from "./registry.ts";

export const saved = defineSurface({
  name: "saved",
  feeds: [
    { name: FEEDS.bookmarks, persist: true },
    { name: FEEDS.likes, persist: true },
  ],
  operations: ["Bookmarks", "Likes"],
  receive() {
    // Filled by X4.
  },
});
