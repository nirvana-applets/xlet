import { useEffect, useMemo, useRef } from "react";
import { useGenesis, useRouter, useStore, type CurrentScreen } from "@nirvanacp/sdk/react";
import { ORIGIN, rememberOwnAvatar } from "../model";
import { FeedList, NewerPill } from "../components/lists";
import { frontScroller, scrollToTop } from "../feed-hold";
import { EmptyNotice, SignInNotice } from "../components/states";
import { Avatar, PageScroller, RefreshButton, Segments, TopBar, useOpenUrl } from "../ui/frame";
import { Icon } from "../ui/icons";
import { rememberOpener } from "../ui/sheet";
import { FeedSkeleton } from "../ui/skeletons";
import { LateError, LoadError, useLate, useRefreshFailed } from "../ui/states";
import { COPY, useAppData } from "../view/renderer.ts";
import { bridgeRows, watchOf } from "../view/rows.ts";
import { ListEnd } from "./post";
import type { HomeTab } from "../shared/types.ts";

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

  // The pill's count only grows while it shows: X's page drops and adds rows above the list as it
  // loads, which made the raw count jump up and down.
  const counted = useRef({ tab, count: 0 });
  const kept = counted.current.tab === tab ? counted.current.count : 0;
  counted.current = { tab, count: snap.newCount > 0 ? Math.max(kept, snap.newCount) : 0 };
  const newCount = counted.current.count;

  const showNew = () => {
    data.home.showNew(tab);
    const scroller = frontScroller();
    if (scroller) scrollToTop(scroller, "smooth");
  };

  const options = (["foryou", "following"] as HomeTab[]).map(id => ({ id, label: COPY.tabs[id], go: () => data.home.setTab(id) }));
  const empty = snap.status === "ready" && snap.complete && snap.items.length === 0;
  const late = useLate(!signedOut && snap.status !== "error" && snap.items.length === 0 && !empty, tab);
  useRefreshFailed(snap.refreshFailed, COPY.refreshFailed);
  return <>
    <TopBar actions={<><NotificationsButton />{!signedOut && <RefreshButton busy={snap.refreshing} onRefresh={refresh} />}</>}><HomeTitle /></TopBar>
    {signedOut ? <SignInNotice reason="Sign in to see your timeline." />
      : snap.status === "error" ? <LoadError error={null} site="X" />
      : late.late ? <><Segments label="Timelines" options={options} active={tab} /><LateError onRetry={late.retry} /></>
      : snap.items.length === 0 && !empty ? <><Segments label="Timelines" options={options} active={tab} /><FeedSkeleton label="Loading Home" /></>
      : <PageScroller busy={snap.refreshing} onRefresh={refresh}>
        <Segments label="Timelines" options={options} active={tab} />
        {empty ? <EmptyNotice title="Nothing here yet"><p>{COPY.emptyHome}</p></EmptyNotice> : <>
          {snap.newCount > 0 && <NewerPill onClick={showNew}>{COPY.newPosts(newCount)}</NewerPill>}
          <FeedList key={tab} items={items} actionable={snap.status === "ready"} list={`home:${tab}`} persist ordered={tab === "following"} />
          <ListEnd status={snap.status} complete={snap.complete} loadingMore={snap.loadingMore} failed={snap.moreFailed} count={snap.items.length}
            progress={snap.grown} load={() => data.home.loadMore(tab)} label="Loading more posts" end={COPY.end} />
        </>}
      </PageScroller>}
    {!signedOut && <ComposeButton />}
  </>;
}

/** Home's header as X's app draws it: the account's picture, which opens the side menu, and the title. */
function HomeTitle() {
  const { navigate } = useRouter();
  // The picture X's own responses gave for the signed-in account (the session's viewer).
  const avatar = useStore(useAppData().session.state).viewer?.avatar ?? null;
  rememberOwnAvatar(avatar);
  return <div className="home-title">
    <button type="button" className="home-avatar" aria-label="Menu" aria-haspopup="dialog"
      onClick={() => { rememberOpener(); navigate({ screen: "menu" }); }}>
      <Avatar src={avatar} size={32} name="" />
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
