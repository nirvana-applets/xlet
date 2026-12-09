/**
 * Stub, filled by X4: Notifications (feed `notifications`). `index.ts` already
 * wires it in.
 */
import type { Deps } from "./types.ts";

export function createNotifications(_deps: Deps) {
  return {};
}

export type Notifications = ReturnType<typeof createNotifications>;
