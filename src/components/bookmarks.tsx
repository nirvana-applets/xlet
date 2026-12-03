import type { ReactNode } from "react";
import { libraryMessage, reasonOf, type Folder, type LibraryView } from "../store";
import { RetryButton } from "../ui/feedback";
import { ChoiceSkeleton } from "../ui/skeletons";
import { Notice } from "../ui/states";
import { SignInNotice } from "./states";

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
