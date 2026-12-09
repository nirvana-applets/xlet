/**
 * Stub, filled by X3: search Top, Latest and Media (`search`, keyed `<product>:<normQuery(rawQuery)>`) and People (`search-people`, keyed by the normalised query).
 * The feed declarations are final; `receive` does nothing yet.
 */
import { FEEDS } from "../shared/feeds.ts";
import { defineSurface } from "./registry.ts";

export const search = defineSurface({
  name: "search",
  feeds: [
    { name: FEEDS.search, keyed: true },
    { name: FEEDS.searchPeople, keyed: true },
  ],
  operations: ["SearchTimeline"],
  receive() {
    // Filled by X3.
  },
});
