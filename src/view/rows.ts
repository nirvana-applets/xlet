/**
 * The bridge from the data layer's lists to the shipped list component: each row becomes the
 * `item` entity a `FeedRow` reads, and a list snapshot becomes the watch value `FeedList` takes.
 * Home, a profile, Notifications and Saved all draw through here.
 */
import type { Hacklet } from "@nirvanacp/sdk";
import type { WatchValue } from "@nirvanacp/sdk/react";
import type { ListSnapshot, Store } from "../data/index.ts";
import { toView } from "../legacy";
import type { FeedItem, NoticeView } from "../model";
import { shortTime } from "../components/bookmarks";
import { ORIGIN } from "../shared/links.ts";
import type { Notification, NotificationItem, Row } from "../shared/types.ts";

/** A row of any list: a post, or a notification (a notice or a post). */
export type Item = Row | NotificationItem;

const isRow = (item: Item): item is Row => !("kind" in item);

/** The key a list's item is filed under. */
export const keyOf = (item: Item) => (isRow(item) ? item.post.id : item.kind === "post" ? item.row.post.id : `n:${item.notice.id}`);

/** Filled glyphs for a notice's type, drawn in its tone's color; other types show the bell. */
const GLYPHS: Partial<Record<Notification["kind"], string>> = {
  like: "M12 20.2s-8.2-4.7-8.2-10.6a4.6 4.6 0 0 1 8.2-2.9 4.6 4.6 0 0 1 8.2 2.9c0 5.9-8.2 10.6-8.2 10.6z",
  repost: "M4.5 3.9 1 7.4h2.5v8.1A3.5 3.5 0 0 0 7 19h6.5v-2H7a1.5 1.5 0 0 1-1.5-1.5V7.4H8zM19.5 20.1 23 16.6h-2.5V8.5A3.5 3.5 0 0 0 17 5h-6.5v2H17a1.5 1.5 0 0 1 1.5 1.5v8.1H16z",
  follow: "M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c.4-4.2 3.7-7 8-7s7.6 2.8 8 7z",
};

/** A notification as the shipped notice row reads it. */
function noticeView(notice: Notification): NoticeView {
  const title = notice.text.map(part => part.text).join("");
  const body = notice.post ? notice.post.parts.map(part => part.text).join("").slice(0, 280) : "";
  return {
    id: notice.id,
    text: [title, body].filter(Boolean).join(" "),
    title,
    summary: "",
    time: notice.at > 0 ? shortTime(new Date(notice.at).toISOString()) || null : null,
    body,
    icon: GLYPHS[notice.kind] ?? null,
    tone: notice.kind === "like" ? "like" : notice.kind === "repost" ? "repost" : "other",
    url: notice.url ?? (notice.post ? `${ORIGIN}/${notice.post.author.handle}/status/${notice.post.id}` : null),
    avatars: notice.users.flatMap(user => (user.avatar ? [user.avatar] : [])),
  };
}

const views = new WeakMap<object, FeedItem>();

/** The `item` entity an item shows as; one per item object, so an unchanged item keeps its view. */
export function viewOf(item: Item): FeedItem {
  let view = views.get(item);
  if (!view) {
    view = isRow(item) ? { kind: "post", post: toView(item), ...(item.linked ? { linked: true } : {}) }
      : item.kind === "post" ? { kind: "post", post: toView(item.row), ...(item.row.linked ? { linked: true } : {}) }
      : { kind: "notice", notice: noticeView(item.notice) };
    views.set(item, view);
  }
  return view;
}

/** A list's items as the shipped list reads them: a watch value over the `item` entities. */
export function watchOf(snap: ListSnapshot<Item>): WatchValue<unknown, FeedItem | null> {
  const records: Record<string, FeedItem> = {};
  const order: string[] = [];
  for (const item of snap.items) {
    const key = keyOf(item);
    order.push(key);
    records[key] = viewOf(item);
  }
  return {
    status: snap.status === "loading" ? "loading" : "ready", idle: false, stale: snap.status !== "ready", value: null,
    order, records, error: null, truncated: false, complete: snap.complete,
    view: null, updatedAt: snap.updatedAt, bound: snap.status === "ready",
  };
}

const bridged = new WeakSet<object>();

/**
 * Files each shown item as the `item` entity the shipped rows read, after every flush and before
 * React draws it. One subscription per store, for the life of the store.
 */
export function bridgeRows(hacklet: Hacklet, store: Store<ListSnapshot<Item>>) {
  if (bridged.has(store)) return;
  bridged.add(store);
  const put = new Map<string, FeedItem>();
  const sync = () => {
    for (const item of store.getSnapshot().items) {
      const key = keyOf(item);
      const view = viewOf(item);
      if (put.get(key) === view) continue;
      put.set(key, view);
      hacklet.entities.put("item", key, view, Date.now());
    }
  };
  sync();
  store.subscribe(sync);
}
