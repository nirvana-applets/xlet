/**
 * The account X's document shows: evidence, not data. X's own signed-in controls and its bootstrap
 * state name the viewer; its login button or signed-out landing page say no one is signed in.
 * The `account` reader (the router's `account.signedIn`) and the `session` surface read it here.
 */
import { validHandle } from "../shared/links.ts";

const STATE = "window.__INITIAL_STATE__=";

type Bootstrap = { length: number; account: { handle: string; name: string } | null };

/**
 * The last parse of each bootstrap script, by its text length. The `account` reader runs after
 * every change of the page, and X's bootstrap state is large; it is parsed again only when its
 * text has grown, as a streamed script does.
 */
const parsed = new WeakMap<HTMLScriptElement, Bootstrap>();

/**
 * True while X shows a way to sign in: the login button of its pages, or the landing page it shows
 * at its root while signed out, which has no page column, only Sign in links.
 */
export const signedOut = (doc: Document) =>
  doc.querySelector('[data-testid="loginButton"]') !== null
  || (doc.querySelector("main") === null && doc.querySelector('a[href^="/i/jf/onboarding/web?mode=login"]') !== null);

/** The signed-in account from X's bootstrap state; never the author of a post on the page. */
function bootstrapAccount(doc: Document): { handle: string; name: string } | null {
  const script = [...doc.scripts].find(element => element.textContent?.startsWith(STATE));
  if (!script) return null;
  const text = script.textContent ?? "";
  const last = parsed.get(script);
  if (last && last.length === text.length) return last.account;
  let found: { handle: string; name: string } | null = null;
  try {
    const end = text.indexOf(";window.");
    const initial = JSON.parse(text.slice(STATE.length, end < 0 ? undefined : end));
    const user = initial.entities?.users?.entities?.[initial.session?.user_id];
    found = validHandle(user?.screen_name) && typeof user.name === "string" ? { handle: user.screen_name.toLowerCase(), name: user.name } : null;
  } catch {
    // A streamed script may be incomplete; the next mutation reads it again once it grows.
  }
  parsed.set(script, { length: text.length, account: found });
  return found;
}

/**
 * The account handle, confirmed by X's own signed-in controls: the desktop profile link, the mobile
 * profile menu labelled with the account's name, or the signed-in navigation bar.
 */
export function currentAccount(doc: Document): { handle: string; name: string | null } | null {
  const link = doc.querySelector('[data-testid="AppTabBar_Profile_Link"]')?.getAttribute("href")?.match(/^\/([A-Za-z0-9_]{1,15})$/)?.[1];
  const account = bootstrapAccount(doc);
  if (validHandle(link)) return { handle: link.toLowerCase(), name: account?.handle === link.toLowerCase() ? account.name : null };
  // Current mobile layouts can omit the bootstrap entirely. Only the
  // site's own profile or account controls identify the viewer.
  if (!account) {
    const handle = actionAccount(doc);
    return handle ? { handle, name: null } : null;
  }
  const mobile = doc.querySelector('[data-testid="DashButton_ProfileIcon_Link"]');
  if (mobile) return mobile.getAttribute("aria-label") === `Profile menu ${account.name}` ? account : null;
  return doc.querySelector('[data-testid="AppTabBar_Notifications_Link"]') ? account : null;
}

/**
 * The router's account evidence: the handle when X shows its signed-in controls, false when it
 * shows a way to sign in, or, while it shows neither, when X answered the session's requests with
 * 401 or 403 (`tappedOut`); else the session's `viewer` handle, from X's own `viewerQuery`, since
 * X's newer pages carry neither the test ids nor the bootstrap state read above; null otherwise.
 * X's own controls win over a status, so a refused request of a signed-in page never shows the
 * sign-in page.
 */
export function accountEvidence(doc: Document, tappedOut: boolean, viewer: string | null): string | false | null {
  if (doc.readyState === "loading") return tappedOut ? false : null;
  if (signedOut(doc)) return false;
  return currentAccount(doc)?.handle ?? (tappedOut ? false : viewer);
}

/** Display state can outlive an account change. Effects require a live
 * profile control identifying a single handle in this document. */
export function actionAccount(doc: Document): string | null {
  if (doc.readyState === "loading" || signedOut(doc)) return null;
  const handles = new Set<string>();
  for (const link of doc.querySelectorAll('[data-testid="AppTabBar_Profile_Link"], nav a[aria-label="Profile"]')) {
    const handle = link.getAttribute("href")?.match(/^\/([A-Za-z0-9_]{1,15})$/)?.[1];
    if (validHandle(handle)) handles.add(handle.toLowerCase());
  }
  for (const menu of doc.querySelectorAll('button[aria-label="Account menu"], [data-testid="SideNav_AccountSwitcher_Button"]')) {
    const matches = (menu.textContent ?? "").matchAll(/(?:^|\s)@([A-Za-z0-9_]{1,15})(?=\s|$)/g);
    for (const match of matches) handles.add(match[1].toLowerCase());
  }
  return handles.size === 1 ? [...handles][0] : null;
}
