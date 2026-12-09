import { useMemo } from "react";
import type { Genesis } from "@nirvanacp/sdk";
import { useGenesis, useRouter, useStore, type CurrentScreen, type WatchValue } from "@nirvanacp/sdk/react";
import type { Store } from "../data/index.ts";
import type { ProfileListSnapshot, ProfileTab } from "../data/profile.ts";
import { countLabel, toView } from "../legacy";
import { ORIGIN, profileUrl, type FeedItem, type MediaTile, type ProfileHeader } from "../model";
import { FeedList, TileGrid } from "../components/lists";
import { EmptyNotice } from "../components/states";
import { RichText } from "../components/text";
import { Avatar, FadeImage, PageScroller, RefreshButton, Segments, TopBar, useOpenUrl } from "../ui/frame";
import { Icon, Verified } from "../ui/icons";
import { rememberOpener } from "../ui/sheet";
import { FeedSkeleton, GridSkeleton, ProfileSkeleton } from "../ui/skeletons";
import { LoadError, useSawLoading, WebsiteCue } from "../ui/states";
import { useKnownAuthor, useRoute } from "../screen";
import { COPY, useAppData } from "../view/renderer.ts";
import type { Profile, Row, TextPart } from "../shared/types.ts";
import { ListEnd, useHeld } from "./post";

const SECTIONS: { id: string; tab: ProfileTab; label: string }[] = [
  { id: "", tab: "posts", label: "Posts" },
  { id: "/with_replies", tab: "replies", label: "Replies" },
  { id: "/media", tab: "media", label: "Media" },
];

/** How long a list X published empty, or a header X never sent, waits before it reads as empty. */
const EMPTY_MS = 3_000;
const NOTHING_MS = 6_000;

/** The header as drawn: from X's profile, else from what the applet already read of the account. */
interface Shown {
  handle: string;
  name: string;
  verified: boolean;
  avatar: string | null;
  banner: string | null;
  bio: TextPart[];
  details: string;
  links: { label: string; url: string }[];
  own: boolean;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function shownOf(profile: Profile, own: boolean): Shown {
  const joined = profile.joinedAt ? new Date(profile.joinedAt) : null;
  const site = profile.url ? profile.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "").slice(0, 40) : "";
  const details = [profile.location, site, joined ? `Joined ${MONTHS[joined.getMonth()]} ${joined.getFullYear()}` : ""].filter(Boolean).join(" · ");
  const base = profileUrl(profile.handle);
  return {
    handle: profile.handle, name: profile.name, verified: profile.verified, avatar: profile.avatar, banner: profile.banner,
    bio: profile.bio, details, own,
    links: [
      { label: `${countLabel(profile.following) || "0"} Following`, url: `${base}/following` },
      { label: `${countLabel(profile.followers) || "0"} Followers`, url: `${base}/verified_followers` },
    ],
  };
}

function shownOfKnown(header: ProfileHeader): Shown {
  return { ...header, bio: header.description ? [{ text: header.description }] : [] };
}

/**
 * A profile from the data layer: its header, then Posts, Replies or Media, each X's own page for
 * it. The header draws at once from the profile read before, else from a post by the account the
 * applet already read; a profile seen recently paints from memory while X's page reads it again.
 */
export function ProfileScreen(_: { screen: CurrentScreen }) {
  const data = useAppData();
  const genesis = useGenesis();
  const { navigate, state } = useRouter();
  const route = useRoute();
  const handle = route.params.handle ?? "";
  const path = route.url ? new URL(route.url).pathname : "";
  const section = SECTIONS.find(item => item.id && path.endsWith(item.id)) ?? SECTIONS[0];
  const media = section.tab === "media";
  const head = useStore(data.profile.header(handle));
  const store = data.profile.list(handle, section.tab);
  bridgeRows(genesis, store);
  const list = useStore(store);
  const known = useKnownAuthor(handle);
  const profile = useMemo(() => head.profile ? shownOf(head.profile, head.own) : known ? shownOfKnown(known) : null,
    [head.profile, head.own, known]);
  const items = useMemo(() => watchOf(list), [list]);
  const tiles = useMemo(() => tilesWatch(list), [list]);
  const fadeIn = useSawLoading(profile === null);
  const busy = head.status === "stale" || list.status === "stale";
  const refresh = data.profile.refresh;
  // The Profile tab's own profile is its root: no Back there.
  const root = state.active === "account" && (state.contexts.account?.index ?? 0) === 0;
  const actionable = route.signedIn === true && list.status === "ready";

  const shown = media ? list.tiles.length : list.items.length;
  // X published the section with nothing in it, or its page stays silent about it.
  const empty = useHeld(list.status === "ready" && shown === 0 && !list.loadingMore, `${handle}${section.id}`, list.complete ? 0 : EMPTY_MS);
  const missing = useHeld(profile === null && head.status !== "error" && route.status === "ready", handle, NOTHING_MS);

  let body;
  if (shown === 0) body = empty
    ? <EmptyNotice title={head.profile?.protected ? "These posts are protected" : `@${handle} has nothing here yet`}>
      <p>{head.profile?.protected ? "Only approved followers can see them on X."
        : section.tab === "replies" ? "Replies show up here." : media ? "Photos and videos show up here." : "Posts show up here."}</p>
    </EmptyNotice>
    : list.status === "error" ? <LoadError error={null} site="X" />
    : media ? <GridSkeleton /> : <FeedSkeleton label="Loading posts" rows={3} />;
  else body = <>
    {media ? <TileGrid items={tiles} />
      : <FeedList items={items} actionable={actionable} list={path || `profile:${handle}${section.id}`} kind="profile" />}
    <ListEnd status={list.status} complete={list.complete} loadingMore={list.loadingMore} count={list.items.length}
      load={() => data.profile.loadMore(handle, section.tab)} label="Loading more posts" end={COPY.end} />
  </>;

  return <>
    <TopBar title={profile?.name ?? `@${handle}`} sub={profile ? `@${profile.handle}` : undefined} back={!root}
      actions={<>{root && <button type="button" className="icon-button" aria-label="Settings"
        onClick={() => { rememberOpener(); navigate({ screen: "settings" }); }}><Icon name="settings" /></button>}
        <RefreshButton busy={busy} onRefresh={refresh} /></>} />
    {head.status === "error" && profile === null ? <LoadError error={null} site="X" />
      : missing ? <EmptyNotice title="This account doesn't exist" website><p>X has nothing to show for @{handle}.</p></EmptyNotice>
      : profile === null ? <ProfileSkeleton />
      : <PageScroller busy={busy} onRefresh={refresh} className="profile-screen">
        <div className={fadeIn ? "reveal" : undefined}>
          <Header profile={profile} />
          <Segments label="Profile sections" active={section.id} options={SECTIONS.map(item => ({
            id: item.id, label: item.label, go: () => navigate({ url: `${profileUrl(handle)}${item.id}`, mode: "replace" }),
          }))} />
          {body}
        </div>
      </PageScroller>}
  </>;
}

function Header({ profile }: { profile: Shown }) {
  const open = useOpenUrl();
  return <header className="profile">
    <div className="banner">{profile.banner && <FadeImage src={profile.banner} width={3} height={1} />}</div>
    <div className="profile-top">
      <Avatar src={profile.avatar} size={80} name={profile.name} />
      {profile.own && <button type="button" className="button secondary small" onClick={() => open(`${ORIGIN}/settings/profile`)}>
        Edit profile <WebsiteCue />
      </button>}
    </div>
    <h2 className="profile-name" dir="auto">{profile.name}{profile.verified && <Verified />}</h2>
    <p className="post-meta">@{profile.handle}</p>
    {profile.bio.length > 0 && <RichText parts={profile.bio} className="post-text" />}
    {profile.details && <p className="post-meta profile-details">{profile.details}</p>}
    {profile.links.length > 0 && <p className="profile-links">
      {/* Following and Followers are X's own lists: the website, with the cue. */}
      {profile.links.map(link => <a key={link.url} href={link.url} onClick={event => { event.preventDefault(); open(link.url); }}>
        {link.label} <WebsiteCue />
      </a>)}
    </p>}
  </header>;
}

/** The rows as the shipped list reads them: a watch value over the `item` entities. */
function watchOf(snap: ProfileListSnapshot): WatchValue<unknown, FeedItem | null> {
  const records: Record<string, FeedItem> = {};
  for (const row of snap.items) records[row.post.id] = { kind: "post", post: toView(row) };
  return {
    status: snap.status === "loading" ? "loading" : "ready", idle: false, stale: snap.status !== "ready", value: null,
    order: snap.items.map(row => row.post.id), records, error: null, truncated: false, complete: snap.complete,
    view: null, updatedAt: snap.updatedAt, bound: snap.status === "ready",
  };
}

/** The Media tiles as the shipped grid reads them. */
function tilesWatch(snap: ProfileListSnapshot): WatchValue<unknown, MediaTile | null> {
  const records: Record<string, MediaTile> = {};
  for (const tile of snap.tiles) records[tile.key] = tile;
  return {
    status: snap.status === "loading" ? "loading" : "ready", idle: false, stale: snap.status !== "ready", value: null,
    order: snap.tiles.map(tile => tile.key), records, error: null, truncated: false, complete: snap.complete,
    view: null, updatedAt: snap.updatedAt, bound: snap.status === "ready",
  };
}

/**
 * Files each shown row as the `item` entity the shipped row reads, after every flush and before
 * React draws it. One subscription per store, for the life of the store.
 */
const bridged = new WeakSet<Store<ProfileListSnapshot>>();
function bridgeRows(genesis: Genesis, store: Store<ProfileListSnapshot>) {
  if (bridged.has(store)) return;
  bridged.add(store);
  const put = new Map<string, unknown>();
  const sync = () => {
    for (const row of store.getSnapshot().items as readonly Row[]) {
      const view = toView(row);
      if (put.get(row.post.id) === view) continue;
      put.set(row.post.id, view);
      genesis.entities.put("item", row.post.id, { kind: "post", post: view } satisfies FeedItem, Date.now());
    }
  };
  sync();
  store.subscribe(sync);
}
