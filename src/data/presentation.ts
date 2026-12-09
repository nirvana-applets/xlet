/**
 * When X's website shows instead of the applet's screens. Today the shell's router and the
 * shipped screens decide it (a sign-in page shows X's website); this store says whether X's page
 * is at a sign-in URL, the one fact the data layer knows without the `session` value.
 */
import { derived, type Store } from "@nirvanacp/sdk/data";
import { isSignInUrl } from "../shared/links.ts";
import type { Deps } from "./types.ts";

export interface PresentationState {
  /** X's page is at a sign-in URL: the website shows so the person can sign in. */
  signIn: boolean;
}

export function createPresentation(deps: Pick<Deps, "context" | "scheduler">): Store<PresentationState> {
  const { context } = deps;
  return derived<PresentationState>(deps.scheduler, () => ({ signIn: isSignInUrl(context.state.url) }), (a, b) => a.signIn === b.signIn);
}
