export const menu = 'button[aria-label="Account menu"]';
export const closeMenu = '[role="dialog"] button[aria-label="Close"]';
const profile = '[data-testid="AppTabBar_Profile_Link"],nav a[aria-label="Profile"]';
const login = '[data-testid="loginButton"],a[href^="/i/jf/onboarding/web?mode=login"],a[href="/login"],a[href^="/i/flow/login"]';

export function numeric(value:unknown) {
  return typeof value === "string" && /^[1-9][0-9]{0,19}$/.test(value) ? value : undefined;
}
function handle(value:unknown) {
  return typeof value === "string" && /^[a-z0-9_]{1,15}$/i.test(value) ? value.toLowerCase() : undefined;
}
function profilePath(link:Element) {
  return handle(link.getAttribute("href")?.match(/^\/([a-z0-9_]+)$/i)?.[1]);
}

export function bootstrap(doc:Document) {
  const prefix = "window.__INITIAL_STATE__=";
  for (const script of Array.from(doc.scripts)) {
    const text = script.textContent?.trim();
    if (!text?.startsWith(prefix)) continue;
    try {
      const initial = JSON.parse(text.slice(prefix.length).split(";window.",1)[0].replace(/;$/, ""));
      const id = numeric(initial.session?.user_id);
      const user = id && initial.entities?.users?.entities?.[id];
      const name = handle(user?.screen_name);
      if (id && name && (user.id_str === undefined || user.id_str === id)) return {id,name};
    } catch { /* Ignore incomplete and non-JSON scripts. */ }
  }
}

export function signedOut(doc:Document) {
  return !!doc.querySelector(login) && !doc.querySelector(menu + "," + profile);
}

export function controls(doc:Document) {
  const handles = new Set<string>();
  for (const link of doc.querySelectorAll(profile)) {
    const name = profilePath(link);
    if (name) handles.add(name);
  }
  for (const button of doc.querySelectorAll(menu + ',[data-testid="SideNav_AccountSwitcher_Button"]')) {
    for (const match of (button.textContent ?? "").matchAll(/(?:^|\s)@(\w{1,15})(?=\s|$)/g))
      handles.add(match[1].toLowerCase());
  }
  return handles;
}

// Only examine a dialog opened by our Account menu command. Duplicate labels
// for the same account are common. A profile path alone in a dialog is insufficient.
export function accountDialog(doc:Document) {
  const dialogs = doc.querySelectorAll('[role="dialog"]');
  if (dialogs.length !== 1 || dialogs[0].closest("article")) return;
  const links = Array.from(dialogs[0].querySelectorAll("a[href]")).filter(a => a.textContent?.trim() === "Profile");
  if (links.length !== 1) return;
  const name = profilePath(links[0]);
  const handles = new Set<string>();
  for (const span of dialogs[0].querySelectorAll("span")) {
    const match = span.textContent?.trim().match(/^@(\w{1,15})$/);
    if (match) handles.add(match[1].toLowerCase());
  }
  return {name:name && handles.size === 1 && handles.has(name) ? name : undefined};
}
