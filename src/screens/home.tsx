import { useEffect, useMemo, useRef } from "react";
import type { Genesis } from "@nirvanacp/sdk";
import { useGenesis, useRouter, useStore, type CurrentScreen, type WatchValue } from "@nirvanacp/sdk/react";
import type { HomeSnapshot, Store } from "../data/index.ts";
import { toView } from "../legacy";
import { ORIGIN, rememberOwnAvatar, type FeedItem } from "../model";
import { FeedList } from "../components/lists";
import { scrollToTop } from "../feed-hold";
import { EmptyNotice, SignInNotice } from "../components/states";
import { Avatar, PageScroller, RefreshButton, Segments, TopBar, useOpenUrl } from "../ui/frame";
import { Icon } from "../ui/icons";
import { rememberOpener } from "../ui/sheet";
import { FeedSkeleton } from "../ui/skeletons";
import { LoadError } from "../ui/states";
import { useScreenWatch } from "../screen";
import { COPY, useAppData } from "../view/renderer.ts";
import type { HomeTab } from "../shared/types.ts";

/** Load more starts this far before the end of the list. */
const AHEAD_PX = 1600;

/**
 * Home, For you and Following, from the data layer: the kept copy paints at once, X's fresh copy
 * replaces it, rows X puts above the list wait under the New posts pill. The rows are drawn with
 * the shipped list and post row through the `PostView` bridge.
 */
export function HomeScreen(_: { screen: CurrentScreen }) {
  const data = useAppData();
  const genesis = useGenesis();
  const { status } = useRouter();
  const tab = useStore(data.home.tab);
  const store = data.home.list(tab);
  bridgeRows(genesis, store);
  const snap = useStore(store);
  const signedOut = status("primary").signedIn === false;
  const refresh = data.home.refresh;
  const items = useMemo(() => watchOf(snap), [snap.items, snap.status, snap.complete, snap.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (snap.items.length > 0) data.marks.painted(snap.status, snap.items.length); }, [data, snap.status, snap.items.length]);

  const showNew = () => {
    data.home.showNew(tab);
    const scroller = document.querySelector<HTMLElement>(".stage .screen");
    if (scroller) scrollToTop(scroller, "smooth");
  };

  const options = (["foryou", "following"] as HomeTab[]).map(id => ({ id, label: COPY.tabs[id], go: () => data.home.setTab(id) }));
  const empty = snap.status === "ready" && snap.complete && snap.items.length === 0;
  return <>
    <TopBar actions={<><NotificationsButton />{!signedOut && <RefreshButton busy={snap.refreshing} onRefresh={refresh} />}</>}><HomeTitle /></TopBar>
    {signedOut ? <SignInNotice reason="Sign in to see your timeline." />
      : snap.status === "error" ? <LoadError error={null} site="X" />
      : snap.items.length === 0 && !empty ? <><Segments label="Timelines" options={options} active={tab} /><FeedSkeleton label="Loading Home" /></>
      : <PageScroller busy={snap.refreshing} onRefresh={refresh}>
        <Segments label="Timelines" options={options} active={tab} />
        {empty ? <EmptyNotice title="Nothing here yet"><p>{COPY.emptyHome}</p></EmptyNotice> : <>
          {snap.newCount > 0 && <button type="button" className="newer-pill" onClick={showNew}><Icon name="up" /> {COPY.newPosts(snap.newCount)}</button>}
          <FeedList key={tab} items={items} actionable={snap.status === "ready"} list={`home:${tab}`} persist kind="timeline" />
          <More snap={snap} load={() => data.home.loadMore(tab)} />
        </>}
      </PageScroller>}
    {!signedOut && <ComposeButton />}
  </>;
}

/** The end of the list: loads more as it nears the screen, says when X has no more. */
function More({ snap, load }: { snap: HomeSnapshot; load(): void }) {
  const end = useRef<HTMLDivElement>(null);
  const latest = useRef({ snap, load });
  latest.current = { snap, load };
  useEffect(() => {
    const node = end.current;
    if (!node) return;
    const seen = new IntersectionObserver(([entry]) => {
      const { snap: now, load: run } = latest.current;
      if (entry.isIntersecting && now.status === "ready" && !now.complete && !now.loadingMore) run();
    }, { root: node.closest(".screen"), rootMargin: `0px 0px ${AHEAD_PX}px 0px` });
    seen.observe(node);
    return () => seen.disconnect();
  }, []);
  return <div className="more" ref={end}>
    {snap.loadingMore && <span className="spinner more-spinner" role="status" aria-label="Loading more posts" />}
    {snap.complete && snap.items.length > 0 && <p className="more-note" role="status">{COPY.end}</p>}
  </div>;
}

/** The rows as the shipped list reads them: a watch value over the `item` entities. */
function watchOf(snap: HomeSnapshot): WatchValue<unknown, FeedItem | null> {
  const records: Record<string, FeedItem> = {};
  for (const row of snap.items) records[row.post.id] = { kind: "post", post: toView(row) };
  return {
    status: snap.status === "loading" ? "loading" : "ready", idle: false, stale: snap.status !== "ready", value: null,
    order: snap.items.map(row => row.post.id), records, error: null, truncated: false, complete: snap.complete,
    view: null, updatedAt: snap.updatedAt, bound: snap.status === "ready",
  };
}

/**
 * Files each shown row as the `item` entity the shipped row reads, after every flush and before
 * React draws it. One subscription per store, for the life of the applet.
 */
const bridged = new WeakSet<Store<HomeSnapshot>>();
function bridgeRows(genesis: Genesis, store: Store<HomeSnapshot>) {
  if (bridged.has(store)) return;
  bridged.add(store);
  const put = new Map<string, unknown>();
  const sync = () => {
    for (const row of store.getSnapshot().items) {
      const view = toView(row);
      if (put.get(row.post.id) === view) continue;
      put.set(row.post.id, view);
      genesis.entities.put("item", row.post.id, { kind: "post", post: view } satisfies FeedItem, Date.now());
    }
  };
  sync();
  store.subscribe(sync);
}

/** Home's header as X's app draws it: the account's picture, which opens the side menu, and the title. */
function HomeTitle() {
  const { navigate } = useRouter();
  const avatar = useScreenWatch<string | null>("home", "selfAvatar", { persist: true });
  // Only a fresh read is remembered: a kept copy may be from before an account change.
  rememberOwnAvatar(avatar.stale ? null : avatar.value ?? null);
  return <div className="home-title">
    <button type="button" className="home-avatar" aria-label="Menu" aria-haspopup="dialog"
      onClick={() => { rememberOpener(); navigate({ screen: "menu" }); }}>
      <Avatar src={avatar.value ?? null} size={32} name="" />
    </button>
    <h1 className="home-mark display">Home</h1>
  </div>;
}

/** The bell in Home's header: Notifications left the tab bar for it. */
function NotificationsButton() {
  const { navigate } = useRouter();
  return <button type="button" className="icon-button" aria-label="Notifications"
    onClick={() => navigate({ url: `${ORIGIN}/notifications`, context: "primary" })}><Icon name="bell" /></button>;
}

/** X's floating Post button. The composer is the applet's own, over X's hidden composer page. */
function ComposeButton() {
  const open = useOpenUrl();
  return <button type="button" className="fab" aria-label="New post" onClick={() => open(`${ORIGIN}/compose/post`)}>
    <Icon name="feather" />
  </button>;
}
