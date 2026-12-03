/** The applet's settings, one document `app` in the `settings` collection of applet storage. */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { useGenesis, useRecords } from "@nirvanacp/sdk/react";
import { isObject } from "./model";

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
}

export const DEFAULT_SETTINGS: Settings = {
  mirrorToX: false,
  autoplayGifs: true,
  hideVideoOnly: false,
  defaultProviderId: "",
  recentFolderIds: [],
  privateRowHintLeft: 3,
  askStay: false,
};

/** The stored values over the defaults, field by field, so an older or damaged document never breaks a screen. */
function merge(stored: unknown): Settings {
  const value = isObject(stored) ? stored : {};
  const pick = <K extends keyof Settings>(key: K, check: (field: unknown) => boolean): Settings[K] =>
    check(value[key]) ? value[key] as Settings[K] : DEFAULT_SETTINGS[key];
  const bool = (field: unknown) => typeof field === "boolean";
  return {
    mirrorToX: pick("mirrorToX", bool),
    autoplayGifs: pick("autoplayGifs", bool),
    hideVideoOnly: pick("hideVideoOnly", bool),
    defaultProviderId: pick("defaultProviderId", field => typeof field === "string"),
    recentFolderIds: pick("recentFolderIds", field => Array.isArray(field) && field.every(id => typeof id === "string")).slice(0, 5),
    privateRowHintLeft: pick("privateRowHintLeft", field => Number.isSafeInteger(field) && (field as number) >= 0),
    askStay: pick("askStay", bool),
  };
}

/** The settings the last mounted `useSettings` read, for a tap handler on a row that holds no copy. */
let latestSettings: Settings = DEFAULT_SETTINGS;
export const currentSettings = () => latestSettings;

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
  if (!records.loading) latestSettings = settings;
  // Told after the render, so the rows that read one setting redraw outside it.
  useEffect(() => { if (!records.loading) notify(); }, [settings, records.loading]);
  const { storage } = useGenesis();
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
function write(storage: ReturnType<typeof useGenesis>["storage"], change: Partial<Settings>): Promise<void> {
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
