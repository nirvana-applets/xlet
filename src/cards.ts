import type {Lease} from "./account/boundary";
import type { Saved } from "./data/keep";

const WIDTH = 1080;
const PAD = 64;
const INNER = WIDTH - PAD * 2;
const AVATAR = 96;
const MAX_LINES = 30;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** The margin of gradient around the card's panel. */
const FRAME = 56;

/**
 * Each theme's panel, ink and gradient, copied from its token block in `theme.css`: the panel is
 * `--surface`, the ink `--text` and `--text-2`, so text keeps the contrast the theme was checked for.
 */
export const COLORS = {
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

// Keep only small renderings of posters the timeline has already loaded.
const posters=new WeakMap<Lease,Map<string,HTMLCanvasElement>>();
export function rememberPoster(lease:Lease,id:string,image:HTMLImageElement){
  if(lease.signal.aborted || !image.naturalWidth)return;
  const cache=posters.get(lease)??new Map<string,HTMLCanvasElement>();
  if(cache.has(id))return;
  const thumb=document.createElement("canvas"),scale=Math.min(1,640/Math.max(image.naturalWidth,image.naturalHeight));
  thumb.width=Math.max(1,Math.round(image.naturalWidth*scale));
  thumb.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=thumb.getContext("2d");
  if(!ctx)return;
  ctx.drawImage(image,0,0,thumb.width,thumb.height);
  if(cache.size>=8)cache.delete(cache.keys().next().value!);
  cache.set(id,thumb);
  posters.set(lease,cache);
}
export async function card(item:Saved,theme:keyof typeof COLORS,lease:Lease) {
  const p=item.snapshot;
  const image=p.media.length?posters.get(lease)?.get(p.id):undefined;
  const content={name:p.name,handle:"@"+p.handle,date:new Date(p.created??item.savedAtMs).toISOString().slice(0,10),
    text:p.text+(p.truncated?"…":""),link:item.url};
  const scale=1;
  const colors = COLORS[theme];
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("NO_CANVAS");

  context.font = `400 44px ${FONT}`;
  const lines = wrapText(context, content.text, INNER);
  const textTop = PAD + AVATAR + 40;
  const textHeight = lines.length * 60;
  const imageHeight=image?Math.min(900,INNER*image.height/image.width):0;
  const footTop = textTop + textHeight + 40 + (image?imageHeight+32:0);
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
  context.fillStyle = colors.line;
  context.fillRect(PAD, PAD, AVATAR, AVATAR);
  context.fillStyle = colors.ink;
  context.font = '700 46px '+FONT;
  context.textAlign="center";
  context.fillText(Array.from(p.name || p.handle)[0]??"", PAD+AVATAR/2, PAD+64);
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
  const first=content.text.match(/\p{L}/u)?.[0]??"";
  const rtl=/[\u0590-\u08ff\ufb1d-\ufeff]/u.test(first);
  context.save();
  context.direction=rtl?"rtl":"ltr";
  context.textAlign=rtl?"right":"left";
  lines.forEach((line,index)=>context.fillText(line,rtl?PAD+INNER:PAD,textTop+44+index*60));
  context.restore();
  if(image){
    const width=imageHeight*image.width/image.height;
    context.drawImage(image,PAD+(INNER-width)/2,footTop-32-imageHeight,width,imageHeight);
  }

  context.fillStyle = colors.line;
  context.fillRect(PAD, footTop, INNER, 2);
  context.fillStyle = colors.ink2;
  context.font = `400 28px ${FONT}`;
  context.fillText(fit(context,content.link,INNER),PAD,footTop+60);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error()),"image/png"));
  return new Uint8Array(await blob.arrayBuffer());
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
