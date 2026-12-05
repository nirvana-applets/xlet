import { textOf, type CommandSteps, type Step } from "@nirvanacp/sdk/page";
import {
  imageUrl, postUrl, safeLink, validHandle, validId, videoUrl,
  type AccountData, type FeedItem, type MediaData, type MediaTile, type NoticeView, type Person, type PostView, type ProfileHeader, type TextPart, type Trend,
  type VideoView,
} from "../model.ts";

/**
 * Reading X's rendered pages. X marks its parts with `data-testid`; everything read is bounded
 * plain text. Each read function reads only the element it is given and its descendants.
 */

export const POST = 'article[data-testid="tweet"]';
/** Posts and notifications in a list, in page order. */
export const ITEMS = `${POST}, [data-testid="notification"]`;

/** Collapses whitespace and bounds the length of website text. */
export function clean(value: string | null | undefined, limit = 300): string {
  return [...(value ?? "").replace(/\s+/g, " ").trim()].slice(0, limit).join("");
}

/**
 * An element's text split into its lines, as `textOf` reads it: rendered (`innerText`) by
 * default, or without layout with `{ rendered: false }`. X's views are `div`s, each a line of its
 * own as a flex item is in `innerText`, and its inline text is `span`s, so names, handles, counts
 * and headings come out in the same lines layout-free, without making a watch lay the page out.
 * Text where X's stylesheet hides part of a link or a post's own line breaks matter stays
 * rendered. Each caller says which and why.
 */
export function lines(element: Element | null, options: { rendered?: boolean } = {}): string[] {
  const text = element ? textOf(element, options) : "";
  return text.split("\n").map(line => clean(line, 300)).filter(Boolean);
}

/** A short stable key for website text. */
export function hash(text: string): string {
  let value = 5381;
  for (const char of text) value = (value * 33 + char.charCodeAt(0)) >>> 0;
  return value.toString(36);
}

/** X's "Something went wrong" message, when the column shows it with its retry button. */
export function failureText(root: ParentNode): string | null {
  const heading = [...root.querySelectorAll("span")].find(span => /^Something went wrong/i.test(span.textContent ?? ""));
  return heading && root.querySelector('[role="button"], button') ? clean(heading.textContent, 200) : null;
}

/**
 * True while X shows a way to sign in: the login button of its pages, or the landing page it shows
 * at its root while signed out, which has no page column, only Sign in links.
 */
export const signedOut = (doc: Document) =>
  doc.querySelector('[data-testid="loginButton"]') !== null
  || (doc.querySelector("main") === null && doc.querySelector('a[href^="/i/jf/onboarding/web?mode=login"]') !== null);

/** True when `element` belongs to `article` itself, not to a nested quote. */
const own = (element: Element, article: Element) =>
  element.closest(POST) === article && !element.parentElement?.closest('div[role="link"]');
export const owned = (article: Element, selector: string) => [...article.querySelectorAll(selector)].filter(element => own(element, article));

/** The post's own permalink: the link around its time. */
function identityOf(article: Element) {
  const identities = owned(article, "a[href]").filter(link => link.querySelector("time"))
    .map(link => ({ link, id: postUrl(link.getAttribute("href")) })).filter(entry => entry.id !== null);
  const first = identities[0];
  if (!first || identities.some(entry => entry.id!.postId !== first.id!.postId)) return null;
  return { link: first.link, ...first.id! };
}

/** The id of the post an article shows itself (not one it quotes), or null when unclear. */
export const postIdOf = (article: Element): string | null => identityOf(article)?.postId ?? null;

/** The key of a list item: the post id, or a hash of a notification's text. */
export function itemKey(element: Element): string {
  if (element.matches(POST)) return identityOf(element)?.postId ?? `p:${hash(clean(element.textContent, 600))}`;
  return `n:${hash(clean(element.textContent, 600))}`;
}

/** Post text as runs; emoji images become their alt text and links keep their target. */
export function textParts(node: Element | null, limit = 7000): TextPart[] {
  const parts: TextPart[] = [];
  let length = 0;
  const push = (text: string, href?: string) => {
    if (length >= limit || !text) return;
    const slice = [...text].slice(0, limit - length).join("");
    length += [...slice].length;
    parts.push(href ? { text: slice, href } : { text: slice });
  };
  const walk = (current: Node, href?: string) => {
    if (current.nodeType === Node.TEXT_NODE) return push(current.textContent ?? "", href);
    if (!(current instanceof Element)) return;
    if (current.tagName === "IMG") return push(current.getAttribute("alt") ?? "", href);
    if (current.matches("script,style,button,svg")) return;
    const link = current.tagName === "A" ? safeLink(current.getAttribute("href"), current.ownerDocument.location.href) ?? undefined : href;
    for (const child of current.childNodes) walk(child, link);
  };
  if (node) walk(node);
  return parts;
}

/**
 * A video as X's player draws it: its shape from the player's padding box, its length from the
 * Play button's label or the time shown, and its file when the `<video>` names a direct MP4 on X's
 * video host (GIFs). Videos X streams from `blob:` sources have no file here.
 */
/**
 * The length X's Play button names, such as "Play Video. 11 minutes 41 seconds long", as "11:41".
 * The player's own text counts down while X's hidden page plays the video, so it comes second.
 */
function labelLength(player: Element): string | null {
  const label = [...player.querySelectorAll("[aria-label]")].map(element => element.getAttribute("aria-label") ?? "").find(text => / long$/.test(text));
  const unit = (name: string) => Number(new RegExp(`(\\d+) ${name}s?\\b`).exec(label ?? "")?.[1] ?? 0);
  if (!label) return null;
  const [hours, minutes, seconds] = [unit("hour"), unit("minute"), unit("second")];
  if (hours + minutes + seconds === 0) return null;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

export function readVideo(player: Element): VideoView {
  const element = player.querySelector("video");
  const file = videoUrl(element?.getAttribute("src"));
  const padding = [...player.querySelectorAll<HTMLElement>("div[style*='padding-bottom']")]
    .map(box => parseFloat(box.style.paddingBottom)).find(value => value > 0);
  const aspect = padding && 100 / padding > .2 && 100 / padding < 5 ? 100 / padding : 16 / 9;
  const length = labelLength(player) ?? /\b\d{1,2}(?::\d{2}){1,2}\b/.exec(clean(player.textContent, 200))?.[0] ?? null;
  const poster = element?.getAttribute("poster") ?? "";
  const gif = (file !== null && new URL(file).pathname.startsWith("/tweet_video/")) || poster.includes("/tweet_video_thumb/");
  return { file, aspect, length: gif ? null : length, gif };
}

const plain = (parts: TextPart[]) => parts.map(part => part.text).join("");

/**
 * A control's count as X shows it. While X animates a count from one value to the next, it holds
 * both values at once, each in its own text, so the whole text would read "1920" for 19 to 20.
 * Then the count is the text that matches the control's label ("20 Likes. Like"), else the last.
 */
function count(element: Element | undefined): string {
  const box = element?.querySelector('[data-testid="app-text-transition-container"]')?.parentElement ?? element;
  const texts = box ? [...box.querySelectorAll("span")].filter(span => span.childElementCount === 0)
    .map(span => clean(span.textContent, 20)).filter(Boolean) : [];
  if (texts.length < 2) return clean(element?.textContent, 20);
  const exact = /^([\d,]+)\s/.exec(element!.getAttribute("aria-label") ?? "")?.[1];
  return texts.find(text => text === exact) ?? texts[texts.length - 1]!;
}

/** One post card, or null when its identity is not clear. */
export function readPost(article: Element): PostView | null {
  const identity = identityOf(article);
  if (!identity) return null;
  // Before X inserts the img, the photo is already the background of its wrapper. A post always has
  // one, so a cell without it is one X has not filled, or recycled far from its scroll position:
  // reading it would replace the post's text and media with nothing.
  const avatar = imageUrl(owned(article, '[data-testid="Tweet-User-Avatar"] img')[0]?.getAttribute("src"))
    ?? imageUrl(/url\("?([^")]+)"?\)/u.exec((owned(article, '[data-testid="Tweet-User-Avatar"] [style*="background-image"]')[0] as HTMLElement | undefined)?.style.backgroundImage ?? "")?.[1]);
  if (!avatar) return null;
  const time = identity.link.querySelector("time");
  const textNode = owned(article, '[data-testid="tweetText"]')[0] ?? null;
  const parts = textNode ? textParts(textNode) : [];
  const full = textNode?.textContent ?? "";
  const nameLink = owned(article, '[data-testid="User-Name"] a')[0];
  const control = (id: string) => owned(article, `[data-testid="${id}"]`)[0];
  const photos = owned(article, '[data-testid="tweetPhoto"] img').filter(image => {
    const target = postUrl(image.closest("a[href]")?.getAttribute("href")?.replace(/\/photo\/[0-9]+$/, ""));
    return target?.postId === identity.postId;
  }).map(image => imageUrl(image.getAttribute("src"))).filter((src): src is string => src !== null).slice(0, 4);

  const player = owned(article, '[data-testid="videoPlayer"]')[0];
  const social = owned(article, '[data-testid="socialContext"]')[0];
  const quoteBox = [...article.querySelectorAll('div[role="link"]')]
    .find(box => box.closest(POST) === article && box.querySelector('[data-testid="User-Name"]'));
  let quote: PostView["quote"] = null;
  if (quoteBox) {
    // Layout-free: a name and a handle, each its own view.
    const name = lines(quoteBox.querySelector('[data-testid="User-Name"]'), { rendered: false });
    const handle = name.find(line => line.startsWith("@"))?.slice(1) ?? null;
    // X's quote box has no link to the quoted post itself; a status link of another author inside
    // it is a post the quoted post quotes, so only the quote author's own link is taken.
    const link = postUrl(quoteBox.querySelector('a[href*="/status/"]')?.getAttribute("href")?.replace(/\/(photo|video)\/[0-9]+$/, ""));
    quote = {
      name: name[0] ?? "",
      handle: validHandle(handle) ? handle : null,
      // The whole quoted text X shows; the saved snapshot cuts it once, with a mark (X-9).
      text: clean(quoteBox.querySelector('[data-testid="tweetText"]')?.textContent, 4000),
      url: link && handle && link.handle.toLowerCase() === handle.toLowerCase() ? link.url : null,
    };
  }

  return {
    postId: identity.postId,
    url: identity.url,
    handle: identity.handle,
    name: clean(nameLink?.textContent, 200) || identity.handle,
    avatar,
    verified: owned(article, '[data-testid="User-Name"] [data-testid="icon-verified"]').length > 0,
    // X marks an account whose posts are protected with a lock beside its name.
    protected: owned(article, '[data-testid="User-Name"] [data-testid="icon-lock"]').length > 0,
    time: clean(time?.textContent, 60),
    dateTime: time?.getAttribute("datetime")?.slice(0, 40) ?? null,
    parts,
    textState: !full ? "unavailable"
      : plain(parts).length < full.length || control("tweet-text-show-more-link") ? "excerpt" : "complete",
    photos,
    videos: owned(article, '[data-testid="videoPlayer"]').length,
    poster: imageUrl(owned(article, '[data-testid="videoPlayer"] video')[0]?.getAttribute("poster")),
    video: player ? readVideo(player) : null,
    replies: count(control("reply")),
    reposts: count(control("retweet") ?? control("unretweet")),
    likes: count(control("like") ?? control("unlike")),
    // A focused post's analytics link reads "87.7K Views"; a list row's reads "87K".
    views: count(owned(article, 'a[href$="/analytics"]')[0]).replace(/\s*views?$/i, ""),
    liked: !!control("unlike"),
    reposted: !!control("unretweet"),
    bookmarked: !!control("removeBookmark"),
    canLike: !!(control("like") ?? control("unlike")),
    canBookmark: !!(control("bookmark") ?? control("removeBookmark")),
    canRepost: !!(control("retweet") ?? control("unretweet")),
    at: placeOf(article, identity.postId),
    quote,
    context: social ? {
      text: clean(social.textContent, 200),
      url: safeLink(social.closest("a[href]")?.getAttribute("href"), article.ownerDocument.location.href),
    } : null,
  };
}

/** X's short times on a row: "19h", "5m", "Nov 13", "Nov 13, 2025". */
const isTime = (line: string) => /^[0-9]{1,2}[smhd]$/.test(line) || /^[A-Z][a-z]{2} [0-9]{1,2}(, [0-9]{4})?$/.test(line);

/** An SVG path as X draws its icons: numbers, commands and separators only. */
const iconPath = (d: string | null | undefined) => d && d.length <= 4000 && /^[0-9A-Za-z.,\s-]+$/.test(d) ? d : null;

/**
 * A notification, by its rendered lines: the first is the headline ("Ana liked your post"), the
 * lines up to X's time explain it, and the lines after it are the post's text, as X's app shows
 * them under the headline in grey. The type icon is X's own.
 */
function readNotice(element: Element): NoticeView | null {
  const text = clean(element.textContent, 600);
  if (!text) return null;
  const link = [...element.querySelectorAll("a[href]")].map(a => postUrl(a.getAttribute("href"))).find(Boolean);
  // Rendered: the body is the post's text, whose line breaks are X's `pre-wrap` newlines and whose
  // links X shortens by hiding their ends with its stylesheet; a layout-free read would join the
  // lines and show the hidden ends.
  const shown = lines(element).slice(0, 40).map(line => line.replace(/\s*·$/, "")).filter(line => line && line !== "·");
  const at = shown.findIndex(isTime);
  const head = at > 0 ? shown.slice(0, at) : shown.slice(0, 1);
  const title = head[0] ?? text;
  return {
    id: hash(text),
    text,
    title,
    summary: head.slice(1).join(" ").slice(0, 400),
    time: at > 0 ? shown[at] : null,
    body: (at > 0 ? shown.slice(at + 1) : shown.slice(1)).join("\n").slice(0, 600),
    icon: iconPath(element.querySelector("svg path")?.getAttribute("d")),
    tone: /\bliked\b/i.test(title) ? "like" : /\breposted\b/i.test(title) ? "repost" : "other",
    url: link?.url ?? null,
    avatars: [...element.querySelectorAll("img")].map(image => imageUrl(image.getAttribute("src")))
      .filter((src): src is string => src !== null).slice(0, 4),
  };
}

/** A post or a notification row. */
export function readItem(element: Element): FeedItem | null {
  if (element.matches(POST)) {
    const post = readPost(element);
    return post && { kind: "post", post };
  }
  const notice = readNotice(element);
  return notice && { kind: "notice", notice };
}

/** The handle of a `UserCell` row, or a hash when the row links no profile. */
export function personKey(cell: Element): string {
  return handleOf(cell) ?? `u:${hash(clean(cell.textContent, 300))}`;
}

function handleOf(cell: Element): string | null {
  return [...cell.querySelectorAll("a[href]")].map(a => /^\/([A-Za-z0-9_]{1,15})$/.exec(a.getAttribute("href") ?? "")?.[1])
    .find(validHandle) ?? null;
}

/** An account row from a `UserCell` element. */
export function readPerson(cell: Element): Person | null {
  const handle = handleOf(cell);
  if (!handle) return null;
  // Rendered: the bio's links are shortened by X's stylesheet, which a layout-free read cannot see.
  const text = lines(cell);
  const at = text.findIndex(line => line.toLowerCase() === `@${handle.toLowerCase()}`);
  return {
    handle,
    name: (at > 0 ? text[0] : null) ?? handle,
    avatar: imageUrl(cell.querySelector("img")?.getAttribute("src")),
    verified: cell.querySelector('[data-testid="icon-verified"]') !== null,
    description: clean(text.slice(at + 1).filter(line => !/^(Follow|Following|Follows you|Unfollow)$/.test(line)).join(" "), 300),
  };
}

/** A post count or similar figure under a trend ("12.5K posts"). */
const isMeta = (line: string) => /\b(posts?|tweets?)$/i.test(line) || /^[0-9][0-9.,]*[KMB]?$/i.test(line);
/** A trend's category line ("Trending in Sports", "Politics · Trending", "News · LIVE"). */
const isContext = (line: string) => line.length <= 80 && /trending|^[^·]{1,40} · [^·]{1,40}$|^(sports|politics|entertainment|news|technology|business|music|gaming)$/i.test(line);

/**
 * A trend cell. Regular trends show the category, the topic, then a post count; news-style
 * trends lead with a headline and put the category below it. Lines are mapped by their role,
 * not their position: the category is the line that reads like one, the name is the first other line.
 */
export function readTrend(element: Element): Trend | null {
  // Layout-free: a category, a topic and a count, each its own view.
  const text = lines(element, { rendered: false }).filter(line => line !== "·");
  const context = text.find(isContext) ?? "";
  const rest = text.filter(line => line !== context);
  const name = clean(rest.find(line => !isMeta(line)) ?? "", 200);
  if (!name) return null;
  return { context, name, meta: rest.filter(line => line !== name && isMeta(line)).join(" · ").slice(0, 120) };
}

/** The profile header for the handle in the page's URL, or null until X shows it. */
export function readProfileHeader(root: Element): ProfileHeader | null {
  const handle = root.ownerDocument.location.pathname.split("/")[1] ?? "";
  const nameBox = root.querySelector('[data-testid="UserName"]');
  // Layout-free: the name and the handle, each its own view.
  const nameLines = lines(nameBox, { rendered: false });
  if (!nameBox || !nameLines.some(line => line.toLowerCase() === `@${handle.toLowerCase()}`)) return null;
  const linked = (path: string) => imageUrl(root.querySelector(`a[href="/${handle}/${path}" i] img`)?.getAttribute("src"));
  return {
    handle,
    name: nameLines[0],
    verified: nameBox.querySelector('[data-testid="icon-verified"]') !== null,
    avatar: linked("photo"),
    banner: linked("header_photo"),
    description: clean(root.querySelector('[data-testid="UserDescription"]')?.textContent, 1000),
    // Each item (location, link, join date) is its own child; textContent would run them together.
    details: clean([...root.querySelector('[data-testid="UserProfileHeader_Items"]')?.children ?? []]
      .map(item => item.textContent?.trim()).filter(Boolean).join(" · "), 300),
    links: [...root.querySelectorAll("a[href]")]
      .filter(a => new RegExp(`^/${handle}/(following|followers|verified_followers)$`, "i").test(a.getAttribute("href") ?? ""))
      .slice(0, 2).flatMap(a => {
        const url = safeLink(a.getAttribute("href"), root.ownerDocument.location.href);
        return url ? [{ label: clean(a.textContent, 60), url }] : [];
      }),
    own: root.querySelector('[data-testid="editProfileButton"]') !== null,
  };
}

/**
 * The photo X's viewer centres, and whether another one follows it. The centred photo is the one
 * across the middle of the viewer, else the one nearest it; a following photo is one whose centre
 * lies right of it. Positions are compared with each other, not with the window, so they hold
 * whatever width the page is laid out at.
 */
export function readPhoto(overlay: Element): MediaData | null {
  const view = overlay.getBoundingClientRect();
  const middle = view.width > 0 ? view.left + view.width / 2 : (overlay.ownerDocument.defaultView?.innerWidth ?? 0) / 2;
  const photos = [...overlay.querySelectorAll("img")].flatMap(image => {
    const src = imageUrl(image.getAttribute("src"));
    const box = image.getBoundingClientRect();
    return src && new URL(src).pathname.startsWith("/media/") && box.width > 0 ? [{ src, centre: box.left + box.width / 2, box }] : [];
  });
  const selected = photos.find(photo => photo.box.left <= middle && photo.box.right >= middle)
    ?? [...photos].sort((a, b) => Math.abs(a.centre - middle) - Math.abs(b.centre - middle))[0];
  if (!selected) return null;
  const src = new URL(selected.src);
  if (src.searchParams.has("name")) src.searchParams.set("name", "large");
  return { image: src.href, hasNext: photos.some(photo => photo.centre > selected.box.right) };
}

/** A tile of X's media grid; its link is a photo or video path such as `/NASA/status/123/photo/1`. */
export const TILE = 'li[role="listitem"]';
/** A tile's link, to find tiles without `:has()`. */
export const TILE_LINK = `${TILE} a[href*="/status/"]`;
const TILE_PATH = /^\/([A-Za-z0-9_]{1,15})\/status\/([0-9]{1,25})\/(photo|video)\/([1-4])$/;

/** A key for a media tile: its post, kind and position, all from its link. */
export function tileKey(element: Element): string {
  const href = element.querySelector('a[href*="/status/"]')?.getAttribute("href") ?? "";
  return `m:${hash(href)}`;
}

/** One tile of X's media grid: the post it belongs to, photo or video, and its preview image. */
export function readTile(element: Element): MediaTile | null {
  const match = TILE_PATH.exec(element.querySelector('a[href*="/status/"]')?.getAttribute("href") ?? "");
  if (!match || !validHandle(match[1]) || !validId(match[2])) return null;
  const image = imageUrl(element.querySelector("img")?.getAttribute("src"));
  return { handle: match[1], postId: match[2], kind: match[3] as "photo" | "video", index: Number(match[4]), image };
}

const STATE = "window.__INITIAL_STATE__=";

type Bootstrap = { length: number; account: { handle: string; name: string } | null };

/**
 * The last parse of each bootstrap script, by its text length. The `account` reader runs on Home
 * after every change of the page, and X's bootstrap state is large; it is parsed again only when
 * its text has grown, as a streamed script does.
 */
const parsed = new WeakMap<HTMLScriptElement, Bootstrap>();

/** The signed-in account from X's bootstrap state; never the author of a post on the page. */
function bootstrapAccount(doc: Document): { handle: string; name: string } | null {
  const script = [...doc.scripts].find(element => element.textContent?.startsWith(STATE));
  if (!script) return null;
  const text = script.textContent ?? "";
  const last = parsed.get(script);
  if (last && last.length === text.length) return last.account;
  let found: { handle: string; name: string } | null = null;
  try {
    const end = text.indexOf(";window.");
    const initial = JSON.parse(text.slice(STATE.length, end < 0 ? undefined : end));
    const user = initial.entities?.users?.entities?.[initial.session?.user_id];
    found = validHandle(user?.screen_name) && typeof user.name === "string" ? { handle: user.screen_name.toLowerCase(), name: user.name } : null;
  } catch {
    // A streamed script may be incomplete; the next mutation reads it again once it grows.
  }
  parsed.set(script, { length: text.length, account: found });
  return found;
}

/**
 * The account handle, confirmed by X's own signed-in controls: the desktop profile link, the mobile
 * profile menu labelled with the account's name, or the signed-in navigation bar.
 */
export function currentAccount(doc: Document): AccountData | null {
  const link = doc.querySelector('[data-testid="AppTabBar_Profile_Link"]')?.getAttribute("href")?.match(/^\/([A-Za-z0-9_]{1,15})$/)?.[1];
  const account = bootstrapAccount(doc);
  if (validHandle(link)) return { handle: link.toLowerCase(), name: account?.handle === link.toLowerCase() ? account.name : null };
  if (!account) return null;
  const mobile = doc.querySelector('[data-testid="DashButton_ProfileIcon_Link"]');
  if (mobile) return mobile.getAttribute("aria-label") === `Profile menu ${account.name}` ? account : null;
  return doc.querySelector('[data-testid="AppTabBar_Notifications_Link"]') ? account : null;
}

/** The adapter's account: the handle, null when X shows its login button, undefined when the page shows neither. */
export function account(doc: Document): string | null | undefined {
  if (doc.readyState === "loading") return undefined;
  if (signedOut(doc)) return null;
  return currentAccount(doc)?.handle ?? undefined;
}

/** Steps, the wanted state already held, or a load-more command's end of the list. */
export type CommandResult = CommandSteps | { satisfied: true } | { done: true };

/** X's controls for a toggle; `confirm` names the item of the menu the control opens, as Repost has. */
export interface Toggle { on: string; off: string; confirm?: { on: string; off: string } }

/** How long a control's menu has to open. */
export const MENU_MS = 3_000;

/** How long a post has to render after X's page scrolls back to it. */
const REACH_MS = 4_000;

/**
 * The post `id` in `doc`, or, when X dropped its cell from a long list, the scroll back to where
 * the list placed it (`at`, from the last read), after which the command's clicks wait for it.
 * X keeps only the cells near its own scroll position, which Show more leaves at the list's end.
 */
export function reachPost(doc: Document, id: unknown, at: unknown): { article: Element | null; steps: Step[]; wait?: number } {
  if (!validId(id)) throw new Error("Not a post");
  const article = [...doc.querySelectorAll(POST)].find(element => identityOf(element)?.postId === id);
  if (article) return { article, steps: [] };
  const place = placesOf(doc).get(id as string) ?? at;
  if (typeof place !== "number" || !Number.isFinite(place) || place < 0) throw new Error("This post isn't on the page");
  return { article: null, steps: [{ op: "scroll", to: { y: place } }], wait: REACH_MS };
}

/** The last known place of each post X's list drew, per page path, kept while the page lives. */
const places = new Map<string, Map<string, number>>();
/** Posts placed in the current read pass, which a shift found later in the pass leaves alone. */
let placedNow: Set<string> | null = null;

/** Pages whose places are kept; the page used longest ago goes first. */
const PLACE_PAGES = 16;

function placesOf(doc: Document): Map<string, number> {
  const path = doc.location.pathname;
  const known = places.get(path) ?? new Map<string, number>();
  places.delete(path);
  places.set(path, known);
  if (places.size > PLACE_PAGES) places.delete(places.keys().next().value!);
  return known;
}

/**
 * Records where X's list draws the post `id` now. X moves every row below a change, when it adds
 * newer posts at the top or measures a row again, and keeps only the rows on screen; so when a
 * drawn post moved, the rows below it that are not drawn move by as much. `reachPost` then scrolls
 * to where a row the reader still holds is now, not where the applet last saw it.
 */
function notePlace(doc: Document, id: string, place: number) {
  const known = placesOf(doc);
  if (!placedNow) {
    placedNow = new Set();
    queueMicrotask(() => { placedNow = null; });
  }
  const before = known.get(id);
  if (before !== undefined && before !== place) {
    for (const [key, value] of known) if (value >= before && !placedNow.has(key)) known.set(key, value + place - before);
  }
  known.set(id, place);
  placedNow.add(id);
}

/** Where X's list places a post's cell, in pixels from the list's top; null outside a list. */
function placeOf(article: Element, id: string): number | null {
  const style = article.closest('[data-testid="cellInnerDiv"]')?.getAttribute("style") ?? "";
  const match = /translateY\(([0-9.]+)px\)/.exec(style);
  if (!match) return null;
  const place = Math.round(Number(match[1]));
  notePlace(article.ownerDocument, id, place);
  return place;
}

/** A selector for the article whose own permalink names the post `id`, not one quoting it. */
export function postSelector(id: string): string {
  // An article quoting the post links it inside its quote box (`div[role="link"]`), the part
  // `owned()` leaves out, so it is excluded.
  const permalink = `a[href$="/status/${id}"] time`;
  return `${POST}:has(${permalink}):not(:has(div[role="link"] ${permalink}))`;
}

/**
 * A desired-state toggle on the post `id` in `doc`: does nothing when the post already shows
 * `on`, else clicks X's own control (and its menu's item) and waits for X to show the opposite one.
 */
export function toggle(doc: Document, id: unknown, at: unknown, on: unknown, press: Toggle): CommandResult {
  if (typeof on !== "boolean") throw new Error("Needs a boolean");
  const { article, steps, wait } = reachPost(doc, id, at);
  const shows = (element: Element) => owned(element, `[data-testid="${press.off}"]`).length > 0;
  if (article && shows(article) === on) return { satisfied: true };
  const post = postSelector(id as string);
  if (article && !owned(article, `[data-testid="${on ? press.on : press.off}"]`).length) throw new Error("X shows no control for this here");
  const confirm = on ? press.confirm?.on : press.confirm?.off;
  return {
    steps: [
      ...steps,
      { op: "click", target: { css: `${post} [data-testid="${on ? press.on : press.off}"]` }, ...(wait ? { timeoutMs: wait } : {}) },
      ...(confirm ? [{ op: "click" as const, target: { css: `[role="menu"] [data-testid="${confirm}"]` }, timeoutMs: MENU_MS }] : []),
    ],
    until: now => {
      const found = [...now.querySelectorAll(POST)].find(element => identityOf(element)?.postId === id);
      return found !== undefined && shows(found) === on;
    },
  };
}
