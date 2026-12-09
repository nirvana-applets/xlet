/**
 * Where X's page is: the primary context's URL and what it shows. The UI's routes still run through
 * the SDK router in `routes.ts`; this store is what data modules read to pick a keyed feed (a
 * thread's id, a profile's handle, a search's key) for the page X shows.
 */
import { derived, type Store } from "@nirvanacp/sdk/data";
import { locationOf, type Location } from "../shared/links.ts";
import type { Deps } from "./types.ts";

export interface RouteState {
  url: string;
  /** What the URL shows, or null for a page the applet has no screen for. */
  location: Location | null;
  /** A navigation started and has not committed. */
  loading: boolean;
}

export function createRoute(deps: Pick<Deps, "context" | "scheduler">): Store<RouteState> {
  const { context, scheduler } = deps;
  context.subscribe(() => scheduler.schedule());
  let parsed: { url: string; location: Location | null } = { url: "", location: null };
  return derived<RouteState>(scheduler, () => {
    const { url, loading } = context.state;
    if (url !== parsed.url) parsed = { url, location: locationOf(url) };
    return { url, location: parsed.location, loading };
  }, (a, b) => a.url === b.url && a.loading === b.loading);
}
