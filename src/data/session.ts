/**
 * The session (value `session`): signed in or out, and the viewer. The last known viewer stays
 * while the session is not known to be signed out, so a start that has not read X's controls yet
 * still knows the handle.
 */
import { derived, type Store } from "hacklet/sdk/data";
import { FEEDS } from "../shared/feeds.ts";
import type { Session as SessionValue } from "../shared/types.ts";
import type { Deps } from "./types.ts";

export function createSession(deps: Deps) {
  const feed = deps.feed<never, SessionValue>(FEEDS.session, { persist: true });
  let viewer: SessionValue["viewer"] = null;
  const state: Store<SessionValue> = derived<SessionValue>(deps.scheduler, () => {
    const value = feed.getSnapshot().value;
    const signedIn = value?.signedIn ?? null;
    if (signedIn === false) viewer = null;
    else if (value?.viewer) viewer = value.viewer;
    return { signedIn, viewer };
  }, (a, b) => a.signedIn === b.signedIn && a.viewer === b.viewer);
  return {
    /** Signed in or out (null until known) and the viewer (null until known). */
    state,
    liveHandle: () => {
      const current = feed.getSnapshot();
      return current.status === "ready" && current.value?.signedIn === true
        ? current.value.viewer?.handle.toLowerCase() ?? null : null;
    },
    /** The viewer's handle, or null until known. */
    handle: (): string | null => state.getSnapshot().viewer?.handle ?? null,
  };
}

export type Session = ReturnType<typeof createSession>;
