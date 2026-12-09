/**
 * Stub, filled by X4: signed in or out and the viewer (value `session`). `index.ts` already
 * wires it in.
 */
import type { Deps } from "./types.ts";

export function createSession(_deps: Deps) {
  return {};
}

export type Session = ReturnType<typeof createSession>;
