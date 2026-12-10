/**
 * A profile: its header (value `profile`) and its Posts, Replies and Media lists, keyed by the
 * lower-case handle. Whether the profile is the viewer's own comes from the session's last known
 * viewer, and is unknown (null) until a viewer is known. The last few
 * profiles stay open, so a repeat visit paints at once from memory while X's page reads them again;
 * older ones are closed.
 */
import { derived, feedStore, type FeedStore, type Store } from "@nirvanacp/sdk/data";
import { FEEDS, profileKey, watchId } from "../shared/feeds.ts";
import { tilesOf, type Tile } from "../shared/media.ts";
import type { Profile as Header, Row } from "../shared/types.ts";
import { createAccumulator, postKey, rowRefresher } from "./accumulate.ts";
import { withFailure } from "./failures.ts";
import type { Session } from "./session.ts";
import type { Deps, ListSnapshot, Status } from "./types.ts";

export type ProfileTab = "posts" | "replies" | "media";

export interface ProfileSnapshot {
  status: Status;
  profile: Header | null;
  /** The signed-in viewer's own profile; null while no viewer is known. */
  own: boolean | null;
  updatedAt: number | null;
}

export interface ProfileListSnapshot extends ListSnapshot {
  /** Media: one tile per photo or video of the rows. Empty for the other tabs. */
  tiles: readonly Tile[];
}

const FEED_OF: Record<ProfileTab, string> = { posts: FEEDS.profilePosts, replies: FEEDS.profileReplies, media: FEEDS.profileMedia };
/** Profiles kept open: the screens a Back or a repeat visit can return to. */
const OPEN_MAX = 8;
const NO_TILES: readonly Tile[] = [];

interface Entry {
  feeds: FeedStore<unknown, unknown>[];
  header: Store<ProfileSnapshot>;
  lists: Record<ProfileTab, Store<ProfileListSnapshot>>;
}

export function createProfile(deps: Deps, session: Session) {
  const { context, scheduler, posts, more } = deps;
  const open = new Map<string, Entry>();

  const list = (key: string, tab: ProfileTab, feed: FeedStore<Row>): Store<ProfileListSnapshot> => {
    let read: readonly Row[] = [];
    const held = createAccumulator<Row>({ keyOf: postKey, refresh: rowRefresher(posts) });
    // The display rules apply to Posts and Replies; Media shows every photo and video as a tile.
    const shown = tab === "media" ? (rows: readonly Row[]) => rows : deps.display.filter<Row>("profile", row => row.post);
    let tiles: readonly Tile[] = NO_TILES;
    let tiled: readonly Row[] | null = null;
    return derived<ProfileListSnapshot>(scheduler, () => {
      const snap = feed.getSnapshot();
      read = posts.rows(snap.items, read);
      const rows = shown(held(read));
      if (tab === "media" && tiled !== rows) {
        tiled = rows;
        tiles = rows.length ? tilesOf(rows) : NO_TILES;
      }
      const failed = withFailure(deps.failure(FEED_OF[tab], key), snap.status, snap.updatedAt, rows.length);
      return {
        status: failed.status,
        items: rows,
        tiles,
        complete: snap.complete,
        loadingMore: more.running(FEED_OF[tab], key),
        moreFailed: failed.moreFailed,
        updatedAt: snap.updatedAt,
      };
    }, (a, b) => a.status === b.status && a.items === b.items && a.tiles === b.tiles && a.complete === b.complete
      && a.loadingMore === b.loadingMore && a.moreFailed === b.moreFailed && a.updatedAt === b.updatedAt);
  };

  const create = (key: string): Entry => {
    const keyed = <R, V = unknown>(name: string) => feedStore<R, V>(context, name, { key, scheduler, id: watchId(name, key) });
    const value = keyed<never, Header>(FEEDS.profile);
    const originals = keyed<Row>(FEEDS.profilePosts);
    const replies = keyed<Row>(FEEDS.profileReplies);
    const media = keyed<Row>(FEEDS.profileMedia);
    const header = derived<ProfileSnapshot>(scheduler, () => {
      const snap = value.getSnapshot();
      const viewer = session.handle();
      return {
        status: withFailure(deps.failure(FEEDS.profile, key), snap.status, snap.updatedAt, snap.value ? 1 : 0).status,
        profile: snap.value,
        own: viewer === null ? null : profileKey(viewer) === key,
        updatedAt: snap.updatedAt,
      };
    }, (a, b) => a.status === b.status && a.profile === b.profile && a.own === b.own && a.updatedAt === b.updatedAt);
    return {
      feeds: [value, originals, replies, media] as FeedStore<unknown, unknown>[],
      header,
      lists: { posts: list(key, "posts", originals), replies: list(key, "replies", replies), media: list(key, "media", media) },
    };
  };

  const entry = (handle: string): Entry => {
    const key = profileKey(handle);
    let found = open.get(key);
    if (found) {
      open.delete(key);
    } else {
      found = create(key);
      while (open.size >= OPEN_MAX) {
        const [oldest, gone] = open.entries().next().value!;
        open.delete(oldest);
        for (const feed of gone.feeds) feed.close();
      }
    }
    open.set(key, found);
    return found;
  };

  return {
    /** A profile's header, by handle. */
    header(handle: string): Store<ProfileSnapshot> {
      return entry(handle).header;
    },
    /** One of a profile's lists, by handle. */
    list(handle: string, tab: ProfileTab): Store<ProfileListSnapshot> {
      return entry(handle).lists[tab];
    },
    loadMore(handle: string, tab: ProfileTab) {
      const key = profileKey(handle);
      const found = open.get(key);
      if (!found || found.lists[tab].getSnapshot().complete) return;
      more.run(FEED_OF[tab], key);
    },
    refresh() {
      context.reload().catch(() => undefined);
    },
  };
}

export type Profile = ReturnType<typeof createProfile>;
