/**
 * Stub, filled by X5: writes through the `act` command, one at a time, with the post table's overlay and the `mutations` log. `index.ts` already
 * wires it in.
 */
import type { Deps } from "./types.ts";

export function createActions(_deps: Deps) {
  return {};
}

export type Actions = ReturnType<typeof createActions>;
