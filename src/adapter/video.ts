import type { CommandSteps, Step } from "@nirvanacp/sdk/page";
import { articleOf, ownOf, postSelector } from "../page/act.ts";
import { allowVideo } from "../page/block.ts";
import { validId } from "../shared/links.ts";

/** How long the player waits for X to draw the post after a scroll to its place. */
const REACH_MS = 4_000;
const OVERLAY_ID = "genesis-play-video";
/** How long the overlay waits for the trusted tap that starts the player. */
const ARM_MS = 10_000;
/** How long the player has to go full screen after the tap. */
const FULLSCREEN_MS = 8_000;
/** How long a player X dropped during full screen has to come back before full screen ends. */
const LOST_MS = 1_500;
/** Set on the root while the marked player plays full screen, so the command can tell it held. */
const PLAYING = "data-genesis-video-playing";

/** Removes the overlay waiting for the tap, so a second command replaces the first. */
let armed: (() => void) | null = null;

/**
 * Plays the video `index` of the post `id` in X's own player, full screen with sound, without
 * leaving the page. The applet grants fullscreen from the user's tap. This command lays a
 * transparent overlay over X's page, outside X's React root, and taps it with trusted input, so
 * the tap gives the page a user activation without reaching X: X opens no video page, and a
 * layout change between finding the player and the tap cannot send the tap to another post. The
 * overlay's handler finds the player by post id, starts its `<video>` and asks for fullscreen,
 * which the grant lets Genesis show over the applet. When fullscreen ends (Back, or the player's
 * own exit), the video pauses. X's streams are `blob:` sources that only its player can play, so
 * the applet cannot play them itself. The hidden page's block is lifted while the video plays.
 */
export function playVideo(doc: Document, args: { id?: unknown; at?: unknown; index?: unknown; open?: unknown } | undefined): CommandSteps {
  const index = typeof args?.index === "number" && Number.isInteger(args.index) && args.index >= 0 ? args.index : 0;
  if (!validId(args?.id)) throw new Error("Not a post");
  const id = args!.id as string;
  const { steps, wait } = reachPost(doc, id, args?.at, index, args?.open === true);
  arm(doc, id, index);
  return {
    steps: [
      ...steps,
      // X draws a post, and its player, a moment after a scroll or while its page still loads.
      ...(wait ? [{ op: "wait" as const, for: { target: { css: `:is(${postSelector(id)}) video` }, state: "attached" as const }, timeoutMs: wait }] : []),
      { op: "click", target: { css: `#${OVERLAY_ID}` }, input: "trusted" },
    ],
    // Full screen alone is not enough: a refused request is shown and ended a moment later.
    until: now => now.documentElement.hasAttribute(PLAYING),
    deadlineMs: (wait ?? 0) + FULLSCREEN_MS,
  };
}

/**
 * The steps that bring the post `id`'s player `index` onto the page. A drawn post with its player
 * needs none. A drawn post without its player yet, or a post X has not drawn, is waited for, at
 * most `REACH_MS`; when X's list dropped the post's cell, the page first scrolls back to `at`
 * (where the list placed it, when known). The command never refuses a post X may still draw: a
 * wait that runs out fails the command, and the applet offers Retry and the post on X. A list
 * that can `open` the post instead does not wait for a drawn post's missing player: X draws a feed
 * row's player only as it plays there, so the list opens the post at once, where the player is.
 */
function reachPost(doc: Document, id: string, at: unknown, index: number, open: boolean): { steps: Step[]; wait?: number } {
  const article = articleOf(doc, id);
  if (article && ownPlayers(article)[index]) return { steps: [] };
  if (article && open) throw new Error("X shows no video for this post here");
  const placed = !article && typeof at === "number" && Number.isFinite(at) && at >= 0;
  return { steps: placed ? [{ op: "scroll", to: { y: at } }] : [], wait: REACH_MS };
}

/**
 * The post's own players, not those of a post it quotes: the earlier app's by their test id, the
 * newer app's as the pressable box around each of its own videos (or, for a GIF, the video's box).
 */
function ownPlayers(article: Element): HTMLElement[] {
  const marked = ownOf(article, '[data-testid="videoPlayer"]') as HTMLElement[];
  if (marked.length) return marked;
  const boxes = (ownOf(article, "video") as HTMLElement[]).map(video => video.closest<HTMLElement>("[data-press-control]") ?? video.parentElement!);
  return [...new Set(boxes)].filter(box => box && article.contains(box));
}

function arm(doc: Document, id: string, index: number) {
  armed?.();
  const view = doc.defaultView!;
  const until = Date.now() + ARM_MS;
  const overlay = doc.createElement("div");
  overlay.id = OVERLAY_ID;
  overlay.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:transparent;touch-action:none";
  // The tap is taken on its way down from the window, before any element: X can hold an element in
  // the page's top layer, above any z-index, and the tap aimed at the overlay would reach it.
  const onClick = (event: MouseEvent) => {
    if (!event.isTrusted) return;
    event.preventDefault();
    event.stopPropagation();
    disarm();
    // Timers sleep while the page rests, so a late tap is checked by the clock. A shown page wakes
    // and runs the timer, which takes the overlay away before the user can touch it.
    if (Date.now() > until) return;
    start(doc, () => {
      const article = articleOf(doc, id);
      return article ? ownPlayers(article)[index] : undefined;
    });
  };
  const timer = view.setTimeout(() => disarm(), ARM_MS);
  const disarm = () => {
    view.clearTimeout(timer);
    view.removeEventListener("click", onClick, true);
    overlay.remove();
    if (armed === disarm) armed = null;
  };
  view.addEventListener("click", onClick, true);
  doc.body.append(overlay);
  armed = disarm;
}

/** The text of X's own retry button in a player that failed to load. */
const RELOAD_TEXT = "Reload";
/** Marks the player shown full screen, so the stylesheet can find it. */
const MARK = "data-genesis-video";
const STYLE_ID = "genesis-video-style";
const CLOSE_ID = "genesis-video-close";
/**
 * The close button over the full-screen player, outside X's body so the stylesheet leaves it
 * shown: a dark disc at the top start, below the status bar, away from Genesis's menu corner.
 */
const CLOSE_STYLE = "position:fixed;z-index:2147483647;top:max(calc(env(safe-area-inset-top, 0px) + 12px), 36px);left:12px;"
  + "display:grid;place-items:center;width:44px;height:44px;margin:0;padding:0;border:0;border-radius:50%;"
  + "background:rgba(0,0,0,.6);box-shadow:inset 0 0 0 1px rgba(255,255,255,.25);color:#fff;visibility:visible;cursor:pointer;-webkit-tap-highlight-color:transparent";
const SVG = "http://www.w3.org/2000/svg";

/** The close button's cross, built as elements: X's page may refuse markup set as HTML. */
function closeIcon(doc: Document): SVGElement {
  const svg = doc.createElementNS(SVG, "svg");
  for (const [name, value] of [["viewBox", "0 0 24 24"], ["width", "24"], ["height", "24"], ["fill", "none"], ["stroke", "currentColor"],
    ["stroke-width", "2.2"], ["stroke-linecap", "round"], ["aria-hidden", "true"]]) svg.setAttribute(name, value);
  const path = doc.createElementNS(SVG, "path");
  path.setAttribute("d", "M6 6l12 12M18 6L6 18");
  svg.append(path);
  return svg;
}
/** The labels of X's player controls that act on the player in place, not on the post. */
const PLAYER_CONTROL = /mute|volume|caption|subtitle|setting|speed|seek|skip|rewind|forward/i;
/** The user's own input, after which the player's sound and pause are theirs. */
const INPUTS = ["pointerdown", "keydown"] as const;
/** The video's own events, which do not bubble, caught on the way down. */
const MEDIA = ["canplay", "playing"] as const;
/**
 * Shows only the marked player, over the whole screen. X's list moves each row with a transform,
 * which would hold a fixed player inside its row, so the marked player's row drops it. Hidden
 * ancestors with a visible descendant still draw that descendant. The video itself fills the
 * screen too, centred at its own shape, since X's player box keeps the height of its feed row.
 */
const STYLE = `
html, body { background: #000 !important; }
body * { visibility: hidden !important; }
[${MARK}], [${MARK}] * { visibility: visible !important; }
*:has([${MARK}]) { transform: none !important; contain: none !important; filter: none !important; will-change: auto !important; }
[${MARK}] { position: fixed !important; inset: 0 !important; z-index: 2147483647 !important; background: #000 !important; }
[${MARK}] *:has(video) { transform: none !important; contain: none !important; }
[${MARK}] video { position: fixed !important; inset: 0 !important; width: 100% !important; height: 100% !important; object-fit: contain !important; }`;

/**
 * Full screen goes to the page's root, not to X's player: X replaces its player while it starts and
 * again when the page resizes for full screen, and a replaced element would leave full screen,
 * with the tap's activation already spent. A stylesheet fills the screen with the marked player,
 * and while full screen lasts, a player X replaces passes its mark to the post's new player. The
 * page keeps its scroll position, so X keeps the post's row and its player.
 */
function start(doc: Document, find: () => HTMLElement | undefined) {
  const view = doc.defaultView!;
  let player = find();
  if (!player) return;
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = STYLE;
  const close = doc.createElement("button");
  close.id = CLOSE_ID;
  close.type = "button";
  close.setAttribute("aria-label", "Close video");
  close.style.cssText = CLOSE_STYLE;
  close.append(closeIcon(doc));
  let frame = 0;
  const video = () => player?.querySelector("video") ?? null;
  const play = () => {
    const current = video();
    if (!current) return;
    current.muted = false;
    if (current.paused) void current.play().catch(() => undefined);
  };
  // X mutes a feed player once it starts, so the sound comes back, at most once a frame from the
  // observer, until the user touches the player: from then on its sound and pause are theirs. A
  // player X has only just drawn has no stream yet, so it starts once it can play, until it has
  // played. The video's end is left alone: only a new player is started.
  let own = false;
  let played = false;
  // The hidden page blocks video until the tap, so X's player may already show its error. Its own
  // Reload asks for the stream again, now allowed; once per player, and never after the user's input.
  const retried = new WeakSet<HTMLElement>();
  const retry = () => {
    if (own || !player || retried.has(player)) return;
    const reload = [...player.querySelectorAll<HTMLElement>('button, [role="button"]')].find(button => (button.textContent ?? "").trim() === RELOAD_TEXT);
    if (!reload) return;
    retried.add(player);
    reload.click();
  };
  const input = (event: Event) => { if (event.isTrusted) own = true; };
  // X's player sits inside the post's link box, and its play button and picture open the post's
  // video page: a navigation under full screen, which Genesis cannot show. A tap on the player
  // plays or pauses it here instead; X's own sound, caption, seek and Reload controls still take
  // theirs. A click the applet sends itself, such as the retry's Reload, goes to X untouched.
  const tap = (event: MouseEvent) => {
    if (!event.isTrusted) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target || target.closest(`#${CLOSE_ID}`)) return;
    const control = target.closest('[role="slider"], input, button, [role="button"]');
    if (control && player?.contains(control) && (control.matches('[role="slider"], input')
      || PLAYER_CONTROL.test(control.getAttribute("aria-label") ?? "")
      || (control.textContent ?? "").trim() === RELOAD_TEXT)) return;
    event.preventDefault();
    event.stopPropagation();
    const current = video();
    if (!current || !player?.contains(target)) return;
    own = true;
    if (current.paused) void current.play().catch(() => undefined);
    else current.pause();
  };
  const unmute = () => {
    retry();
    const current = video();
    if (own || !current) return;
    if (current.muted) current.muted = false;
    if (!played && current.paused) void current.play().catch(() => undefined);
  };
  const media = (event: Event) => {
    if (event.target !== video()) return;
    if (event.type === "playing") played = true;
    else unmute();
  };
  // X's list can drop the post's row while the root is full screen and not draw it again, since the
  // root cannot scroll then. Full screen ends rather than showing black, and the command fails.
  const leave = () => {
    if (doc.fullscreenElement) void doc.exitFullscreen().catch(stop);
    else stop();
  };
  let lost = 0;
  const late = view.setTimeout(() => { if (!doc.documentElement.hasAttribute(PLAYING)) leave(); }, FULLSCREEN_MS);
  const mark = () => {
    frame = 0;
    if (player?.isConnected) { unmute(); return; }
    player = find();
    if (!player) {
      if (!lost) lost = view.setTimeout(leave, LOST_MS);
      return;
    }
    view.clearTimeout(lost);
    lost = 0;
    player.setAttribute(MARK, "");
    play();
  };
  const observer = new MutationObserver(() => { if (!frame) frame = view.requestAnimationFrame(mark); });
  const stop = () => {
    doc.removeEventListener("fullscreenchange", changed);
    for (const name of INPUTS) doc.removeEventListener(name, input, true);
    doc.removeEventListener("click", tap, true);
    for (const name of MEDIA) doc.removeEventListener(name, media, true);
    observer.disconnect();
    view.cancelAnimationFrame(frame);
    view.clearTimeout(late);
    view.clearTimeout(lost);
    style.remove();
    close.remove();
    doc.documentElement.removeAttribute(PLAYING);
    allowVideo(false);
    // X may have replaced the player since the last frame.
    if (!player?.isConnected) player = find();
    const current = video();
    player?.removeAttribute(MARK);
    if (!current) return;
    current.pause();
    current.muted = true;
  };
  // Entering full screen scrolls the root to its top, where X's list would drop the post's row.
  const scroll = view.scrollY;
  const hold = () => { if (Math.abs(view.scrollY - scroll) >= 1) view.scrollTo(0, scroll); };
  const changed = () => {
    hold();
    if (!doc.fullscreenElement) { stop(); return; }
    view.requestAnimationFrame(() => {
      hold();
      if (doc.fullscreenElement && player?.isConnected) doc.documentElement.setAttribute(PLAYING, "");
    });
  };
  // The hidden page blocks video; X's player needs its stream while it plays over the applet.
  allowVideo(true);
  doc.getElementById(STYLE_ID)?.remove();
  doc.getElementById(CLOSE_ID)?.remove();
  doc.head.append(style);
  // Back also leaves; the button is the visible way out, and its tap never reaches X.
  close.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    leave();
  });
  doc.documentElement.append(close);
  player.setAttribute(MARK, "");
  retry();
  play();
  observer.observe(doc.body, { childList: true, subtree: true });
  doc.addEventListener("fullscreenchange", changed);
  for (const name of INPUTS) doc.addEventListener(name, input, true);
  doc.addEventListener("click", tap, true);
  for (const name of MEDIA) doc.addEventListener(name, media, true);
  doc.documentElement.requestFullscreen().catch(stop);
}
