/**
 * The eight themes of the redesign. Their colours are token blocks in `theme.css`
 * (`[data-theme="<id>"]`); this list names them for the Theme screen and settings, and
 * `applyTheme` puts the chosen one on `<html>`.
 */
export const THEMES = [
  { id: "dusk", name: "Dusk", mode: "dark", note: "Night navy into violet, rose and peach. The default." },
  { id: "harbor", name: "Harbor", mode: "dark", note: "Deep sea blue with a hot signal orange." },
  { id: "moss", name: "Moss", mode: "dark", note: "Forest black and sage. Quiet, low contrast glow." },
  { id: "lagoon", name: "Lagoon", mode: "dark", note: "Ink teal rising into mint. Cool and clear." },
  { id: "ember", name: "Ember", mode: "dark", note: "Coal brown, copper and apricot. Warm late-night reading." },
  { id: "cherry", name: "Cherry", mode: "dark", note: "True black, lacquer red and blush. The loudest one." },
  { id: "porcelain", name: "Porcelain", mode: "light", note: "Warm paper, clay blush and slate blue ink." },
  { id: "mist", name: "Mist", mode: "light", note: "Cool greys and graphite. Closest to the system look." },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export const DEFAULT_THEME: ThemeId = "dusk";
export const DEFAULT_LIGHT_THEME: ThemeId = "mist";

export const isThemeId = (value: unknown): value is ThemeId => THEMES.some(theme => theme.id === value);
export const themeOf = (id: ThemeId) => THEMES.find(theme => theme.id === id) ?? THEMES[0];

/** The theme part of the settings: one theme, or a light and a dark one that follow the system. */
export interface ThemeChoice { theme: ThemeId; followSystem: boolean; lightTheme: ThemeId; darkTheme: ThemeId }

const systemDark = () => { try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch { return true; } };

export const resolveTheme = (choice: ThemeChoice): ThemeId =>
  choice.followSystem ? (systemDark() ? choice.darkTheme : choice.lightTheme) : choice.theme;

/** A copy of the choice in browser storage, read before the first paint; applet storage stays the record. */
const KEY = "x.theme.2";

/** Sets the theme's tokens and `color-scheme` on the document. */
export function applyTheme(choice: ThemeChoice) {
  const id = resolveTheme(choice);
  const root = document.documentElement;
  root.dataset.theme = id;
  root.style.colorScheme = themeOf(id).mode;
  try { localStorage.setItem(KEY, JSON.stringify(choice)); } catch { /* storage unavailable: the stored settings apply after loading */ }
}

/** Applies the last applied choice before React mounts, so the first frame is already in the person's theme. */
export function applyStoredTheme() {
  let stored: Partial<ThemeChoice> | null = null;
  try { stored = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<ThemeChoice> | null; } catch { /* unreadable: follow the system */ }
  const choice = stored ?? {};
  applyTheme({
    theme: isThemeId(choice.theme) ? choice.theme : DEFAULT_THEME,
    // Nothing stored yet: follow the system, as the settings do by default.
    followSystem: stored ? stored.followSystem !== false : true,
    lightTheme: isThemeId(choice.lightTheme) ? choice.lightTheme : DEFAULT_LIGHT_THEME,
    darkTheme: isThemeId(choice.darkTheme) ? choice.darkTheme : DEFAULT_THEME,
  });
}

/** Calls `change` when the system switches between light and dark. */
export function watchSystemScheme(change: () => void): () => void {
  try {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  } catch { return () => undefined; }
}
