import { memo, useCallback, useMemo } from "react";
import { useRouter, useScreenData, type CurrentScreen, type ScreenWatch, type WatchValue } from "@nirvanacp/sdk/react";
import { ORIGIN, profileUrl, rememberPhotos, type FeedItem, type MediaTile, type PostView, type ProfileHeader } from "../model";
import { FeedList, lastKey, MediaCells, ShowMore, TileGrid } from "../components/lists";
import { EmptyNotice, InlineError } from "../components/states";
import { RichText } from "../components/text";
import { Avatar, FadeImage, PageScroller, RefreshButton, Segments, TopBar, useOpenUrl } from "../ui/frame";
import { Icon, Verified } from "../ui/icons";
import { tap } from "../ui/press";
import { useSettled } from "../ui/scroll-idle";
import { rememberOpener } from "../ui/sheet";
import { FeedSkeleton, GridSkeleton, ProfileSkeleton } from "../ui/skeletons";
import { LoadError, useSawLoading, WebsiteCue } from "../ui/states";
import { busyOf, keptAfterError, readFrom, screenWatch, useKnownAuthor, useRoute, useScreenWatch } from "../screen";

const SECTIONS = [{ id: "", label: "Posts" }, { id: "/with_replies", label: "Replies" }, { id: "/media", label: "Media" }];

const HEADER = screenWatch("profile", "header", { entity: { kind: "profile", key: "handle" } });
const EMPTY = screenWatch("profile", "empty", { required: false });
/**
 * Posts and Replies are lists of posts the screen waits for, until X states the section is empty:
 * then an empty list is the answer and the page is not held awake for rows. Media is X's grid, of
 * posts or of tiles: neither list is required, since either can be the answer, so the screen's
 * `waitWhen` holds the page awake until one has rows or X states the section is empty.
 */
const LISTS = {
  posts: { posts: screenWatch("profile", "posts", { entity: { kind: "item" } }) },
  empty: { posts: screenWatch("profile", "posts", { entity: { kind: "item" }, required: false }) },
  media: {
    posts: screenWatch("profile", "posts", { entity: { kind: "item" }, required: false }),
    tiles: screenWatch("profile", "tiles", { required: false }),
  },
};

/** What the profile draws: the header, and the section's rows read from this page. */
interface Profile {
  profile: ProfileHeader | null;
  posts: WatchValue<unknown, FeedItem | null> | null;
  tiles: WatchValue<unknown, MediaTile | null> | null;
}

/**
 * A profile: its header, then Posts, Replies or Media. Each section is X's own page for it. The
 * header draws at once from the profile or from a post by the account the applet already read.
 */
export function ProfileScreen(_: { screen: CurrentScreen }) {
  const { navigate, state } = useRouter();
  const route = useRoute();
  const handle = route.params.handle ?? "";
  const path = route.url ? new URL(route.url).pathname : "";
  const section = SECTIONS.find(item => item.id && path.endsWith(item.id))?.id ?? "";
  const media = section === "/media";
  const known = useKnownAuthor(handle);
  const empty = useScreenWatch<string | null>("profile", "empty");
  const stated = empty.bound && empty.value != null && readFrom(empty, route.url);
  const same = (header: ProfileHeader | null | undefined) => header?.handle.toLowerCase() === handle.toLowerCase() ? header : null;
  const screen = useScreenData({
    // Only the section on screen is read: the tile grid only on Media.
    watches: { header: HEADER, empty: EMPTY, ...(media ? LISTS.media : stated ? LISTS.empty : LISTS.posts) } as Record<string, ScreenWatch>,
    select: (values, seed: ProfileHeader | undefined): Profile | undefined => {
      const header = same(values.header?.value as ProfileHeader | null);
      const profile = header ?? seed ?? null;
      // Right after an in-page navigation X's column can still hold the previous page: take the
      // section's rows only once the page shows this profile's header or the route is ready.
      const mine = header !== null || route.status === "ready";
      const posts = mine && values.posts && readFrom(values.posts, route.url) ? values.posts as WatchValue<unknown, FeedItem | null> : null;
      const tiles = mine && values.tiles && readFrom(values.tiles, route.url) ? values.tiles as WatchValue<unknown, MediaTile | null> : null;
      return profile || posts?.order.length || tiles?.order.length ? { profile, posts, tiles } : undefined;
    },
    // A missing or suspended account: X's empty state and no header.
    emptyWhen: values => !values.header?.value && values.empty?.value != null,
    // Media owes the screen tiles, posts or X's empty state; a page that rests stops reading.
    waitWhen: values => media && !stated && !values.posts?.order.length && !values.tiles?.order.length,
    seed: () => known,
  });
  const { phase, data } = screen;
  const busy = busyOf(screen, route);
  const fadeIn = useSawLoading(phase === "loading");
  const fresh = phase === "fresh";
  const kept = keptAfterError(screen, route);
  // The Profile tab's own profile is its root: no Back there.
  const root = state.active === "account" && (state.contexts.account?.index ?? 0) === 0;
  const actionable = route.signedIn === true && fresh;
  const profile = data?.profile ?? null;
  const posts = data?.posts?.order.length ? data.posts : null;
  const tiles = !posts && media && data?.tiles?.order.length ? data.tiles : null;

  // The header can show before X renders the section's list, so a section reads as empty only
  // when X shows its own empty state on this page; until then it loads.
  let list;
  if (!posts && !tiles) list = fresh && empty.value && empty.bound
    ? <EmptyNotice title={empty.value}>
      <p>{section === "/with_replies" ? "Replies show up here." : media ? "Photos and videos show up here." : "Posts show up here."}</p>
    </EmptyNotice>
    : kept ? null : media ? <GridSkeleton /> : <FeedSkeleton label="Loading posts" rows={3} />;
  else list = <>
    {tiles ? <SettledTiles items={tiles} />
      : media ? <MediaGrid items={posts!} /> : <FeedList items={posts!} actionable={actionable} list={path} kind="profile" />}
    <ShowMore busy={busy} after={lastKey(fresh, posts?.order, tiles?.order)} />
  </>;

  return <>
    <TopBar title={profile?.name ?? `@${handle}`} sub={profile ? `@${profile.handle}` : undefined} back={!root}
      actions={<>{root && <button type="button" className="icon-button" aria-label="Settings"
        onClick={() => { rememberOpener(); navigate({ screen: "settings" }); }}><Icon name="settings" /></button>}<RefreshButton busy={busy} /></>} />
    {phase === "error" && !data ? <LoadError error={screen.error} site="X" />
      : phase === "empty" ? <EmptyNotice title={empty.value ?? "This account doesn't exist"} website>
        <p>X has nothing to show for @{handle}.</p>
      </EmptyNotice>
      : !data ? <ProfileSkeleton />
      : <PageScroller busy={busy} className="profile-screen">
        <div className={fadeIn ? "reveal" : undefined}>
          {kept && <InlineError>{route.status === "error" ? "Couldn't refresh. Showing the last copy." : "Some posts couldn't be read."}</InlineError>}
          {profile ? <Header profile={profile} /> : <h2 className="profile-fallback">@{handle}</h2>}
          <Segments label="Profile sections" active={section} options={SECTIONS.map(item => ({
            ...item, go: () => navigate({ url: `${profileUrl(handle)}${item.id}`, mode: "replace" }),
          }))} />
          {list}
        </div>
      </PageScroller>}
  </>;
}

function Header({ profile }: { profile: ProfileHeader }) {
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
    {profile.description && <RichText parts={[{ text: profile.description }]} className="post-text" />}
    {profile.details && <p className="post-meta profile-details">{profile.details}</p>}
    {profile.links.length > 0 && <p className="profile-links">
      {/* Following and Followers are X's own lists: the website, with the cue. */}
      {profile.links.map(link => <a key={link.url} href={link.url} onClick={event => { event.preventDefault(); open(link.url); }}>
        {link.label} <WebsiteCue />
      </a>)}
    </p>}
  </header>;
}

/** The Media section as a grid of each post's first photo; a video-only post shows its preview with a play badge. */
/** Media tiles change only while the grid is still, as list rows do. */
function SettledTiles({ items }: { items: WatchValue<unknown, MediaTile | null> }) {
  return <TileGrid items={useSettled(items)} />;
}

function MediaGrid({ items: latest }: { items: WatchValue<unknown, FeedItem | null> }) {
  const { order, records } = useSettled(latest);
  const keys = useMemo(() => order.filter(key => {
    const item = records[key];
    return item?.kind === "post" && (item.post.photos.length > 0 || item.post.videos > 0);
  }), [order, records]);
  const renderItem = useCallback((key: string) => {
    const item = records[key];
    return item?.kind === "post" ? <MediaPost post={item.post} /> : null;
  }, [records]);
  return <MediaCells id="profile-media" keys={keys} renderItem={renderItem} />;
}

const MediaPost = memo(function MediaPost({ post }: { post: PostView }) {
  const open = useOpenUrl();
  const label = `${post.photos.length ? `Photo` : "Video"} by ${post.name}${post.photos.length > 1 ? `, 1 of ${post.photos.length}` : ""}`;
  return <button type="button" className="media-tile" aria-label={label}
    {...tap(() => open(post.photos.length ? `${post.url}/photo/1` : post.url), () => { if (post.photos.length) rememberPhotos(post.postId, post.photos); })}>
    {post.photos[0] ? <FadeImage src={post.photos[0]} width={1} height={1} />
      : post.poster ? <><FadeImage src={post.poster} width={1} height={1} /><span className="media-tile-play" aria-hidden="true"><Icon name="play" filled /></span></>
      : <span className="media-tile-video"><Icon name="play" filled /></span>}
    {post.photos.length > 1 && <span className="media-tile-count" aria-hidden="true">{post.photos.length}</span>}
  </button>;
});
