/**
 * What the person sees: the applet's screens or X's website. The rule itself is the router's
 * `decide` in `src/routes.ts`, explicit only, with no timer:
 *   1. signed out: a screen's route needs the account, so the page goes to X's sign-in and the
 *      website shows until a page reports an account again;
 *   2. the person asked: "Open on X" or the shell's View website, until Done;
 *   3. X's own pages, on purpose: Messages, Lists, Settings, any URL without a screen.
 * Genesis lifts the hidden page's block while the website shows, so it is complete.
 *
 * This store says which of these holds, for a screen that words its own state by it.
 */
import { derived, type Store } from "@nirvanacp/sdk/data";
import { isSignInUrl } from "../shared/links.ts";
import type { Session } from "./session.ts";
import type { Deps } from "./types.ts";

export interface PresentationState {
  /** X's page is at a sign-in URL: the website shows so the person can sign in. */
  signIn: boolean;
  /** The session is known to be signed out, or X's page is at a sign-in URL. */
  signedOut: boolean;
  /** The context whose website shows over the screens, or null while the screens show. */
  website: string | null;
}

export function createPresentation(deps: Pick<Deps, "context" | "scheduler" | "genesis">, session: Session): Store<PresentationState> {
  const { context, genesis } = deps;
  genesis.website.subscribe(() => deps.scheduler.schedule());
  return derived<PresentationState>(deps.scheduler, () => {
    const signIn = isSignInUrl(context.state.url);
    return { signIn, signedOut: signIn || session.state.getSnapshot().signedIn === false, website: genesis.website.state.shown };
  }, (a, b) => a.signIn === b.signIn && a.signedOut === b.signedOut && a.website === b.website);
}
