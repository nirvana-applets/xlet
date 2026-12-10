/** Media grids (profile Media, search Media) derived from rows: no separate tile record. */
import type { Row } from "./types.ts";

export interface Tile {
  /** `<post id>:<index>`, unique in a grid. */
  key: string;
  postId: string;
  handle: string;
  kind: "photo" | "video";
  /** 1-based, as X's photo URLs count. */
  index: number;
  image: string | null;
}

/** One tile per photo, and one per video or GIF, in row order. */
export function tilesOf(rows: readonly Row[]): Tile[] {
  const tiles: Tile[] = [];
  const seen = new Set<string>();
  for (const { post } of rows) {
    if (seen.has(post.id)) continue;
    seen.add(post.id);
    post.media.forEach((media, i) => {
      tiles.push({
        key: `${post.id}:${i + 1}`, postId: post.id, handle: post.author.handle,
        kind: media.type === "photo" ? "photo" : "video", index: i + 1, image: media.url || null,
      });
    });
  }
  return tiles;
}
