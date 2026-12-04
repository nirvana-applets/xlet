import { useEffect } from "react";
import { useRouter, useScreenData, type CurrentScreen } from "@nirvanacp/sdk/react";
import { profileUrl, type AccountData } from "../model";
import { SignInNotice } from "../components/states";
import { TopBar } from "../ui/frame";
import { ProfileSkeleton } from "../ui/skeletons";
import { LoadError } from "../ui/states";
import { screenWatch } from "../screen";

const WATCHES = { account: screenWatch("account", "handle") };

/**
 * The Profile tab's start page, X's account settings. It reads the signed-in handle and replaces
 * itself with that profile, so the tab opens on the person's own profile.
 */
export function AccountScreen(_: { screen: CurrentScreen }) {
  const { navigate } = useRouter();
  const screen = useScreenData({
    watches: WATCHES,
    select: ({ account }) => (account.value as AccountData | null)?.handle || undefined,
    // Ready, read, and still no handle: the settings page did not show the account.
    emptyWhen: ({ account }) => !(account.value as AccountData | null)?.handle,
  });
  // Only a handle read from this page: a kept one may be another account's.
  const handle = screen.phase === "fresh" ? screen.data ?? null : null;

  useEffect(() => {
    if (handle) navigate({ url: profileUrl(handle), context: "account", mode: "replace" });
  }, [handle, navigate]);

  if (screen.phase === "auth") return <>
    <TopBar title="Profile" />
    <SignInNotice reason="Sign in to see your profile and keep your bookmarks." />
  </>;
  // A failed or late settings page draws the error view: Try again, or the website.
  if (screen.phase === "error" || screen.phase === "empty") return <>
    <TopBar title="Profile" />
    <LoadError error={screen.error} site="X" />
  </>;
  return <ProfileSkeleton label="Loading your profile" />;
}
