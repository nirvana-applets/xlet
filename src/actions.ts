import { HackletError } from "@nirvanacp/sdk";
import { imageUrl, videoUrl } from "./model";
import type { Post } from "./shared/types.ts";

/** The message for a failed user action: a tap that came too late asks for another tap. */
export function actionMessage(error: unknown, fallback: string): string {
  if (error instanceof HackletError && error.code === "USER_ACTION_REQUIRED") return "Tap again to continue.";
  return fallback;
}

/** A file to save to Downloads: the URL Hacklet fetches and the name it gets. */
export interface Download { url: string; filename: string }

/**
 * The original-size copy of an X photo and a file name for it, such as `x-XDevelopers-123-1.jpg`,
 * or null when the URL is not one of X's photos.
 */
export function photoDownload(src: string, handle: string, id: string, position: number): Download | null {
  const safe = imageUrl(src);
  if (!safe) return null;
  const url = new URL(safe);
  if (!url.pathname.startsWith("/media/")) return null;
  const format = url.searchParams.get("format") ?? /\.(jpg|jpeg|png|webp|gif)$/i.exec(url.pathname)?.[1] ?? "jpg";
  if (!/^(jpg|jpeg|png|webp|gif)$/i.test(format)) return null;
  url.searchParams.set("name", "orig");
  return { url: url.href, filename: `x-${handle}-${id}-${position}.${format.toLowerCase()}` };
}

/** A GIF's MP4, which X names as the GIF's file, such as `x-XDevelopers-123-1.mp4`, or null. */
export function gifDownload(file: string, handle: string, id: string, position: number): Download | null {
  const url = videoUrl(file);
  return url ? { url, filename: `x-${handle}-${id}-${position}.mp4` } : null;
}

/** One file of a post that can be saved: a photo, or a GIF's MP4. `thumb` is the image to show for it. */
export interface MediaFile { kind: "photo" | "gif"; download: Download; thumb: string | null }

/**
 * The files of a post read from X's own responses, in X's order and numbered from 1 in their
 * names: each photo at its original size, and each GIF's MP4. A video X streams to its own player
 * has no file the applet can save (see `streamsVideo`).
 */
export function mediaFiles(post: Pick<Post, "id" | "author" | "media">): MediaFile[] {
  const files: MediaFile[] = [];
  for (const media of post.media) {
    const position = files.length + 1;
    if (media.type === "photo") {
      const download = photoDownload(media.url, post.author.handle, post.id, position);
      if (download) files.push({ kind: "photo", download, thumb: media.url });
    } else if (media.type === "gif" && media.video?.mp4) {
      const download = gifDownload(media.video.mp4, post.author.handle, post.id, position);
      if (download) files.push({ kind: "gif", download, thumb: imageUrl(media.url) });
    }
  }
  return files;
}

/** True when the post has a video X streams to its own player, which an applet cannot save yet. */
export const streamsVideo = (post: Pick<Post, "media">) => post.media.some(media => media.type === "video");
