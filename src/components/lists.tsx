import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useEntity, useGenesis, useLoadMore, VirtualList, type WatchValue } from "@nirvanacp/sdk/react";
import { ORIGIN, profileUrl, type FeedItem, type MediaTile, type NoticeView, type Person, type PostView } from "../model";
import { useHeldFeed } from "../feed-hold";
import { useSetting } from "../settings";
import { Avatar, FadeImage, useOpenUrl } from "../ui/frame";
import { Icon, Verified } from "../ui/icons";
import { PostRow } from "./post";

/** A list watch with no rows, for a held list whose page X is not showing. */
export const NO_ROWS: WatchValue<unknown, FeedItem | null> = {
  status: "loading", idle: true, stale: false, value: null, order: [], records: {}, error: null,
  truncated: false, complete: undefined, view: null, updatedAt: null, bound: false,
};

/**
 * Posts and notifications in page order, keyed by the watch's record keys. The list keeps every
 * row X has shown, so it grows with Show more: only the rows near the screen are drawn. A row X's
 * page no longer holds plays its video on the post's own screen.
 */
export function FeedList(props: FeedListProps) {
  // Each list name gets its own held list: a screen that keeps its instance while its URL changes,
  // as Saved does between Bookmarks and Likes, must not carry one list's rows into the other.
  return <HeldList key={props.list} {...props} />;
}

interface FeedListProps {
  items: WatchValue<unknown, FeedItem | null>; actionable: boolean;
  /** Names the list, such as the page's path, so Back, a tab switch and a restart find it as it was. */
  list: string; persist?: boolean;
  /** Shows the New posts pill when newer posts wait above the screen. */
  pill?: boolean;
  /** Drops rows X's page no longer lists, as Saved needs when a post is unbookmarked or unliked. */
  exact?: boolean;
  /** Keeps every post even with "Hide posts that are only a video" on: lists the person saved or liked. */
  keepAll?: boolean;
}

/**
 * A post whose only content is a video: no photos, no quote, and no text. A GIF is not counted,
 * since "Autoplay GIFs" governs those, and neither is a post whose text could not be read.
 */
export function videoOnly(post: PostView): boolean {
  if (!(post.video ? !post.video.gif : post.videos > 0)) return false;
  if (post.photos.length > 0 || post.quote || post.textState === "unavailable") return false;
  return post.parts.every(part => part.text.trim() === "");
}

function HeldList({ items, actionable, list, persist = false, pill = false, exact = false, keepAll = false }: FeedListProps) {
  const id = "feed:" + list;
  const feed = useHeldFeed(id, items, persist, exact);
  const genesis = useGenesis();
  const hide = useSetting("hideVideoOnly") && !keepAll;
  // Filtered before the list, so a hidden post takes no room and no row is measured for it.
  const keys = useMemo(() => !hide ? feed.order : feed.order.filter(key => {
    const item = genesis.entities.get<FeedItem>("item", key);
    return !(item?.kind === "post" && videoOnly(item.post));
  }), [hide, feed.order, genesis]);
  // The rows X's page holds now: only their order, so a row's own change draws that row alone.
  const onPage = useMemo(() => new Set(items.order), [items.order]);
  const renderItem = useCallback((key: string) => {
    // A row X's page no longer holds cannot be acted on there: its place on X's page is gone.
    const here = onPage.has(key);
    return <FeedRow id={key} actionable={actionable && here} onPage={here} />;
  }, [onPage, actionable]);
  return <div ref={feed.host}>
    {pill && feed.newer > 0 && <button type="button" className="newer-pill" onClick={feed.toTop}>
      <Icon name="up" /> New posts
    </button>}
    <VirtualList id={id} className="feed virtual" keys={keys} estimateHeight={240} renderItem={renderItem} />
    <GoUp host={feed.host} onTop={feed.toTop} hidden={pill && feed.newer > 0} />
  </div>;
}

/**
 * One row of a list of posts and notifications, read from the record the applet keeps for it, so
 * a change to another row, or to the list around it, does not draw this one again.
 */
export const FeedRow = memo(function FeedRow({ id, actionable, onPage = true }: { id: string; actionable: boolean; onPage?: boolean }) {
  const item = useEntity<FeedItem>("item", id);
  if (!item) return null;
  return item.kind === "post" ? <PostRow post={steady(item.post)} actionable={actionable} onPage={onPage} /> : <NoticeRow notice={item.notice} />;
});

/** How far down, in screens, scrolling up shows the go-up button. */
const GO_UP_SCREENS = 3;
/** How long after the reader's last touch a scroll still counts as theirs, while a fling runs. */
const FLING_MS = 1500;

/** X's round go-up button: far down a list, scrolling up shows it above the compose button. */
function GoUp({ host, onTop, hidden }: { host: React.RefObject<HTMLDivElement | null>; onTop(): void; hidden: boolean }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const scroller = host.current?.closest<HTMLElement>(".screen");
    if (!scroller) return;
    let last = scroller.scrollTop;
    // Only the reader's own scrolls count: a held list putting its row back also scrolls.
    let touchedAt = -Infinity;
    const touched = () => { touchedAt = performance.now(); };
    const onScroll = () => {
      const top = scroller.scrollTop;
      const far = top > scroller.clientHeight * GO_UP_SCREENS;
      const own = performance.now() - touchedAt < FLING_MS;
      if (!far) setShown(false);
      else if (own && top < last - 4) setShown(true);
      else if (own && top > last + 4) setShown(false);
      last = top;
    };
    const touchEvents = ["touchstart", "touchmove", "touchend"] as const;
    scroller.addEventListener("scroll", onScroll, { passive: true });
    for (const name of touchEvents) scroller.addEventListener(name, touched, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      for (const name of touchEvents) scroller.removeEventListener(name, touched);
    };
  }, [host]);
  if (!shown || hidden) return null;
  return <button type="button" className="go-up" aria-label="Go to top" onClick={() => { setShown(false); onTop(); }}>
    <Icon name="up" />
  </button>;
}

type Media = Pick<PostView, "avatar" | "photos" | "videos" | "poster" | "video">;

/** The richest avatar and media seen per post, at most `STEADY_POSTS` posts. */
const seen = new Map<string, Media>();
const STEADY_POSTS = 2000;

/**
 * The post with the avatar and media it had before. While X recycles the cells of posts far from
 * its own scroll position, as it does when the next page loads, a read can find a post without its
 * avatar or media, and a kept record holds that last read. A post never loses them on X, so an
 * empty read keeps what an earlier read found.
 */
function steady(post: PostView): PostView {
  let shown = steadied.get(post);
  if (!shown) steadied.set(post, shown = merge(post));
  return shown;
}

/** The post each read was shown as, so an unchanged read keeps its row's memo. */
const steadied = new WeakMap<PostView, PostView>();

function merge(post: PostView): PostView {
  const known = seen.get(post.postId);
  const bare = post.photos.length === 0 && post.videos === 0 && !post.poster && !post.video;
  const media: Media = {
    avatar: post.avatar ?? known?.avatar ?? null,
    ...(bare && known ? { photos: known.photos, videos: known.videos, poster: known.poster, video: known.video }
      : { photos: post.photos, videos: post.videos, poster: post.poster ?? known?.poster ?? null, video: post.video ?? known?.video ?? null }),
  };
  seen.delete(post.postId);
  seen.set(post.postId, media);
  if (seen.size > STEADY_POSTS) seen.delete(seen.keys().next().value!);
  return known ? { ...post, ...media } : post;
}

/** A notification without a post body, such as "Ana and 3 others liked your post". */
export function NoticeRow({ notice }: { notice: NoticeView }) {
  const open = useOpenUrl();
  const content = <>
    <span className={`notice-glyph ${notice.tone}`} aria-hidden="true">
      {notice.icon ? <svg viewBox="0 0 24 24" className="icon filled"><path d={notice.icon} /></svg> : <Icon name="bell" filled />}
    </span>
    <span className="notice-main">
      {notice.avatars.length > 0 && <span className="notice-avatars">{notice.avatars.slice(0, 6).map(src => <Avatar key={src} src={src} size={32} />)}</span>}
      <span className="notice-text" dir="auto">
        <strong>{notice.title}</strong>
        {(notice.summary || notice.time) && <> {notice.summary}{notice.time && <span className="notice-time"> · {notice.time}</span>}</>}
      </span>
      {notice.body && <span className="notice-body" dir="auto">{notice.body}</span>}
    </span>
  </>;
  return notice.url
    ? <button type="button" className="notification row-press" onClick={() => open(notice.url!)}>{content}</button>
    : <div className="notification">{content}</div>;
}

export function PersonRow({ person }: { person: Person }) {
  const open = useOpenUrl();
  return <button type="button" className="person row-press" onClick={() => open(profileUrl(person.handle))}>
    <Avatar src={person.avatar} name={person.name} />
    <span className="person-main">
      <span className="post-head"><strong>{person.name}</strong>{person.verified && <Verified />}</span>
      <span className="post-meta">@{person.handle}</span>
      {person.description && <span className="person-bio" dir="auto">{person.description}</span>}
    </span>
  </button>;
}

/** How far below the screen the end of a list starts the next page, as X's app does before the end shows. */
const AHEAD_PX = 1600;

/**
 * The end of a list. As in X's app, the next page loads by itself when the end comes within
 * `AHEAD_PX` of the screen: the page module scrolls X's page to its end, and a spinner shows while
 * it runs. It loads again while the end stays near, and stops at X's end. `after` is the key of the
 * last row read from this page, or null while the screen is not fresh or the list is empty: then
 * nothing loads, since there is no row to load after. A call that ran out of time loads again only
 * once the list ends somewhere else, and a failure waits for Try again, so it never loops against X.
 */
export function ShowMore({ after, busy = false, context }: { after: string | null; busy?: boolean; context?: string }) {
  const more = useLoadMore("loadMore", { after, context });
  const [near, setNear] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const { state, load } = more;

  useEffect(() => {
    const node = end.current;
    if (!node) return;
    const seen = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting),
      { root: node.closest(".screen"), rootMargin: `0px 0px ${AHEAD_PX}px 0px` });
    seen.observe(node);
    return () => seen.disconnect();
  }, []);

  // Nothing loads while the page reloads, which would fail against a page that is not there yet.
  useEffect(() => {
    if (near && after !== null && state === "idle" && !busy && document.visibilityState === "visible") load();
  }, [near, after, state, busy, load]);

  return <div className="more" ref={end}>
    {state === "done" && <p className="more-note" role="status">You're all caught up for now.</p>}
    {state === "failed" && <p className="more-note" role="alert">Couldn't load more posts.</p>}
    {state === "loading" && <span className="spinner more-spinner" role="status" aria-label="Loading more posts" />}
    {state === "failed" && <button type="button" className="button secondary" disabled={after === null} onClick={load}>Try again</button>}
  </div>;
}

/** The last key of a list read from this page, as `ShowMore` loads after it; null while not `fresh`. */
export function lastKey(fresh: boolean, ...orders: (readonly string[] | undefined)[]): string | null {
  if (!fresh) return null;
  const order = orders.find(keys => keys && keys.length > 0);
  return order ? order[order.length - 1]! : null;
}

/** Each cell of X's media grid, about a third of the screen's width. */
const TILE_PX = 130;

/**
 * X's media grid, as search Media and profile Media show it: a photo opens the photo viewer, a
 * video opens its post, where it plays on X. Only the rows near the screen are drawn.
 */
export function TileGrid({ items }: { items: WatchValue<unknown, MediaTile | null> }) {
  const { records } = items;
  const renderItem = useCallback((key: string) => {
    const tile = records[key];
    return tile ? <Tile tile={tile} /> : null;
  }, [records]);
  return <MediaCells id="tiles" keys={items.order} renderItem={renderItem} />;
}

/** A virtual grid of three square cells per row. */
export function MediaCells({ id, keys, renderItem }: { id: string; keys: readonly string[]; renderItem(key: string): ReactNode }) {
  return <VirtualList id={id} className="media-grid virtual" keys={keys} columns={3} gap={2} estimateHeight={TILE_PX} renderItem={renderItem} />;
}

const Tile = memo(function Tile({ tile }: { tile: MediaTile }) {
  const open = useOpenUrl();
  const post = `${ORIGIN}/${tile.handle}/status/${tile.postId}`;
  return <button type="button" className="media-tile" aria-label={`${tile.kind === "photo" ? "Photo" : "Video"} by @${tile.handle}`}
    onClick={() => open(tile.kind === "photo" ? `${post}/photo/${tile.index}` : post)}>
    {tile.image ? <FadeImage src={tile.image} width={1} height={1} /> : <span className="media-tile-video"><Icon name="play" filled /></span>}
    {tile.kind === "video" && tile.image && <span className="media-tile-play" aria-hidden="true"><Icon name="play" filled /></span>}
  </button>;
});
