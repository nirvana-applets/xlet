/**
 * Which notifications to post, decided from what X's page already loaded (decision-0097): X's
 * unread counts, the notifications timeline when X's page shows it, and the direct messages its
 * inbox updates carry. Pure: no SDK, no timers, no storage; the clock is passed in, and
 * `watch.ts` feeds it, posts what it returns and stores its marks.
 *
 * Rules:
 * - The first copy of each source in a run only sets the baseline: nothing already there when the
 *   applet started, or when notifications were turned on, is notified (no cold-start backlog).
 *   For direct messages the first copy is the first one read from an inbox answer, and a message
 *   sent more than `START_SLACK_MS` before the detector started is never news.
 * - An item is new only past the high-water mark (a notification's time, a message's id) and when
 *   its id is not among the ids already seen. The marks hold ids and times only, never content.
 * - The signed-in account's own actions and messages never notify; a message whose sender cannot
 *   be told from the account is taken as its own.
 * - While the person looks at the screen a source belongs to, it notifies nothing and what was
 *   waiting for it is dropped.
 * - Per channel (activity, messages), one notification at most every `GAP_MS` and `HOUR_MAX` an
 *   hour; what arrives in between is collapsed into one summary that replaces the last.
 * - An account change starts again from empty marks and a new baseline.
 */
import { compareIds } from "../shared/links.ts";
import type { DirectMessage, NotificationItem, Post } from "../shared/types.ts";

export type Channel = "activity" | "dm";
/** The kinds the person can turn on and off in Settings. */
export type Kind = "mentions" | "activity" | "follows" | "messages";

export interface Prefs {
  on: boolean;
  mentions: boolean;
  activity: boolean;
  follows: boolean;
  messages: boolean;
}

/** What is stored between runs: ids and times only. */
export interface Marks {
  /** The account they belong to, lower case. */
  account: string | null;
  /** The newest notification time seen, epoch milliseconds. */
  notice: number;
  /** The newest direct message id seen, or "". */
  message: string;
  /** Ids already seen, newest last, at most `IDS_MAX`. */
  ids: string[];
}

export interface Counts { ntab: number | null; dm: number | null }

/** Whether the person is looking at the screen each channel belongs to. */
export interface Looking { notifications: boolean; messages: boolean }

/** A notification for `genesis.notifications.post`. */
export interface Alert { id: string; title: string; body?: string; url: string }

export const ORIGIN = "https://x.com";
export const GAP_MS = 60_000;
export const HOUR_MS = 3_600_000;
export const HOUR_MAX = 12;
export const IDS_MAX = 200;
export const TITLE_MAX = 120;
export const BODY_MAX = 500;
export const SNIPPET_MAX = 200;
/** A message sent this long before the detector started may still be news (clocks differ). */
export const START_SLACK_MS = 120_000;

export const EMPTY_MARKS: Marks = { account: null, notice: 0, message: "", ids: [] };

/** A stored marks document, checked field by field; anything else is empty marks. */
export function marksOf(stored: unknown): Marks {
  const value = stored && typeof stored === "object" ? stored as Record<string, unknown> : {};
  const ids = Array.isArray(value.ids) ? value.ids.filter((id): id is string => typeof id === "string" && id.length <= 200).slice(-IDS_MAX) : [];
  return {
    account: typeof value.account === "string" ? value.account : null,
    notice: typeof value.notice === "number" && Number.isFinite(value.notice) && value.notice >= 0 ? value.notice : 0,
    message: typeof value.message === "string" && /^[0-9]{0,25}$/.test(value.message) ? value.message : "",
    ids,
  };
}

const cut = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`);
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const postText = (post: Post) => oneLine(post.parts.map(part => part.text).join(""));

/** A notification id Genesis accepts: 1 to 64 letters, digits, `.`, `_` or `-`. */
export const alertId = (prefix: string, id: string) => `${prefix}-${id.replace(/[^A-Za-z0-9._-]/g, "_")}`.slice(0, 64);

/** An https URL on x.com, the applet's origin, or null. */
export function xUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, ORIGIN);
    return url.origin === ORIGIN ? url.href : null;
  } catch {
    return null;
  }
}

const postUrl = (post: Post) => `${ORIGIN}/${post.author.handle}/status/${post.id}`;

/** One new item: its kind, its time and the notification it would be on its own. */
interface Found { id: string; at: number; kind: Kind | null; own: boolean; alert: Alert }

const NOTICE_TITLES: Record<string, string> = {
  reply: "New reply", mention: "New mention", quote: "New quote", like: "New like", repost: "New repost", follow: "New follower",
};
const NOTICE_KINDS: Record<string, Kind> = {
  reply: "mentions", mention: "mentions", quote: "mentions", like: "activity", repost: "activity", follow: "follows",
};

/** A record of the `notifications` feed as a found item; `viewer` is the account's handle in lower case. */
export function foundNotice(item: NotificationItem, viewer: string): Found {
  if (item.kind === "post") {
    const post = item.row.post;
    const name = post.author.name || `@${post.author.handle}`;
    return {
      id: `p:${post.id}`,
      at: post.at,
      kind: "mentions",
      own: post.author.handle.toLowerCase() === viewer,
      alert: { id: alertId("x-p", post.id), title: post.replyTo ? "New reply" : "New mention", body: cut(`${name}: ${cut(postText(post), SNIPPET_MAX)}`, BODY_MAX), url: postUrl(post) },
    };
  }
  const notice = item.notice;
  const message = oneLine(notice.text.map(part => part.text).join(""));
  const snippet = notice.post && (notice.kind === "reply" || notice.kind === "mention" || notice.kind === "quote") ? cut(postText(notice.post), SNIPPET_MAX) : "";
  const first = notice.users[0];
  const url = (notice.post ? postUrl(notice.post) : null)
    ?? (notice.kind === "follow" && first ? `${ORIGIN}/${first.handle}` : null)
    ?? xUrl(notice.url)
    ?? `${ORIGIN}/notifications`;
  return {
    id: `n:${notice.id}`,
    at: notice.at,
    kind: NOTICE_KINDS[notice.kind] ?? null,
    own: notice.users.length > 0 && notice.users.every(user => user.handle.toLowerCase() === viewer),
    alert: { id: alertId("x-n", notice.id), title: NOTICE_TITLES[notice.kind] ?? "New notification", body: cut([message, snippet].filter(Boolean).join("\n"), BODY_MAX) || undefined, url },
  };
}

/**
 * Whether a message was sent by the account: by X's user id when both are known, else by handle;
 * a sender that cannot be told apart from the account counts as the account (no alert).
 */
export function ownMessage(message: DirectMessage, viewer: string, viewerId: string | null): boolean {
  if (message.senderId && viewerId) return message.senderId === viewerId;
  if (message.senderHandle && viewer) return message.senderHandle === viewer;
  return true;
}

/** A direct message as a found item. */
export function foundMessage(message: DirectMessage, viewer: string, viewerId: string | null = null): Found {
  const from = message.senderName || (message.senderHandle ? `@${message.senderHandle}` : "Someone");
  return {
    id: `m:${message.id}`,
    at: message.at,
    kind: "messages",
    own: ownMessage(message, viewer, viewerId),
    alert: { id: alertId("x-m", message.id), title: "New message", body: cut(message.text ? `${from}: ${message.text}` : from, BODY_MAX), url: `${ORIGIN}/messages` },
  };
}

const summary = (channel: Channel, n: number): Alert => channel === "dm"
  ? { id: "x-messages", title: n === 1 ? "1 new message" : `${n} new messages`, url: `${ORIGIN}/messages` }
  : { id: "x-activity", title: n === 1 ? "1 new notification" : `${n} new notifications`, url: `${ORIGIN}/notifications` };

interface Pending { singles: Alert[]; seen: Set<string>; count: number }
const emptyPending = (): Pending => ({ singles: [], seen: new Set(), count: 0 });

export interface Detector {
  /**
   * The account X shows (its handle, and X's user id when known); another account than the
   * marks' starts again from empty.
   */
  account(handle: string, id?: string | null): void;
  /** X's unread counts. */
  counts(counts: Counts, looking: Looking): void;
  /** A fresh copy of the notifications timeline. */
  notices(items: readonly NotificationItem[], looking: Looking): void;
  /** The direct messages X's inbox answers carried; the first call is the baseline. */
  messages(messages: readonly DirectMessage[], looking: Looking): void;
  /** Drops what waits for a screen the person now looks at. */
  look(looking: Looking): void;
  /** The notifications due at `now`; each is then counted as sent. */
  take(now: number): Alert[];
  /** When `take` next has something to give, or null. */
  nextAt(): number | null;
  /** The marks to store, and whether they changed since the last call. */
  marks(): { marks: Marks; changed: boolean };
  prefs(prefs: Prefs): void;
}

export function createDetector(options: { marks: Marks; prefs: Prefs; start?: number }): Detector {
  /** Messages sent before this (with the slack) are backlog; absent, none is too old. */
  const oldest = options.start === undefined ? -Infinity : options.start - START_SLACK_MS;
  let viewerId: string | null = null;
  let marks: Marks = { ...options.marks, ids: [...options.marks.ids] };
  let prefs = options.prefs;
  let changed = false;
  let seenIds = new Set(marks.ids);
  /** Each source's first copy in this run (or for this account) only sets the baseline. */
  let based = { ntab: false, dm: false, notices: false, messages: false };
  let last: Counts = { ntab: null, dm: null };
  const pending: Record<Channel, Pending> = { activity: emptyPending(), dm: emptyPending() };
  const sent: Record<Channel, number[]> = { activity: [], dm: [] };

  const wants = (kind: Kind | null) => kind !== null && prefs.on && prefs[kind];
  const anyActivity = () => prefs.on && (prefs.mentions || prefs.activity || prefs.follows);

  function remember(id: string) {
    if (seenIds.has(id)) return;
    seenIds.add(id);
    marks.ids.push(id);
    if (marks.ids.length > IDS_MAX) {
      const dropped = marks.ids.splice(0, marks.ids.length - IDS_MAX);
      for (const old of dropped) seenIds.delete(old);
    }
    changed = true;
  }

  function look(looking: Looking) {
    if (looking.notifications) pending.activity = emptyPending();
    if (looking.messages) pending.dm = emptyPending();
  }

  function count(field: "ntab" | "dm", value: number | null, channel: Channel, enabled: boolean, looking: boolean) {
    if (value === null) return;
    const before = last[field];
    last[field] = value;
    if (!based[field]) { based[field] = true; return; }
    if (before === null || value <= before || looking || !enabled) return;
    pending[channel].count += value - before;
  }

  /** Files found items of one source; the first copy only sets the baseline. */
  function found(channel: Channel, items: Found[], baseline: boolean, isNew: (item: Found) => boolean, advance: (item: Found) => void, looking: boolean) {
    for (const item of items) {
      const fresh = !seenIds.has(item.id) && isNew(item);
      remember(item.id);
      advance(item);
      if (baseline || !fresh || looking || item.own || !wants(item.kind)) continue;
      const queue = pending[channel];
      if (queue.seen.has(item.id)) continue;
      queue.seen.add(item.id);
      queue.singles.push(item.alert);
    }
  }

  const reset = (account: string) => {
    marks = { ...EMPTY_MARKS, account, ids: [] };
    seenIds = new Set();
    based = { ntab: false, dm: false, notices: false, messages: false };
    last = { ntab: null, dm: null };
    pending.activity = emptyPending();
    pending.dm = emptyPending();
    changed = true;
  };

  return {
    account(handle, id = null) {
      const account = handle.toLowerCase();
      if (id) viewerId = id;
      if (marks.account === account) return;
      // Stored marks of no account yet (a first run) are kept for it; another account starts again.
      if (marks.account === null) { marks.account = account; changed = true; return; }
      viewerId = id || null;
      reset(account);
    },
    counts(next, looking) {
      look(looking);
      count("ntab", next.ntab, "activity", anyActivity(), looking.notifications);
      count("dm", next.dm, "dm", wants("messages"), looking.messages);
    },
    notices(items, looking) {
      look(looking);
      const viewer = marks.account ?? "";
      const baseline = !based.notices;
      based.notices = true;
      const list = items.map(item => foundNotice(item, viewer)).sort((a, b) => a.at - b.at);
      const mark = marks.notice;
      // A notice without a time is never news: once its id leaves the kept ids it would be again.
      found("activity", list, baseline,
        item => item.at > mark,
        item => { if (item.at > marks.notice) { marks.notice = item.at; changed = true; } },
        looking.notifications);
    },
    messages(list, looking) {
      look(looking);
      const viewer = marks.account ?? "";
      const baseline = !based.messages;
      based.messages = true;
      const mark = marks.message;
      const items = [...list].sort((a, b) => compareIds(a.id, b.id)).map(message => foundMessage(message, viewer, viewerId));
      found("dm", items, baseline,
        item => (!mark || compareIds(item.id.slice(2), mark) > 0) && (item.at === 0 || item.at >= oldest),
        item => { const id = item.id.slice(2); if (!marks.message || compareIds(id, marks.message) > 0) { marks.message = id; changed = true; } },
        looking.messages);
    },
    look,
    take(now) {
      const out: Alert[] = [];
      for (const channel of ["activity", "dm"] as const) {
        const queue = pending[channel];
        const n = Math.max(queue.count, queue.singles.length);
        if (n === 0) continue;
        sent[channel] = sent[channel].filter(time => now - time < HOUR_MS);
        const times = sent[channel];
        if (times.length && now - times[times.length - 1] < GAP_MS) continue;
        if (times.length >= HOUR_MAX) continue;
        out.push(n === 1 && queue.singles.length === 1 ? queue.singles[0] : summary(channel, n));
        times.push(now);
        pending[channel] = emptyPending();
      }
      return out;
    },
    nextAt() {
      let next: number | null = null;
      for (const channel of ["activity", "dm"] as const) {
        const queue = pending[channel];
        if (Math.max(queue.count, queue.singles.length) === 0) continue;
        const times = sent[channel];
        let at = times.length ? times[times.length - 1] + GAP_MS : 0;
        if (times.length >= HOUR_MAX) at = Math.max(at, times[times.length - HOUR_MAX] + HOUR_MS);
        next = next === null ? at : Math.min(next, at);
      }
      return next;
    },
    marks() {
      const result = { marks: { ...marks, ids: [...marks.ids] }, changed };
      changed = false;
      return result;
    },
    prefs(next) {
      // Messages turned on again: the page reads them anew, and its first copy is a new baseline.
      if (next.on && next.messages && !(prefs.on && prefs.messages)) based.messages = false;
      prefs = next;
      if (!wants("messages")) pending.dm = emptyPending();
      if (!anyActivity()) pending.activity = emptyPending();
    },
  };
}
