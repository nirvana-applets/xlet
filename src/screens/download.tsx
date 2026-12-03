import { useMemo, useState } from "react";
import type { CurrentScreen } from "@nirvanacp/sdk/react";
import { postFiles, useSaveFile } from "../components/private-row";
import { imageUrl, validHandle, validId } from "../model";
import { FadeImage } from "../ui/frame";
import { Icon } from "../ui/icons";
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
 * Download, as a sheet over the opened post when it has more than one file or a video: a row per
 * photo and GIF with its thumbnail and its own Save, since each save needs its own tap. A saved
 * row shows a check and can be saved again. A video X streams to its player shows as a row that
 * says it can't be saved yet (decision-0035).
 */
export function DownloadScreen({ screen }: { screen: CurrentScreen }) {
  const { postId = "", handle = "", photos, gif = "", poster = "", video } = screen.params;
  const files = useMemo(() => validId(postId) && validHandle(handle)
    ? postFiles({ postId, handle, photos: parsePhotos(photos), poster: imageUrl(poster),
      video: gif ? { file: gif, gif: true, aspect: 1, length: null } : null })
    : [], [postId, handle, photos, gif, poster]);
  const streamed = video === "1";
  const saveFile = useSaveFile();
  const [saved, setSaved] = useState<ReadonlySet<string>>(new Set());

  return <Sheet title="Download">
    {files.length === 0 && !streamed ? <Notice title="Nothing to save"><p>This post has no photos or GIFs.</p></Notice>
      : <ul className="download-list">
        {files.map((file, index) => {
          const done = saved.has(file.download.filename);
          const name = file.kind === "gif" ? "GIF" : `Photo ${index + 1}`;
          return <li key={file.download.filename} className="download-row">
            <span className="download-thumb">{file.thumb ? <FadeImage src={file.thumb} /> : <Icon name={file.kind === "gif" ? "play" : "photo"} />}</span>
            <span className="download-name">{name}<span className="post-meta">{file.kind === "gif" ? "MP4" : "Original size"}</span></span>
            <button type="button" className={`button ${done ? "secondary" : "primary"}`} aria-label={done ? `Save ${name} again` : `Save ${name}`}
              onClick={() => saveFile(file.download, () => setSaved(all => new Set(all).add(file.download.filename)))}>
              {done ? <><Icon name="check" className="pop" /> Saved</> : "Save"}
            </button>
          </li>;
        })}
        {streamed && <li className="download-row disabled" aria-disabled="true">
          <span className="download-thumb"><Icon name="play" /></span>
          <span className="download-name">Video can't be saved yet<span className="post-meta">X streams it to its own player.</span></span>
        </li>}
      </ul>}
  </Sheet>;
}
