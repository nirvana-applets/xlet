import { useEffect, useMemo, useRef, useState } from "react";
import { useRevealed, useRouterActions, useScreenActive, type CurrentScreen } from "@nirvanacp/sdk/react";
import { clock, NO_POSTER } from "../components/video";
import { videoViewOf } from "../legacy";
import { leaveVideo, ORIGIN, videoOf, type OpenedVideo } from "../model";
import { postUrlOf } from "../shared/links.ts";
import { useOpenUrl } from "../ui/frame";
import { Icon } from "../ui/icons";
import { useAppData } from "../view/renderer.ts";

/**
 * The full-screen video player (route `video`, over everything as a viewer). It plays the video
 * the row or tile remembered (`rememberVideo`), else the post's first video from the post table,
 * from where the row stood, with sound. The poster shows at once, with a spinner until the file
 * plays. A tap on the video plays or pauses it; the bar has the time played, a scrub bar, the
 * length, sound, and Open post. Close and Back return to the row, whose video stands where the
 * player left it, paused.
 */
export function PlayerScreen({ screen }: { screen: CurrentScreen }) {
  const { back } = useRouterActions();
  const open = useOpenUrl();
  const { posts } = useAppData();
  const postId = screen.params.postId ?? "";
  const video = useMemo<OpenedVideo | null>(() => {
    const known = videoOf(postId);
    if (known) return known;
    const post = posts.get(postId);
    const media = post?.media.find(item => item.type !== "photo" && item.video);
    const view = media ? videoViewOf(media) : null;
    const file = view?.best ?? view?.file;
    if (!post || !media || !view || !file) return null;
    return { file, poster: media.url || null, aspect: view.aspect, gif: view.gif, url: postUrlOf(post.id, post.author.handle || null), at: 0 };
  }, [postId, posts]);
  const element = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState({ at: video?.at ?? 0, length: 0 });

  useEffect(() => {
    const node = element.current;
    if (!node || !video) return;
    if (video.at > 0) node.currentTime = video.at;
    leaveVideo(postId, video.at);
    // Sound first; a WebView that refuses sound without a tap on this page plays it muted instead.
    node.play().catch(() => {
      node.muted = true;
      setMuted(true);
      return node.play();
    }).catch(() => setWaiting(false));
    // The position is kept as it changes (`keep`), not here: Back shows the row before this screen
    // unmounts, and the row reads it then. The element lets its data go.
    return () => { node.pause(); node.removeAttribute("src"); node.load(); };
  }, [video, postId]);

  // A covered player, the website shown or the applet hidden pauses the video.
  const active = useScreenActive();
  const revealed = useRevealed() !== null;
  useEffect(() => {
    const node = element.current;
    if (!node) return;
    if (!active || revealed) node.pause();
    const hidden = () => { if (document.visibilityState !== "visible") node.pause(); };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [active, revealed]);
  const keep = (node: HTMLVideoElement) => { if (Number.isFinite(node.currentTime)) leaveVideo(postId, node.currentTime); };

  const toggle = () => {
    const node = element.current;
    if (!node) return;
    if (node.paused) void node.play().catch(() => undefined);
    else node.pause();
  };
  const toggleSound = () => {
    const node = element.current;
    if (!node) return;
    node.muted = !muted;
    setMuted(!muted);
  };
  const seek = (at: number) => {
    const node = element.current;
    if (!node) return;
    node.currentTime = at;
    setTime(before => ({ ...before, at }));
  };

  return <div className="video-player" role="dialog" aria-label="Video">
    <header className="media-bar">
      <button type="button" className="icon-button" aria-label="Close" onClick={back}><Icon name="close" /></button>
      {video && <button type="button" className="video-open-post" onClick={() => open(video.url)}>Open post</button>}
    </header>
    <div className="video-stage">
      {video
        ? <>
          {video.poster && !drawn && <img className="video-poster" src={video.poster} alt="" referrerPolicy="no-referrer" />}
          <video ref={element} src={video.file} poster={NO_POSTER} playsInline loop={video.gif} preload="auto" disableRemotePlayback
            onPlaying={() => { setDrawn(true); setPlaying(true); setWaiting(false); }}
            onPause={event => { setPlaying(false); keep(event.currentTarget); }}
            onSeeked={event => keep(event.currentTarget)}
            onWaiting={() => setWaiting(true)}
            onCanPlay={() => setWaiting(false)}
            onLoadedMetadata={event => setTime(before => ({ ...before, length: event.currentTarget.duration || 0 }))}
            onTimeUpdate={event => {
              const node = event.currentTarget;
              keep(node);
              setTime({ at: node.currentTime, length: Number.isFinite(node.duration) ? node.duration : 0 });
            }} />
          <button type="button" className="video-tap" aria-label={playing ? "Pause" : "Play"} onClick={toggle} />
          {!playing && !waiting && <span className="video-play-badge"><Icon name="play" filled /></span>}
          {waiting && <span className="spinner" role="status" aria-label="Loading" />}
        </>
        : <div className="media-message" role="alert">
          <p>This video couldn't be shown.</p>
          <button type="button" className="button secondary" onClick={() => open(`${ORIGIN}/i/web/status/${postId}`)}>Open post</button>
        </div>}
    </div>
    {video && <div className="video-controls">
      <button type="button" className="icon-button" aria-label={playing ? "Pause" : "Play"} onClick={toggle}><Icon name={playing ? "pause" : "play"} filled /></button>
      <span>{clock(time.at)}</span>
      <input type="range" aria-label="Position" min={0} max={time.length || 0} step={.1} value={Math.min(time.at, time.length || 0)}
        disabled={!time.length} onChange={event => seek(Number(event.currentTarget.value))} />
      <span>{time.length ? clock(time.length) : "–:––"}</span>
      {!video.gif && <button type="button" className="icon-button" aria-label={muted ? "Turn sound on" : "Turn sound off"} aria-pressed={!muted} onClick={toggleSound}>
        <Icon name={muted ? "muted" : "sound"} />
      </button>}
    </div>}
  </div>;
}
