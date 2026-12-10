/**
 * The bridge between the data layer's `Post` and the shipped screens' `PostView`, while screens
 * move to the data layer one by one. `toView` draws a `Post` with the shipped row; `fromView` turns
 * a row a shipped screen read from X's page into a `Post`. Removed once every screen reads `Post`.
 */
import { shortTime } from "./components/bookmarks";
import type { PostView, VideoView } from "./model";
import { postUrlOf, profileUrlOf } from "./shared/links.ts";
import type { Media, Post, Row } from "./shared/types.ts";

/** X's short count: "" for none, "999", "1.2K", "12K", "1.2M". */
export function countLabel(value: number | null): string {
  if (!value || value < 0) return "";
  if (value < 1000) return String(value);
  const [unit, div] = value < 1_000_000 ? ["K", 1000] as const : ["M", 1_000_000] as const;
  const short = value / div;
  return `${short < 10 ? Math.floor(short * 10) / 10 : Math.floor(short)}${unit}`;
}

/** The count a label shows, such as 1200 for "1.2K"; 0 for none. */
export function countOf(label: string): number {
  const match = /^([\d.,]+)\s*([KkMm])?$/.exec(label.trim());
  if (!match) return 0;
  const value = Number(match[1].replace(/,/g, ""));
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * (match[2] ? (/k/i.test(match[2]) ? 1000 : 1_000_000) : 1));
}

const length = (ms: number | null) => {
  if (ms === null || ms < 0) return null;
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

/** The row plays the largest file at or under this bitrate (bits per second), so a feed stays light. */
const INLINE_BITRATE = 2_200_000;

/**
 * A video's view: a GIF plays its file; a video plays the largest file at or under the inline
 * bitrate in its row (the smallest when all are larger) and the largest in the full-screen player.
 * Files come highest bitrate first.
 */
export function videoViewOf(media: Media): VideoView {
  const video = media.video!;
  const aspect = video.aspect || media.w / Math.max(1, media.h);
  const gif = media.type === "gif";
  if (gif) return { file: video.mp4, best: video.mp4, aspect, length: length(video.durationMs), gif };
  const files = video.files ?? [];
  const inline = files.find(file => file.bitrate > 0 && file.bitrate <= INLINE_BITRATE) ?? files[files.length - 1];
  return { file: inline?.url ?? null, best: files[0]?.url ?? null, aspect, length: length(video.durationMs), gif };
}

const views = new WeakMap<Row | Post, PostView>();

/** A row of the data layer as the shipped `PostRow` draws it; the same row gives the same object. */
export function toView(item: Row | Post): PostView {
  const known = views.get(item);
  if (known) return known;
  const row: Row = "post" in item ? item : { post: item };
  const post = row.post;
  const photos = post.media.filter(media => media.type === "photo").map(media => media.url);
  const moving = post.media.filter(media => media.type !== "photo");
  const first: Media | undefined = moving[0];
  const dateTime = post.at > 0 ? new Date(post.at).toISOString() : null;
  const live = !post.tombstone;
  const view: PostView = {
    postId: post.id,
    url: postUrlOf(post.id, post.author.handle || null),
    handle: post.author.handle,
    name: post.author.name || post.author.handle,
    avatar: post.author.avatar,
    verified: post.author.verified,
    protected: post.author.protected,
    time: dateTime ? shortTime(dateTime) : "",
    dateTime,
    parts: post.tombstone ? [{ text: post.tombstone }] : post.parts,
    textState: post.cut ? "excerpt" : "complete",
    photos,
    videos: moving.length,
    poster: first?.url ?? null,
    video: first?.video ? videoViewOf(first) : null,
    replies: countLabel(post.counts.reply),
    reposts: countLabel(post.counts.repost + post.counts.quote),
    likes: countLabel(post.counts.like),
    views: countLabel(post.counts.views),
    liked: post.liked,
    reposted: post.reposted,
    bookmarked: post.bookmarked,
    canLike: live,
    canBookmark: live,
    canRepost: live && !post.author.protected,
    at: null,
    quote: post.quoted ? {
      handle: post.quoted.author.handle || null,
      name: post.quoted.author.name || post.quoted.author.handle,
      text: post.quoted.tombstone ?? post.quoted.parts.map(part => part.text).join(""),
      url: post.quoted.id ? postUrlOf(post.quoted.id, post.quoted.author.handle || null) : null,
      poster: post.quoted.media.find(media => media.type !== "photo")?.url || null,
    } : null,
    context: row.repostBy ? { text: `${row.repostBy.name || row.repostBy.handle} reposted`, url: profileUrlOf(row.repostBy.handle) }
      : row.pinned ? { text: "Pinned", url: null } : null,
  };
  views.set(item, view);
  return view;
}

/**
 * A post a shipped screen read from X's page, as the data layer's `Post`. The page shows no ids for
 * the author or a quoted post, and its media sizes are unknown, so those are left empty.
 */
export function fromView(view: PostView): Post {
  const at = view.dateTime ? Date.parse(view.dateTime) : NaN;
  const media: Media[] = view.photos.map(url => ({ type: "photo", url, w: 0, h: 0 }));
  if (view.videos > 0 && view.poster) {
    media.push({
      type: view.video?.gif ? "gif" : "video", url: view.poster, w: 0, h: 0,
      video: {
        mp4: view.video?.gif ? view.video.file : null,
        files: view.video && !view.video.gif ? [view.video.best, view.video.file].filter((url, i, all): url is string => !!url && all.indexOf(url) === i).map(url => ({ url, bitrate: 0 })) : [],
        durationMs: null, aspect: view.video?.aspect ?? 16 / 9,
      },
    });
  }
  return {
    id: view.postId,
    author: { id: "", handle: view.handle, name: view.name, avatar: view.avatar, verified: view.verified, protected: view.protected },
    parts: view.parts,
    cut: view.textState === "excerpt" || undefined,
    media: media.slice(0, 4),
    counts: { reply: countOf(view.replies), repost: countOf(view.reposts), like: countOf(view.likes), quote: 0, bookmark: 0, views: view.views ? countOf(view.views) : null },
    liked: view.liked,
    reposted: view.reposted,
    bookmarked: view.bookmarked,
    at: Number.isFinite(at) ? at : 0,
    quoted: view.quote ? {
      id: /\/status\/(\d+)/.exec(view.quote.url ?? "")?.[1] ?? "",
      author: { id: "", handle: view.quote.handle ?? "", name: view.quote.name, avatar: null, verified: false, protected: false },
      parts: [{ text: view.quote.text }],
      media: [],
      counts: { reply: 0, repost: 0, like: 0, quote: 0, bookmark: 0, views: null },
      liked: false, reposted: false, bookmarked: false, at: 0,
    } : null,
  };
}
