/**
 * Stub, filled by X3: search results (feed `search`, key `<product>:<normQuery>`) and People (feed `search-people`). `index.ts` already
 * wires it in.
 */
import type { Deps } from "./types.ts";

export function createSearch(_deps: Deps) {
  return {};
}

export type Search = ReturnType<typeof createSearch>;
