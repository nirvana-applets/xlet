import { useEffect, useMemo, useState } from "react";
import { HackletError } from "@nirvanacp/sdk";
import { useHacklet, useRecords, useRouter } from "@nirvanacp/sdk/react";
import { setAskDraft, validChat, type StoredChat } from "../ai/asks";
import { DETECTION_BLOCKED } from "../ai/providers";
import { actionMessage, gifDownload, mediaFiles, photoDownload, streamsVideo, type Download } from "../actions";
import type { PostView } from "../model";
import type { Post } from "../shared/types.ts";
import { isPost, viewOf } from "../snapshot";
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
  const hacklet = useHacklet();
  const { active } = useRouter();
  const { show } = useToast();
  return (file: Download, done?: () => void) => {
    if (hacklet.limits.userActions !== true) {
      show({ text: "This version of Hacklet can't save files." });
      return;
    }
    hacklet.downloads.save({ context: active, url: file.url, filename: file.filename }).then(() => {
      show({ text: file.url.startsWith("data:") ? "Saved to Downloads" : "Saving to Downloads" });
      done?.();
    }, (error: unknown) => show({ text: actionMessage(error, error instanceof HackletError && error.message
      ? `Couldn't save this file: ${error.message}` : "Couldn't save this file. Tap to try again.") }));
  };
}

/** How many stored chats are about this post. */
function useChatCount(postId: string): number {
  const { records } = useRecords<StoredChat>("chats");
  return useMemo(() => records.filter(record => validChat(record.value) && record.value.post?.postId === postId).length, [records, postId]);
}

/**
 * The private row above the focused post's actions: Ask, Check, Save and File. Nothing here
 * reaches X. It never shows in a feed. For the first few opened posts a caption says so. Ask hands
 * the post and the thread this screen loaded (`earlier`, `replies`) to the Ask sheet. Check stays
 * off: Pangram refuses requests from an app page (decision-0037).
 */
export function PrivateRow({ post: source, actionable, earlier, replies }: {
  post: Post | PostView; actionable: boolean; earlier: readonly (Post | PostView)[]; replies: readonly (Post | PostView)[];
}) {
  const post = viewOf(source);
  const { navigate } = useRouter();
  const { show } = useToast();
  const chats = useChatCount(post.postId);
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
    if (left > 0) update({ privateRowHintLeft: left - 1 }).catch(() => undefined);
  }, [hint, update]);

  // A post read from X's responses names its files itself: each photo and each GIF's MP4.
  const files = isPost(source) ? mediaFiles(source) : postFiles(post);
  const video = isPost(source) ? streamsVideo(source) : hasStreamedVideo(post);
  const download = () => {
    const only = files.length === 1 && !video ? files[0] : undefined;
    if (only) return saveFile(only.download);
    rememberOpener();
    navigate({ screen: "download", params: { postId: post.postId, handle: post.handle, photos: JSON.stringify(post.photos),
      gif: post.video?.gif && post.video.file ? post.video.file : "", poster: post.poster ?? "", video: video ? "1" : "" } });
  };
  const settingsAt = (section: string) => () => navigate({ screen: "settings", params: { section } });

  const askAbout = () => {
    setAskDraft({ post, earlier, replies });
    rememberOpener();
    navigate({ screen: "ask", params: { postId: post.postId } });
  };
  const check = () => show({ text: DETECTION_BLOCKED, action: { label: "Settings", run: settingsAt("detection") } });

  const buttons: { label: string; icon: IconName; run(): void; hidden?: boolean; off?: boolean; badge?: number }[] = [
    { label: "Ask", icon: "ask", run: askAbout, badge: chats },
    { label: "Check", icon: "shield", run: check, off: true },
    { label: "Save", icon: "download", run: download, hidden: files.length === 0 },
    { label: "File", icon: "folder", run: bookmark.file },
  ];
  return <div className="private-row" role="group" aria-label="Only you see these">
    <p className="private-label" aria-hidden="true"><Icon name="lock" />Only you see these</p>
    <div className="private-buttons">
      {buttons.filter(button => !button.hidden).map(button => <button type="button" key={button.label} className={`private-button${button.off ? " off" : ""}${button.label === "Ask" ? " ask" : ""}`}
        aria-disabled={button.off || undefined} aria-description={button.off ? DETECTION_BLOCKED : button.badge ? `${button.badge} ${button.badge === 1 ? "chat" : "chats"} about this post` : undefined}
        onClick={button.run}>
        <Icon name={button.icon} /><span>{button.label}</span>
        {button.badge ? <span className="private-badge" aria-hidden="true">{button.badge}</span> : null}
      </button>)}
    </div>
    {hint && <p className="private-hint">Nothing here reaches X.</p>}
  </div>;
}
