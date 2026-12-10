import { useMemo, useState } from "react";
import type { CurrentScreen } from "@nirvanacp/sdk/react";
import { mediaFiles, streamsVideo } from "../actions";
import { postFiles, useSaveFile } from "../components/private-row";
import { imageUrl, validHandle, validId } from "../model";
import { useAppData } from "../view/renderer.ts";
import { FadeImage } from "../ui/frame";
import { Icon } from "../ui/icons";
import { Row } from "../ui/list";
import { Sheet } from "../ui/sheet";
import { Notice } from "../ui/states";

function parsePhotos(value: string | undefined): string[] {
  try {
    const parsed: unknown = JSON.parse(value ?? "[]");
    return Array.isArray(parsed) ? parsed.flatMap(src => { const safe = imageUrl(src); return safe ? [safe] : []; }).slice(0, 4) : [];
  } catch {
    return [];
  }
}

/**
 * Save media, as a sheet over the opened post when it has more than one file or a video: a grid
 * of photo and GIF tiles, each saved by its own tap, since each save needs its own tap. A saved
 * row shows a check and can be saved again. A video X streams to its player shows as a row that
 * says it can't be saved yet (decision-0035). The files come from the post as X's own response
 * carried it, when the applet holds it; the files the opener passed are the fallback.
 */
export function DownloadScreen({ screen }: { screen: CurrentScreen }) {
  const { postId = "", handle = "", photos, gif = "", poster = "", video } = screen.params;
  const { posts } = useAppData();
  const post = validId(postId) ? posts.get(postId) : null;
  const files = useMemo(() => post ? mediaFiles(post)
    : validId(postId) && validHandle(handle)
      ? postFiles({ postId, handle, photos: parsePhotos(photos), poster: imageUrl(poster),
        video: gif ? { file: gif, best: gif, gif: true, aspect: 1, length: null } : null })
      : [], [post, postId, handle, photos, gif, poster]);
  const streamed = post ? streamsVideo(post) : video === "1";
  const saveFile = useSaveFile();
  const [saved, setSaved] = useState<ReadonlySet<string>>(new Set());

  return <Sheet title="Save media">
    {files.length === 0 && !streamed ? <Notice title="Nothing to save"><p>This post has no photos or GIFs.</p></Notice>
      : <>
        <p className="download-lead">Tap a file to save it. Each save is its own tap, so the phone can ask about each one.</p>
        <ul className="download-grid">
          {files.map((file, index) => {
            const done = saved.has(file.download.filename);
            const name = file.kind === "gif" ? "GIF" : `Photo ${index + 1}`;
            return <li key={file.download.filename}>
              <button type="button" className={`download-tile${done ? " done" : ""}`} aria-label={done ? `Save ${name} again` : `Save ${name}`}
                onClick={() => saveFile(file.download, () => setSaved(all => new Set(all).add(file.download.filename)))}>
                {file.thumb ? <FadeImage src={file.thumb} /> : <Icon name={file.kind === "gif" ? "play" : "photo"} />}
                <span className="download-mark" aria-hidden="true"><Icon name={done ? "check" : "download"} className={done ? "pop" : undefined} /></span>
                <span className="download-tag">{done ? "Saved" : file.kind === "gif" ? "GIF · MP4" : name}</span>
              </button>
            </li>;
          })}
          {streamed && <li>
            <span className="download-tile off" role="img" aria-label="Video can't be saved yet">
              <Icon name="play" />
              <span className="download-tag">Video · not yet</span>
            </span>
          </li>}
        </ul>
        <div className="group download-info">
          <div className="group-card">
            <Row icon="photo" label="Quality" value="Original" />
            <Row icon="download" label="Save to" value="Downloads" />
          </div>
          {streamed && <p className="group-note">X streams videos to its own player, so they can't be saved yet.</p>}
        </div>
      </>}
  </Sheet>;
}
