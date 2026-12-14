import { useEffect } from "react";
import { useRouter, useStore, type CurrentScreen } from "hacklet/sdk/react";
import { profileUrl } from "../model";
import { SignInNotice } from "../components/states";
import { TopBar } from "../ui/frame";
import { LateError, useLate } from "../ui/states";
import { ProfileSkeleton } from "../ui/skeletons";
import { useAppData } from "../view/renderer.ts";

/**
 * The Profile tab's start page when the viewer's handle was not known yet. It waits for the
 * session's handle and replaces itself with that profile.
 */
export function AccountScreen(_: { screen: CurrentScreen }) {
  const { navigate, status } = useRouter();
  const session = useStore(useAppData().session.state);
  const signedOut = session.signedIn === false || status("primary").signedIn === false;
  const handle = signedOut ? null : session.viewer?.handle ?? null;
  const pending = useLate(!signedOut && !handle, "own-profile");

  useEffect(() => {
    if (handle) navigate({ url: profileUrl(handle), context: "primary", mode: "replace" });
  }, [handle, navigate]);

  if (signedOut) return <>
    <TopBar title="Profile" />
    <SignInNotice reason="Sign in to see your profile and keep your bookmarks." />
  </>;
  if (pending.late) return <><TopBar title="Profile" /><LateError onRetry={pending.retry} /></>;
  // The profile's own header bar over the skeleton, so the banner and avatar sit where they will (X-13).
  return <><TopBar /><ProfileSkeleton label="Loading your profile" /></>;
}
