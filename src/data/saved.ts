/**
 * Stub, filled by X4: X's own bookmarks and likes (feeds `x-bookmarks` and `x-likes`). `index.ts` already
 * wires it in.
 */
import type { Deps } from "./types.ts";

export function createSaved(_deps: Deps) {
  return {};
}

export type Saved = ReturnType<typeof createSaved>;
