import { useEffect, useRef, useState } from "react";
import { useGenesis, useRouter, useScreenData, type CurrentScreen } from "@nirvanacp/sdk/react";
import { actionMessage, photoDownload } from "../actions";
import { ORIGIN, photosOf, type MediaData } from "../model";
import { useToast } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { PhotoSkeleton } from "../ui/skeletons";
import { WebsiteCue } from "../ui/states";
import { readFrom, screenWatch, useRoute } from "../screen";

const SWIPE = 60;

const WATCHES = { photos: screenWatch("media", "photos") };

/**
 * A full-screen photo on black, over the tab bar. Previous and Next (buttons or a sideways
 * swipe) move through the post's photos here when the applet opened them, without moving X's
 * page, so Close returns to the list as it was. A photo opened from a link pages through X's
 * viewer instead, replacing this entry. Save and Share are first awaits of their taps, as
 * Android's user actions need.
 */
export function MediaScreen(_: { screen: CurrentScreen }) {
  const genesis = useGenesis();
  const { navigate, back, viewWebsite, active } = useRouter();
  const { show } = useToast();
  const route = useRoute();
  const { handle = "", id = "", index } = route.params;
  const opened = Number(index) || 1;
  // The photos the applet opened from a post: they page here, without X's viewer.
  const known = photosOf(id);
  const screen = useScreenData({
    watches: WATCHES,
    // Only the photo X's viewer shows for this URL; another photo's read is not this one.
    select: ({ photos }) => readFrom(photos, route.url) ? photos.value as MediaData | null ?? undefined : undefined,
    // X's viewer is ready but shows no photo here.
    emptyWhen: ({ photos }) => photos.value === null,
  });
  const [shown, setShown] = useState(opened);
  useEffect(() => setShown(opened), [id, opened]);
  const position = known ? Math.min(shown, known.length) : opened;
  const data = screen.data;
  const image = known ? known[position - 1] : data?.image;
  // The viewer failed, is late, or shows no photo here: say so instead of loading forever.
  const failed = screen.phase === "error" || screen.phase === "empty";
  const hasNext = known ? position < known.length : data?.hasNext === true;
  const download = image ? photoDownload(image, handle, id, position) : null;
  const userActions = genesis.limits.userActions === true;
  const swipe = useRef<number | null>(null);

  const go = (to: number) => known ? setShown(to) : navigate({ url: `${ORIGIN}/${handle}/status/${id}/photo/${to}`, mode: "replace" });
  const count = known && known.length > 1 ? `Photo ${position} of ${known.length}` : position > 1 || hasNext ? `Photo ${position}` : "";
  const save = async () => {
    if (!download) return;
    if (!userActions) return viewWebsite();
    try {
      await genesis.downloads.save({ context: active, url: download.url, filename: download.filename });
      show({ text: "Saving to Downloads" });
    } catch (error) {
      show({ text: actionMessage(error, "Couldn't save this photo.") });
    }
  };
  const share = async () => {
    const url = `${ORIGIN}/${handle}/status/${id}`;
    if (!userActions) return viewWebsite();
    try {
      await genesis.share({ url });
    } catch (error) {
      show({ text: actionMessage(error, "Couldn't share this post.") });
    }
  };

  return <div className="media-viewer" role="dialog" aria-label={`Photo ${position}`}>
    <header className="media-bar">
      <button type="button" className="icon-button" aria-label="Close" onClick={back}><Icon name="close" /></button>
      <span className="media-count" aria-live="polite">{count && <span className="media-chip">{known && known.length > 1 ? `${position} of ${known.length}` : count}</span>}</span>
    </header>
    <div className="media-stage"
      onPointerDown={event => { swipe.current = event.clientX; }}
      onPointerUp={event => {
        const start = swipe.current;
        swipe.current = null;
        if (start === null) return;
        const dx = event.clientX - start;
        if (dx > SWIPE && position > 1) go(position - 1);
        else if (dx < -SWIPE && hasNext) go(position + 1);
      }}
      onPointerCancel={() => { swipe.current = null; }}>
      {image
        ? <img key={image} src={image} alt={`Photo ${position}`} referrerPolicy="no-referrer" draggable={false} />
        : failed
          ? <div className="media-message" role="alert">
            <p>This photo couldn't be shown.</p>
            <button type="button" className="button secondary" onClick={() => viewWebsite()}>View on X <WebsiteCue /></button>
          </div>
          : <PhotoSkeleton />}
    </div>
    {known && known.length > 1 && <span className="media-dots" aria-hidden="true">
      {known.map((_, index) => <span key={index} className={`media-dot${index + 1 === position ? " on" : ""}`} />)}
    </span>}
    <nav className="media-nav" aria-label="Photo actions">
      <button type="button" className="icon-button" aria-label="Previous photo" disabled={position <= 1} onClick={() => go(position - 1)}><Icon name="left" /></button>
      <button type="button" className="media-action" aria-label={userActions ? "Save photo" : "Save photo on X, opens website"} disabled={!download}
        onClick={() => void save()}>
        <Icon name="download" /><span aria-hidden="true">Save</span>
      </button>
      <button type="button" className="media-action" aria-label={userActions ? "Share post" : "Share post on X, opens website"} onClick={() => void share()}>
        <Icon name="share" /><span aria-hidden="true">Share</span>
      </button>
      <button type="button" className="icon-button" aria-label="Next photo" disabled={!hasNext} onClick={() => go(position + 1)}><Icon name="right" /></button>
    </nav>
  </div>;
}
