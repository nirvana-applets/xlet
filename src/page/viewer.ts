import { observeArticles } from "./articles";
import { readBatch, type PageRuntime } from "hacklet/sdk/page";

// A post author, a menu label and a signed-in looking document cannot establish ownership.
export function observeViewer(page: PageRuntime) {
  const viewer = page.feed("viewer");
  let owner: string | null = null;
  let signedOut = false;
  const scan = observeArticles(page, () => signedOut ? null : owner);
  page.net.tap(["/viewerQuery", "/fetchNotificationBadgeCountsQuery", "/HomeTimeline", "/HomeLatestTimelineQuery"], response => {
    const url = new URL(response.url);
    if (signedOut || !["https://x.com","https://api.x.com"].includes(url.origin)
      || !/^(?:\/i\/api)?\/graphql\/[^/]+\/(viewerQuery|fetchNotificationBadgeCountsQuery|HomeTimeline|HomeLatestTimelineQuery)$/.test(url.pathname)) return;
    let data;
    try { data = JSON.parse(response.body)?.data; } catch { return; }
    const id = data?.viewer?.user_results?.result?.rest_id;
    if (typeof id === "string" && /^[1-9][0-9]{0,19}$/.test(id)) {
      if (owner && owner !== id) {
        signedOut = true;
        viewer.set({state:"changed"});
        return;
      }
      owner = id;
      scan();
      viewer.set({state:"verified", id});
    } else if (url.pathname.endsWith("/viewerQuery") && data?.viewer === null) {
      signedOut = true;
      viewer.set({state:"signed-out"});
    }
  });
  let observer: MutationObserver | undefined;
  function evidence(doc:Document) {
    if (doc.querySelector('a[href^="/i/jf/onboarding/web?mode=login"],a[href="/login"],a[href^="/i/flow/login"]')
      && !doc.querySelector('button[aria-label="Account menu"]')) {
      signedOut = true;
      viewer.set({state:"signed-out"});
      observer?.disconnect();
    }
  }
  const check = readBatch(() => evidence(page.document));
  page.onDocument(doc => {
    observer?.disconnect();
    check.cancel();
    if (!owner && !signedOut) viewer.set({state:"unverified"});
    evidence(doc);
    const root = doc.querySelector("#react-root");
    if (!root || signedOut || !["/","/login","/i/flow/login"].includes(page.location.pathname)) return;
    observer = new MutationObserver(() => check.schedule());
    observer.observe(root,{childList:true,subtree:true});
  });
}
