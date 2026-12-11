/** The applet's settings, one document `app` in the `settings` collection of applet storage. */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { useHacklet, useRecords } from "@nirvanacp/sdk/react";
import { isObject } from "./model";
import { applyTheme, DEFAULT_LIGHT_THEME, DEFAULT_THEME, storedThemeChoice, watchSystemScheme, type ThemeId } from "./ui/themes";

export interface Settings {
  /** Saving a post also bookmarks it on X. */
  mirrorToX: boolean;
  autoplayGifs: boolean;
  hideVideoOnly: boolean;
  defaultProviderId: string;
  /** Folders last filed into, newest first, at most five. */
  recentFolderIds: string[];
  privateRowHintLeft: number;
  askStay: boolean;
  /** The theme, when it does not follow the system. */
  theme: ThemeId;
  /** Switch between `lightTheme` and `darkTheme` with the system's light and dark mode. */
  followSystem: boolean;
  lightTheme: ThemeId;
  darkTheme: ThemeId;
  /** The first run was finished or skipped, so it does not show again. */
  introDone: boolean;
  /** The theme was set on the Theme page; until then the applet follows the system. */
  themeChosen: boolean;
  /** Notifications are on: turned on from Settings, where Hacklet said they are allowed (decision-0097). */
  notify: boolean;
  /** The kinds that notify: mentions and replies, likes and reposts, new followers, direct messages. */
  notifyMentions: boolean;
  notifyActivity: boolean;
  notifyFollows: boolean;
  notifyMessages: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  mirrorToX: false,
  autoplayGifs: true,
  hideVideoOnly: false,
  defaultProviderId: "",
  recentFolderIds: [],
  privateRowHintLeft: 3,
  askStay: false,
  theme: DEFAULT_THEME,
  followSystem: true,
  lightTheme: DEFAULT_LIGHT_THEME,
  darkTheme: DEFAULT_THEME,
  introDone: false,
  themeChosen: false,
  notify: false,
  notifyMentions: true,
  notifyActivity: true,
  notifyFollows: true,
  notifyMessages: true,
};

/** The stored values over the defaults, field by field, so an older or damaged document never breaks a screen. */
function merge(stored: unknown): Settings {
  const value = isObject(stored) ? stored : {};
  const pick = <K extends keyof Settings>(key: K, check: (field: unknown) => boolean): Settings[K] =>
    check(value[key]) ? value[key] as Settings[K] : DEFAULT_SETTINGS[key];
  const bool = (field: unknown) => typeof field === "boolean";
  // Every write stores the whole document, so an untouched one carries the old default (Dusk, or Mist
  // and Dusk following the system): only a theme set on the Theme page, or a theme other than the old
  // or new default, counts as a choice. Without one the applet is Solarized Auto (decision-0096).
  const theme = storedThemeChoice(value);
  return {
    mirrorToX: pick("mirrorToX", bool),
    autoplayGifs: pick("autoplayGifs", bool),
    hideVideoOnly: pick("hideVideoOnly", bool),
    defaultProviderId: pick("defaultProviderId", field => typeof field === "string"),
    recentFolderIds: pick("recentFolderIds", field => Array.isArray(field) && field.every(id => typeof id === "string")).slice(0, 5),
    privateRowHintLeft: pick("privateRowHintLeft", field => Number.isSafeInteger(field) && (field as number) >= 0),
    askStay: pick("askStay", bool),
    theme: theme.theme,
    followSystem: theme.followSystem,
    lightTheme: theme.lightTheme,
    darkTheme: theme.darkTheme,
    introDone: pick("introDone", bool),
    themeChosen: theme.themeChosen,
    notify: pick("notify", bool),
    notifyMentions: pick("notifyMentions", bool),
    notifyActivity: pick("notifyActivity", bool),
    notifyFollows: pick("notifyFollows", bool),
    notifyMessages: pick("notifyMessages", bool),
  };
}

/** The settings the last mounted `useSettings` read, for a tap handler on a row that holds no copy. */
let latestSettings: Settings = DEFAULT_SETTINGS;
export const currentSettings = () => latestSettings;
/** True once the stored settings have been read, so a theme is applied from them and not from the defaults. */
let loaded = false;

const listeners = new Set<() => void>();
const notify = () => { for (const listener of [...listeners]) listener(); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/**
 * One setting, for a row or list that redraws only when that setting changes. It reads what the
 * shell's `useSettings` holds, so it opens no storage read of its own.
 */
export function useSetting<K extends keyof Settings>(key: K): Settings[K] {
  return useSyncExternalStore(subscribe, () => latestSettings[key]);
}

/** True once the shell has read the stored settings. */
export const useSettingsLoaded = () => useSyncExternalStore(subscribe, () => loaded);

/** Applies the stored theme to the document, and again when the system switches light and dark. */
export function useAppliedTheme() {
  const ready = useSyncExternalStore(subscribe, () => loaded);
  const theme = useSetting("theme");
  const followSystem = useSetting("followSystem");
  const lightTheme = useSetting("lightTheme");
  const darkTheme = useSetting("darkTheme");
  const themeChosen = useSetting("themeChosen");
  useEffect(() => {
    if (!ready) return;
    const choice = { theme, followSystem, lightTheme, darkTheme, themeChosen };
    applyTheme(choice);
    return followSystem ? watchSystemScheme(() => applyTheme(choice)) : undefined;
  }, [ready, theme, followSystem, lightTheme, darkTheme, themeChosen]);
}

/**
 * Changes made here that the stored document does not carry yet. They lie over the stored values
 * in every render, so a settings host that renders between a change and its write never puts the
 * old value back (X-3), and each write sends them over the document it reads just before.
 */
let pending: Partial<Settings> = {};
/** Rises when a change is made or taken back, so every settings host draws it. */
let changes = 0;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Drops the pending changes the stored document now carries. */
function settle(stored: Settings) {
  let changed = false;
  const next: Partial<Settings> = {};
  for (const key of Object.keys(pending) as (keyof Settings)[]) {
    if (same(stored[key], pending[key])) changed = true;
    else (next as Record<string, unknown>)[key] = pending[key];
  }
  if (changed) pending = next;
}

/** `[settings, update]`: `update` merges a change into the stored document. */
export function useSettings(): [Settings, (change: Partial<Settings>) => Promise<void>] {
  const records = useRecords<Settings>("settings");
  const stored = records.records.find(record => record.key === "app")?.value;
  const base = useMemo(() => merge(stored), [stored]);
  useSyncExternalStore(subscribe, () => changes);
  if (!records.loading) settle(base);
  const overlay = pending;
  const settings = useMemo(() => ({ ...base, ...overlay }), [base, overlay]);
  if (!records.loading) { latestSettings = settings; loaded = true; }
  // Told after the render, so the rows that read one setting redraw outside it.
  useEffect(() => { if (!records.loading) notify(); }, [settings, records.loading]);
  const { storage } = useHacklet();
  const update = useCallback((change: Partial<Settings>) => {
    // Over the shell's copy, which is loaded, so a hook still loading never writes the defaults back.
    pending = { ...pending, ...change };
    changes++;
    latestSettings = { ...latestSettings, ...change };
    notify();
    return write(storage, change);
  }, [storage]);
  return [settings, update];
}

/** The settings writes in flight, one after another. */
let writing: Promise<void> = Promise.resolve();

/**
 * Writes the pending changes over the stored document, after any write before it. Each write
 * checks the revision it reads just before, not the one the calling hook loaded: a hook that has
 * just mounted holds none yet, and its write would fail with `CONFLICT` against the stored
 * document. A failed write takes its change back, so the screen shows what is stored.
 */
function write(storage: ReturnType<typeof useHacklet>["storage"], change: Partial<Settings>): Promise<void> {
  let stored: Settings | null = null;
  const run = writing.then(async () => {
    const { document } = await storage.get<Settings>("settings", "app");
    stored = merge(document?.value);
    await storage.commit({
      checks: [{ collection: "settings", key: "app", expectedRevision: document?.revision ?? null }],
      puts: [{ collection: "settings", key: "app", value: { ...stored, ...pending } }],
    });
  }).catch(error => {
    const next: Partial<Settings> = { ...pending };
    const restored: Partial<Settings> = {};
    for (const key of Object.keys(change) as (keyof Settings)[]) {
      if (!same(pending[key], change[key])) continue;
      delete next[key];
      (restored as Record<string, unknown>)[key] = (stored ?? latestSettings)[key];
    }
    pending = next;
    changes++;
    latestSettings = { ...latestSettings, ...restored };
    notify();
    throw error;
  });
  writing = run.catch(() => undefined);
  return run;
}

/** Puts a folder first among the recent ones. */
export const recentWith = (recent: string[], folderId: string) => [folderId, ...recent.filter(id => id !== folderId)].slice(0, 5);
