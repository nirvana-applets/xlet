/**
 * Image cards: one PNG per saved post, drawn on a canvas 1 080 px wide from the post's snapshot,
 * as a panel in one of the app's themes over that theme's gradient, with the post link at the foot. Nothing here reads the
 * website: the avatar and the first photo or poster are the image URLs the snapshot kept.
 *
 * Images load with `crossOrigin = "anonymous"`. When X's image host does not allow that, the
 * canvas is tainted and `toDataURL` throws, so the card is drawn again without images and says
 * so (decision-0036). A save is a `data:` URL that must fit one bridge message (`saveUrlMax`),
 * so a card too large as a PNG is saved as a JPEG, and scaled down only when neither fits.
 */
import { dayOf, linkOf } from "./export";
import { imageUrl, validHandle } from "./model";
import type { Bookmark } from "./store";
import type { ThemeId } from "./ui/themes";

/** A card is drawn in one of the app's themes. */
export type CardTheme = ThemeId;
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
/** The quoted post's text is clamped to this many lines. */
const QUOTE_LINES = 4;
const MAX_PHOTO = 1350;
const IMAGE_WAIT_MS = 10_000;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** The margin of gradient around the card's panel. */
const FRAME = 56;

/**
 * Each theme's panel, ink and gradient, copied from its token block in `theme.css`: the panel is
 * `--surface`, the ink `--text` and `--text-2`, so text keeps the contrast the theme was checked for.
 */
const COLORS: Record<CardTheme, { canvas: string; ink: string; ink2: string; line: string; stops: string[] }> = {
  "solarized-light": { canvas: "#eee8d5", ink: "#073642", ink2: "#4f666d", line: "#d5d4c5", stops: ["#fdf6e3", "#eee8d5", "#9fcbe8", "#268bd2"] },
  "solarized-dark": { canvas: "#073642", ink: "#eee8d5", ink2: "#9fadad", line: "#204a52", stops: ["#0a4a5c", "#268bd2", "#6c71c4", "#d33682"] },
  white: { canvas: "#ffffff", ink: "#0b0d12", ink2: "#565d6b", line: "#e4e4e5", stops: ["#eef4ff", "#cfe0ff", "#8eb5ff", "#2f6bff"] },
  black: { canvas: "#101114", ink: "#f3f4f6", ink2: "#9ea3ad", line: "#2a2b2e", stops: ["#0a1020", "#12397a", "#2f6bff", "#6ea4ff"] },
  dusk: { canvas: "#1c1f3c", ink: "#f4f1fb", ink2: "#aeadc9", line: "#33365a", stops: ["#3a3a72", "#7a6aa8", "#d4a2a6", "#f5d7be"] },
  harbor: { canvas: "#112146", ink: "#f2f5fb", ink2: "#a2b2cd", line: "#283863", stops: ["#1b376f", "#3c6cb0", "#ecdcbc", "#ee8c3c"] },
  moss: { canvas: "#152018", ink: "#eef2e6", ink2: "#a4b29e", line: "#2a362c", stops: ["#cfd9c2", "#8aa27e", "#4d6a46", "#101c0e"] },
  lagoon: { canvas: "#0d272f", ink: "#e9f6f3", ink2: "#97bab8", line: "#233d44", stops: ["#b2ddd2", "#66b1ac", "#2c7480", "#0d3340"] },
  ember: { canvas: "#24160f", ink: "#fbefe3", ink2: "#c6a895", line: "#3a2c25", stops: ["#f7c891", "#e2925a", "#a14f27", "#2b130a"] },
  cherry: { canvas: "#1b1113", ink: "#fbeef1", ink2: "#c4a6ac", line: "#312729", stops: ["#ebb0be", "#e2687f", "#b2242c", "#350b0e"] },
  porcelain: { canvas: "#ffffff", ink: "#1c2440", ink2: "#58627e", line: "#e5e6ea", stops: ["#f6dccb", "#e8cdc3", "#a8b5d0", "#4d5e92"] },
  mist: { canvas: "#ffffff", ink: "#16181d", ink2: "#5d6370", line: "#e4e4e5", stops: ["#e3e5ea", "#c3c7cf", "#8d929c", "#3b3e45"] },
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

interface Content {
  name: string; handle: string; date: string; text: string; link: string;
  /** "Quoting @handle", empty when the post quotes nothing or the handle is unknown. */
  quote: string;
  /** The quoted post's text, empty when it quotes nothing. */
  quoteText: string;
  /** "86K views · 2.1K likes" as the post showed them when saved; empty when hidden or unknown. */
  stats: string;
}

function contentOf(bookmark: Bookmark, stats: boolean): Content {
  const post = bookmark.post;
  const counts = stats && post ? [post.views && `${post.views} views`, post.likes && `${post.likes} likes`].filter(Boolean).join(" · ") : "";
  return {
    name: post?.name || (post?.handle ? `@${post.handle}` : "Post"),
    handle: post?.handle ? `@${post.handle}` : "",
    date: readableDate(post?.dateTime ?? "", bookmark.savedAtMs),
    text: post?.text ?? "",
    link: linkOf(bookmark),
    quote: post?.quote?.handle ? `Quoting @${post.quote.handle}` : "",
    quoteText: post?.quote?.text ?? "",
    stats: counts,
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
  const photoTop = textTop + textHeight + (lines.length ? 24 : 0);
  // The quoted post, after the photo, in a bordered block: its "Quoting @" line and a few lines of its text (X-10).
  context.font = `400 34px ${FONT}`;
  const quoteLines = content.quoteText ? wrapText(context, content.quoteText, INNER - 48, QUOTE_LINES) : [];
  const quoted = Boolean(content.quote || quoteLines.length);
  const quoteTop = photo ? photoTop + photoHeight + 24 : photoTop;
  const quoteHeight = quoted ? 24 + (content.quote ? 44 : 0) + quoteLines.length * 46 + 20 : 0;
  const footTop = quoted ? quoteTop + quoteHeight + 40 : photoTop + (photo ? photoHeight + 40 : 16);
  const height = footTop + 32 + 40 + PAD;

  // The theme's gradient fills the frame, and the post sits on a rounded panel inside it.
  canvas.width = Math.round((WIDTH + FRAME * 2) * scale);
  canvas.height = Math.round((height + FRAME * 2) * scale);
  context.scale(scale, scale);
  const glow = context.createLinearGradient((WIDTH + FRAME * 2) * .58, 0, (WIDTH + FRAME * 2) * .42, height + FRAME * 2);
  colors.stops.forEach((stop, index) => glow.addColorStop(index / (colors.stops.length - 1), stop));
  context.fillStyle = glow;
  context.fillRect(0, 0, WIDTH + FRAME * 2, height + FRAME * 2);
  context.translate(FRAME, FRAME);
  context.fillStyle = colors.canvas;
  roundRect(context, 0, 0, WIDTH, height, 40);
  context.fill();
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

  if (photo) {
    context.save();
    roundRect(context, PAD, photoTop, INNER, photoHeight, 24);
    context.clip();
    // Cover: crop the middle of a photo taller than the room.
    const sourceHeight = Math.min(photo.naturalHeight, photo.naturalWidth * photoHeight / INNER);
    context.drawImage(photo, 0, (photo.naturalHeight - sourceHeight) / 2, photo.naturalWidth, sourceHeight, PAD, photoTop, INNER, photoHeight);
    context.restore();
  }

  if (quoted) {
    context.strokeStyle = colors.line;
    context.lineWidth = 2;
    roundRect(context, PAD + 1, quoteTop + 1, INNER - 2, quoteHeight - 2, 24);
    context.stroke();
    let baseline = quoteTop + 24;
    if (content.quote) {
      context.fillStyle = colors.ink2;
      context.font = `400 32px ${FONT}`;
      baseline += 34;
      context.fillText(fit(context, content.quote, INNER - 48), PAD + 24, baseline);
      baseline += 10;
    }
    context.fillStyle = colors.ink;
    context.font = `400 34px ${FONT}`;
    quoteLines.forEach((line, index) => context.fillText(line, PAD + 24, baseline + 36 + index * 46));
  }

  context.fillStyle = colors.line;
  context.fillRect(PAD, footTop, INNER, 2);
  context.fillStyle = colors.ink2;
  context.font = `400 28px ${FONT}`;
  const statsWidth = content.stats ? Math.min(context.measureText(content.stats).width, INNER / 2) : 0;
  if (content.stats) {
    context.textAlign = "right";
    context.fillText(fit(context, content.stats, statsWidth), PAD + INNER, footTop + 32 + 28);
    context.textAlign = "left";
  }
  context.fillText(fit(context, content.link, INNER - (statsWidth ? statsWidth + 24 : 0)), PAD, footTop + 32 + 28);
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

type Encoded = { url: string; extension: "png" | "jpg"; scale: number; width: number; height: number };

/**
 * The card at the largest scale whose `data:` URL is at most `maxUrl` characters: a PNG, else a
 * JPEG, which keeps a photo sharp at a fraction of the size. Null when even a small one does not
 * fit. Throws on a tainted canvas.
 */
function encode(render: (scale: number) => HTMLCanvasElement, maxUrl: number): Encoded | null {
  for (let scale = 1; scale >= 0.3; scale = Math.round(scale * 80) / 100) {
    const canvas = render(scale);
    const fits = (url: string) => url.length <= maxUrl;
    const png = canvas.toDataURL("image/png");
    if (fits(png)) return { url: png, extension: "png", scale, width: canvas.width, height: canvas.height };
    for (const quality of [0.92, 0.8]) {
      const jpeg = canvas.toDataURL("image/jpeg", quality);
      if (fits(jpeg)) return { url: jpeg, extension: "jpg", scale, width: canvas.width, height: canvas.height };
    }
  }
  return null;
}

/** File name such as `x-XDevelopers-123-card-light.png`. */
export function cardFileName(bookmark: Bookmark, theme: CardTheme, extension: "png" | "jpg" = "png"): string {
  const handle = bookmark.post?.handle && validHandle(bookmark.post.handle) ? bookmark.post.handle : "post";
  return `x-${handle}-${bookmark.itemId}-card-${theme}.${extension}`;
}

/** One card for a saved post, with its saved likes and views when `stats`, whose `data:` URL is at most `maxUrl` characters. Rejects only when the canvas cannot be drawn at all. */
export async function drawCard(bookmark: Bookmark, theme: CardTheme, maxUrl: number, stats = false): Promise<Card> {
  const content = contentOf(bookmark, stats);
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
      result = encode(scale => draw(content, theme, scale, avatar, photo), maxUrl);
    } catch (error) {
      // A tainted canvas throws a SecurityError; anything else is a real failure.
      if (!(error instanceof DOMException)) throw error;
      images = "taint";
    }
  }
  result ??= encode(scale => draw(content, theme, scale, null, null), maxUrl);
  if (!result) throw new Error("CARD_TOO_LARGE");
  const { extension, ...card } = result;
  return { ...card, filename: cardFileName(bookmark, theme, extension), images };
}
