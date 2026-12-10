/**
 * The renderer seam: the one place a UI reaches the data layer. The React UI calls `useAppData()`
 * and reads stores with `useStore`; a renderer in another framework would create the same
 * `AppData` with `createAppData(genesis)` and subscribe to the same stores.
 */
import { useGenesis } from "@nirvanacp/sdk/react";
import type { Genesis } from "@nirvanacp/sdk";
import { createAppData, type AppData } from "../data/index.ts";

export type { AppData } from "../data/index.ts";

const created = new WeakMap<Genesis, AppData>();

/** The data layer of this Genesis, created on first use and shared by every screen. */
export function appDataOf(genesis: Genesis): AppData {
  let data = created.get(genesis);
  if (!data) {
    data = createAppData(genesis);
    created.set(genesis, data);
  }
  return data;
}

export function useAppData(): AppData {
  return appDataOf(useGenesis());
}

/** The notice and empty-state copy every renderer shows. */
export const COPY = {
  signedOut: { title: "Signed out of X", body: "Sign in on X's website to see your timeline.", action: "Sign in on X" },
  emptyHome: "Follow people to fill your timeline.",
  end: "You're all caught up for now.",
  moreFailed: "Couldn't load more posts.",
  repliesLate: "Replies are taking longer than usual.",
  refreshFailed: "Couldn't refresh. Showing the last copy.",
  newPosts: (n: number) => (n === 1 ? "1 new post" : n > 1 ? `${n} new posts` : "New posts"),
  tabs: { foryou: "For you", following: "Following" },
} as const;
