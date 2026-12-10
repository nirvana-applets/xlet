import { memo, type ReactNode } from "react";
import type { LinkHint } from "@nirvanacp/sdk";
import { useCommand, useGrant, useRouterActions, useScreen } from "@nirvanacp/sdk/react";
import { actionMessage } from "../actions";
import { profileUrl, rememberAuthor, rememberPhotos, rememberVideo, type PostView } from "../model";
import { useAppData } from "../view/renderer.ts";
import { useToast } from "../ui/feedback";
import { Avatar, FadeImage, useOpenUrl } from "../ui/frame";
import { Icon, Verified } from "../ui/icons";
import { tap } from "../ui/press";
import { longTime, shortTime } from "./bookmarks";
import { ActionBar } from "./actions";
import { RichText } from "./text";
import { InlineVideo } from "./video";

export { useBookmark, useOpenFolders } from "./actions";

/** A video is starting full screen. */
let starting = false;

/**
 * Plays a video X's response gave no file for (a live broadcast, some ads) full screen in X's own
 * player, from the post's screen only: the tap grants fullscreen to the hidden page, then
 * `playVideo` taps X's player there, once X has drawn it. On failure a toast offers Retry, and the
 * post on X beside it. A row never waits on this: it opens the post.
 */
function usePlayVideo(post: PostView, playOnX: () => void) {
  const grant = useGrant(useScreen()?.context);
  const play = useCommand<{ id: string; at: number | null; index: number; open: boolean }>("playVideo");
  const { show } = useToast();
  const failed = (text: string, index: number) =>
    show({ text, action: { label: "Retry", run: () => start(index) }, also: { label: "Open on X", run: playOnX } });
  const start = async (index = 0) => {
    // One video starts at a time: a second tap would take the first one's overlay away.
    if (starting) return;
    starting = true;
    try {
      await grant.allow("fullscreen");
    } catch (error) {
      starting = false;
      failed(actionMessage(error, "Couldn't play the video."), index);
      return;
    }
    const result = await play({ id: post.postId, at: post.at, index, open: false });
    starting = false;
    if (result.outcome === "observed" || result.outcome === "cancelled") return;
    failed("Couldn't play the video.", index);
  };
  return start;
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
  const { viewWebsite, navigate } = useRouterActions();
  const onPage = listed ?? true;
  // A row on X's page holds the post's time link there; a row X's page dropped does not.
  const linkHint: LinkHint | undefined = listed === undefined ? undefined : listed ? "present" : "absent";
  const openPost = () => { if (focus) return; if (onOpen) onOpen(); else open(post.url, linkHint); };
  // Without files from X's player, the video plays on X's own post page, shown as the website until Done.
  const playOnX = () => { if (!focus) open(post.url, linkHint); viewWebsite(); };
  const play = usePlayVideo(post, playOnX);
  // A video without a file: the post's screen starts X's player; a row opens the post at once.
  const playVideo = focus && onPage ? () => void play() : openPost;
  // The full-screen player, from where the row's video stood.
  const openPlayer = (at: number) => {
    const video = post.video;
    const file = video?.best ?? video?.file;
    if (!video || !file) return;
    rememberVideo(post.postId, { file, poster: post.poster, aspect: video.aspect, gif: video.gif, url: post.url, at });
    navigate({ screen: "video", params: { postId: post.postId } });
  };
  const profile = profileUrl(post.handle);
  // The profile draws its header at once from this post's author.
  const toProfile = tap(() => open(profile), () => rememberAuthor(post));
  // The whole row opens the post: its links, buttons, photos, video and quote keep their own action.
  return <article className={`post${focus ? " focus" : " tappable"}${threaded ? " threaded" : ""}`} aria-label={`Post by ${post.name}`}
    {...(focus ? undefined : tap(openPost))}>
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
            {!focus && post.time && <> · <a className="post-time" href={post.url} {...tap(openPost)}>
              {/* X's short time from the post's date: a record the detail page filed has its long time text. */}
              <time dateTime={post.dateTime ?? undefined}>{(post.dateTime && shortTime(post.dateTime)) || post.time}</time>
            </a></>}
          </span>
        </header>
        {/* The text opens the post with the row; it is not a button, so links inside stay links. */}
        <div className="post-content">
          {post.parts.length > 0 && <RichText parts={post.parts} className={focus ? "post-text large" : longText(post.parts) ? "post-text clamp-long" : "post-text"} />}
          {(post.textState === "excerpt" || (!focus && longText(post.parts))) && !focus && <button type="button" className="show-more" {...tap(openPost)}>Show more</button>}
          {post.textState === "unavailable" && post.photos.length === 0 && post.videos === 0 && !post.quote
            && <p className="post-meta">X didn't show this post's text.</p>}
        </div>
        {post.photos.length > 0 && <div className={`photos n${post.photos.length}`}>
          {post.photos.map((src, index) => <button type="button" key={src} className="photo" aria-label={`Photo ${index + 1} of ${post.photos.length}`}
            {...tap(() => open(`${post.url}/photo/${index + 1}`), () => rememberPhotos(post.postId, post.photos))}>
            <FadeImage src={src} />
          </button>)}
        </div>}
        {/* Keyed by post: a recycled row must not carry one post's player state to the next. The key
            differs from the post's own id, which `below` may carry in the same children. */}
        {post.video ? <InlineVideo key={`video:${post.postId}`} video={post.video} poster={post.poster} label={`video from ${post.name}`}
          postId={post.postId} onOpen={post.video.gif ? openPost : playVideo} onFull={openPlayer} />
          : post.videos > 0 && <button type="button" className="video-tile" {...tap(playVideo)}>
          <span className="video-play"><Icon name="play" filled /></span>
          <span>{post.videos > 1 ? `Play the first of ${post.videos} videos` : "Play video"}</span>
        </button>}
        {post.quote && <QuoteButton quote={post.quote} postId={post.postId} />}
        {focus && (post.time || post.views) && <p className="post-meta focus-time">
          {/* The clock time and date, as X shows an opened post, not the feed's relative time (X-10). */}
          {post.time && <time dateTime={post.dateTime ?? undefined}>{(post.dateTime && longTime(post.dateTime)) || post.time}</time>}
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
 * A quoted post. It opens the quoted post's address, which X's response always gives; a saved post
 * kept without it stays disabled. The press puts the quoted post in the post table, so its screen
 * draws it at once.
 */
function QuoteButton({ quote, postId }: { quote: NonNullable<PostView["quote"]>; postId: string }) {
  const open = useOpenUrl();
  const { posts } = useAppData();
  const url = quote.url;
  const clickable = url !== null;
  const prepare = () => {
    const quoted = posts.get(postId)?.quoted;
    if (quoted?.id) posts.remember(quoted);
  };
  return <button type="button" className="quote" disabled={!clickable} {...tap(() => { if (url) open(url); }, prepare)}>
    <span className="post-head"><strong>{quote.name}</strong>{quote.handle && <span className="post-meta">@{quote.handle}</span>}</span>
    {quote.text && <span className="quote-text" dir="auto">{quote.text}</span>}
    {quote.poster && <span className="quote-poster" aria-label="Video">
      <FadeImage src={quote.poster} />
      <span className="video-play-badge"><Icon name="play" filled /></span>
    </span>}
  </button>;
}

/** Lines a row's text takes at about 42 characters a line: past ten, the row clamps it with Show more (X-24). */
const LONG_LINES = 10;
const longTextCache = new WeakMap<object, boolean>();
function longText(parts: PostView["parts"]): boolean {
  const known = longTextCache.get(parts);
  if (known !== undefined) return known;
  let lines = 0;
  for (const paragraph of parts.map(part => part.text).join("").split("\n")) lines += Math.max(1, Math.ceil(paragraph.length / 42));
  const long = lines > LONG_LINES;
  longTextCache.set(parts, long);
  return long;
}
