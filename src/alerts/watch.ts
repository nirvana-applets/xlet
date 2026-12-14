/**
 * The applet's notifications while it runs, in front or kept in the background (decision-0097).
 * While they are on, this reads what X's page already loaded (the `activity` value and the
 * `notifications` list), lets `detect.ts` decide, posts through `hacklet.notifications` and keeps
 * the marks (ids and times only) in applet storage, collection `notify`, document `marks`.
 * Framework-free: the shell calls `configure` with the settings.
 *
 * X's page reads direct messages (sender and text) only while message notifications are on: this
 * asks it with the page command `activityMessages`, again whenever the value says a new document
 * forgot it, and tells it to stop and forget them when they go off.
 *
 * Nothing here asks X for anything. There is no background check: without a servelet that holds
 * X's session, notifications come only while Hacklet runs the applet and X's page is not resting.
 */
import { feedStore, type FeedStore, type Store } from "hacklet/sdk/data";
import { FEEDS } from "../shared/feeds.ts";
import type { Activity, NotificationItem } from "../shared/types.ts";
import type { PresentationState } from "../data/presentation.ts";
import type { RouteState } from "../data/route.ts";
import type { Session } from "../data/session.ts";
import type { Deps } from "../data/types.ts";
import { createDetector, marksOf, type Detector, type Looking, type Prefs } from "./detect.ts";
import { putDocument } from "./put.ts";

const COLLECTION = "notify";
const KEY = "marks";
/** Marks are written at most this often. */
const SAVE_MS = 3000;
/** The page is asked again for messages at most this often while it does not say it reads them. */
const ASK_MS = 5000;
const ASK_DEADLINE_MS = 5000;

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

export function createAlerts(deps: Pick<Deps, "hacklet" | "context" | "scheduler" | "feed">, session: Session, route: Store<RouteState>, presentation: Store<PresentationState>) {
  const { hacklet, context, scheduler } = deps;
  let prefs: Prefs = PREFS_OFF;
  let run: { stop(): void; prefs(next: Prefs, before: Prefs): void } | null = null;
  const wantsMessages = (value: Prefs) => value.on && value.messages;
  /** Tells X's page to read direct messages or to stop and forget them. */
  const askMessages = (on: boolean) => context.invoke("activityMessages", { on }, { deadlineMs: ASK_DEADLINE_MS, onNavigate: "retry" });

  const looking = (): Looking => {
    const visible = typeof document === "undefined" || document.visibilityState === "visible";
    if (!visible) return { notifications: false, messages: false };
    const shown = presentation.getSnapshot().website;
    const url = shown ? hacklet.context(shown).state.url : null;
    return {
      notifications: route.getSnapshot().location?.kind === "notifications",
      messages: isMessagesUrl(url),
    };
  };

  function start(): { stop(): void; prefs(next: Prefs, before: Prefs): void } {
    let stopped = false;
    let detector: Detector | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let saveTimer: ReturnType<typeof setTimeout> | null = null;
    // Opened only while notifications are on: the activity value has no other reader.
    const activity: FeedStore<never, Activity> = feedStore<never, Activity>(context, FEEDS.activity, { scheduler });
    // The list Notifications draws, shared with it; it fills only while X's page shows `/notifications`.
    const notices = deps.feed<NotificationItem>(FEEDS.notifications, { persist: false });
    let seenActivity: Activity | null = null;
    let seenNotices: readonly NotificationItem[] | null = null;
    let askedAt = -Infinity;
    let askTimer: ReturnType<typeof setTimeout> | null = null;

    /** Brings the page's message reading in line with the settings; at most once per `ASK_MS`. */
    const syncMessages = () => {
      if (stopped || askTimer) return;
      const want = wantsMessages(prefs);
      const a = activity.getSnapshot();
      const reading = a.status === "ready" && a.value ? a.value.listening : null;
      if (reading === want) return;
      // Unknown: a new document reads nothing, and is asked once; a published value tells later whether it took.
      if (reading === null && (!want || askedAt !== -Infinity)) return;
      const wait = askedAt + ASK_MS - Date.now();
      if (wait > 0) { askTimer = setTimeout(() => { askTimer = null; syncMessages(); }, wait); return; }
      askedAt = Date.now();
      askMessages(want).catch(() => undefined);
    };

    const save = () => {
      if (saveTimer || !detector) return;
      saveTimer = setTimeout(() => {
        saveTimer = null;
        if (!detector) return;
        const { marks, changed } = detector.marks();
        if (!changed) return;
        putDocument(hacklet.storage, COLLECTION, KEY, marks)
          .catch(() => hacklet.debug("notify.save", { ok: false }));
      }, SAVE_MS);
    };

    const flush = () => {
      if (!detector || stopped) return;
      for (const alert of detector.take(Date.now())) {
        hacklet.notifications.post(alert).catch(error => hacklet.debug("notify.post", { ok: false, code: (error as { code?: string })?.code ?? null }));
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
      detector.account(viewer.handle, viewer.id);
      const look = looking();
      detector.look(look);
      const a = activity.getSnapshot();
      if (a.status === "ready" && a.value && a.value !== seenActivity) {
        seenActivity = a.value;
        detector.counts({ ntab: a.value.ntab, dm: a.value.dm }, look);
        // Only once an inbox answer was read: a badge answer's empty list is no baseline.
        if (a.value.listening && a.value.inbox) detector.messages(a.value.messages, look);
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
      context.hold("running"),
      activity.subscribe(syncMessages),
      activity.subscribe(observe),
      notices.subscribe(observe),
      session.state.subscribe(observe),
      route.subscribe(observe),
      presentation.subscribe(observe),
    ];
    const onVisibility = () => observe();
    document.addEventListener("visibilitychange", onVisibility);

    hacklet.storage.get(COLLECTION, KEY)
      .then(({ document: stored }) => stored?.value, () => undefined)
      .then(value => {
        if (stopped) return;
        detector = createDetector({ marks: marksOf(value), prefs, start: Date.now() });
        observe();
      });
    syncMessages();

    return {
      prefs(next, before) {
        detector?.prefs(next);
        if (wantsMessages(next) !== wantsMessages(before)) askedAt = -Infinity;
        observe();
        syncMessages();
      },
      stop() {
        stopped = true;
        if (askTimer) { clearTimeout(askTimer); askTimer = null; }
        for (const unsubscribe of off) unsubscribe();
        document.removeEventListener("visibilitychange", onVisibility);
        if (timer) clearTimeout(timer);
        if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
        // Unsaved marks are written now, so a restart does not see them again.
        const left = detector?.marks();
        if (left?.changed) void putDocument(hacklet.storage, COLLECTION, KEY, left.marks).catch(() => undefined);
        activity.close();
        // X's page stops reading messages and forgets those it held.
        askMessages(false).catch(() => undefined);
      },
    };
  }

  return {
    /** Starts, changes or stops the notifications with the person's settings. */
    configure(next: Prefs) {
      const same = next.on === prefs.on && next.mentions === prefs.mentions && next.activity === prefs.activity
        && next.follows === prefs.follows && next.messages === prefs.messages;
      if (same) return;
      const before = prefs;
      prefs = next;
      if (!next.on) { run?.stop(); run = null; return; }
      if (run) run.prefs(next, before);
      else run = start();
    },
  };
}

export type Alerts = ReturnType<typeof createAlerts>;
