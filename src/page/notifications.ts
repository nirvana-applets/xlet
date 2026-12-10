/**
 * Notifications (`notifications`, kept across starts): X's `NotificationsTimeline`, which X's page
 * requests only while it shows `/notifications`. A notification entry becomes a notice (`n:<id>`),
 * a post X lists among them, such as a mention or a reply, becomes a post row (`p:<post id>`).
 *
 * Confirmed shapes: `template.from_users[].user_results` and `template.target_objects[].tweet_results`.
 * Every other path below is a probe, read only when present.
 */
import { FEEDS } from "../shared/feeds.ts";
import { safeLink, validId } from "../shared/links.ts";
import type { Notification, NotificationItem, NotificationKind, User } from "../shared/types.ts";
import { arr, at, itemRow, num, obj, readInstructions, readPost, readUser, requestOf, str, TEXT_MAX, timeOf, type Json } from "./normalize.ts";
import { defineSurface } from "./registry.ts";

const USERS_MAX = 5;
const TEXT_CHARS = 500;

const KINDS: Record<string, NotificationKind> = {
  heart_icon: "like", retweet_icon: "repost", person_icon: "follow", reply_icon: "reply", mention_icon: "mention", quote_icon: "quote",
};

const itemKey = (item: NotificationItem) => (item.kind === "post" ? `p:${item.row.post.id}` : `n:${item.notice.id}`);

function readNotification(content: Json, entryId: string): NotificationItem | null {
  const item = obj(at(content, "itemContent", "content")) ?? content;
  if (at(item, "tweet_results.result", "tweetResult.result")) {
    const row = itemRow(content, entryId, null);
    return row ? { kind: "post", row } : null;
  }
  const id = str(item.id) ?? (entryId.startsWith("notification-") ? entryId.slice("notification-".length) : null);
  if (!id || id.length > 200) return null;
  const icon = (str(item.notification_icon) ?? str(at(item, "icon.id")) ?? "").toLowerCase().slice(0, 60);
  const message = str(at(item, "rich_message.text", "message.text")) ?? "";
  if (!message.trim()) return null;
  const users: User[] = [];
  for (const value of arr(at(item, "template.from_users"))) {
    const user = obj(at(value, "user_results.result"));
    const read = user ? readUser(user) : null;
    if (read) users.push(read);
    if (users.length >= USERS_MAX) break;
  }
  const target = arr(at(item, "template.target_objects")).map(value => at(value, "tweet_results.result")).find(Boolean);
  const post = target ? readPost(target, TEXT_MAX, false) : null;
  const stamp = num(at(item, "timestamp_ms", "timestampMs"));
  const notice: Notification = {
    id,
    kind: KINDS[icon] ?? "other",
    icon,
    text: [{ text: message.trim().slice(0, TEXT_CHARS) }],
    at: stamp > 0 ? stamp : validId(id) ? timeOf(null, id) : 0,
    users,
    post,
    url: safeLink(at(item, "notification_url.url", "url.url")),
  };
  return { kind: "notice", notice };
}

export const notifications = defineSurface({
  name: "notifications",
  feeds: [
    { name: FEEDS.notifications, persist: true },
  ],
  operations: ["NotificationsTimeline"],
  receive(_op, response, json, ctx) {
    if (json === null) return ctx.failed(FEEDS.notifications);
    const page = readInstructions(json, readNotification, itemKey);
    ctx.count(`skipped.${FEEDS.notifications}`, page.skipped);
    const way = ctx.lists.accept(FEEDS.notifications, undefined, page, requestOf(response.url), itemKey);
    // A first page with nothing for an empty list: the account has no notifications.
    const list = ctx.lists.get(FEEDS.notifications);
    if (way !== "append" && page.items.length === 0 && list.items.length === 0 && !list.ended) {
      list.ended = true;
      ctx.feed(FEEDS.notifications).publish([], { complete: true });
    }
  },
});
