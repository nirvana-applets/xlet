import { useEffect, useRef, useState } from "react";
import { useRevealed, useScreenActive } from "@nirvanacp/sdk/react";
import { takeVideoPosition, type VideoView } from "../model";
import { useSetting } from "../settings";
import { FadeImage } from "../ui/frame";
import { Icon } from "../ui/icons";
import { reducedMotion } from "../ui/motion";
import { tap } from "../ui/press";

/**
 * The applet's inline players, in one registry. GIFs play as X's app plays them: silent and
 * looping, once at least half of one is on screen, and only the one most on screen. A video plays
 * only when the person starts it (`choose`), and one at a time: starting one stops any other and
 * holds the GIFs. A chosen video stops when less than half of it is on screen or the applet is
 * hidden; its row stops it when its screen is covered or the website shows. Nothing plays while
 * the applet is hidden; GIFs also not with reduced motion on.
 */
const shown = new Map<HTMLVideoElement, number>();
/** The GIFs that play by themselves. */
const automatic = new Set<HTMLVideoElement>();
let observer: IntersectionObserver | null = null;
let chosen: { node: HTMLVideoElement; stopped(): void } | null = null;

function lead() {
  const visible = document.visibilityState === "visible";
  if (chosen && (!visible || (shown.get(chosen.node) ?? 0) < .5)) stop();
  let best: HTMLVideoElement | null = null;
  let ratio = .5;
  if (!chosen && visible && !reducedMotion()) {
    for (const [video, seen] of shown) if (automatic.has(video) && seen >= ratio) { best = video; ratio = seen; }
  }
  for (const video of shown.keys()) {
    if (video === chosen?.node) continue;
    if (video === best) { if (video.paused) void video.play().catch(() => undefined); }
    else if (!video.paused) video.pause();
  }
}

/** Stops the chosen video; given `node`, only when that one is chosen. */
function stop(node?: HTMLVideoElement) {
  const was = chosen;
  if (!was || (node && was.node !== node)) return;
  chosen = null;
  was.node.pause();
  was.stopped();
  lead();
}

/** Plays `node` as the one video the person chose; `stopped` runs when anything stops it. */
function choose(node: HTMLVideoElement, stopped: () => void) {
  if (chosen?.node !== node) stop();
  chosen = { node, stopped };
  lead();
  // A video less than half on screen, or a hidden applet, stopped it again at once: it stays stopped.
  if (chosen?.node !== node) return;
  void node.play().catch(() => stop(node));
}

function watch(video: HTMLVideoElement, auto: boolean) {
  observer ??= new IntersectionObserver(entries => {
    for (const entry of entries) shown.set(entry.target as HTMLVideoElement, entry.isIntersecting ? entry.intersectionRatio : 0);
    lead();
  }, { threshold: [0, .25, .5, .75, 1] });
  shown.set(video, 0);
  if (auto) automatic.add(video);
  observer.observe(video);
  return () => {
    observer?.unobserve(video);
    shown.delete(video);
    automatic.delete(video);
    stop(video);
    video.pause();
    lead();
  };
}

document.addEventListener("visibilitychange", lead);

/**
 * A clear poster: without one, Android's WebView draws its own grey poster with a large play glyph
 * over the post's poster image until the first frame.
 */
export const NO_POSTER = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/** Sound for inline videos: off until the person turns it on, then on for the next ones while the applet runs. */
let inlineSound = false;

/** Seconds as X writes a length: `m:ss`, or `h:mm:ss`. */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const s = String(whole % 60).padStart(2, "0");
  const m = Math.floor(whole / 60) % 60;
  const h = Math.floor(whole / 3600);
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/**
 * A feed video at its own shape. A GIF plays here by itself; with "Autoplay GIFs" off it shows its
 * still with the GIF label and plays in place on a tap; another tap stops it. Any other tap on a
 * GIF opens the post (`onOpen`).
 *
 * A video with a file has three targets: the play button (56 px, centre) plays it in the row,
 * muted, with a sound button (48 px, bottom right) and the time left (bottom left); anywhere else
 * on it opens the full-screen player at the row's position (`onFull`), and the row's video stops.
 * Back from the player leaves the row's video paused where the player left it. A video without a
 * file (a live broadcast, some ads) shows its poster and `onOpen` decides: a row opens the post,
 * the post starts X's own player.
 */
export function InlineVideo({ video, poster, label, postId, onOpen, onFull }: {
  video: VideoView; poster: string | null; label: string; postId: string; onOpen(): void; onFull(at: number): void;
}) {
  const element = useRef<HTMLVideoElement>(null);
  const [drawn, setDrawn] = useState(false);
  const [started, setStarted] = useState(false);
  const [sound, setSound] = useState(inlineSound);
  const [left, setLeft] = useState<string | null>(null);
  const autoplay = useSetting("autoplayGifs");
  const active = useScreenActive();
  const revealed = useRevealed() !== null;
  const loops = video.gif && autoplay;
  const playable = !video.gif && !!video.file;

  useEffect(() => {
    const node = element.current;
    return node ? watch(node, loops) : undefined;
  }, [loops]);
  // A row that leaves lets its video's data go: a paused element keeps its buffer and decoder.
  useEffect(() => {
    const node = element.current;
    return () => { if (node) { node.removeAttribute("src"); node.load(); } };
  }, []);

  // A covered screen or the website shown stops the row's video; coming back, it stands where the player left it.
  useEffect(() => {
    const node = element.current;
    if (!node) return;
    if (!active || revealed) { stop(node); return; }
    const at = playable ? takeVideoPosition(postId) : null;
    if (at === null) return;
    // The poster stays until the frame at that position is drawn (`onSeeked`): with no data loaded
    // yet, hiding it at once showed an empty box.
    node.currentTime = at;
    if (Number.isFinite(node.duration)) setLeft(clock(node.duration - at));
  }, [active, revealed, postId, playable]);

  const play = () => {
    const node = element.current;
    if (!node) return;
    // The sound choice is the one made last, in any row: this row may have mounted before it.
    const withSound = !video.gif && inlineSound;
    setSound(withSound);
    node.muted = !withSound;
    setStarted(true);
    choose(node, () => setStarted(false));
  };
  const toggleGif = () => {
    if (started) stop(element.current ?? undefined);
    else play();
  };
  const full = () => {
    const node = element.current;
    const at = node && Number.isFinite(node.currentTime) ? node.currentTime : 0;
    if (node) stop(node);
    onFull(at);
  };
  const toggleSound = () => {
    const next = !sound;
    inlineSound = next;
    setSound(next);
    if (element.current) element.current.muted = !next;
  };

  // Tall videos stop at a 4:5 frame, as X's feed crops them.
  const shape = Math.max(video.aspect, .8);
  const length = video.length ? `, ${video.length}` : "";
  let targets;
  if (video.gif) {
    targets = !loops && video.file
      ? <button type="button" className="video-open" aria-label={started ? `Stop ${label}, GIF` : `Play ${label}, GIF`} aria-pressed={started} {...tap(toggleGif)}>
        {!started && <span className="video-play-badge"><Icon name="play" filled /></span>}
      </button>
      : <button type="button" className="video-open" aria-label={`${label}, GIF`} {...tap(onOpen)} />;
  } else if (playable) {
    targets = <>
      <button type="button" className="video-open" aria-label={`Open ${label} full screen`} {...tap(full)} />
      {!started && <button type="button" className="video-start" aria-label={`Play ${label}${length}`} {...tap(play)}>
        <span className="video-play-badge"><Icon name="play" filled /></span>
      </button>}
      <button type="button" className="video-sound" aria-label={sound ? "Turn sound off" : "Turn sound on"} aria-pressed={sound} {...tap(toggleSound)}>
        <Icon name={sound ? "sound" : "muted"} />
      </button>
    </>;
  } else {
    targets = <button type="button" className="video-open" aria-label={`Play ${label}${length}, opens the post`} {...tap(onOpen)}>
      <span className="video-play-badge"><Icon name="play" filled /></span>
    </button>;
  }
  const badge = video.gif ? "GIF" : left ?? video.length;
  return <div className="inline-video" style={{ aspectRatio: String(shape) }}>
    {poster && !drawn && <FadeImage src={poster} width={Math.round(shape * 100)} height={100} />}
    {video.file && <video ref={element} src={video.file} poster={NO_POSTER} muted={video.gif || !sound} playsInline loop={video.gif}
      preload={video.gif ? "metadata" : "none"} disableRemotePlayback aria-hidden="true"
      onPlaying={() => setDrawn(true)}
      onSeeked={event => { if (event.currentTarget.readyState >= 2) setDrawn(true); }}
      onTimeUpdate={playable ? event => {
        const node = event.currentTarget;
        if (Number.isFinite(node.duration)) setLeft(clock(node.duration - node.currentTime));
      } : undefined}
      onEnded={playable ? () => stop(element.current ?? undefined) : undefined} />}
    {targets}
    {badge && <span className="video-badge">{badge}</span>}
  </div>;
}
