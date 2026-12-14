/**
 * The post table: one object per post id, shared by every list, thread and profile that shows the
 * post, with the optimistic overlay of a write the person made.
 *
 * Overlay rule: a write sets `liked`, `reposted` or `bookmarked` at once. The shown count is the
 * stored count moved by one relative to the stored state, never below 0. A failed write removes
 * the overlay (the stored post never changed). A copy of the post that arrives while no write is in
 * flight and agrees with the overlay for a field is
 * evidence for that field only. A copy that arrives while the write
 * is in flight updates the stored post and keeps the overlay.
 */
import { createEntities, type Scheduler } from "hacklet/sdk/data";
import type { Post, Row } from "../shared/types.ts";

export type Flag = "liked" | "reposted" | "bookmarked";
export type Overlay = Partial<Record<Flag, boolean>>;
/** How a write ended, as the `act` command reports it. */
export type Outcome = "ok" | "satisfied" | "failed" | "unknown";

const COUNT: Record<Flag, "like" | "repost" | "bookmark"> = { liked: "like", reposted: "repost", bookmarked: "bookmark" };
const POSTS_MAX = 3000;

interface Entry {
  overlay: Overlay;
  inFlight: boolean;
}

export interface Posts {
  /** Stores a copy of a post read from X and returns the post as shown (overlay applied). */
  put(post: Post): Post;
  /**
   * Stores a post a row holds only part of, such as a quoted post, so its screen draws it at once;
   * a copy already stored is kept, since X's own read of the post is fuller.
   */
  remember(post: Post): void;
  /** The post as shown, or null when the applet has not seen it. */
  get(id: string): Post | null;
  /** The rows with each post stored and shown; the array keeps its identity while its posts do. */
  rows(items: readonly Row[], previous?: readonly Row[], homeGeneration?: number): readonly Row[];
  /** A write starts: shows `overlay` on every row of the post at once. */
  overlay(id: string, overlay: Overlay): void;
  /** The write ended. */
  settle(id: string, outcome: Outcome): void;
  confirm(id: string, flag: Flag, on: boolean, generation: number): void;
  release(id: string, flag: Flag): void;
  overlayOf(id: string): Overlay | null;
  inFlight(id: string): boolean;
  /** Forgets every post and overlay: another account's posts never show under this one. */
  clear(): void;
}

/**
 * `onVideos` hears, per copy read, how many of its videos (GIFs aside) X sent and how many of them
 * came with an MP4 file, for the debug log.
 */
export function createPosts(scheduler: Scheduler, onVideos?: (videos: number, withFile: number) => void): Posts {
  let table = createEntities<Post>({ id: post => post.id, max: POSTS_MAX });
  const overlays = new Map<string, Entry>();
  // A loaded Home document causally newer than the confirmation can reconcile it.
  // Unversioned copies from other surfaces cannot outrank a confirmed field.
  const confirmed = new Map<string, Partial<Record<Flag, { on: boolean; generation: number }>>>();
  /** The shown object per stored object and overlay, so a row keeps its post while neither changes. */
  const shown = new WeakMap<Post, { overlay: Overlay | null; post: Post }>();
  /** The stored object per copy read, so a list read again costs no JSON per row. */
  let stored = new WeakMap<Post, Post>();
  const rowsOf = new WeakMap<Row, Row>();

  const show = (base: Post): Post => {
    const entry = overlays.get(base.id) ?? null;
    const hit = shown.get(base);
    if (hit && hit.overlay === (entry?.overlay ?? null)) return hit.post;
    let post = base;
    if (entry) {
      const counts = { ...base.counts };
      const next: Post = { ...base, counts };
      for (const flag of Object.keys(entry.overlay) as Flag[]) {
        const on = entry.overlay[flag]!;
        next[flag] = on;
        if (on !== base[flag]) counts[COUNT[flag]] = Math.max(0, counts[COUNT[flag]] + (on ? 1 : -1));
      }
      post = next;
    }
    shown.set(base, { overlay: entry?.overlay ?? null, post });
    return post;
  };

  function withFlag(post: Post, flag: Flag, on: boolean): Post {
    if (post[flag] === on) return post;
    const count = COUNT[flag];
    return { ...post, [flag]: on, counts: { ...post.counts,
      [count]: Math.max(0, post.counts[count] + (on ? 1 : -1)) } };
  }

  const store = (copy: Post, homeGeneration = 0): Post => {
    const known = stored.get(copy);
    const fields = confirmed.get(copy.id);
    if (known && (!fields || !homeGeneration || !Object.values(fields).some(field => field.generation < homeGeneration))) {
      const current = table.get(copy.id);
      if (current) return current;
    }
    if (onVideos) {
      const videos = copy.media.filter(media => media.type === "video");
      if (videos.length) onVideos(videos.length, videos.filter(media => (media.video?.files?.length ?? 0) > 0).length);
    }
    let next = copy;
    if (fields) {
      for (const flag of Object.keys(fields) as Flag[]) {
        const field = fields[flag]!;
        if (homeGeneration > field.generation && typeof copy[flag] === "boolean") {
          fields[flag] = { generation: homeGeneration, on: copy[flag] };
          const pending = overlays.get(copy.id);
          if (pending && !pending.inFlight && pending.overlay[flag] === field.on) {
            const overlay = { ...pending.overlay };
            delete overlay[flag];
            if (Object.keys(overlay).length) overlays.set(copy.id, { overlay, inFlight: false });
            else overlays.delete(copy.id);
          }
          continue;
        }
        next = withFlag(next, flag, field.on);
      }
      if (!Object.keys(fields).length) confirmed.delete(copy.id);
    }
    const base = table.intern(next);
    stored.set(copy, base);
    const entry = overlays.get(base.id);
    if (entry && !entry.inFlight) {
      // A count or unrelated flag does not resolve a pending decision.
      const remaining = { ...entry.overlay };
      for (const flag of Object.keys(remaining) as Flag[]) {
        if (copy[flag] === remaining[flag]) delete remaining[flag];
      }
      if (Object.keys(remaining).length === 0) overlays.delete(base.id);
      else overlays.set(base.id, { overlay: remaining, inFlight: false });
    }
    return base;
  };

  return {
    put: post => show(store(post)),
    remember(post) {
      if (!table.get(post.id)) store(post);
    },
    get(id) {
      const base = table.get(id);
      return base ? show(base) : null;
    },
    rows(items, previous, homeGeneration) {
      let same = previous !== undefined && previous.length === items.length;
      const out = items.map((row, index) => {
        const post = show(store(row.post, homeGeneration));
        let next = rowsOf.get(row);
        if (!next || next.post !== post) {
          next = post === row.post ? row : { ...row, post };
          rowsOf.set(row, next);
        }
        if (same && previous![index] !== next) same = false;
        return next;
      });
      return same ? previous! : out;
    },
    overlay(id, overlay) {
      const entry = overlays.get(id);
      overlays.set(id, { overlay: { ...entry?.overlay, ...overlay }, inFlight: true });
      scheduler.schedule();
    },
    confirm(id, flag, on, generation) {
      // Roll back a failed inverse to the last success even without a fresh read.
      const base = table.get(id);
      if (base) table.intern(withFlag(base, flag, on));
      const fields = confirmed.get(id) ?? {};
      fields[flag] = { on, generation };
      confirmed.delete(id);
      confirmed.set(id, fields);
      if (confirmed.size > POSTS_MAX) confirmed.delete(confirmed.keys().next().value!);
    },
    settle(id, outcome) {
      const entry = overlays.get(id);
      if (!entry) return;
      if (outcome === "failed" || outcome === "satisfied") overlays.delete(id);
      else overlays.set(id, { ...entry, inFlight: false });
      scheduler.schedule();
    },
    release(id, flag) {
      const entry = overlays.get(id);
      if (!entry || entry.inFlight) return;
      const overlay = { ...entry.overlay };
      delete overlay[flag];
      if (Object.keys(overlay).length) overlays.set(id, { ...entry, overlay });
      else overlays.delete(id);
      scheduler.schedule();
    },
    overlayOf: id => overlays.get(id)?.overlay ?? null,
    inFlight: id => overlays.get(id)?.inFlight ?? false,
    clear() {
      table = createEntities<Post>({ id: post => post.id, max: POSTS_MAX });
      stored = new WeakMap();
      overlays.clear();
      confirmed.clear();
      scheduler.schedule();
    },
  };
}
