/**
 * New activity (`activity`, a value, not kept across starts): the unread counts X's page asks for
 * on its own and the direct messages its inbox updates carry, for the applet's notifications
 * (decision-0097). Read only from responses X's page already makes: nothing here asks X for
 * anything or opens `/notifications`, which would mark the notifications read on X.
 *
 * Probes, none confirmed on a device yet:
 * - X's badge counts, REST `2/badge_count/badge_count` (`ntab_unread_count`, `dm_unread_count`), and
 *   the same two fields anywhere in the GraphQL badge operations the session surface also reads;
 * - X's inbox, REST `1.1/dm/user_updates` and `1.1/dm/inbox_initial_state`:
 *   `user_events` or `inbox_initial_state` with `entries[].message.message_data` (`id`, `time`,
 *   `sender_id`, `text`), `users[<id>]` (`screen_name`, `name`) and `last_seen_event_id`.
 */
import { FEEDS } from "../shared/feeds.ts";
import { compareIds } from "../shared/links.ts";
import type { Activity, DirectMessage } from "../shared/types.ts";
import { arr, at, num, obj, str } from "./normalize.ts";
import { defineSurface, type SurfaceContext } from "./registry.ts";

export const MESSAGES_MAX = 20;
export const MESSAGE_CHARS = 200;
const COUNT_DEPTH = 4;

const BADGE_OPS = ["rest:2/badge_count/badge_count", "ViewerBadgeCounts", "fetchNotificationBadgeCountsQuery"];
const DM_OPS = ["rest:1.1/dm/user_updates", "rest:1.1/dm/inbox_initial_state"];

const NUMERIC = /^[0-9]{1,25}$/;

/** The first value of `key` in `root`, breadth first and at most `COUNT_DEPTH` levels down. */
function findCount(root: unknown, key: string): number | null {
  let level: unknown[] = [root];
  for (let depth = 0; depth <= COUNT_DEPTH && level.length; depth++) {
    const next: unknown[] = [];
    for (const node of level) {
      const o = obj(node);
      if (!o) continue;
      const value = o[key];
      if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return value;
      for (const child of Object.values(o)) if (child && typeof child === "object") next.push(...(Array.isArray(child) ? child : [child]));
    }
    level = next;
  }
  return null;
}

/** X's unread counts: notifications (the bell) and direct messages; null when the answer has neither. */
export function readCounts(json: unknown): { ntab: number | null; dm: number | null } | null {
  const ntab = findCount(json, "ntab_unread_count");
  const dm = findCount(json, "dm_unread_count");
  return ntab === null && dm === null ? null : { ntab, dm };
}

/** The messages an inbox answer carries that X has not marked seen, oldest first. */
export function readMessages(json: unknown): DirectMessage[] {
  const root = obj(at(json, "user_events", "inbox_initial_state"));
  if (!root) return [];
  const lastSeen = str(root.last_seen_event_id);
  const users = obj(root.users);
  const out: DirectMessage[] = [];
  for (const entry of arr(root.entries)) {
    const message = obj(obj(entry)?.message);
    const data = obj(message?.message_data);
    if (!message || !data) continue;
    const id = str(data.id) ?? str(message.id);
    if (!id || !NUMERIC.test(id)) continue;
    if (lastSeen && NUMERIC.test(lastSeen) && compareIds(id, lastSeen) <= 0) continue;
    const sender = str(data.sender_id);
    const user = sender && users ? obj(users[sender]) : null;
    const handle = str(user?.screen_name);
    const name = str(user?.name);
    out.push({
      id,
      at: num(data.time ?? message.time),
      senderHandle: handle ? handle.toLowerCase().slice(0, 50) : null,
      senderName: name ? name.slice(0, 100) : null,
      text: (str(data.text) ?? "").replace(/\s+/g, " ").trim().slice(0, MESSAGE_CHARS),
    });
  }
  return out.sort((a, b) => compareIds(a.id, b.id));
}

/** Merges new messages into the kept ones by id, newest last, at most `MESSAGES_MAX`. */
export function mergeMessages(kept: readonly DirectMessage[], next: readonly DirectMessage[]): DirectMessage[] {
  const byId = new Map(kept.map(message => [message.id, message]));
  for (const message of next) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => compareIds(a.id, b.id)).slice(-MESSAGES_MAX);
}

let state: Activity = { ntab: null, dm: null, messages: [] };
let published = "";

function publish(ctx: SurfaceContext) {
  const text = JSON.stringify(state);
  if (text === published) return;
  published = text;
  ctx.feed(FEEDS.activity).set(state);
}

export const activity = defineSurface({
  name: "activity",
  feeds: [
    { name: FEEDS.activity, shape: "value" },
  ],
  operations: [...BADGE_OPS, ...DM_OPS],
  patterns: ["/badge_count/", "/dm/"],
  receive(op, _response, json, ctx) {
    if (json === null) return;
    if (BADGE_OPS.includes(op)) {
      const counts = readCounts(json);
      if (!counts) return ctx.count("activity.nocounts");
      state = { ...state, ntab: counts.ntab ?? state.ntab, dm: counts.dm ?? state.dm };
    } else {
      const messages = readMessages(json);
      if (!messages.length) return;
      state = { ...state, messages: mergeMessages(state.messages, messages) };
      // Counted, never logged: the messages themselves stay in the page and the applet.
      ctx.count("activity.messages", messages.length);
    }
    publish(ctx);
  },
});

/** Test seam: forgets what was read. */
export function resetActivity() {
  state = { ntab: null, dm: null, messages: [] };
  published = "";
}
