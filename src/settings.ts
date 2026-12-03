/** The applet's settings, one document `app` in the `settings` collection of applet storage. */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { useRecords } from "@nirvanacp/sdk/react";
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
  mirrorToX: true,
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

/** `[settings, update]`: `update` merges a change into the stored document. */
export function useSettings(): [Settings, (change: Partial<Settings>) => Promise<void>] {
  const records = useRecords<Settings>("settings");
  const stored = records.records.find(record => record.key === "app")?.value;
  const settings = useMemo(() => merge(stored), [stored]);
  if (!records.loading) latestSettings = settings;
  // Told after the render, so the rows that read one setting redraw outside it.
  useEffect(() => { if (!records.loading) notify(); }, [settings, records.loading]);
  const { put } = records;
  const update = useCallback(async (change: Partial<Settings>) => {
    // Over the shell's copy, which is loaded, so a hook still loading never writes the defaults back.
    const next = { ...latestSettings, ...change };
    latestSettings = next;
    notify();
    await put("app", next);
  }, [put]);
  return [settings, update];
}

/** Puts a folder first among the recent ones. */
export const recentWith = (recent: string[], folderId: string) => [folderId, ...recent.filter(id => id !== folderId)].slice(0, 5);
