/**
 * Image cards: one PNG per saved post, drawn on a canvas 1 080 px wide from the post's snapshot,
 * in the app's light or dark colours, with the post link at the foot. Nothing here reads the
 * website: the avatar and the first photo or poster are the image URLs the snapshot kept.
 *
 * Images load with `crossOrigin = "anonymous"`. When X's image host does not allow that, the
 * canvas is tainted and `toDataURL` throws, so the card is drawn again without images and says
 * so (decision-0036). A save is a `data:` URL of at most 2 MiB, so the card is scaled down
 * until its PNG fits.
 */
import { dayOf, linkOf } from "./export";
import { imageUrl, validHandle } from "./model";
import type { Bookmark } from "./store";

export type CardTheme = "light" | "dark";
/** What happened to the card's images: drawn, one failed to load, the canvas was tainted, or the post has none. */
export type CardImages = "kept" | "load" | "taint" | "none";

export interface Card { url: string; filename: string; images: CardImages; scale: number; width: number; height: number }

/** At most this many cards per export. */
export const CARD_LIMIT = 50;
const WIDTH = 1080;
const PAD = 64;
const INNER = WIDTH - PAD * 2;
const AVATAR = 96;
const MAX_LINES = 30;
const MAX_PHOTO = 1350;
/** A `data:` URL a save takes is at most 2 MiB; leave room for the prefix. */
const MAX_URL = 2 * 1024 * 1024 - 1024;
const IMAGE_WAIT_MS = 10_000;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const COLORS: Record<CardTheme, { canvas: string; ink: string; ink2: string; line: string }> = {
  light: { canvas: "#ffffff", ink: "#0f1419", ink2: "#536471", line: "#eff3f4" },
  dark: { canvas: "#000000", ink: "#e7e9ea", ink2: "#71767b", line: "#2f3336" },
};

/** An image, or null when it fails or takes longer than ten seconds. */
function loadImage(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise(resolve => {
    const image = new Image();
    const timer = setTimeout(() => { image.src = ""; resolve(null); }, IMAGE_WAIT_MS);
    image.crossOrigin = "anonymous";
    image.referrerPolicy = "no-referrer";
    image.onload = () => { clearTimeout(timer); resolve(image.naturalWidth > 0 ? image : null); };
    image.onerror = () => { clearTimeout(timer); resolve(null); };
    image.src = src;
  });
}

/** Lines of at most `width`, breaking at spaces, and inside a word only when the word alone is wider. */
export function wrapText(context: CanvasRenderingContext2D, text: string, width: number, maxLines = MAX_LINES): string[] {
  const lines: string[] = [];
  for (const paragraph of text.replace(/\r\n?/gu, "\n").split("\n")) {
    let line = "";
    for (const token of paragraph.split(/(\s+)/u)) {
      if (!token) continue;
      const next = line + token;
      if (context.measureText(next).width <= width) { line = next; continue; }
      if (line.trim()) lines.push(line.trimEnd());
      line = "";
      if (/^\s+$/u.test(token)) continue;
      for (const char of Array.from(token)) {
        if (line && context.measureText(line + char).width > width) { lines.push(line); line = ""; }
        line += char;
      }
    }
    lines.push(line.trimEnd());
    if (lines.length > maxLines) break;
  }
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S{0,2}$/u, "") + "…";
  }
  return lines;
}

function readableDate(dateTime: string, fallbackMs: number): string {
  const date = new Date(dateTime || fallbackMs);
  if (Number.isNaN(date.getTime())) return dayOf(fallbackMs);
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

interface Content { name: string; handle: string; date: string; text: string; link: string; quote: string }

function contentOf(bookmark: Bookmark): Content {
  const post = bookmark.post;
  return {
    name: post?.name || (post?.handle ? `@${post.handle}` : "Post"),
    handle: post?.handle ? `@${post.handle}` : "",
    date: readableDate(post?.dateTime ?? "", bookmark.savedAtMs),
    text: post?.text ?? "",
    link: linkOf(bookmark),
    quote: post?.quote ? `Quoting @${post.quote.handle}` : "",
  };
}

/** Draws the card at `scale` on a new canvas, with the images it is given. */
function draw(content: Content, theme: CardTheme, scale: number, avatar: HTMLImageElement | null, photo: HTMLImageElement | null): HTMLCanvasElement {
  const colors = COLORS[theme];
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("NO_CANVAS");

  context.font = `400 44px ${FONT}`;
  const lines = wrapText(context, content.text, INNER);
  const textTop = PAD + AVATAR + 40;
  const textHeight = lines.length * 60;
  const photoHeight = photo ? Math.min(MAX_PHOTO, Math.round(INNER * photo.naturalHeight / photo.naturalWidth)) : 0;
  const quoteHeight = content.quote ? 56 : 0;
  const photoTop = textTop + textHeight + (lines.length ? 24 : 0) + quoteHeight;
  const footTop = photoTop + (photo ? photoHeight + 40 : 16);
  const height = footTop + 32 + 40 + PAD;

  canvas.width = Math.round(WIDTH * scale);
  canvas.height = Math.round(height * scale);
  context.scale(scale, scale);
  context.fillStyle = colors.canvas;
  context.fillRect(0, 0, WIDTH, height);
  context.textBaseline = "alphabetic";

  // Avatar, a circle; without its image a plain disc.
  context.save();
  context.beginPath();
  context.arc(PAD + AVATAR / 2, PAD + AVATAR / 2, AVATAR / 2, 0, Math.PI * 2);
  context.closePath();
  context.clip();
  if (avatar) context.drawImage(avatar, PAD, PAD, AVATAR, AVATAR);
  else { context.fillStyle = colors.line; context.fillRect(PAD, PAD, AVATAR, AVATAR); }
  context.restore();

  const left = PAD + AVATAR + 24;
  const room = WIDTH - PAD - left;
  context.fillStyle = colors.ink;
  context.font = `700 40px ${FONT}`;
  context.fillText(fit(context, content.name, room), left, PAD + 42);
  context.fillStyle = colors.ink2;
  context.font = `400 34px ${FONT}`;
  context.fillText(fit(context, [content.handle, content.date].filter(Boolean).join(" · "), room), left, PAD + 88);

  context.fillStyle = colors.ink;
  context.font = `400 44px ${FONT}`;
  lines.forEach((line, index) => context.fillText(line, PAD, textTop + 44 + index * 60));

  if (content.quote) {
    context.fillStyle = colors.ink2;
    context.font = `400 32px ${FONT}`;
    context.fillText(fit(context, content.quote, INNER), PAD, textTop + textHeight + (lines.length ? 24 : 0) + 36);
  }

  if (photo) {
    context.save();
    roundRect(context, PAD, photoTop, INNER, photoHeight, 24);
    context.clip();
    // Cover: crop the middle of a photo taller than the room.
    const sourceHeight = Math.min(photo.naturalHeight, photo.naturalWidth * photoHeight / INNER);
    context.drawImage(photo, 0, (photo.naturalHeight - sourceHeight) / 2, photo.naturalWidth, sourceHeight, PAD, photoTop, INNER, photoHeight);
    context.restore();
  }

  context.fillStyle = colors.line;
  context.fillRect(PAD, footTop, INNER, 2);
  context.fillStyle = colors.ink2;
  context.font = `400 28px ${FONT}`;
  context.fillText(fit(context, content.link, INNER), PAD, footTop + 32 + 28);
  return canvas;
}

function roundRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

/** The text, cut with an ellipsis to `width`. */
function fit(context: CanvasRenderingContext2D, text: string, width: number): string {
  if (context.measureText(text).width <= width) return text;
  const chars = Array.from(text);
  while (chars.length && context.measureText(chars.join("") + "…").width > width) chars.pop();
  return chars.join("") + "…";
}

/** The PNG at the largest scale whose `data:` URL fits a save, or null when even a small one does not. Throws on a tainted canvas. */
function encode(render: (scale: number) => HTMLCanvasElement): { url: string; scale: number; width: number; height: number } | null {
  for (let scale = 1; scale >= 0.3; scale = Math.round(scale * 80) / 100) {
    const canvas = render(scale);
    const url = canvas.toDataURL("image/png");
    if (url.length <= MAX_URL) return { url, scale, width: canvas.width, height: canvas.height };
  }
  return null;
}

/** File name such as `x-XDevelopers-123-card-light.png`. */
export function cardFileName(bookmark: Bookmark, theme: CardTheme): string {
  const handle = bookmark.post?.handle && validHandle(bookmark.post.handle) ? bookmark.post.handle : "post";
  return `x-${handle}-${bookmark.itemId}-card-${theme}.png`;
}

/** One card for a saved post. Rejects only when the canvas cannot be drawn at all. */
export async function drawCard(bookmark: Bookmark, theme: CardTheme): Promise<Card> {
  const content = contentOf(bookmark);
  const post = bookmark.post;
  const avatarSrc = imageUrl(post?.avatar ?? "");
  const photoSrc = imageUrl(post?.photos[0] ?? "") ?? imageUrl(post?.poster ?? "");
  const wanted = Number(Boolean(avatarSrc)) + Number(Boolean(photoSrc));
  const [avatar, photo] = await Promise.all([loadImage(avatarSrc), loadImage(photoSrc)]);
  const loaded = Number(Boolean(avatar)) + Number(Boolean(photo));
  let images: CardImages = wanted === 0 ? "none" : loaded < wanted ? "load" : "kept";
  let result: ReturnType<typeof encode> = null;
  if (loaded > 0) {
    try {
      result = encode(scale => draw(content, theme, scale, avatar, photo));
    } catch (error) {
      // A tainted canvas throws a SecurityError; anything else is a real failure.
      if (!(error instanceof DOMException)) throw error;
      images = "taint";
    }
  }
  result ??= encode(scale => draw(content, theme, scale, null, null));
  if (!result) throw new Error("CARD_TOO_LARGE");
  return { ...result, filename: cardFileName(bookmark, theme), images };
}
