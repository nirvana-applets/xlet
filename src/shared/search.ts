export type Result={faces?:string[];verified?:boolean;id:string;title:string;caption?:string;isFollowing?:boolean;bio?:string;avatar?:string;url:string};
export type Suggestions={owner:string;query:string;rows:Result[]};
export const resultTabs:Record<string,string>={Top:"top",Latest:"live",People:"user",Media:"media",Lists:"list"};
export const exploreTabs:Record<string,string>={"For you":"for-you",Trending:"trending",News:"news",Sports:"sports",Entertainment:"entertainment"};
export function searchScope(url:URL) {
  if (url.pathname==="/search") {
    const query=url.searchParams.get("q");
    if (!query) return;
    const tab=url.searchParams.get("f")||"top";
    if (!Object.values(resultTabs).includes(tab)) return;
    let hash=2166136261;
    for (let i=0;i<query.length;i++) hash=Math.imul(hash^query.charCodeAt(i),16777619);
    return "search-"+tab+"-"+(hash>>>0).toString(36);
  }
  const tab=url.pathname.match(/^\/explore(?:\/tabs\/([\w-]+))?$/)?.[1];
  if (url.pathname==="/explore" || (tab && Object.values(exploreTabs).includes(tab))) return "explore-"+(tab??"for-you");
}
export function resultsUrl(q:string,f="top") {
  return "/search?q="+encodeURIComponent(q)+(f==="top"?"":"&f="+f);
}
