import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Genesis } from "@nirvanacp/sdk";
import { useEntity, useGenesis, useRouter, useStore, VirtualList, type CurrentScreen, type WatchValue } from "@nirvanacp/sdk/react";
import { searchUrl, type MediaTile, type Person as PersonView, type PostView } from "../model";
import { toView } from "../legacy";
import { PersonRow, shownPost, TileGrid } from "../components/lists";
import { PostRow } from "../components/post";
import { EmptyNotice } from "../components/states";
import { PageScroller, RefreshButton, Segments, TopBar, useOpenUrl } from "../ui/frame";
import { Icon } from "../ui/icons";
import { tap } from "../ui/press";
import { FeedSkeleton, GridSkeleton, PeopleSkeleton, TrendsSkeleton } from "../ui/skeletons";
import { LateError, LoadError, useLate, useRefreshFailed, useSawLoading } from "../ui/states";
import { useRoute } from "../screen";
import { useSettled } from "../ui/scroll-idle";
import type { SearchFeed, SearchSnapshot } from "../data/search.ts";
import type { Store } from "../data/index.ts";
import { COPY, useAppData } from "../view/renderer.ts";
import { FEEDS, normQuery, productOf, searchKey } from "../shared/feeds.ts";
import { ORIGIN } from "../shared/links.ts";
import { tilesOf } from "../shared/media.ts";
import type { Person, Row, Trend } from "../shared/types.ts";

const SEARCH_TABS = [{ id: "", label: "Top" }, { id: "live", label: "Latest" }, { id: "user", label: "People" }, { id: "media", label: "Media" }];

/** A search that showed nothing this long loads its URL, once. */
const FALLBACK_MS = 4000;
/** How long clicking X's own result tab may take. */
const TAB_MS = 4000;
/** Load more starts this far before the end of the list. */
const AHEAD_PX = 1600;

/**
 * Explore's trends, and search and hashtag results, from the data layer in the primary context. A
 * search moves X's page inside its document; one load of the URL follows when nothing arrives.
 */
export function ExploreScreen(_: { screen: CurrentScreen }) {
  const { navigate } = useRouter();
  const route = useRoute();
  const url = new URL(route.url || `${ORIGIN}/explore`);
  const hashtag = url.pathname.startsWith("/hashtag/") ? decodeURIComponent(url.pathname.slice("/hashtag/".length)) : null;
  const query = url.pathname === "/search" ? url.searchParams.get("q") ?? "" : hashtag ? `#${hashtag}` : "";
  const tab = url.searchParams.get("f") ?? "";
  /** The shown results have rows: X's page has the search in hand. */
  const showing = useRef(false);
  const [draft, setDraft] = useState(query);
  const field = useRef<HTMLInputElement>(null);
  // A search opened elsewhere, or Back to another one, shows its words unless the person is typing.
  useEffect(() => {
    if (document.activeElement !== field.current) setDraft(query);
  }, [query]);

  const search = (value: string) => {
    const text = value.trim();
    if (text) navigate({ url: searchUrl(text, tab || undefined), mode: query ? "replace" : "push" });
  };

  return <>
    {/* The page key changes with the query, so each search starts at the top. */}
    {!query ? <Trends key="trends" header={topBar} />
      : <Results key={resultsKey(url)} url={url.href} query={query} hashtag={hashtag} tab={tab} showing={showing}
        header={bar => <>
          {topBar(bar)}
          <Segments label="Result type" active={tab} options={SEARCH_TABS.map(option => ({
            // While X's page still loads the search, a move inside its document can be lost with that
            // document: until results show, the tab loads its URL, so a tap during the skeleton counts.
            ...option, go: () => {
              const target = searchUrl(query, option.id || undefined);
              const inside = route.status === "ready" && showing.current;
              if (!inside) wholeLoads.add(resultsKey(new URL(target)));
              navigate({ url: target, mode: "replace", ...(inside ? {} : { sameDocument: false }) });
            },
          }))} />
        </>} />}
  </>;

  // A function, not a component: the field keeps its focus across renders.
  function topBar(bar: ReactNode) {
    return <TopBar back={!!query} actions={bar}>
      <form role="search" className="search-form" onSubmit={event => { event.preventDefault(); search(draft); }}>
        <label className="search-field">
          <Icon name="search" />
          <span className="visually-hidden">Search X</span>
          <input type="search" inputMode="search" enterKeyHint="search" autoCapitalize="off" autoComplete="off" autoCorrect="off"
            ref={field} placeholder="Search" value={draft} onChange={event => setDraft(event.target.value)} />
        </label>
      </form>
    </TopBar>;
  }
}

type HeaderOf = (refresh: ReactNode) => ReactNode;

/** Explore's start page: the trends, kept from the last visit until X's page sends fresh ones. */
function Trends({ header }: { header: HeaderOf }) {
  const data = useAppData();
  const snap = useStore(data.explore.trends);
  const fadeIn = useSawLoading(snap.items.length === 0);
  const refresh = data.explore.refresh;
  const bar = <RefreshButton busy={snap.refreshing} onRefresh={refresh} />;
  return <>
    {header(bar)}
    {snap.items.length > 0 ? <PageScroller busy={snap.refreshing} onRefresh={refresh}>
      <section aria-label="Trends" className={fadeIn ? "reveal" : undefined}>
        <h2 className="section-title">Trends for you</h2>
        {snap.items.map(trend => <TrendRow key={trend.name.toLowerCase()} trend={trend} />)}
      </section>
    </PageScroller>
      : snap.status === "ready" ? <PageScroller busy={snap.refreshing} onRefresh={refresh}>
        <EmptyNotice title="Nothing to explore"><p>Trends show up here.</p></EmptyNotice>
      </PageScroller>
      : snap.status === "error" ? <LoadError error={null} site="X" />
      : <TrendsSkeleton />}
  </>;
}

/** Top, Latest, People or Media for a search or a hashtag. */
function Results({ url, query, hashtag, tab, header, showing }: {
  url: string; query: string; hashtag: string | null; tab: string; header: HeaderOf; showing: { current: boolean };
}) {
  const data = useAppData();
  const genesis = useGenesis();
  const product = hashtag ? "Top" : productOf(tab || null);
  const people = product === "People";
  const feed: SearchFeed = people ? FEEDS.searchPeople : FEEDS.search;
  const key = people ? normQuery(query) : hashtag ? searchKey({ hashtag }) : searchKey({ query, product });
  const store = (people ? data.search.people(key) : data.search.results(key)) as Store<SearchSnapshot<Row | Person>>;
  if (!people) bridgePosts(genesis, store as Store<SearchSnapshot<Row>>);
  const snap = useStore(store);
  const route = useRoute();
  showing.current = snap.items.length > 0;
  useLoadFallback(feed, key, url, snap.status !== "loading" || snap.items.length > 0);

  const refresh = data.search.refresh;
  const bar = <RefreshButton busy={snap.refreshing} onRefresh={refresh} />;
  const fadeIn = useSawLoading(snap.items.length === 0);
  const empty = snap.status === "ready" && snap.complete && snap.items.length === 0;
  const load = () => data.search.loadMore(feed, key);
  const late = useLate(!empty && snap.items.length === 0 && snap.status !== "error", `${feed}:${key}`);
  useRefreshFailed(snap.refreshFailed, COPY.refreshFailed);
  return <>
    {header(bar)}
    {empty ? <PageScroller busy={snap.refreshing} onRefresh={refresh}>
      {/* A fixed title, the query in the body at most two lines (X-19). */}
      <EmptyNotice title={people ? "No people found" : "No results"}><p className="empty-query">Nothing on X matches “{query}”.</p><p>Try searching for something else.</p></EmptyNotice>
    </PageScroller>
      : snap.items.length === 0 ? (snap.status === "error" ? <LoadError error={null} site="X" />
        : late.late ? <LateError onRetry={late.retry} />
        : people ? <PeopleSkeleton /> : product === "Media" ? <GridSkeleton /> : <FeedSkeleton label="Searching" />)
      : <PageScroller busy={snap.refreshing} onRefresh={refresh}>
        <div className={fadeIn ? "reveal" : undefined}>
          {people ? <PeopleList id={`people:${key}`} people={snap.items as readonly Person[]} />
            : product === "Media" ? <Tiles rows={snap.items as readonly Row[]} />
            : <PostList id={`results:${key}`} rows={snap.items as readonly Row[]} actionable={route.signedIn === true && snap.status === "ready"} />}
          <More snap={snap} load={load} />
        </div>
      </PageScroller>}
  </>;
}

/** A results page by its path, query and tab: what the screen keys `Results` by. */
function resultsKey(url: URL): string {
  return `${url.pathname}?${url.searchParams.get("q") ?? ""}&${url.searchParams.get("f") ?? ""}`;
}

/** Results pages a tab loaded as a whole document, so their load fallback is already spent. */
const wholeLoads = new Set<string>();

/**
 * After a search moved X's page inside its document: when nothing for its key arrived within 4 s,
 * loads the URL once, replacing the entry.
 */
function useLoadFallback(feed: SearchFeed, key: string, url: string, arrived: boolean) {
  const data = useAppData();
  const genesis = useGenesis();
  const { navigate } = useRouter();
  useEffect(() => {
    if (arrived) return;
    const timer = setTimeout(() => {
      if (!data.search.takeFallback(feed, key)) return;
      // A tab that loaded its URL is already the one load: loading it again would restart X's page.
      if (wholeLoads.delete(resultsKey(new URL(url)))) return;
      // X's own result tab first, inside the document; the URL is loaded only when that fails.
      const load = () => navigate({ url, context: "primary", mode: "replace", sameDocument: false });
      genesis.context("primary").invoke("searchTab", { url }, { deadlineMs: TAB_MS })
        .then(result => { if (result.outcome !== "observed" || (result.value as { clicked?: boolean } | undefined)?.clicked === false) load(); }, load);
    }, FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [data, navigate, feed, key, url, arrived]);
}

function PostList({ id, rows, actionable }: { id: string; rows: readonly Row[]; actionable: boolean }) {
  // Each post once: a repeat key would draw one post twice.
  const keys = useMemo(() => [...new Set(rows.map(row => row.post.id))], [rows]);
  // Rows change or reorder only while the list is still, so a tap opens the row it pressed.
  const shown = useSettled(keys, id);
  const renderItem = useCallback((key: string) => <ResultRow id={key} actionable={actionable} />, [actionable]);
  return <VirtualList id={id} className="feed" keys={shown} estimateHeight={240} renderItem={renderItem} recycle />;
}

function PeopleList({ id, people }: { id: string; people: readonly Person[] }) {
  const shown = useSettled(people, id);
  const { keys, records } = useMemo(() => {
    const records: Record<string, PersonView> = {};
    const keys: string[] = [];
    for (const person of shown) {
      const key = person.id || person.handle.toLowerCase();
      if (records[key]) continue;
      keys.push(key);
      records[key] = {
        handle: person.handle, name: person.name, avatar: person.avatar, verified: person.verified,
        description: person.bio.map(part => part.text).join(""),
      };
    }
    return { keys, records };
  }, [shown]);
  const renderItem = useCallback((key: string) => {
    const found = records[key];
    return found ? <PersonRow person={found} /> : null;
  }, [records]);
  return <section aria-label="People">
    <VirtualList id={id} keys={keys} estimateHeight={88} renderItem={renderItem} recycle />
  </section>;
}

/** X's media grid, derived from the result rows. */
function Tiles({ rows }: { rows: readonly Row[] }) {
  const items = useMemo((): WatchValue<unknown, MediaTile | null> => {
    const records: Record<string, MediaTile> = {};
    const order: string[] = [];
    for (const tile of tilesOf(rows)) {
      order.push(tile.key);
      records[tile.key] = { handle: tile.handle, postId: tile.postId, kind: tile.kind, index: tile.index, image: tile.image };
    }
    return {
      status: "ready", idle: false, stale: false, value: null, order, records, error: null, truncated: false, complete: undefined,
      view: null, updatedAt: null, bound: true,
    };
  }, [rows]);
  return <TileGrid items={useSettled(items, "tiles")} />;
}

/** The end of a list: loads more as it nears the screen, says when X has no more. */
function More({ snap, load }: { snap: SearchSnapshot<unknown>; load(): void }) {
  const end = useRef<HTMLDivElement>(null);
  const latest = useRef({ snap, load });
  latest.current = { snap, load };
  useEffect(() => {
    const node = end.current;
    if (!node) return;
    const seen = new IntersectionObserver(([entry]) => {
      const { snap: now, load: run } = latest.current;
      if (entry.isIntersecting && now.status === "ready" && !now.complete && !now.loadingMore && !now.moreFailed) run();
    }, { root: node.closest(".screen"), rootMargin: `0px 0px ${AHEAD_PX}px 0px` });
    seen.observe(node);
    return () => seen.disconnect();
  }, []);
  return <div className="more" ref={end}>
    {snap.loadingMore && <span className="spinner more-spinner" role="status" aria-label="Loading more" />}
    {snap.moreFailed && !snap.loadingMore && <div className="more-note" role="alert">
      <p>{COPY.moreFailed}</p>
      <button type="button" className="button secondary" onClick={load}>Try again</button>
    </div>}
    {snap.complete && snap.items.length > 0 && !snap.moreFailed && <p className="more-note" role="status">{COPY.end}</p>}
  </div>;
}

/** A search result, read from the record the applet keeps for it, so another row's change does not draw it. */
const ResultRow = memo(function ResultRow({ id, actionable }: { id: string; actionable: boolean }) {
  const post = shownPost(useSettled(useEntity<PostView | null>("post", id), id), id);
  return post ? <PostRow post={post} actionable={actionable} /> : null;
});

/**
 * Files each shown row as the `post` entity the result row reads, after every flush and before
 * React draws it. One subscription per store, for the life of the applet.
 */
const bridged = new WeakSet<object>();
function bridgePosts(genesis: Genesis, store: Store<SearchSnapshot<Row>>) {
  if (bridged.has(store)) return;
  bridged.add(store);
  const put = new Map<string, unknown>();
  const sync = () => {
    for (const row of store.getSnapshot().items) {
      const view = toView(row);
      if (put.get(row.post.id) === view) continue;
      put.set(row.post.id, view);
      genesis.entities.put("post", row.post.id, view, Date.now());
    }
  };
  sync();
  store.subscribe(sync);
}

/** A trend opens its search; X's own row carries no link and is never clicked. */
function TrendRow({ trend }: { trend: Trend }) {
  const open = useOpenUrl();
  return <button type="button" className="trend row-press" {...tap(() => open(`${ORIGIN}/search?q=${encodeURIComponent(trend.query)}&src=trend_click`, "absent"))}>
    {trend.context && <span className="post-meta">{trend.context}</span>}
    <strong dir="auto">{trend.name}</strong>
    {trend.meta && <span className="post-meta">{trend.meta}</span>}
  </button>;
}
