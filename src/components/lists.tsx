import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useEntity, useGenesis, useLoadMore, VirtualList, type WatchValue } from "@nirvanacp/sdk/react";
import { ORIGIN, profileUrl, type FeedItem, type MediaTile, type NoticeView, type Person, type PostView } from "../model";
import { useHeldFeed } from "../feed-hold";
import { applyRules, rulesFor, type ListKind } from "../customize";
import { useSettings } from "../settings";
import { Avatar, FadeImage, useOpenUrl } from "../ui/frame";
import { Icon, Verified } from "../ui/icons";
import { tap } from "../ui/press";
import { useSettled } from "../ui/scroll-idle";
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
  /** Which display rules apply (see `src/customize.ts`): none to a list the person saved or liked. */
  kind: ListKind;
}

function HeldList({ items: latest, actionable, list, kind, persist = false, pill = false, exact = false }: FeedListProps) {
  const id = "feed:" + list;
  // X's changes reach the rows once the list is still: none while a finger is down or a fling runs.
  const items = useSettled(latest, list);
  const feed = useHeldFeed(id, items, persist, exact);
  const genesis = useGenesis();
  const [settings] = useSettings();
  const rules = useMemo(() => rulesFor(kind, settings), [kind, settings]);
  // Filtered once per change of the list, before it, so a hidden post takes no room and no row is
  // measured for it; the row being read stays.
  const { anchorKey } = feed;
  const keys = useMemo(() => applyRules(feed.order, rules, key => {
    const item = genesis.entities.get<FeedItem>("item", key);
    return item?.kind === "post" ? item.post : undefined;
  }, anchorKey()), [feed.order, rules, genesis, anchorKey]);
  // Each row reads its own fields from the list's rows, so `renderItem` stays the same function and
  // a change draws only the rows it changed, not every row the list has drawn.
  const rows = useListRows(id, items, actionable);
  const renderItem = useCallback((key: string) => <ListRow rows={rows} rowKey={key} />, [rows]);
  const top = useRef<HTMLDivElement>(null);
  return <div ref={feed.host}>
    <div ref={top} aria-hidden="true" />
    {pill && feed.newer > 0 && <button type="button" className="newer-pill" onClick={feed.toTop}>
      <Icon name="up" /> New posts
    </button>}
    <VirtualList id={id} className="feed virtual" keys={keys} estimateHeight={240} renderItem={renderItem} recycle />
    <GoUp top={top} onTop={feed.toTop} hidden={pill && feed.newer > 0} />
  </div>;
}

/**
 * A post's text as one list read it: a list row shows X's excerpt and short time, while the post's
 * own page reads the whole text and the long time into the same entity.
 */
export type ListText = Pick<PostView, "parts" | "textState" | "time">;

/** The fields of a post that belong to the list that read it: its note, its place on that page and its text. */
interface ListFields { context: { text: string; url: string | null } | null; at: number | null; text: ListText | null }

/**
 * Each post's text as any list last read it, by post id, at most `STEADY_POSTS` posts. A row whose
 * own list has no text for it, such as a row its list holds after X's page dropped it, draws this.
 */
const listTexts = new Map<string, ListText>();

/** The post records a post's own page read: their whole text and long time never reach a list row. */
const detailReads = new WeakSet<PostView>();

/** Marks the record of the post a post page shows, so no list row draws its text. */
export const markDetailRead = (post: PostView) => { detailReads.add(post); };

/** Shown when no list read a post's text and only its own page did. */
const NO_LIST_TEXT: ListText = { parts: [], textState: "unavailable", time: "" };

/**
 * A post's text as a list read it, also kept for any list's later rows; null when X showed none,
 * so an earlier read's text stays.
 */
export function listText(post: PostView): ListText | null {
  if (post.textState === "unavailable") return null;
  const text = { parts: post.parts, textState: post.textState, time: post.time };
  listTexts.delete(post.postId);
  listTexts.set(post.postId, text);
  if (listTexts.size > STEADY_POSTS) listTexts.delete(listTexts.keys().next().value!);
  return text;
}

/** The list's own fields of a row's record, null for a notice or no record. */
function listFields(item: FeedItem | null | undefined, before: ListFields | undefined): ListFields | null {
  if (item?.kind !== "post") return null;
  const read = listText(item.post);
  // The same text keeps its object, so the row's memo holds while other rows change.
  const same = read && before?.text && read.parts === before.text.parts && read.textState === before.text.textState && read.time === before.text.time;
  return { context: item.post.context, at: item.post.at, text: same ? before!.text : read ?? before?.text ?? null };
}

/** A row as its list draws it: its own fields, and whether X's page holds it and it can be acted on. */
interface RowView { fields: ListFields | null; here: boolean; actionable: boolean }

/**
 * A held list's rows: each row's list fields as this list last read them, kept for rows X's page
 * has since dropped and across a remount (Back and a tab switch draw the held rows again while X's
 * page holds only its first screen). The entity store holds the newest record from any list, so a
 * row takes these from its own list. Each row subscribes to its own key and is told only when its
 * own view changes; nothing copies the whole list per change.
 */
class ListRows {
  private readonly fields = new Map<string, ListFields>();
  private onPage = new Set<string>();
  private actionable = false;
  private readonly views = new Map<string, RowView>();
  private readonly listeners = new Map<string, Set<() => void>>();
  /** Rows whose view changed since the list last told its rows: all of them after `actionable` flips. */
  private changed = new Set<string>();
  private all = false;
  private readOrder: readonly string[] | null = null;
  private readRecords: unknown = null;

  /** Reads the list's newest page into the rows; the rows hear of it at `notify`. */
  read(items: WatchValue<unknown, FeedItem | null>, actionable: boolean): void {
    if (actionable !== this.actionable) { this.actionable = actionable; this.all = true; }
    if (items.order === this.readOrder && items.records === this.readRecords) return;
    this.readOrder = items.order;
    this.readRecords = items.records;
    const onPage = new Set(items.order);
    // A row X's page no longer holds cannot be acted on there: its place on X's page is gone.
    for (const key of this.onPage) if (!onPage.has(key)) this.changed.add(key);
    for (const key of items.order) {
      const before = this.fields.get(key);
      const fields = listFields(items.records[key], before);
      if (fields && !sameFields(fields, before)) { this.fields.set(key, fields); this.changed.add(key); }
      if (!this.onPage.has(key)) this.changed.add(key);
    }
    this.onPage = onPage;
  }

  /** Tells each row whose view changed since the last call. */
  notify(): void {
    const keys = this.all ? [...this.listeners.keys()] : [...this.changed];
    if (this.all) this.views.clear();
    else for (const key of keys) this.views.delete(key);
    this.all = false;
    this.changed = new Set();
    for (const key of keys) this.listeners.get(key)?.forEach(listener => listener());
  }

  view(key: string): RowView {
    let view = this.views.get(key);
    if (!view) {
      const here = this.onPage.has(key);
      view = { fields: this.fields.get(key) ?? null, here, actionable: this.actionable && here };
      this.views.set(key, view);
    }
    return view;
  }

  subscribe(key: string, listener: () => void): () => void {
    let set = this.listeners.get(key);
    if (!set) this.listeners.set(key, set = new Set());
    set.add(listener);
    return () => {
      set!.delete(listener);
      if (set!.size === 0) { this.listeners.delete(key); this.views.delete(key); }
    };
  }
}

const sameFields = (a: ListFields, b: ListFields | undefined) => b !== undefined && a.text === b.text && a.at === b.at
  && a.context?.text === b.context?.text && a.context?.url === b.context?.url;

/** Each held list's rows, as long as the list's rows are held (`MAX_LISTS` in feed-hold). */
const keptRows = new Map<string, ListRows>();
const KEPT_LISTS = 16;

function useListRows(list: string, items: WatchValue<unknown, FeedItem | null>, actionable: boolean): ListRows {
  const rows = useMemo(() => {
    const kept = keptRows.get(list) ?? new ListRows();
    keptRows.delete(list);
    keptRows.set(list, kept);
    if (keptRows.size > KEPT_LISTS) keptRows.delete(keptRows.keys().next().value!);
    return kept;
  }, [list]);
  // Read during the render, so rows drawn in it see the page; told after it, so rows it skipped redraw.
  rows.read(items, actionable);
  useLayoutEffect(() => { rows.notify(); });
  return rows;
}

/** One row of a held list: draws again only when its own record or its own list fields change. */
const ListRow = memo(function ListRow({ rows, rowKey }: { rows: ListRows; rowKey: string }) {
  const subscribe = useCallback((listener: () => void) => rows.subscribe(rowKey, listener), [rows, rowKey]);
  const view = useSyncExternalStore(subscribe, () => rows.view(rowKey));
  const { fields, here, actionable } = view;
  return <FeedRow id={rowKey} actionable={actionable} onPage={here}
    context={fields?.context?.text ?? null} contextUrl={fields?.context?.url ?? null} at={fields?.at ?? null}
    text={fields?.text ?? null} />;
});

interface FeedRowProps {
  id: string; actionable: boolean;
  /** Whether X's page holds the row, when its list knows; omitted, the row counts as on the page (see `PostRow`). */
  onPage?: boolean;
  /** The list's own note ("Pinned", "Ana reposted") and place on its page, never another list's. */
  context?: string | null; contextUrl?: string | null; at?: number | null;
  /** The list's own read of the text, so the post's page never puts its whole text in the row. */
  text?: ListText | null;
}

/**
 * One row of a list of posts and notifications. The shared fields (counts, author, media) come
 * from the record the applet keeps for the post, so a change to another row, or to the list around
 * it, does not draw this one again; the note, the place on X's page and the text come from the
 * row's own list, since the post's own page files its whole text under the same key.
 */
export const FeedRow = memo(function FeedRow({ id, actionable, onPage, context = null, contextUrl = null, at = null, text = null }: FeedRowProps) {
  const item = useSettled(useEntity<FeedItem | null>("item", id), id);
  const shared = item?.kind === "post" ? shownPost(item.post, id) : item === null ? shownPost(null, id) : null;
  // Text only from a list read: this list's, else any list's, else the record itself when a list
  // filed it with text (its own, which `steady` keeps). A record the post's own page filed, or a
  // kept cell whose text could come from one, never gives its text to a row.
  const own = text ?? listTexts.get(id)
    ?? (item?.kind === "post" && !detailReads.has(item.post) && item.post.textState !== "unavailable" ? null : NO_LIST_TEXT);
  const post = useMemo(() => shared && {
    ...shared, ...own, at, context: context === null ? null : { text: context, url: contextUrl },
  }, [shared, own, at, context, contextUrl]);
  return post ? <PostRow post={post} actionable={actionable} onPage={onPage} /> : item?.kind === "notice" ? <NoticeRow notice={item.notice} /> : null;
});

/** How far down, in screens, scrolling up shows the go-up button. */
const GO_UP_SCREENS = 3;
/** How long after the reader's last touch a scroll still counts as theirs, while a fling runs. */
const FLING_MS = 1500;

/**
 * X's round go-up button: far down a list, scrolling up shows it above the compose button. `top`
 * marks the list's top: an observer tells when it is more than `GO_UP_SCREENS` screens above the
 * screen, and only then does the button follow the scroll's direction, so the first screens of a
 * list run no scroll handler for it.
 */
function GoUp({ top, onTop, hidden }: { top: React.RefObject<HTMLDivElement | null>; onTop(): void; hidden: boolean }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const mark = top.current;
    const scroller = mark?.closest<HTMLElement>(".screen");
    if (!mark || !scroller) return;
    let last = scroller.scrollTop;
    // Only the reader's own scrolls count: a held list putting its row back also scrolls.
    let touchedAt = -Infinity;
    const touched = () => { touchedAt = performance.now(); };
    const onScroll = () => {
      const now = scroller.scrollTop;
      const own = performance.now() - touchedAt < FLING_MS;
      if (own && now < last - 4) setShown(true);
      else if (own && now > last + 4) setShown(false);
      last = now;
    };
    const touchEvents = ["touchstart", "touchmove", "touchend"] as const;
    for (const name of touchEvents) scroller.addEventListener(name, touched, { passive: true });
    let following = false;
    const follow = (far: boolean) => {
      if (far === following) return;
      following = far;
      if (far) {
        last = scroller.scrollTop;
        scroller.addEventListener("scroll", onScroll, { passive: true });
      } else {
        setShown(false);
        scroller.removeEventListener("scroll", onScroll);
      }
    };
    // The screen reaches `GO_UP_SCREENS` screens up: the top mark above that reach is far down. A
    // mark below the screen, as under a header taller than the screen, is near the top.
    const reach = new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      if (entry) follow(!entry.isIntersecting && !!entry.rootBounds && entry.boundingClientRect.top < entry.rootBounds.top);
    }, { root: scroller, rootMargin: `${GO_UP_SCREENS * 100}% 0px 0px 0px` });
    reach.observe(mark);
    return () => {
      reach.disconnect();
      scroller.removeEventListener("scroll", onScroll);
      for (const name of touchEvents) scroller.removeEventListener(name, touched);
    };
  }, [top]);
  if (!shown || hidden) return null;
  return <button type="button" className="go-up" aria-label="Go to top" onClick={() => { setShown(false); onTop(); }}>
    <Icon name="up" />
  </button>;
}

/** Each post as it was last shown, with the richest avatar, media and text seen, at most `STEADY_POSTS` posts. */
const seen = new Map<string, PostView>();
const STEADY_POSTS = 2000;

/** Forgets the avatars and media seen per post when the account signs out. */
export const forgetSeenMedia = () => { seen.clear(); steadied = new WeakMap(); listTexts.clear(); keptRows.clear(); };

/**
 * The post a row draws: its record with the avatar, media and text it had before. While X recycles
 * the cells of posts far from its own scroll position, as it does when the next page loads, a read
 * can find a post without its avatar, text or media, and a kept record holds that last read. A post
 * never loses them on X, so an empty read keeps what an earlier read found. A cell X has not filled
 * reads as a null record (`readPost`); the row then draws the post as it was last shown, or nothing.
 */
export function shownPost(post: PostView | null | undefined, id: string): PostView | null {
  if (post) return steady(post);
  return post === null ? seen.get(id) ?? null : null;
}

function steady(post: PostView): PostView {
  let shown = steadied.get(post);
  if (!shown) steadied.set(post, shown = merge(post));
  return shown;
}

/** The post each read was shown as, so an unchanged read keeps its row's memo. */
let steadied = new WeakMap<PostView, PostView>();

function merge(post: PostView): PostView {
  const known = seen.get(post.postId);
  const bare = post.photos.length === 0 && post.videos === 0 && !post.poster && !post.video;
  const shown: PostView = !known ? post : {
    ...post,
    avatar: post.avatar ?? known.avatar,
    ...(bare ? { photos: known.photos, videos: known.videos, poster: known.poster, video: known.video }
      : { poster: post.poster ?? known.poster, video: post.video ?? known.video }),
    ...(post.textState === "unavailable" && known.textState !== "unavailable" ? { parts: known.parts, textState: known.textState } : {}),
  };
  seen.delete(post.postId);
  seen.set(post.postId, shown);
  if (seen.size > STEADY_POSTS) seen.delete(seen.keys().next().value!);
  return shown;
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
    ? <button type="button" className="notification row-press" {...tap(() => open(notice.url!))}>{content}</button>
    : <div className="notification">{content}</div>;
}

export const PersonRow = memo(function PersonRow({ person }: { person: Person }) {
  const open = useOpenUrl();
  return <button type="button" className="person row-press" {...tap(() => open(profileUrl(person.handle)))}>
    <Avatar src={person.avatar} name={person.name} />
    <span className="person-main">
      <span className="post-head"><strong>{person.name}</strong>{person.verified && <Verified />}</span>
      <span className="post-meta">@{person.handle}</span>
      {person.description && <span className="person-bio" dir="auto">{person.description}</span>}
    </span>
  </button>;
});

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
  return <VirtualList id={id} className="media-grid virtual" keys={keys} columns={3} gap={2} estimateHeight={TILE_PX} renderItem={renderItem} recycle />;
}

const Tile = memo(function Tile({ tile }: { tile: MediaTile }) {
  const open = useOpenUrl();
  const post = `${ORIGIN}/${tile.handle}/status/${tile.postId}`;
  return <button type="button" className="media-tile" aria-label={`${tile.kind === "photo" ? "Photo" : "Video"} by @${tile.handle}`}
    {...tap(() => open(tile.kind === "photo" ? `${post}/photo/${tile.index}` : post))}>
    {tile.image ? <FadeImage src={tile.image} width={1} height={1} /> : <span className="media-tile-video"><Icon name="play" filled /></span>}
    {tile.kind === "video" && tile.image && <span className="media-tile-play" aria-hidden="true"><Icon name="play" filled /></span>}
  </button>;
});
