/**
 * Stub, filled by X2: a profile's header (value `profile`) and its Posts, Replies and Media lists. `index.ts` already
 * wires it in.
 */
import type { Deps } from "./types.ts";

export function createProfile(_deps: Deps) {
  return {};
}

export type Profile = ReturnType<typeof createProfile>;
