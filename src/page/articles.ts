import { readBatch, type PageRuntime } from "hacklet/sdk/page";
import { imageUrl, type Post } from "../shared/post";

// Only collect visible articles, never treat a virtualized DOM window as a full timeline.
export function articles(doc:Document): Post[] {
  const rows = new Map<string,Post>();
  for (const node of Array.from(doc.querySelectorAll("main article")).slice(0,40)) {
    const link = node.querySelector("a[href*='/status/'] time")?.closest("a") ?? node.querySelector("a[href*='/status/']");
    const target = link?.getAttribute("href")?.match(/^\/([A-Za-z0-9_]{1,15})\/status\/(\d{1,20})$/);
    const text = node.querySelector('[id$="-text"],[data-testid="tweetText"]')?.textContent?.trim();
    if (!target || !text || rows.has(target[2])) continue;
    const [,handle,id] = target;
    const name = node.querySelector('[id$="-author"],[data-testid="User-Name"]')?.textContent?.split("@")[0].trim().slice(0,80);
    const ad = !!node.closest('[data-testid="placementTracking"]') ||
      Array.from(node.querySelectorAll("span")).some(el => /^(Ad|Promoted)$/.test(el.textContent?.trim() ?? ""));
    const avatar = imageUrl(node.querySelector('img[src*="/profile_images/"]')?.getAttribute("src") ?? undefined);
    rows.set(id,{id,author:{name:name || handle,handle,...(avatar ? {avatar} : {})},text:text.slice(0,4000),ad});
  }
  return [...rows.values()];
}

export function observeArticles(page:PageRuntime, viewer:()=>string|null) {
  let observer: MutationObserver | undefined;
  const batch = readBatch(() => {
    const owner = viewer();
    if (!owner || page.location.pathname !== "/home") return;
    const selected = page.document.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim();
    const filter = selected === "For you" ? "for-you" : selected === "Following" ? "following" : null;
    if (!filter) return;
    const rows = articles(page.document);
    if (rows.length) page.feed("articles",owner+"-"+filter).publish(rows.map(value => ({key:value.id,value})), {replace:true});
  });
  page.onDocument(doc => {
    observer?.disconnect();
    batch.cancel();
    if (page.location.pathname !== "/home") return;
    const main = doc.querySelector("main");
    if (!main) return;
    observer = new MutationObserver(() => { if (viewer()) batch.schedule(); });
    observer.observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:["aria-selected"]});
    batch.schedule();
  });
  return batch.schedule;
}
