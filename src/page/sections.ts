import {readBatch,type PageRuntime} from "hacklet/sdk/page";
import {section,type Entry} from "../shared/sections";
import {signedOut} from "./identity";
import {articles} from "./articles";

function alerts(doc:Document,key:string) {
  const tab=doc.querySelector('[role=tab][aria-selected=true]')?.textContent?.trim().toLowerCase();
  if (!tab || !tab.startsWith(key.slice(7))) return;
  const rows=new Map<string,Entry>();
  for (const el of [...doc.querySelectorAll('[data-testid=notification],[role=listitem],[role=link]:has(img)')].slice(0,80)) {
    if (el.closest("article,nav,aside,[role=tablist]") || el.querySelector("article")) continue;
    const title=el.textContent?.trim().slice(0,350);
    if (!title || !/liked|reposted|followed|mentioned|posted|replied|quoted|notification|login|sign.in|new post/i.test(title)) continue;
    const urls=[el,...el.querySelectorAll("a[href]")].map(a=>a.getAttribute("href")||"");
    const people=[...new Set(urls.filter(h=>/^\/\w{1,15}$/.test(h)).map(h=>h.slice(1)))].slice(0,15);
    const path=urls.find(h=>/^\/\w{1,15}\/status\/\d{1,20}$/.test(h));
    const id=urls.find(h=>/^\/i\/timeline\/\w+$/.test(h))??el.getAttribute("data-notification-id")??path;
    if (!id || rows.has(id)) continue;
    rows.set(id,{id,title,path,people,unread:el.getAttribute("aria-label")?.startsWith("Unread")});
  }
  for (const post of articles(doc)) {
    const path="/"+post.author.handle+"/status/"+post.id;
    if (post.ad) continue;
    const node=doc.querySelector('article:has(a[href$="/status/'+post.id+'"])');
    const detail=post.text || node?.querySelector('[lang]')?.textContent?.trim() || "";
    if (!rows.has(path)) rows.set(path,{id:path,title:post.author.name+"  @"+post.author.handle,detail:detail.slice(0,450),path,people:[post.author.handle]});
  }
  const empty=[...doc.querySelectorAll('main h1,main h2,[role=heading],main span,[data-testid=emptyState] span')].some(n=>!n.closest("article") &&
    /^(nothing to see|no notifications|nothing here|no mentions|join the conversation|you.re all caught up|stay in the know|no verified|when someone mentions|when people mention|you haven.t been mentioned)/i.test(n.textContent?.trim()??""));
  return {rows:[...rows.values()],empty};
}

export function observeSections(page:PageRuntime,viewer:()=>string|null) {
  let previous="";
  const batch=readBatch(()=>{
    const doc=page.document,path=page.location.pathname,key=section(path),owner=viewer();
    if (!owner || !key || signedOut(doc)) return;
    const result=alerts(doc,key);
    if (!result || (!result.rows.length && !result.empty)) return;
    const scope=owner+"-"+key;
    const signature=JSON.stringify([scope,result]);
    if (signature===previous) return;
    previous=signature;
    page.feed("sections",scope).publish(result.rows.slice(0,60).map(value=>({key:value.id,value})),
      {replace:!result.rows.length,complete:!result.rows.length});
  });
  const observer=new MutationObserver(()=>{if (section(page.location.pathname)) batch.schedule();});
  page.onDocument(doc=>{
    observer.disconnect();
    observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:["aria-selected"]});
    batch.schedule();
  });
  return batch.schedule;
}
