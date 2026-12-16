import {historyKey,postList} from "../shared/sections";
import { searchScope } from "../shared/search";
import { profileScope } from "../shared/profile";
import { readBatch, type Command, type PageRuntime } from "hacklet/sdk/page";
import { imageUrl, type Post } from "../shared/post";

// Only collect visible articles, never treat a virtualized DOM window as a full timeline.
export function articles(doc:Document): Post[] {
  const rows = new Map<string,Post>();
  for (const node of Array.from(doc.querySelectorAll("article")).slice(0,40)) {
    const link = node.querySelector("a[href*='/status/'] time")?.closest("a") ?? node.querySelector("a[href*='/status/']");
    const target = link?.getAttribute("href")?.match(/^\/([A-Za-z0-9_]{1,15})\/status\/(\d{1,20})$/);
    const text = node.querySelector('[id$="-text"],[data-testid="tweetText"],[lang]')?.textContent?.trim();
    if (!target || rows.has(target[2])) continue;
    const [,handle,id] = target;
    const name = node.querySelector('[id$="-author"],[data-testid="User-Name"]')?.textContent?.split("@")[0].trim().slice(0,80);
    const ad = !!node.closest('[data-testid="placementTracking"]') ||
      Array.from(node.querySelectorAll("span")).some(el => /^(Ad|Promoted)$/.test(el.textContent?.trim() ?? ""));
    const avatar = imageUrl(node.querySelector('img[src*="/profile_images/"],img[src*="/default_profile_images/"]')?.getAttribute("src") ?? undefined);
    const media=Array.from(node.querySelectorAll("img[src*='/media/'],video[poster]")).slice(0,4).flatMap(el=>{
      const poster=imageUrl(el.getAttribute("poster") ?? el.getAttribute("src") ?? undefined);
      return poster ? [{poster,kind:el.matches("video")?"video" as const:"image" as const,alt:el.getAttribute("alt")??""}]:[];
    });
    const time=link?.querySelector("time")??node.querySelector("time");
    const created=Date.parse(time?.getAttribute("datetime")??"");
    const counts:Post["counts"]={};
    const actions:Post["actions"]={};
    for (const control of node.querySelectorAll("button[aria-label],a[aria-label]")) {
      if (control.closest("article")!==node) continue;
      const label=control.getAttribute("aria-label")??"";
      const key=/\brepl(?:y|ies)\b/i.test(label)?"reply":/\breposts?\b/i.test(label)?"repost":
        /\b(?:likes?|liked|unlike)\b/i.test(label)?"like":/\bviews?\b/i.test(label)?"views":/\bbookmarks?\b/i.test(label)?"bookmark":null;
      if (!key) continue;
      const count=label.match(/^([\d,]+)\s/);
      if (count) counts[key]=Number(count[1].replaceAll(",",""));
      if (key==="like" || key==="bookmark" || key==="repost")
        actions[key]=control.getAttribute("aria-pressed")==="true" || /(?:undo repost|unlike|liked|remove bookmark)$/i.test(label)?"on":"off";
    }
    const views=node.querySelector('a[href$="/analytics"]')?.textContent?.trim().replaceAll(",","").match(/^([\d.]+)([KMB]?)$/i);
    if(views && counts.views==null){
      const count=Math.round(Number(views[1])*1000**["","K","M","B"].indexOf(views[2].toUpperCase()));
      if(Number.isSafeInteger(count))counts.views=count;
    }
    const author=node.querySelector('[id$="-author"],[data-testid="User-Name"]');
    const verified=author && !author.closest('[data-testid="quoteTweet"]') &&
      author.querySelector('[data-testid="icon-verified"],svg[aria-label="Verified account"],svg[aria-label="Verified"]');
    const pinned=[...node.querySelectorAll('[data-testid="socialContext"],span')].some(n=>n.textContent?.trim()==="Pinned" && !n.closest('[lang]'));
    rows.set(id,{media,id,pinned,counts,actions,created:Number.isFinite(created)?created:undefined,time:time?.textContent?.trim(),
      author:{name:name || handle,handle,badge:verified?"blue":undefined,...(avatar ? {avatar} : {})},text:text?.slice(0,4000) ?? "",truncated:!!node.querySelector('button[aria-label="Show more"]'),ad});
  }
  return [...rows.values()];
}

import { timeline } from "./timeline";
const tab = '[role="tab"]';
function selected(doc:Document) {
  const name = doc.querySelector(tab+'[aria-selected=true]')?.textContent?.trim();
  return name?.startsWith("For you") ? "for-you" : name?.startsWith("Following") ? "following" : null;
}
function scope(doc:Document) {
  if(postList(doc.location.pathname))return null;
  const community=doc.location.pathname.match(/^\/i\/communities\/(\d{1,20})$/);
  if (community && doc.querySelector('a[href^="/i/communities/'+community[1]+'/"]')) return "community-"+community[1];
  const history=historyKey(doc.location.pathname);
  if (history) {
    const tabs=[...doc.querySelectorAll('[role=tab]')];
    const index=history==="history-bookmarks"?0:1;
    // X renders icon tabs. Require both the History path and its selected tab.
    return tabs.length===2 && tabs[index].getAttribute("aria-selected")==="true" &&
      tabs[1-index].getAttribute("aria-selected")!=="true"?history:null;
  }
  const list=doc.location.pathname.match(/^\/i\/lists\/(\d{1,20})$/);
  if (list && doc.querySelector('a[href^="/i/lists/'+list[1]+'/"]')) return "list-"+list[1];
  return doc.location.pathname==="/home" ? selected(doc) : doc.location.pathname.match(/\/status\/(\d+)/)?.[1];
}
const refresh=new Map<string,number>();
export const selectTimeline:Command = ({document:doc},args) => {
  const filter=args?.filter;
  if (doc.location.pathname!=="/home" || !["for-you","following"].includes(filter)) return {blocked:true};
  if (selected(doc)===filter && !args.refresh) return {satisfied:true};
  const text=filter==="for-you"?"For you":"Following";
  const tabs=Array.from(doc.querySelectorAll(tab));
  const nth=tabs.findIndex(node=>node.textContent?.trim().startsWith(text));
  if (nth<0) return {blocked:true};
  if (args.refresh) refresh.set(filter,Date.now());
  return {steps:[{op:"click",target:{css:tab,nth}}],
    guard:()=>doc.location.pathname==="/home" && doc.querySelectorAll(tab)[nth]?.textContent?.trim().startsWith(text),until:()=>selected(doc)===filter,deadlineMs:4500};
};
export const morePosts:Command = ({document:doc},args) => {
  const guard=()=>postList(doc.location.pathname)?.key===args.filter || searchScope(new URL(doc.location.href))===args.filter || scope(doc)===args.filter || profileScope(doc.location.pathname)===args.filter;
  if(args.people && profileScope(doc.location.pathname)===args.filter && /-(following|followers|verified_followers|followers_you_follow)$/.test(args.filter)) {
    const last=()=>Array.from(doc.querySelectorAll('[data-testid="UserCell"],[role="link"]')).at(-1);
    const before=last();
    return {steps:[{op:"scroll",to:"end"}],guard,until:()=>last()!==before,deadlineMs:8000};
  }
  const last=Array.from(doc.querySelectorAll("article")).at(-1);
  if (!guard() || !last) return {blocked:true};
  const y=Math.round(last.getBoundingClientRect().bottom+(doc.defaultView?.scrollY ?? 0));
  const home=doc.location.pathname==="/home";
  return {steps:[{op:"scroll",to:home?"end":{y}}],guard,until:()=>Array.from(doc.querySelectorAll("article")).at(-1)!==last,deadlineMs:8000};
};

export function observeArticles(page:PageRuntime, viewer:()=>string|null) {
  const pending=new Map<string,ReturnType<typeof timeline>>();
  const seen=new Set<string>();
  const last=new Map<string,string>();
  const batch=readBatch(() => {
    const owner=viewer(), doc=page.document, key=scope(doc);
    if (!owner || !key) return;
    if (key.startsWith("history-") || key.startsWith("list-") || key.startsWith("community-")) {
      const rows=articles(doc);
      if (key.startsWith("history-")) for (const row of rows)
        row.actions={...row.actions,...(key==="history-bookmarks"?{bookmark:"on" as const}:{like:"on" as const})};
      const empty=!rows.length && [...doc.querySelectorAll("main span,[role=heading]")].some(n=>!n.closest("article") &&
        /^(save posts for later|you haven.t liked|no likes yet|no posts yet|bookmark posts to)/i.test(n.textContent?.trim()??""));
      const signature=JSON.stringify([rows,empty]);
      if (last.get(key)===signature || (!rows.length && !empty)) return;
      if (last.size>=12) last.clear();
      last.set(key,signature);
      page.feed("articles",owner+"-"+key).publish(rows.map(value=>({key:value.id,value})),{replace:empty,complete:empty});
      return;
    }
    if (/^\d+$/.test(key) && !doc.querySelector("article") && [...doc.querySelectorAll('main,[role=main]')].some(n=>/this page doesn.t exist\. Try searching for something else\./i.test(n.textContent?.trim()??""))) {
      if (last.get(key)!=="missing") {
        last.set(key,"missing");
        page.feed("articles",owner+"-"+key).publish([],{replace:true,complete:true});
      }
      return;
    }
    const response=pending.get(key);
    if (!response && page.net.supported && (seen.has(key) || !/^\d+$/.test(key))) return;
    // Before the thread arrives X may still show the profile containing
    // this post. Seed only the focal item, never adjacent profile rows.
    const posts=response?.rows.length || response?.end ? response.rows :
      articles(doc).filter(post=>!page.net.supported || post.id===key);
    if (!posts.length && !response?.end) return;
    if (!response) {
      const signature=JSON.stringify(posts);
      if (last.get(key)===signature) return;
      if (last.size>=8) last.clear();
      last.set(key,signature);
    }
    if (/^\d+$/.test(key) && !seen.has(key) && !posts.some(p=>p.id===(response?.aliases.get(key)??key))) return;
    const original=response?.aliases.get(key);
    if (original) {
      const focal=posts.find(post=>post.id===original);
      if (focal) focal.focalAlias=key;
    }
    if (response) { pending.delete(key); if (seen.size>=32) { seen.clear(); seen.add("for-you"); seen.add("following"); } seen.add(key); }
    page.feed("articles",owner+"-"+key).publish(posts.map(value=>({key:value.id,value})),
      {replace:!!response && !response.append,complete:!!response?.end});
  });
  page.net.tap(["/ListLatestTweetsTimeline","/Bookmarks","/Likes","/UserLikes"],r=>{
    const url=new URL(r.url),owner=viewer(),op=url.pathname.split("/").at(-1);
    if (!owner || !op || r.status!==200 || !["https://x.com","https://api.x.com"].includes(url.origin))return;
    try {
      const variables=JSON.parse(url.searchParams.get("variables")??"{}");
      const data=JSON.parse(r.body).data;
      const key=historyKey(page.location.pathname);
      const list=page.location.pathname.match(/^\/i\/lists\/(\d+)$/)?.[1];
      const user=data?.user?.result;
      let instructions,filter;
      if (op==="ListLatestTweetsTimeline" && list && variables.listId===list) {
        instructions=data?.list?.tweets_timeline?.timeline?.instructions;
        filter="list-"+list;
      } else if(op==="Bookmarks" && key==="history-bookmarks"){
        instructions=data?.bookmark_timeline_v2?.timeline?.instructions??data?.bookmark_timeline?.timeline?.instructions;
        filter=key;
      } else if((op==="Likes" || op==="UserLikes") && key==="history-likes" && (user?.rest_id??variables.userId)===owner){
        instructions=user?.timeline_v2?.timeline?.instructions??user?.timeline?.timeline?.instructions;
        filter=key;
      }
      if (!filter || !Array.isArray(instructions))return;
      const result=timeline({threaded_conversation_with_injections_v2:{instructions}});
      const rows=result.rows.slice(0,120);
      if (!rows.length && !result.end)return;
      if (key)for (const row of rows)row.actions={...row.actions,[key==="history-bookmarks"?"bookmark":"like"]:"on"};
      page.feed("articles",owner+"-"+filter).publish(rows.map(value=>({key:value.id,value})),
        {replace:!variables.cursor,complete:result.end});
    } catch { /* Only recognized timeline placements belong to this feed. */ }
  });
  page.net.tap(["/HomeTimeline","/HomeLatestTimelineQuery","/TweetDetail","/TweetResultByRestId"],r=>{
    const url=new URL(r.url);
    if (!["https://x.com","https://api.x.com"].includes(url.origin) || r.status!==200) return;
    const op=url.pathname.split("/").at(-1);
    try {
      const vars=JSON.parse(url.searchParams.get("variables") ?? "{}");
      const key=op==="HomeTimeline"?"for-you":op==="HomeLatestTimelineQuery"?"following":vars.focalTweetId ?? vars.tweetId ?? scope(page.document);
      if (!key || typeof key!=="string") return;
      const data=JSON.parse(r.body).data;
      const result=timeline(data);
      const home=key==="for-you" || key==="following";
      const prior=pending.get(key);
      const refreshing=home && Date.now()-(refresh.get(key)??0)<15000 && !vars.cursor;
      if (!result.rows.length && !result.end) return;
      if (refreshing) refresh.delete(key);
      result.append=!!vars.cursor || (home && seen.has(key) && !refreshing);
      if (prior && home && !refreshing) {
        const merged=new Map([...prior.rows,...result.rows].map(post=>[post.id,post]));
        result.rows=[...merged.values()].slice(-120);
        result.append=prior.append;
      }
      pending.delete(key);
      if (pending.size>=8) pending.delete(pending.keys().next().value!);
      pending.set(key,result);
      batch.schedule();
    } catch { /* A partial or malformed response cannot prove an empty feed. */ }
  });
  return batch.schedule;
}
