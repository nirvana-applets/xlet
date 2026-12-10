/**
 * The applet's themes. Their colours are token blocks in `theme.css` (`[data-theme="<id>"]`);
 * this list names them for the Theme screen and settings, and `applyTheme` puts the chosen one on
 * `<html>`. The main three are Solarized (a light and a dark variant that follow the system by
 * default), White and Black; the eight of the redesign follow under "More themes" (decision-0096).
 */
const SOLARIZED_NOTE = "Precision colours, easy on the eyes. Follows light and dark.";

export const THEMES = [
  { id: "solarized-light", name: "Solarized Light", mode: "light", group: "main", note: SOLARIZED_NOTE },
  { id: "solarized-dark", name: "Solarized Dark", mode: "dark", group: "main", note: SOLARIZED_NOTE },
  { id: "white", name: "White", mode: "light", group: "main", note: "Pure white, sharp ink, cobalt accents." },
  { id: "black", name: "Black", mode: "dark", group: "main", note: "True black for OLED, with sky blue." },
  { id: "dusk", name: "Dusk", mode: "dark", group: "more", note: "Night navy into violet, rose and peach." },
  { id: "harbor", name: "Harbor", mode: "dark", group: "more", note: "Deep sea blue with a hot signal orange." },
  { id: "moss", name: "Moss", mode: "dark", group: "more", note: "Forest black and sage. Quiet, low contrast glow." },
  { id: "lagoon", name: "Lagoon", mode: "dark", group: "more", note: "Ink teal rising into mint. Cool and clear." },
  { id: "ember", name: "Ember", mode: "dark", group: "more", note: "Coal brown, copper and apricot. Warm late-night reading." },
  { id: "cherry", name: "Cherry", mode: "dark", group: "more", note: "True black, lacquer red and blush. The loudest one." },
  { id: "porcelain", name: "Porcelain", mode: "light", group: "more", note: "Warm paper, clay blush and slate blue ink." },
  { id: "mist", name: "Mist", mode: "light", group: "more", note: "Cool greys and graphite. Closest to the system look." },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export const DEFAULT_THEME: ThemeId = "solarized-dark";
export const DEFAULT_LIGHT_THEME: ThemeId = "solarized-light";
/** The default before Solarized: a stored `dusk` that nobody chose is the old default, not a choice. */
export const LEGACY_DEFAULT_THEME: ThemeId = "dusk";

export const isThemeId = (value: unknown): value is ThemeId => THEMES.some(theme => theme.id === value);
export const themeOf = (id: ThemeId) => THEMES.find(theme => theme.id === id) ?? THEMES[0];

/** The theme part of the settings: one theme, or a light and a dark one that follow the system. */
export interface ThemeChoice { theme: ThemeId; followSystem: boolean; lightTheme: ThemeId; darkTheme: ThemeId; themeChosen?: boolean }

/** Solarized Auto, the default: the Solarized pair following the system. */
export const SOLARIZED_AUTO = { followSystem: true, lightTheme: DEFAULT_LIGHT_THEME, darkTheme: DEFAULT_THEME } as const;

const solarizedPair = (choice: ThemeChoice) => choice.lightTheme === DEFAULT_LIGHT_THEME && choice.darkTheme === DEFAULT_THEME;

/** True when the choice is Solarized: following the system with the Solarized pair, or pinned to either variant. */
export const isSolarized = (choice: ThemeChoice) =>
  choice.followSystem ? solarizedPair(choice) : choice.theme === DEFAULT_LIGHT_THEME || choice.theme === DEFAULT_THEME;

/** Which Solarized variant shows: Auto follows the system, Light and Dark pin one. */
export const solarizedMode = (choice: ThemeChoice): "auto" | "light" | "dark" =>
  choice.followSystem ? "auto" : choice.theme === DEFAULT_LIGHT_THEME ? "light" : "dark";

/** True when the person keeps their own light and dark pair, not the Solarized one. */
export const ownPair = (choice: ThemeChoice) => choice.followSystem && !solarizedPair(choice);

/**
 * The theme fields of a stored settings document. It counts as a choice only when the Theme page
 * set it (`themeChosen`) or its theme is neither the old default (Dusk) nor the new one: every
 * write stores the whole document, so an untouched one carries `theme: "dusk"` and the old pair.
 * Not a choice: Solarized Auto. A choice: all four fields as stored.
 */
export function storedThemeChoice(value: Record<string, unknown>): Required<ThemeChoice> {
  const chosen = value.themeChosen === true
    || (isThemeId(value.theme) && value.theme !== LEGACY_DEFAULT_THEME && value.theme !== DEFAULT_THEME);
  if (!chosen) return { theme: DEFAULT_THEME, ...SOLARIZED_AUTO, themeChosen: false };
  return {
    theme: isThemeId(value.theme) ? value.theme : DEFAULT_THEME,
    followSystem: typeof value.followSystem === "boolean" ? value.followSystem : true,
    lightTheme: isThemeId(value.lightTheme) ? value.lightTheme : DEFAULT_LIGHT_THEME,
    darkTheme: isThemeId(value.darkTheme) ? value.darkTheme : DEFAULT_THEME,
    themeChosen: true,
  };
}

const systemDark = () => { try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch { return true; } };

export const resolveTheme = (choice: ThemeChoice): ThemeId =>
  choice.followSystem ? (systemDark() ? choice.darkTheme : choice.lightTheme) : choice.theme;

/** A copy of the choice in browser storage, read before the first paint; applet storage stays the record. */
const KEY = "x.theme.3";
/** The copy before Solarized; it counts only when it pins a theme. */
const OLD_KEY = "x.theme.2";

/** Sets the theme's tokens and `color-scheme` on the document. */
export function applyTheme(choice: ThemeChoice) {
  const id = resolveTheme(choice);
  const root = document.documentElement;
  root.dataset.theme = id;
  root.style.colorScheme = themeOf(id).mode;
  try { localStorage.setItem(KEY, JSON.stringify(choice)); } catch { /* storage unavailable: the stored settings apply after loading */ }
}

const readCopy = (key: string): Record<string, unknown> | null => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    return value && typeof value === "object" ? value as Record<string, unknown> : null;
  } catch { return null; }
};

/**
 * Applies the last applied choice before React mounts, so the first frame is already in the
 * person's theme. Without a copy it is Solarized Auto; the older copy counts only when it pins a
 * theme other than Dusk, so nobody who never chose sees a frame of Dusk.
 */
export function applyStoredTheme() {
  const stored = readCopy(KEY);
  if (stored) return applyTheme(storedThemeChoice(stored));
  const old = readCopy(OLD_KEY);
  const pinned = old !== null && old.followSystem === false && isThemeId(old.theme) && old.theme !== LEGACY_DEFAULT_THEME;
  applyTheme(pinned ? { ...storedThemeChoice(old), themeChosen: true } : { theme: DEFAULT_THEME, ...SOLARIZED_AUTO, themeChosen: false });
}

/** Calls `change` when the system switches between light and dark. */
export function watchSystemScheme(change: () => void): () => void {
  try {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  } catch { return () => undefined; }
}
