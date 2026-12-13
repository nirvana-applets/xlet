import { pager } from "hacklet/sdk/gestures";
import { useLayoutEffect, useEffect, useMemo, useRef, useState } from "react";
import { useHacklet, useRouter, useStore, type CurrentScreen } from "hacklet/sdk/react";
import { actionMessage, photoDownload } from "../actions";
import { ORIGIN, photosOf } from "../model";
import { useToast } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { PhotoSkeleton } from "../ui/skeletons";
import { WebsiteCue } from "../ui/states";
import { useKnownPost, useRoute } from "../screen";
import { imageUrl } from "../shared/links.ts";
import type { Post } from "../shared/types.ts";
import { useAppData } from "../view/renderer.ts";
import { useHeld } from "./post";

/** How long a photo no list or thread holds is waited for before the viewer says so. */
const NOTHING_MS = 6_000;

/** A photo at X's large size. */
function large(src: string): string | null {
  const safe = imageUrl(src);
  if (!safe) return null;
  const url = new URL(safe);
  if (url.pathname.startsWith("/media/")) url.searchParams.set("name", "large");
  return url.href;
}

const photosOfPost = (post: Post | null | undefined) => {
  const photos = (post?.media ?? []).flatMap(media => media.type === "photo" ? [large(media.url)].filter((url): url is string => url !== null) : []);
  return photos.length ? photos : null;
};

/**
 * A full-screen photo on black, over the tab bar. The post's photos come from what the applet
 * already read: the photos a row remembered when it opened them, else the post table, else the
 * post's thread, which X's page reads for the photo's URL. Previous and Next (buttons or a sideways
 * swipe) move through them here without moving X's page, so Close returns to the list as it was.
 * Save and Share are first awaits of their taps, as Android's user actions need.
 */
export function MediaScreen(_: { screen: CurrentScreen }) {
  const hacklet = useHacklet();
  const data = useAppData();
  const { back, viewWebsite, active } = useRouter();
  const { show } = useToast();
  const route = useRoute();
  const { handle = "", id = "", index } = route.params;
  const opened = Number(index) || 1;
  const thread = useStore(data.thread.of(id));
  const view = useKnownPost(id);
  const photos = useMemo(() => photosOf(id) ?? photosOfPost(thread.focal?.post ?? data.posts.get(id))
    ?? (view?.photos.length ? view.photos.flatMap(photo => large(photo) ?? []) : null),
  [id, thread.focal, view, data.posts]);
  const [shown, setShown] = useState(opened);
  useLayoutEffect(() => setShown(opened), [id, opened]);
  const position = photos ? Math.max(1, Math.min(shown, photos.length)) : opened;
  const image = photos ? photos[position - 1] ?? null : null;
  // X's page has nothing for the post, or no photo of it arrives: say so instead of loading forever.
  const silent = useHeld(!photos, id, NOTHING_MS);
  const failed = !photos && (thread.missing || thread.status === "error" || silent);
  const hasNext = photos ? position < photos.length : false;
  // One photo has nowhere to step to, so it shows no arrows.
  const several = photos !== null && photos.length > 1;
  const download = image ? photoDownload(image, handle, id, position) : null;
  const userActions = hacklet.limits.userActions === true;
  const stage = useRef<HTMLDivElement>(null);
  const controller = useRef<ReturnType<typeof pager> | null>(null);
  useLayoutEffect(() => {
    if (!stage.current || !several) return;
    const current = pager(stage.current, Math.max(0, Math.min(position, photos!.length) - 1), index => setShown(index + 1));
    controller.current = current;
    return () => { current.dispose(); controller.current = null; };
  }, [id, opened, several, photos?.length]);
  const go = (to: number) => controller.current?.go(to - 1);
  const save = async () => {
    if (!download) return;
    if (!userActions) return viewWebsite();
    try {
      await hacklet.downloads.save({ context: active, url: download.url, filename: download.filename });
      show({ text: "Saving to Downloads" });
    } catch (error) {
      show({ text: actionMessage(error, "Couldn't save this photo.") });
    }
  };
  const share = async () => {
    const url = `${ORIGIN}/${handle}/status/${id}`;
    if (!userActions) return viewWebsite();
    try {
      await hacklet.share({ url });
    } catch (error) {
      show({ text: actionMessage(error, "Couldn't share this post.") });
    }
  };

  return <div className="media-viewer" role="dialog" aria-label={`Photo ${position}`}>
    <header className="media-bar">
      <button type="button" className="icon-button" aria-label="Close" onClick={back}><Icon name="close" /></button>
      <span className="media-count" aria-live="polite">{photos && photos.length > 1 && <span className="media-chip">{`${position} of ${photos.length}`}</span>}</span>
    </header>
    <div ref={stage} className={several ? "media-stage paged" : "media-stage"}>
      {image && photos
        ? photos.map((url, i) => <img key={i} src={url} alt={`Photo ${i + 1}`} loading={i + 1 === position ? "eager" : "lazy"}
            decoding="async" referrerPolicy="no-referrer" draggable={false} />)
        : failed
          ? <div className="media-message" role="alert">
            <p>This photo couldn't be shown.</p>
            <button type="button" className="button secondary" onClick={() => viewWebsite()}>View on X <WebsiteCue /></button>
          </div>
          : <PhotoSkeleton />}
    </div>
    {photos && photos.length > 1 && <span className="media-dots" aria-hidden="true">
      {photos.map((_, i) => <span key={i} className={`media-dot${i + 1 === position ? " on" : ""}`} />)}
    </span>}
    <nav className="media-nav" aria-label="Photo actions">
      {several && <button type="button" className="icon-button" aria-label="Previous photo" disabled={position <= 1} onClick={() => go(position - 1)}><Icon name="left" /></button>}
      <button type="button" className="media-action" aria-label={userActions ? "Save photo" : "Save photo on X, opens website"} disabled={!download}
        onClick={() => void save()}>
        <Icon name="download" /><span aria-hidden="true">Save</span>
      </button>
      <button type="button" className="media-action" aria-label={userActions ? "Share post" : "Share post on X, opens website"} onClick={() => void share()}>
        <Icon name="share" /><span aria-hidden="true">Share</span>
      </button>
      {several && <button type="button" className="icon-button" aria-label="Next photo" disabled={!hasNext} onClick={() => go(position + 1)}><Icon name="right" /></button>}
    </nav>
  </div>;
}
