import { useEffect, useSyncExternalStore } from "react";
import { ENDED, type CheckPost, type LensCall, type LensCheck, type LensSettings, type VerdictInfo } from "./lens";

/**
 * Lens state that many screens share: the reader's settings, and the newest verdict of each post
 * a list shows, for its chip. Rows ask for their post's verdict; the store looks them up in one
 * request a moment later. When Lens can't be reached, chips stay hidden and nothing else changes.
 */
let call: LensCall | null = null;
let settings: LensSettings | null = null;
let available = false;
let version = 0;
const verdicts = new Map<string, VerdictInfo | null>();
const wanted = new Set<string>();
const listeners = new Set<() => void>();
/** Posts whose repost already paused once this session (P14 asks once per post). */
const paused = new Set<string>();
/** Posts the reader opened with auto-check on, so each starts one check per session. */
const autoChecked = new Set<string>();
let flushTimer = 0;
const LOOKUP_DELAY_MS = 150;
const LOOKUP_MAX = 100;

function changed() {
  version += 1;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const useVersion = () => useSyncExternalStore(subscribe, () => version);

/** Connects the store to the Lens service, and reads the settings. Called by the app shell. */
export function bindLens(next: LensCall) {
  call = next;
  void loadSettings();
}

export async function loadSettings() {
  if (!call) return;
  try {
    settings = await call<LensSettings>("/v1/settings");
    available = true;
  } catch {
    available = false;
  }
  changed();
}

/** Forgets the verdicts, so chips read again: on resume, and after history is cleared. */
export function refreshVerdicts() {
  for (const id of verdicts.keys()) wanted.add(id);
  verdicts.clear();
  schedule();
  changed();
}

function schedule() {
  if (flushTimer || !call) return;
  flushTimer = window.setTimeout(() => void flush(), LOOKUP_DELAY_MS);
}

async function flush() {
  flushTimer = 0;
  if (!call || !available || wanted.size === 0) return;
  const ids = [...wanted].slice(0, LOOKUP_MAX);
  for (const id of ids) wanted.delete(id);
  try {
    const answer = await call<{ verdicts: Record<string, VerdictInfo> }>("/v1/verdicts", { method: "POST", body: { postIds: ids } });
    for (const id of ids) verdicts.set(id, answer.verdicts[id] ?? null);
    changed();
  } catch {
    // The next row that asks tries again.
  }
  if (wanted.size > 0) schedule();
}

export function useLensSettings(): { settings: LensSettings | null; available: boolean } {
  useVersion();
  return { settings, available };
}

export function setLensSettings(next: LensSettings) {
  settings = next;
  available = true;
  changed();
}

/** The newest verdict of a post, looked up when first asked for; null while unknown or unchecked. */
export function useVerdict(postId: string | null): VerdictInfo | null {
  useVersion();
  useEffect(() => {
    if (!postId || verdicts.has(postId)) return;
    wanted.add(postId);
    schedule();
  }, [postId]);
  return postId ? verdicts.get(postId) ?? null : null;
}

export const verdictOf = (postId: string) => verdicts.get(postId) ?? null;

/** Records a verdict the reader just saw finish, so chips show it without another lookup. */
export function noteCheck(check: LensCheck) {
  if (check.kind !== "post" || check.status !== "done" || !check.verdict) return;
  const known = verdicts.get(check.postId);
  if (known && known.checkedAt > (check.update?.at ?? check.checkedAt ?? "")) return;
  verdicts.set(check.postId, {
    checkId: check.checkId, verdict: check.update?.to ?? check.verdict, chipText: check.update?.chipText ?? check.chipText,
    note: check.note, changed: Boolean(check.update), checkedAt: check.update?.at ?? check.checkedAt ?? "",
  });
  changed();
}

/** True the first time a repost of the post should pause this session; later reposts go straight on. */
export function shouldPause(postId: string): boolean {
  const verdict = verdicts.get(postId);
  if (!settings?.pause || !verdict || !["false", "context"].includes(verdict.verdict) || paused.has(postId)) return false;
  paused.add(postId);
  return true;
}

/**
 * Liking or reposting a checked post follows it, when correction alerts are on, so a later
 * correction reaches the reader. Silent: a failure changes nothing the reader sees.
 */
export function followIfChecked(postId: string, reason: "liked" | "reposted") {
  const verdict = verdicts.get(postId);
  if (!call || !settings?.corrections || !verdict) return;
  void call(`/v1/checks/${verdict.checkId}/follow`, { method: "POST", body: { follow: true, reason } }).catch(() => undefined);
}

/**
 * Auto-check (P28): opening a post that has no check starts a Quick one in the background, once
 * per post per session. Its chip shows when it finishes.
 */
export function autoCheck(post: CheckPost) {
  if (!call || !settings?.autoCheck || autoChecked.has(post.postId) || verdicts.get(post.postId)) return;
  autoChecked.add(post.postId);
  const lens = call;
  void (async () => {
    try {
      const known = await lens<{ verdicts: Record<string, VerdictInfo> }>("/v1/verdicts", { method: "POST", body: { postIds: [post.postId] } });
      if (known.verdicts[post.postId]) return;
      const { checkId } = await lens<{ checkId: string }>("/v1/checks", { method: "POST", body: { ...post, depth: "quick" } });
      for (let tries = 0; tries < 45; tries++) {
        await new Promise(resolve => window.setTimeout(resolve, 2000));
        const check = await lens<LensCheck>(`/v1/checks/${checkId}`);
        if (ENDED.has(check.status)) { noteCheck(check); return; }
      }
    } catch {
      // Auto-check is a convenience; Verify still works.
    }
  })();
}

/**
 * The composer and the draft check talk through this: the check sheet sends the reader's choice,
 * and the composer under it applies it.
 */
export type DraftChoice = { kind: "rewrite"; text: string } | { kind: "post" };
const draftListeners = new Set<(choice: DraftChoice) => void>();
export function onDraftChoice(listener: (choice: DraftChoice) => void) {
  draftListeners.add(listener);
  return () => { draftListeners.delete(listener); };
}
export function chooseDraft(choice: DraftChoice) {
  for (const listener of draftListeners) listener(choice);
}

/** Text the next composer starts with: the Lens note of "Repost with the note". */
let composeText = "";
export function setComposeText(text: string) { composeText = text; }
export function takeComposeText(): string { const text = composeText; composeText = ""; return text; }
