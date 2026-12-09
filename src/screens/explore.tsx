import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useEntity, useRouter, useScreenData, VirtualList, type CurrentScreen, type ScreenWatch, type WatchValue } from "@nirvanacp/sdk/react";
import { searchUrl, type MediaTile, type Person, type PostView, type Trend } from "../model";
import { lastKey, PersonRow, ShowMore, shownPost, TileGrid } from "../components/lists";
import { PostRow } from "../components/post";
import { EmptyNotice, InlineError } from "../components/states";
import { PageScroller, RefreshButton, Segments, TopBar, useOpenUrl } from "../ui/frame";
import { Icon } from "../ui/icons";
import { tap } from "../ui/press";
import { FeedSkeleton, GridSkeleton, PeopleSkeleton, TrendsSkeleton } from "../ui/skeletons";
import { LoadError, useSawLoading } from "../ui/states";
import { busyOf, keptAfterError, readFrom, screenWatch, useRoute, useScreenWatch } from "../screen";
import { useSettled } from "../ui/scroll-idle";

const SEARCH_TABS = [{ id: "", label: "Top" }, { id: "live", label: "Latest" }, { id: "user", label: "People" }, { id: "media", label: "Media" }];

const watch = (reader: string, options: Omit<ScreenWatch, "id" | "spec" | "when"> = {}) => screenWatch("explore", reader, options);
const EMPTY = watch("empty", { required: false });
/** The watches of each section: only what the section on screen shows is read. */
const SECTIONS: Record<string, Record<string, ScreenWatch>> = {
  trends: { trends: watch("dom.trends"), empty: EMPTY },
  top: { results: watch("results", { entity: { kind: "post" } }), people: watch("people", { required: false }), empty: EMPTY },
  live: { results: watch("results", { entity: { kind: "post" } }), empty: EMPTY },
  user: { people: watch("people"), empty: EMPTY },
  media: { tiles: watch("tiles"), empty: EMPTY },
};

interface Found {
  trends: WatchValue<unknown, Trend | null> | null;
  people: WatchValue<unknown, Person | null> | null;
  results: WatchValue<unknown, PostView | null> | null;
  tiles: WatchValue<unknown, MediaTile | null> | null;
}

/** Explore's trends, and search and hashtag results, in the `explore` context. */
export function ExploreScreen(_: { screen: CurrentScreen }) {
  const { navigate } = useRouter();
  const route = useRoute();
  const empty = useScreenWatch<string | null>("explore", "empty");
  const url = new URL(route.url || "https://x.com/explore");
  const query = url.pathname === "/search" ? route.params.q ?? "" : url.pathname.startsWith("/hashtag/") ? `#${route.params.tag}` : "";
  const tab = url.searchParams.get("f") ?? "";
  const [draft, setDraft] = useState(query);
  const field = useRef<HTMLInputElement>(null);
  // A search opened elsewhere, or Back to another one, shows its words unless the person is typing.
  useEffect(() => {
    if (document.activeElement !== field.current) setDraft(query);
  }, [query]);
  const section = !query ? "trends" : tab === "live" || tab === "user" || tab === "media" ? tab : "top";
  const screen = useScreenData({
    watches: SECTIONS[section]!,
    select: (values): Found | undefined => {
      // Only rows read from this page: Explore keeps its instance while its query changes.
      const own = <R,>(value: WatchValue | undefined) =>
        value && readFrom(value, route.url) && value.order.length > 0 ? value as WatchValue<unknown, R | null> : null;
      const found: Found = { trends: own(values.trends), people: own(values.people), results: own(values.results), tiles: own(values.tiles) };
      return found.trends || found.people || found.results || found.tiles ? found : undefined;
    },
    // Nothing found only when X says so with its own empty state.
    emptyWhen: values => Object.entries(values).every(([name, value]) => name === "empty" || value.order.length === 0) && values.empty?.value != null,
  });
  const { phase } = screen;
  // Rows change or reorder only while the list is still, so a tap opens the row it pressed (bug 17).
  const data = useSettled(screen.data, route.url);
  const busy = busyOf(screen, route);
  const fadeIn = useSawLoading(phase === "loading");
  const fresh = phase === "fresh";
  const kept = keptAfterError(screen, route);
  const actionable = route.signedIn === true && fresh;
  const result = useCallback((key: string) => <ResultRow id={key} actionable={actionable} />, [actionable]);
  const peopleRecords = data?.people?.records;
  const person = useCallback((key: string) => {
    const found = peopleRecords?.[key];
    return found ? <PersonRow person={found} /> : null;
  }, [peopleRecords]);

  const search = (value: string) => {
    const text = value.trim();
    if (text) navigate({ url: searchUrl(text, tab || undefined), mode: query ? "replace" : "push" });
  };

  return <>
    <TopBar back={!!query} actions={<RefreshButton busy={busy} />}>
      <form role="search" className="search-form" onSubmit={event => { event.preventDefault(); search(draft); }}>
        <label className="search-field">
          <Icon name="search" />
          <span className="visually-hidden">Search X</span>
          <input type="search" inputMode="search" enterKeyHint="search" autoCapitalize="off" autoComplete="off" autoCorrect="off"
            ref={field} placeholder="Search" value={draft} onChange={event => setDraft(event.target.value)} />
        </label>
      </form>
    </TopBar>
    {query && <Segments label="Result type" active={tab} options={SEARCH_TABS.map(option => ({
      ...option, go: () => navigate({ url: searchUrl(query, option.id || undefined), mode: "replace" }),
    }))} />}
    {phase === "error" && !data ? <LoadError error={screen.error} site="X" />
      : phase === "empty" ? <PageScroller busy={busy}>
        <EmptyNotice title={empty.value ?? (query ? `No results for “${query}”` : "Nothing to explore")}>
          <p>{query ? "Try searching for something else." : "Trends show up here."}</p>
        </EmptyNotice>
      </PageScroller>
      : !data ? (!query ? <TrendsSkeleton /> : tab === "user" ? <PeopleSkeleton /> : tab === "media" ? <GridSkeleton /> : <FeedSkeleton label="Searching" />)
      : <PageScroller busy={busy}>
        {kept && <InlineError>{route.status === "error" ? "Couldn't refresh. Showing the last copy." : "Some results couldn't be read."}</InlineError>}
        <div className={fadeIn ? "reveal" : undefined}>
          {data.trends && <section aria-label="Trends">
            {!query && <h2 className="section-title">Trends for you</h2>}
            {data.trends.order.map(key => data.trends!.records[key] && <TrendRow key={key} trend={data.trends!.records[key]!} />)}
          </section>}
          {data.people && <section aria-label="People">
            {tab !== "user" && <h2 className="section-title">People</h2>}
            <VirtualList id={`people:${route.url}`} keys={data.people.order} estimateHeight={88} renderItem={person} recycle />
          </section>}
          {data.results && <VirtualList id={`results:${route.url}`} className="feed" keys={data.results.order} estimateHeight={240} renderItem={result} recycle />}
          {data.tiles && <TileGrid items={data.tiles} />}
          {query && <ShowMore busy={busy} after={lastKey(fresh, data?.results?.order, data?.people?.order, data?.tiles?.order)} />}
        </div>
      </PageScroller>}
  </>;
}

/** A search result, read from the record the applet keeps for it, so another row's change does not draw it. */
const ResultRow = memo(function ResultRow({ id, actionable }: { id: string; actionable: boolean }) {
  const post = shownPost(useSettled(useEntity<PostView | null>("post", id), id), id);
  return post ? <PostRow post={post} actionable={actionable} /> : null;
});

function TrendRow({ trend }: { trend: Trend }) {
  const open = useOpenUrl();
  return <button type="button" className="trend row-press" {...tap(() => open(searchUrl(trend.name)))}>
    {trend.context && <span className="post-meta">{trend.context}</span>}
    <strong dir="auto">{trend.name}</strong>
    {trend.meta && <span className="post-meta">{trend.meta}</span>}
  </button>;
}
