import type { ReactNode } from "react";
import { useRouter } from "@nirvanacp/sdk/react";
import { ORIGIN, postUrl, type PostView } from "../model";
import { libraryMessage, reasonOf, type Bookmark, type Folder, type LibraryView } from "../store";
import { RetryButton } from "../ui/feedback";
import { Segments } from "../ui/frame";
import { ChoiceSkeleton } from "../ui/skeletons";
import { Notice } from "../ui/states";
import type { ThemeId } from "../ui/themes";
import { SignInNotice } from "./states";

/**
 * The Bookmarks tab's segments. Library is the applet's own screen; On X and Likes are X's pages
 * in the primary context.
 */
export function BookmarkSegments({ active }: { active: "library" | "x" | "likes" }) {
  const { navigate } = useRouter();
  const mode = active === "library" ? "push" : "replace";
  return <Segments label="Bookmarks" active={active} options={[
    { id: "library", label: "Library", go: () => navigate({ screen: "library", mode: "root" }) },
    { id: "x", label: "On X", go: () => navigate({ url: `${ORIGIN}/i/history`, context: "primary", mode }) },
    { id: "likes", label: "Likes", go: () => navigate({ url: `${ORIGIN}/i/history/likes`, context: "primary", mode }) },
  ]} />;
}

/**
 * A folder's colour as one of the themes' gradients, drawn by putting the theme on the art alone
 * (`data-theme`). A folder without a colour, All saved too, takes the theme the app shows.
 */
const ART: Record<string, ThemeId> = {
  blue: "harbor", green: "moss", yellow: "ember", orange: "ember", red: "cherry", pink: "porcelain", purple: "dusk", gray: "mist",
};
export const artTheme = (color: string): ThemeId | undefined => ART[color];

/** A folder's colour as a small dot; a folder with no colour shows a ring. */
export function FolderDot({ color }: { color: string }) {
  return <span className="folder-dot" data-color={color || undefined} aria-hidden="true" />;
}

/** The folders last filed into first, then the rest in their order. */
export function orderFolders(folders: Folder[], recent: string[]): Folder[] {
  const rank = new Map(recent.map((id, index) => [id, index]));
  return [...folders].sort((a, b) => (rank.get(a.id) ?? recent.length + a.position) - (rank.get(b.id) ?? recent.length + b.position));
}

/**
 * What stands between a screen and the library: sign-in, the first read, or a failed read.
 * `loading` is the screen's own skeleton; renders `children` once the folders are known.
 */
export function LibraryGate({ library, loading, children }: { library: LibraryView; loading?: ReactNode; children: ReactNode }) {
  if (library.signedOut || reasonOf(library.error) === "SIGN_IN") {
    return <SignInNotice reason="Bookmarks belong to your X account. Sign in to keep posts here." />;
  }
  if (!library.library && library.status === "error") return <Notice title="Bookmarks are unavailable" role="alert">
    <p>{libraryMessage(library.error)}</p>
    <div className="row-buttons"><RetryButton error={library.error} onRetry={() => void library.reload()} /></div>
  </Notice>;
  if (!library.library) return <>{loading ?? <ChoiceSkeleton label="Loading folders" />}</>;
  return <>{children}</>;
}

const MONTH = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

/** X's short time for a post: "45s", "12m", "3h", then "Dec 3", and "Dec 3, 2025" for another year. */
export function shortTime(dateTime: string, now = Date.now()): string {
  const at = Date.parse(dateTime);
  if (!Number.isFinite(at)) return "";
  const seconds = Math.max(0, Math.round((now - at) / 1000));
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return new Date(at).getFullYear() === new Date(now).getFullYear() ? MONTH.format(at) : DATE.format(at);
}

const CLOCK = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

/** X's full time for an opened post: "2:40 PM · Dec 7, 2026". */
export function longTime(dateTime: string): string {
  const at = Date.parse(dateTime);
  return Number.isFinite(at) ? `${CLOCK.format(at)} · ${DATE.format(at)}` : "";
}

/**
 * A saved post drawn as a feed row from its snapshot, so it shows when the post is gone from X or
 * the phone is offline. A snapshot this applet cannot read shows its link only.
 */
export function postOf(bookmark: Bookmark): PostView {
  const snap = bookmark.post;
  const link = postUrl(bookmark.url);
  const moving = snap?.media === "video" || snap?.media === "gif";
  return {
    postId: bookmark.itemId, url: link?.url ?? bookmark.url,
    handle: snap?.handle || link?.handle || "", name: snap?.name || snap?.handle || link?.handle || "Saved post",
    avatar: snap?.avatar || null, verified: snap?.verified ?? false, protected: snap?.protected ?? false,
    time: snap?.dateTime ? shortTime(snap.dateTime) : "", dateTime: snap?.dateTime || null,
    parts: snap ? (snap.parts.length ? snap.parts : snap.text ? [{ text: snap.text }] : []) : [{ text: bookmark.url }],
    textState: "complete", photos: snap?.photos ?? [], videos: moving ? 1 : 0, poster: snap?.poster || null,
    video: moving && snap?.poster ? { file: null, best: null, aspect: 16 / 9, length: null, gif: snap.media === "gif" } : null,
    replies: "", reposts: "", likes: "", views: "", liked: false, reposted: false, bookmarked: false,
    canLike: false, canBookmark: false, canRepost: false, at: null,
    quote: snap?.quote ? { handle: snap.quote.handle || null, name: snap.quote.name, text: snap.quote.text, url: snap.quote.url || null, poster: null } : null,
    context: null,
  };
}

/** A request from a row's sheet to start selecting with that row, heard by the Library screen. */
let selectRequest: string | null = null;
const selectListeners = new Set<() => void>();
export function requestSelect(postId: string) {
  selectRequest = postId;
  for (const listener of [...selectListeners]) listener();
}
export function takeSelectRequest(): string | null {
  const id = selectRequest;
  selectRequest = null;
  return id;
}
export function onSelectRequest(listener: () => void) {
  selectListeners.add(listener);
  return () => { selectListeners.delete(listener); };
}
