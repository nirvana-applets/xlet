import { memo, type ReactNode } from "react";
import type { LinkHint } from "@nirvanacp/sdk";
import { useCommand, useGrant, useRouter, useRouterActions, useScreen } from "@nirvanacp/sdk/react";
import { actionMessage } from "../actions";
import { profileUrl, rememberAuthor, rememberPhotos, type PostView } from "../model";
import { useToast } from "../ui/feedback";
import { Avatar, FadeImage, useOpenUrl } from "../ui/frame";
import { Icon, Verified } from "../ui/icons";
import { tap } from "../ui/press";
import { shortTime } from "./bookmarks";
import { ActionBar } from "./actions";
import { RichText } from "./text";
import { InlineVideo } from "./video";

export { useBookmark, useOpenFolders } from "./actions";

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
