/** Data the adapters publish and the screens render. Website text is plain strings only. */

export const ORIGIN = "https://x.com";

// ---- Page data ------------------------------------------------------------------------------

/** A run of post text; links, mentions and hashtags carry an absolute href. */
export interface TextPart {
  text: string;
  href?: string;
}

export interface PostView {
  postId: string;
  url: string;
  handle: string;
  name: string;
  avatar: string | null;
  verified: boolean;
  /** The author's posts are protected: X shows a lock beside the name. */
  protected: boolean;
  /** X's short relative time ("3h") and the machine-readable time, when shown. */
  time: string;
  dateTime: string | null;
  parts: TextPart[];
  textState: "complete" | "excerpt" | "unavailable";
  photos: string[];
  videos: number;
  /** The first video's preview image, when the page shows one. */
  poster: string | null;
  /** The first video's shape and length, as X's player shows them; null keeps the website tile. */
  video: VideoView | null;
  replies: string;
  reposts: string;
  likes: string;
  views: string;
  liked: boolean;
  reposted: boolean;
  bookmarked: boolean;
  /** The controls this page offers for the post, so the screen shows only working buttons. */
  canLike: boolean;
  canBookmark: boolean;
  canRepost: boolean;
  /** Where X's list places the post, so a command can scroll X back to it after X drops its cell. */
  at: number | null;
  /** `poster` is the quoted post's first video or GIF, drawn with a play badge; the card never plays it. */
  quote: { handle: string | null; name: string; text: string; url: string | null; poster: string | null } | null;
  /** "Name reposted" or "Pinned", linked to its account when X links it. */
  context: { text: string; url: string | null } | null;
}

/**
 * A video or GIF. `file` is the MP4 on `video.twimg.com` the row plays: a GIF's file, or the
 * largest file of a video at or under the inline bitrate. `best` is the largest file, for the
 * full-screen player. Both are null for a video X only streams (a live broadcast, some ads), which
 * plays in X's own player from the post. `aspect` is width over height; `length` is X's label,
 * such as "0:42".
 */
export interface VideoView {
  file: string | null;
  best: string | null;
  aspect: number;
  length: string | null;
  gif: boolean;
}

/** A notification without a post body, such as "X and 3 others liked your post". */
export interface NoticeView {
  id: string;
  /** The whole row's text, for its key and its label. */
  text: string;
  /** The bold first line, the lines that explain it, X's time and the post's text in grey. */
  title: string;
  summary: string;
  time: string | null;
  body: string;
  /** X's own type icon, as an SVG path, and its color. */
  icon: string | null;
  tone: "like" | "repost" | "other";
  url: string | null;
  avatars: string[];
}

/** `linked`: joined to the next row of its list as one conversation. */
export type FeedItem = { kind: "post"; post: PostView; linked?: boolean } | { kind: "notice"; notice: NoticeView };

export interface Person {
  handle: string;
  name: string;
  avatar: string | null;
  verified: boolean;
  description: string;
}

export interface Trend {
  context: string;
  name: string;
  meta: string;
}

export interface ProfileHeader {
  handle: string;
  name: string;
  verified: boolean;
  avatar: string | null;
  banner: string | null;
  description: string;
  details: string;
  /** Following and followers counts as X labels them, with their links. */
  links: { label: string; url: string }[];
  own: boolean;
}

/** A tile of X's media grid (search Media and profile Media): one photo or video of a post. */
export interface MediaTile {
  handle: string;
  postId: string;
  kind: "photo" | "video";
  index: number;
  image: string | null;
}

export interface AccountData {
  handle: string | null;
  name: string | null;
}

// ---- Validation -----------------------------------------------------------------------------

export const validHandle = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_]{1,15}$/.test(value);
export const validId = (value: unknown): value is string => typeof value === "string" && /^[0-9]{1,25}$/.test(value);
export const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

/** An http(s) URL without credentials, or null. */
export function safeLink(value: unknown, base?: string): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value, base);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/** Only X's own image hosts; the foreground loads these directly. */
export function imageUrl(value: unknown): string | null {
  const safe = safeLink(value);
  if (!safe) return null;
  const url = new URL(safe);
  return url.protocol === "https:" && ["pbs.twimg.com", "abs.twimg.com"].includes(url.hostname) && !url.port ? url.href : null;
}

/** An MP4 file on X's video host, or null. Nothing else plays in the applet. */
export function videoUrl(value: unknown): string | null {
  const safe = safeLink(value);
  if (!safe) return null;
  const url = new URL(safe);
  return url.protocol === "https:" && url.hostname === "video.twimg.com" && !url.port && url.pathname.endsWith(".mp4") ? url.href : null;
}

/** The canonical post URL `https://x.com/<handle>/status/<id>`, or null. */
export function postUrl(value: unknown): { postId: string; handle: string; url: string } | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value, ORIGIN);
    const match = /^\/([A-Za-z0-9_]{1,15})\/status\/([0-9]{1,25})$/.exec(url.pathname);
    return url.origin === ORIGIN && !url.username && !url.password && match
      ? { postId: match[2], handle: match[1], url: `${ORIGIN}/${match[1]}/status/${match[2]}` } : null;
  } catch {
    return null;
  }
}

export const profileUrl = (handle: string) => `${ORIGIN}/${handle}`;
export const searchUrl = (query: string, tab?: string) =>
  `${ORIGIN}/search?q=${encodeURIComponent(query)}&src=typed_query${tab ? `&f=${tab}` : ""}`;

/**
 * The photos of posts whose photo the person opened, kept so the viewer pages through them
 * itself: moving X's own page to another photo URL reloads X, which loses its timeline.
 */
const openedPhotos = new Map<string, string[]>();

/** Keeps a post's photos as the viewer shows them, at X's large size. */
export function rememberPhotos(postId: string, photos: string[]) {
  const large = photos.flatMap(photo => {
    const safe = imageUrl(photo);
    if (!safe) return [];
    const url = new URL(safe);
    if (url.searchParams.has("name")) url.searchParams.set("name", "large");
    return [url.href];
  });
  openedPhotos.delete(postId);
  if (large.length) openedPhotos.set(postId, large);
  if (openedPhotos.size > 50) openedPhotos.delete(openedPhotos.keys().next().value!);
}

/** The photos remembered for a post, or null when it was opened another way, such as a link. */
export const photosOf = (postId: string) => openedPhotos.get(postId) ?? null;

/** A video the full-screen player shows: the file, its poster and shape, its post and where to start. */
export interface OpenedVideo {
  file: string;
  poster: string | null;
  aspect: number;
  gif: boolean;
  /** The post's address, for the player's Open post. */
  url: string;
  /** Seconds into the video, where the row's video stood. */
  at: number;
}

/** The video each post last opened full screen, kept as `rememberPhotos` keeps photos. */
const openedVideos = new Map<string, OpenedVideo>();
/** Where the player left each post's video, in seconds, until the row takes it back. */
const reached = new Map<string, number>();

/** Keeps the video a row or tile opens, so the player draws it at once. */
export function rememberVideo(postId: string, video: OpenedVideo) {
  openedVideos.delete(postId);
  openedVideos.set(postId, video);
  reached.delete(postId);
  if (openedVideos.size > 50) openedVideos.delete(openedVideos.keys().next().value!);
}

/** The video remembered for a post, or null when the player was reached another way. */
export const videoOf = (postId: string) => openedVideos.get(postId) ?? null;

/** The player's last position for a post's video. */
export function leaveVideo(postId: string, at: number) {
  reached.set(postId, at);
  if (reached.size > 50) reached.delete(reached.keys().next().value!);
}

/** The position the player left a post's video at, once: the row's video moves there. */
export function takeVideoPosition(postId: string): number | null {
  const at = reached.get(postId);
  reached.delete(postId);
  return at ?? null;
}

/**
 * What a row knew of an account it opened, by lowercase handle: the id of a post of theirs (the
 * record stays the entities'), or the name and picture a person row showed.
 */
const authors = new Map<string, string | Person>();

/**
 * Remembers the account a row opens, so the profile can draw its name and picture at once: a post
 * row gives the post, a person row the person.
 */
export function rememberAuthor(from: PostView | Person) {
  const handle = from.handle.toLowerCase();
  authors.delete(handle);
  authors.set(handle, "postId" in from ? from.postId : from);
  if (authors.size > 50) authors.delete(authors.keys().next().value!);
}

/** The id of the post a row last opened `handle`'s profile from, or undefined. */
export const authorPostOf = (handle: string) => {
  const known = authors.get(handle.toLowerCase());
  return typeof known === "string" ? known : undefined;
};

/** The person a person row last opened `handle`'s profile from, or undefined. */
export const authorPersonOf = (handle: string) => {
  const known = authors.get(handle.toLowerCase());
  return typeof known === "object" ? known : undefined;
};

/** Forgets the remembered authors when the account signs out, so no other account's visit uses them. */
export const forgetAuthors = () => { authors.clear(); };
/** Forgets the videos opened and the positions the player reached, for the next account (X9). */
export const forgetVideos = () => { openedVideos.clear(); reached.clear(); };

/** The account's picture as Home last showed it, for the reply bar on pages where X's header has none. */
let ownAvatar: string | null = null;
export const rememberOwnAvatar = (src: string | null) => { if (src) ownAvatar = src; };
export const lastOwnAvatar = () => ownAvatar;
/** Forgets the picture when the account signs out or changes, so no other account sees it. */
export const forgetOwnAvatar = () => { ownAvatar = null; };
