/**
 * The applet's notifications while it runs, in front or kept in the background (decision-0097).
 * While they are on, this reads what X's page already loaded (the `activity` value and the
 * `notifications` list), lets `detect.ts` decide, posts through `genesis.notifications` and keeps
 * the marks (ids and times only) in applet storage, collection `notify`, document `marks`.
 * Framework-free: the shell calls `configure` with the settings.
 *
 * Nothing here asks X for anything. There is no background check: without a servelet that holds
 * X's session, notifications come only while Genesis runs the applet and X's page is not resting.
 */
import { feedStore, type FeedStore, type Store } from "@nirvanacp/sdk/data";
import { FEEDS } from "../shared/feeds.ts";
import type { Activity, NotificationItem } from "../shared/types.ts";
import type { PresentationState } from "../data/presentation.ts";
import type { RouteState } from "../data/route.ts";
import type { Session } from "../data/session.ts";
import type { Deps } from "../data/types.ts";
import { createDetector, marksOf, type Detector, type Looking, type Prefs } from "./detect.ts";

const COLLECTION = "notify";
const KEY = "marks";
/** Marks are written at most this often. */
const SAVE_MS = 3000;

export const PREFS_OFF: Prefs = { on: false, mentions: true, activity: true, follows: true, messages: true };

const isMessagesUrl = (url: string | null | undefined) => {
  if (!url) return false;
  try {
    const path = new URL(url).pathname;
    return path === "/messages" || path.startsWith("/messages/") || path === "/i/chat" || path.startsWith("/i/chat/");
  } catch {
    return false;
  }
};

export function createAlerts(deps: Pick<Deps, "genesis" | "context" | "scheduler" | "feed">, session: Session, route: Store<RouteState>, presentation: Store<PresentationState>) {
  const { genesis, context, scheduler } = deps;
  let prefs: Prefs = PREFS_OFF;
  let run: { stop(): void; prefs(next: Prefs): void } | null = null;

  const looking = (): Looking => {
    const visible = typeof document === "undefined" || document.visibilityState === "visible";
    if (!visible) return { notifications: false, messages: false };
    const shown = presentation.getSnapshot().website;
    const url = shown ? genesis.context(shown).state.url : null;
    return {
      notifications: route.getSnapshot().location?.kind === "notifications",
      messages: isMessagesUrl(url),
    };
  };

  function start(): { stop(): void; prefs(next: Prefs): void } {
    let stopped = false;
    let detector: Detector | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let saveTimer: ReturnType<typeof setTimeout> | null = null;
    // Opened only while notifications are on: the activity value has no other reader.
    const activity: FeedStore<never, Activity> = feedStore<never, Activity>(context, FEEDS.activity, { scheduler });
    // The list Notifications draws, shared with it; it fills only while X's page shows `/notifications`.
    const notices = deps.feed<NotificationItem>(FEEDS.notifications, { persist: true });
    let seenActivity: Activity | null = null;
    let seenNotices: readonly NotificationItem[] | null = null;

    const save = () => {
      if (saveTimer || !detector) return;
      saveTimer = setTimeout(() => {
        saveTimer = null;
        if (!detector) return;
        const { marks, changed } = detector.marks();
        if (!changed) return;
        genesis.storage.commit({ puts: [{ collection: COLLECTION, key: KEY, value: marks }] })
          .catch(() => genesis.debug("notify.save", { ok: false }));
      }, SAVE_MS);
    };

    const flush = () => {
      if (!detector || stopped) return;
      for (const alert of detector.take(Date.now())) {
        genesis.notifications.post(alert).catch(error => genesis.debug("notify.post", { ok: false, code: (error as { code?: string })?.code ?? null }));
      }
      if (timer) { clearTimeout(timer); timer = null; }
      const next = detector.nextAt();
      if (next !== null) timer = setTimeout(flush, Math.max(0, next - Date.now()));
      save();
    };

    const observe = () => {
      if (!detector || stopped) return;
      const { signedIn, viewer } = session.state.getSnapshot();
      if (signedIn === false || !viewer) return;
      detector.account(viewer.handle);
      const look = looking();
      detector.look(look);
      const a = activity.getSnapshot();
      if (a.status === "ready" && a.value && a.value !== seenActivity) {
        seenActivity = a.value;
        detector.counts({ ntab: a.value.ntab, dm: a.value.dm }, look);
        detector.messages(a.value.messages, look);
      }
      // Only X's own fresh copy: the kept copy at a start is backlog, never news.
      const n = notices.getSnapshot();
      if (n.status === "ready" && n.items !== seenNotices) {
        seenNotices = n.items;
        detector.notices(n.items, look);
      }
      flush();
    };

    const off = [
      activity.subscribe(observe),
      notices.subscribe(observe),
      session.state.subscribe(observe),
      route.subscribe(observe),
      presentation.subscribe(observe),
    ];
    const onVisibility = () => observe();
    document.addEventListener("visibilitychange", onVisibility);

    genesis.storage.get(COLLECTION, KEY)
      .then(({ document: stored }) => stored?.value, () => undefined)
      .then(value => {
        if (stopped) return;
        detector = createDetector({ marks: marksOf(value), prefs });
        observe();
      });

    return {
      prefs(next) { detector?.prefs(next); observe(); },
      stop() {
        stopped = true;
        for (const unsubscribe of off) unsubscribe();
        document.removeEventListener("visibilitychange", onVisibility);
        if (timer) clearTimeout(timer);
        if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
        // Unsaved marks are written now, so a restart does not see them again.
        const left = detector?.marks();
        if (left?.changed) void genesis.storage.commit({ puts: [{ collection: COLLECTION, key: KEY, value: left.marks }] }).catch(() => undefined);
        activity.close();
      },
    };
  }

  return {
    /** Starts, changes or stops the notifications with the person's settings. */
    configure(next: Prefs) {
      const same = next.on === prefs.on && next.mentions === prefs.mentions && next.activity === prefs.activity
        && next.follows === prefs.follows && next.messages === prefs.messages;
      if (same) return;
      prefs = next;
      if (!next.on) { run?.stop(); run = null; return; }
      if (run) run.prefs(next);
      else run = start();
    },
  };
}

export type Alerts = ReturnType<typeof createAlerts>;
