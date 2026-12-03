import { GenesisError } from "@nirvanacp/sdk";
import { imageUrl, videoUrl } from "./model";

/** The message for a failed user action: a tap that came too late asks for another tap. */
export function actionMessage(error: unknown, fallback: string): string {
  if (error instanceof GenesisError && error.code === "USER_ACTION_REQUIRED") return "Tap again to continue.";
  return fallback;
}

/** A file to save to Downloads: the URL Genesis fetches and the name it gets. */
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
