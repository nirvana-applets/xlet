import { useEffect, useState } from "react";
import { GenesisError } from "@nirvanacp/sdk";
import { useGenesis, useRouter } from "@nirvanacp/sdk/react";
import { actionMessage, gifDownload, photoDownload, type Download } from "../actions";
import type { PostView } from "../model";
import { currentSettings, useSettings } from "../settings";
import { useToast } from "../ui/feedback";
import { Icon, type IconName } from "../ui/icons";
import { rememberOpener } from "../ui/sheet";
import { useBookmark } from "./post";

/** One file of a post that can be saved: a photo, or a GIF's MP4. `thumb` is the image to show for it. */
export interface PostFile { kind: "photo" | "gif"; download: Download; thumb: string | null }

/** The post's files in X's order, numbered from 1 in their names: the photos, then the GIF. */
export function postFiles(post: Pick<PostView, "postId" | "handle" | "photos" | "video" | "poster">): PostFile[] {
  const files: PostFile[] = [];
  for (const src of post.photos) {
    const download = photoDownload(src, post.handle, post.postId, files.length + 1);
    if (download) files.push({ kind: "photo", download, thumb: src });
  }
  if (post.video?.gif && post.video.file) {
    const download = gifDownload(post.video.file, post.handle, post.postId, files.length + 1);
    if (download) files.push({ kind: "gif", download, thumb: post.poster });
  }
  return files;
}

/** A video X streams to its own player, which an applet cannot save yet (decision-0035). */
export const hasStreamedVideo = (post: Pick<PostView, "video" | "videos">) => post.video ? !post.video.gif : post.videos > 0;

/**
 * Saves one file to Downloads. It must be the tap's first call, with nothing awaited before it;
 * a failure says so and the control stays ready for another tap.
 */
export function useSaveFile() {
  const genesis = useGenesis();
  const { active } = useRouter();
  const { show } = useToast();
  return (file: Download, done?: () => void) => {
    if (genesis.limits.userActions !== true) {
      show({ text: "This version of Genesis can't save files." });
      return;
    }
    genesis.downloads.save({ context: active, url: file.url, filename: file.filename }).then(() => {
      show({ text: "Saving to Downloads" });
      done?.();
    }, (error: unknown) => show({ text: actionMessage(error, error instanceof GenesisError && error.message
      ? `Couldn't save this file: ${error.message}` : "Couldn't save this file. Tap to try again.") }));
  };
}

/**
 * The private row under the focused post's actions: Ask, Check, Download and File. Nothing here
 * reaches X. It never shows in a feed. For the first few opened posts a caption says so.
 */
export function PrivateRow({ post, actionable }: { post: PostView; actionable: boolean }) {
  const { navigate } = useRouter();
  const [, update] = useSettings();
  const bookmark = useBookmark(post, actionable);
  const saveFile = useSaveFile();
  // Whether this opening shows the caption, decided once: lowering the counter must not hide it.
  const [hint, setHint] = useState<boolean | null>(null);
  useEffect(() => {
    if (hint !== null) return;
    // The shell's copy: this hook's own read may still be loading.
    const left = currentSettings().privateRowHintLeft;
    setHint(left > 0);
    if (left > 0) void update({ privateRowHintLeft: left - 1 });
  }, [hint, update]);

  const files = postFiles(post);
  const video = hasStreamedVideo(post);
  const download = () => {
    const only = files.length === 1 && !video ? files[0] : undefined;
    if (only) return saveFile(only.download);
    rememberOpener();
    navigate({ screen: "download", params: { postId: post.postId, handle: post.handle, photos: JSON.stringify(post.photos),
      gif: post.video?.gif && post.video.file ? post.video.file : "", poster: post.poster ?? "", video: video ? "1" : "" } });
  };
  const settingsAt = (section: string) => () => navigate({ screen: "settings", params: { section } });

  const buttons: { label: string; icon: IconName; run(): void; hidden?: boolean }[] = [
    { label: "Ask", icon: "ask", run: settingsAt("assistant") },
    { label: "Check", icon: "shield", run: settingsAt("detection") },
    { label: "Download", icon: "download", run: download, hidden: files.length === 0 },
    { label: "File", icon: "folder", run: bookmark.file },
  ];
  return <div className="private-row" role="group" aria-label="Only you see these">
    <div className="private-buttons">
      {buttons.filter(button => !button.hidden).map(button => <button type="button" key={button.label} className="private-button" onClick={button.run}>
        <Icon name={button.icon} /><span>{button.label}</span>
      </button>)}
    </div>
    {hint && <p className="private-hint">Only you see these</p>}
  </div>;
}
