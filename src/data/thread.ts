/**
 * Stub, filled by X2: the thread of a post (feed `thread` keyed by post id), the focal post first from the post table. `index.ts` already
 * wires it in.
 */
import type { Deps } from "./types.ts";

export function createThread(_deps: Deps) {
  return {};
}

export type Thread = ReturnType<typeof createThread>;
