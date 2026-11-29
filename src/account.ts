import { useEffect, useSyncExternalStore } from "react";
import { useAppResume, useRouter, useWatch } from "@nirvanacp/sdk/react";
import type { AccountData } from "./model";

/**
 * The handle the Profile tab's context last showed, kept across its pages: X's own pages there,
 * such as the Following list, show no route but keep the same account. It is forgotten when the
 * person is signed out and on resume, since the website sheet or time away may have changed the
 * account.
 */
const known = { handle: null as string | null, listeners: new Set<() => void>() };

function setKnownHandle(handle: string | null) {
  if (known.handle === handle) return;
  known.handle = handle;
  for (const listener of [...known.listeners]) listener();
}

const subscribeKnown = (listener: () => void) => {
  known.listeners.add(listener);
  return () => { known.listeners.delete(listener); };
};

/** The signed-in X account as the pages last showed it; X shows the same account in every context. */
export function useAccount(): { account: AccountData | null; signedOut: boolean } {
  const status = useRouter().status("account");
  // The handle the page module's `account` reader sees on the Profile tab's current page.
  const watch = useWatch<string | false | null>("shell:account", { reader: "account" }, { context: "account" });
  const fresh = watch.status === "ready" && !watch.stale && !watch.idle;
  const signedOut = status.status === "auth";
  const seen = fresh && watch.value !== null ? watch.value : null;
  useEffect(() => {
    if (signedOut || seen === false) setKnownHandle(null);
    else if (typeof seen === "string") setKnownHandle(seen);
  }, [signedOut, seen]);
  useAppResume(() => setKnownHandle(null));
  const handle = useSyncExternalStore(subscribeKnown, () => known.handle);
  return { account: handle && !signedOut ? { handle, name: null } : null, signedOut };
}
