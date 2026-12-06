import { memo, useState, type ReactNode } from "react";
import type { LinkHint } from "@nirvanacp/sdk";
import { useCommand, useGenesis, useGrant, useRouter, useRouterActions, useScreen } from "@nirvanacp/sdk/react";
import { actionMessage } from "../actions";
import { ORIGIN, profileUrl, rememberAuthor, rememberPhotos, type PostView } from "../model";
import { useToast } from "../ui/feedback";
import { Avatar, FadeImage, useOpenUrl } from "../ui/frame";
import { Icon, Verified } from "../ui/icons";
import { currentSettings } from "../settings";
import { actions, libraryMessage, useIsSaved } from "../store";
import { tap, useLongPress } from "../ui/press";
import { usePendingCall } from "../pending";
import { rememberOpener } from "../ui/sheet";
import { WebsiteCue } from "../ui/states";
import { shortTime } from "./bookmarks";
import { RichText } from "./text";
import { InlineVideo } from "./video";

type ToggleArgs = { id: string } & Record<string, unknown>;

/**
 * A like: the requested state shows at once from the pending input, then X's. The command clicks
 * X's own control in the context whose page shows the post. Every outcome other than observed says
 * so in a toast. Bookmarks go to the shared library instead (see `src/store.ts`).
 */
function useToggle(post: PostView, value: boolean) {
  const name = "setLiked", field = "liked";
  const { shown, busy } = usePendingToggle(post, name, field, value);
  const act = useCommand<ToggleArgs>(name);
  const { show } = useToast();
  const [popped, pop] = usePops(post.postId);

  const send = async (next: boolean) => {
    if (next) pop();
    const result = await act({ id: post.postId, at: post.at, [field]: next });
    if (result.outcome === "failed") show({ text: result.code === "RATE_LIMITED" ? "Too many actions at once. Try again." : `Couldn't ${next ? "add" : "remove"} the like. Try again.` });
    else if (result.outcome === "unknown") show({ text: "X didn't confirm the like. It shows again once the post reloads." });
  };
  return { shown, busy, popped, toggle: () => void send(!shown) };
}

/**
 * How many times the person turned a control on for post `id` here, so its icon pops and a like
 * bursts only after their own tap. Kept per post: a list that recycles rows hands this row's
 * component to another post, which starts again at 0.
 */
function usePops(id: string): [number, () => void] {
  const [pops, setPops] = useState({ id, count: 0 });
  const count = pops.id === id ? pops.count : 0;
  return [count, () => setPops(last => ({ id, count: (last.id === id ? last.count : 0) + 1 }))];
}

/** The state a toggle shows: the last pending `name` command's for this post, else X's. */
function usePendingToggle(post: PostView, name: string, field: string, value: boolean) {
  const call = usePendingCall<ToggleArgs>(name, post.postId);
  return { shown: call ? call[field] === true : value, busy: call !== undefined };
}

/** Opens the repost sheet, which offers Repost or Undo repost, and Quote. */
function useRepost(post: PostView) {
  const { navigate } = useRouterActions();
  const state = usePendingToggle(post, "setReposted", "reposted", post.reposted);
  const open = () => {
    rememberOpener();
    navigate({ screen: "repost", params: { post: JSON.stringify({ postId: post.postId, at: post.at, reposted: state.shown }) } });
  };
  return { ...state, open };
}

/** A video is starting full screen. */
let starting = false;

/**
 * Plays a post's video full screen in X's own player, over the applet, with no page change: the
 * tap grants fullscreen to the hidden page, then `playVideo` taps X's player there. When that
 * fails in a list, as when X's page has moved far from the post, `fallback` opens the post's
 * screen, which holds the player; without one, a toast offers the post on X instead.
 */
function usePlayVideo(post: PostView, playOnX: () => void, fallback?: () => void) {
  const grant = useGrant(useScreen()?.context);
  const play = useCommand<{ id: string; at: number | null; index: number }>("playVideo");
  const { show } = useToast();
  return async (index = 0) => {
    // One video starts at a time: a second tap would take the first one's overlay away.
    if (starting) return;
    starting = true;
    try {
      await grant.allow("fullscreen");
    } catch (error) {
      starting = false;
      show({ text: actionMessage(error, "Couldn't play the video."), action: { label: "Play on X", run: playOnX } });
      return;
    }
    const result = await play({ id: post.postId, at: post.at, index });
    starting = false;
    if (result.outcome === "observed" || result.outcome === "cancelled") return;
    if (fallback) fallback();
    else show({ text: "Couldn't play the video.", action: { label: "Play on X", run: playOnX } });
  };
}

/** Opens the folder picker for one post, as a sheet over the current screen. */
export function useOpenFolders() {
  const { navigate } = useRouterActions();
  return (postId: string) => {
    rememberOpener();
    navigate({ screen: "folders", params: { postId } });
  };
}

/** Posts with a library write under way; a second tap waits for the first to finish. */
const writing = new Set<string>();

/**
 * The bookmark control. The library decides whether it is filled, and a tap changes it in the
 * same frame. With "Also bookmark on X" on, the same tap also clicks X's own bookmark control once
 * the library's change has succeeded, best effort: its failure never undoes the library's change,
 * and a failed library change leaves X alone. A long press, and the private row's File (`file`),
 * save when needed, then open the folder picker. Undo of a removal restores the library only.
 */
export function useBookmark(post: PostView, actionable: boolean) {
  const saved = useIsSaved(post.postId);
  const genesis = useGenesis();
  const mirror = useCommand<ToggleArgs>("setBookmarked");
  const openFolders = useOpenFolders();
  const { show } = useToast();
  const [popped, pop] = usePops(post.postId);

  /** X's own bookmark, when the setting is on and X shows the control in the other state; true when sent. */
  const mirrorToX = (next: boolean): boolean => {
    if (!currentSettings().mirrorToX || !actionable || !post.canBookmark || post.bookmarked === next) return false;
    mirror({ id: post.postId, at: post.at, bookmarked: next }).then(result => {
      if (result.outcome !== "observed") genesis.debug("bookmark.mirror", { outcome: result.outcome, code: result.code ?? null });
    }, (error: unknown) => genesis.debug("bookmark.mirror", { outcome: "failed", code: (error as { code?: string } | null)?.code ?? "UNKNOWN" }));
    return true;
  };

  const run = async (work: () => Promise<void>) => {
    if (writing.has(post.postId)) return;
    writing.add(post.postId);
    try { await work(); } catch (error) { show({ text: libraryMessage(error) }); } finally { writing.delete(post.postId); }
  };

  const save = (thenOpen: boolean) => run(async () => {
    pop();
    // The icon fills at once; X and the folder sheet follow only a save that landed.
    await actions.save(post);
    mirrorToX(true);
    if (thenOpen) openFolders(post.postId);
    else show({ text: "Saved", action: { label: "Add to folder", run: () => openFolders(post.postId) } });
  });

  const remove = () => run(async () => {
    const removed = await actions.remove(post.postId);
    const onX = mirrorToX(false);
    if (!removed) return;
    // Undo puts the post back in the library only; X changes only on a tap of its own.
    show({
      text: onX ? "Removed from Bookmarks and X" : "Removed from Bookmarks",
      action: { label: onX ? "Undo here" : "Undo", run: async () => { await actions.restore(removed); } },
    });
  });

  const toggle = () => void (saved ? remove() : save(false));
  const file = () => { if (saved) openFolders(post.postId); else void save(true); };
  const hold = useLongPress(file, true, post.postId);
  return { saved, popped, toggle, hold, file };
}

/**
 * A post in a list, or the focused post of a conversation. `actionable` is false when the page
 * cannot act on it (signed out, or a kept copy while it refreshes); opening things stays enabled.
 * `onPage` is false for a row the list keeps after X's page dropped it: its video plays on the
 * post's own screen, since X's page no longer has a player for it. Given by a list that knows, it
 * also tells Genesis whether X's page holds the post's link when the row opens the post; omitted,
 * the row counts as on the page and the open gives no hint. A saved post in the library
 * shows without the action bar (`bar` false) and with its note and folders as `footer`. `below`
 * goes above the action bar: the focused post's private row, as the redesign puts it. `onOpen`
 * replaces opening the post's URL where the row opens something else, such as a saved post's keep.
 */
export const PostRow = memo(function PostRow({ post, actionable, focus = false, threaded = false, onPage: listed, bar = true, footer, below, onOpen }: {
  post: PostView; actionable: boolean; focus?: boolean; threaded?: boolean; onPage?: boolean; bar?: boolean; footer?: ReactNode; below?: ReactNode;
  onOpen?: () => void;
}) {
  const open = useOpenUrl();
  const { viewWebsite } = useRouterActions();
  const onPage = listed ?? true;
  // A row on X's page holds the post's time link there; a row X's page dropped does not.
  const linkHint: LinkHint | undefined = listed === undefined ? undefined : listed ? "present" : "absent";
  const openPost = () => { if (focus) return; if (onOpen) onOpen(); else open(post.url, linkHint); };
  // Without files from X's player, the video plays on X's own post page, shown as the website until Done.
  const playOnX = () => { if (!focus) open(post.url, linkHint); viewWebsite(); };
  const play = usePlayVideo(post, playOnX, focus ? undefined : openPost);
  const playVideo = onPage ? play : async () => openPost();
  const profile = profileUrl(post.handle);
  // The profile draws its header at once from this post's author.
  const toProfile = tap(() => open(profile), () => rememberAuthor(post));
  return <article className={`post${focus ? " focus" : ""}${threaded ? " threaded" : ""}`} aria-label={`Post by ${post.name}`}>
    {post.context && <p className="post-context">
      <Icon name={/pinned/i.test(post.context.text) ? "pin" : "repost"} />
      {post.context.url
        ? <a href={post.context.url} onClick={event => { event.preventDefault(); open(post.context!.url!); }}>{post.context.text}</a>
        : <span>{post.context.text}</span>}
    </p>}
    <div className="post-grid">
      <button type="button" className="avatar-button" aria-label={`${post.name}'s profile`} {...toProfile}>
        <Avatar src={post.avatar} size={focus ? 48 : 40} name={post.name} />
      </button>
      <div className="post-main">
        <header className="post-head">
          <a className="post-name" href={profile} {...toProfile}>
            <strong>{post.name}</strong>{post.verified && <Verified />}
          </a>
          <span className="post-meta">
            <span className="post-handle">@{post.handle}</span>
            {!focus && post.time && <> · <a className="post-time" href={post.url} onClick={event => { event.preventDefault(); openPost(); }}>
              {/* X's short time from the post's date: a record the detail page filed has its long time text. */}
              <time dateTime={post.dateTime ?? undefined}>{(post.dateTime && shortTime(post.dateTime)) || post.time}</time>
            </a></>}
          </span>
        </header>
        {/* The text opens the post; it is not a button, so links inside stay links. */}
        <div className={focus ? "post-content" : "post-content tappable"} {...tap(openPost)}>
          {post.parts.length > 0 && <RichText parts={post.parts} className={focus ? "post-text large" : "post-text"} />}
          {post.textState === "excerpt" && !focus && <button type="button" className="show-more" onClick={event => { event.stopPropagation(); openPost(); }}>Show more</button>}
          {post.textState === "unavailable" && post.photos.length === 0 && post.videos === 0 && !post.quote
            && <p className="post-meta">X didn't show this post's text.</p>}
        </div>
        {post.photos.length > 0 && <div className={`photos n${post.photos.length}`}>
          {post.photos.map((src, index) => <button type="button" key={src} className="photo" aria-label={`Photo ${index + 1} of ${post.photos.length}`}
            {...tap(() => open(`${post.url}/photo/${index + 1}`), () => rememberPhotos(post.postId, post.photos))}>
            <FadeImage src={src} />
          </button>)}
        </div>}
        {/* Keyed by post: a recycled row must not carry one post's player state to the next. */}
        {post.video ? <InlineVideo key={post.postId} video={post.video} poster={post.poster} label={`video from ${post.name}`}
          onOpen={post.video.gif ? openPost : () => void playVideo()} />
          : post.videos > 0 && <button type="button" className="video-tile" onClick={() => void playVideo()}>
          <span className="video-play"><Icon name="play" filled /></span>
          <span>{post.videos > 1 ? `Play the first of ${post.videos} videos` : "Play video"}</span>
        </button>}
        {post.quote && <QuoteButton post={post} quote={post.quote} onPage={onPage} focus={focus} />}
        {focus && (post.time || post.views) && <p className="post-meta focus-time">
          {post.time && <time dateTime={post.dateTime ?? undefined}>{post.time}</time>}
          {post.time && post.views && " · "}
          {post.views && <><strong>{post.views}</strong> Views</>}
        </p>}
        {footer}
        {below}
        {bar && <ActionBar post={post} actionable={actionable} focus={focus} />}
      </div>
    </div>
  </article>;
});

/**
 * A quoted post. With the quoted post's address it opens that; X's quote box without media has
 * none, so on a row read from X's page `openQuote` clicks X's box and X opens the quoted post in
 * page. When X's page no longer holds the row's cell, the row opens its own post instead, where
 * the quote box opens. A row not on X's page without the address, such as a saved post, stays disabled.
 */
function QuoteButton({ post, quote, onPage, focus }: { post: PostView; quote: NonNullable<PostView["quote"]>; onPage: boolean; focus: boolean }) {
  const open = useOpenUrl();
  const context = useScreen()?.context;
  const { status } = useRouter();
  const openQuote = useCommand<{ id: string; at: number | null }>("openQuote");
  const { show } = useToast();
  const url = quote.url;
  const clickable = url !== null || (onPage && status(context).signedIn === true);
  const press = async () => {
    if (url) return open(url);
    const result = await openQuote({ id: post.postId, at: post.at });
    if (result.outcome === "observed" || result.outcome === "cancelled") return;
    if (focus) show({ text: "Couldn't open the quoted post" });
    else open(post.url);
  };
  return <button type="button" className="quote" disabled={!clickable} onClick={() => void press()}>
    <span className="post-head"><strong>{quote.name}</strong>{quote.handle && <span className="post-meta">@{quote.handle}</span>}</span>
    {quote.text && <span className="quote-text" dir="auto">{quote.text}</span>}
  </button>;
}

/**
 * Shares the post's address through Android's share sheet: `share` is the first await of the tap.
 * Without user actions in this Genesis, X's own Share button works on the post's page.
 */
function useShare(post: PostView, focus: boolean) {
  const genesis = useGenesis();
  const { viewWebsite } = useRouterActions();
  const open = useOpenUrl();
  const { show } = useToast();
  return async () => {
    if (genesis.limits.userActions !== true) {
      if (!focus) open(post.url);
      viewWebsite();
      return;
    }
    try {
      await genesis.share({ url: post.url });
    } catch (error) {
      show({ text: actionMessage(error, "Couldn't share this post.") });
    }
  };
}

function Count({ value }: { value: string }) {
  // X hides zero counts; an unknown count stays hidden, never 0. Keyed so a change pops.
  return value ? <span key={value} className="count">{value}</span> : null;
}

function ActionBar({ post, actionable, focus }: { post: PostView; actionable: boolean; focus: boolean }) {
  const open = useOpenUrl();
  const genesis = useGenesis();
  const share = useShare(post, focus);
  const repost = useRepost(post);
  const like = useToggle(post, post.liked);
  const bookmark = useBookmark(post, actionable);
  return <div className={focus ? "action-bar focus" : "action-bar"}>
    {/* Replies use X's own composer, which shows the post being answered: the website, so it has the cue. */}
    <button type="button" className="action reply" aria-label={`Reply on X${post.replies ? `, ${post.replies} replies` : ""}, opens website`}
      onClick={() => open(`${ORIGIN}/compose/post?in_reply_to=${post.postId}`)}>
      <Icon name="reply" /><Count value={post.replies} /><WebsiteCue />
    </button>
    <button type="button" className={repost.shown ? "action repost on" : "action repost"} aria-pressed={repost.shown}
      disabled={!actionable || !post.canRepost || repost.busy} aria-label={`Repost${post.reposts ? `, ${post.reposts} reposts` : ""}`} onClick={repost.open}>
      <Icon name="repost" /><Count value={post.reposts} />
    </button>
    <button type="button" className={like.shown ? "action like on" : "action like"} aria-pressed={like.shown}
      disabled={!actionable || !post.canLike || like.busy} aria-label={`Like${post.likes ? `, ${post.likes} likes` : ""}`} onClick={like.toggle}>
      <Icon name="heart" filled={like.shown} key={like.shown ? `on${like.popped}` : "off"} className={like.shown ? "pop" : undefined} />
      {/* X's burst: a pink ring that opens around the heart, only when the person likes it here. */}
      {like.shown && like.popped > 0 && <span key={`burst${like.popped}`} className="burst" aria-hidden="true" />}
      <Count value={post.likes} />
    </button>
    <button type="button" className={bookmark.saved ? "action mark on" : "action mark"} aria-pressed={bookmark.saved}
      aria-label={bookmark.saved ? "Remove bookmark" : "Bookmark"} aria-description="Hold to add to a folder" onClick={bookmark.toggle} {...bookmark.hold}>
      <Icon name="bookmark" filled={bookmark.saved} key={bookmark.saved ? `on${bookmark.popped}` : "off"} className={bookmark.saved ? "pop" : undefined} />
    </button>
    <button type="button" className="action" aria-label={genesis.limits.userActions === true ? "Share post" : "Share post on X, opens website"} onClick={() => void share()}>
      <Icon name="share" />
    </button>
  </div>;
}
