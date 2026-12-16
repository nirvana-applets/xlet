import type { Command, PageRuntime } from "hacklet/sdk/page";
import type { Attempt } from "../write/journal";
import { signedOut } from "./identity";

let viewer:()=>string|null=()=>null;
type Pending={attempt:Attempt;time:number;targeted:boolean;rejected?:boolean;unreadable?:boolean;count?:number};
const pending=new Map<string,Pending>();
type Decision = Attempt & {receipt?:string};

function allowed(doc:Document,a:Decision) {
  return !!viewer() && "x_"+viewer()===a.owner &&
    /^\d{1,20}$/.test(a.target) && ["like","bookmark","repost"].includes(a.action) && typeof a.desired[a.action]==="boolean" &&
    !signedOut(doc) && !doc.querySelector('[role="dialog"]');
}

function control(doc:Document,a:Decision,on:boolean) {
  if (!/^\d{1,20}$/.test(a.target)) return;
  const labels=a.action==="bookmark" ? on?["Remove Bookmark","Remove bookmark","Bookmarked"]:["Bookmark"]
    :a.action==="repost"?on?["Undo repost","Reposted"]:["Repost"]:on?["Liked","Unlike"]:["Like"];
  const permalink='/status/'+a.target;
  const rows=[...doc.querySelectorAll("article")].filter(row=>{
    const links=[...row.querySelectorAll("a[href*='/status/']")].filter(el=>
      el.closest("article")===row && !el.closest('[data-testid="quoteTweet"]'));
    const own=links.find(el=>el.querySelector("time"))??links[0];
    return own?.getAttribute("href")?.endsWith(permalink) ||
      (doc.location.pathname.endsWith(permalink) && row===doc.querySelector("article") &&
        links.some(link=>link.getAttribute("href")?.endsWith(permalink)));
  });
  const row=doc.location.pathname.endsWith(permalink) && rows[0]===doc.querySelector("article")
    ? rows[0] : rows.length===1 ? rows[0] : undefined;
  if (!row) return;
  const selector=labels.map(label=>'button[aria-label="'+label+'"],button[aria-label$=". '+label+'"]').join(",");
  const buttons=[...row.querySelectorAll(selector)].filter(b=>b.closest("article")===row && !b.closest('[data-testid="quoteTweet"]'));
  if (buttons.length!==1 || buttons[0].matches(":disabled,[aria-disabled=true]")) return;
  return {selector,button:buttons[0],nth:[...doc.querySelectorAll(selector)].indexOf(buttons[0])};
}
function proof(a:Attempt) {return {owner:a.owner,id:a.id,target:a.target};}
export const locateEngagement:Command=({document:doc},a:Decision)=>
  allowed(doc,a) && control(doc,a,!a.desired[a.action]) ? proof(a) : null;

export const activateEngagement:Command=({document:doc},a:Decision)=>{
  const found=control(doc,a,!a.desired[a.action]);
  for (const [id,slot] of pending) if (Date.now()-slot.time>10000) pending.delete(id);
  if (!a.receipt || !found || !allowed(doc,a) || pending.has(a.id)) return {blocked:true};
  const repost=a.action==="repost";
  const choice=a.desired.repost?"Repost":"Undo repost";
  const target={css:found.selector,nth:found.nth};
  const opener={op:"click",target,timeoutMs:1200};
  const box=found.button.getBoundingClientRect();
  const hit=doc.elementFromPoint(box.left+box.width/2,box.top+box.height/2);
  const center=!!hit && !found.button.contains(hit);

  const confirm={op:"click",target:{css:'[role="menuitem"],[role="dialog"] button,[role="menu"] button',text:choice,exact:true,strict:true},timeoutMs:2500};
  if (repost && doc.querySelector('[role="menu"],[role="menuitem"]')) return {blocked:true};
  const inputs=repost?[opener,confirm]:[opener];
  return {steps:center?[{op:"scroll",target,to:"intoView"},...inputs]:inputs,
    guard:(element:Element|null,index:number)=>{
      if (center && index===0) return element===found.button && allowed(doc,a);
      if (repost && index===(center?2:1)) {
        if (!element || element.textContent?.trim()!==choice || element.closest("article") ||
          "x_"+viewer()!==a.owner || signedOut(doc) || control(doc,a,!a.desired.repost)?.button!==found.button) return false;
      } else {
        if (!element || element!==found.button || !allowed(doc,a) || control(doc,a,!a.desired[a.action])?.button!==element) return false;
        if (repost) return true;
      }
      pending.set(a.id,{attempt:a,time:Date.now(),targeted:false});
      return true;
    },
    until:()=>{
      const slot=pending.get(a.id);
      return !!slot && allowed(doc,a) && (slot.rejected ||
        ((slot.targeted || slot.unreadable || Date.now()-slot.time>3000) && !!control(doc,a,!!a.desired[a.action])));
    },
    deadlineMs:7500};
};

export function observeEngagement(page:PageRuntime,owner:()=>string|null) {
  viewer=owner;
  const operations:Record<string,string[][]>={
    like:[["UnfavoriteTweet","likeButtonControlUnfavoriteMutation"],["FavoriteTweet","likeButtonControlFavoriteMutation"]],
    bookmark:[["DeleteBookmark","BookmarkDelete"],["CreateBookmark","BookmarkAdd"]],
    repost:[["DeleteRetweet","retweetButtonUnretweetMutation"],["CreateRetweet","retweetButtonRetweetMutation"]],
  };
  page.net.tap(Object.values(operations).flat(2).map(op=>"/"+op),r=>{
    if (!pending.size || r.method!=="POST") return;
    const url=new URL(r.url),op=url.pathname.split("/").at(-1);
    if (!op || !["https://x.com","https://api.x.com"].includes(url.origin)) return;
    for (const slot of pending.values()) {
      const a=slot.attempt,on=!!a.desired[a.action];
      if (r.sentAt===undefined || r.sentAt<slot.time || r.sentAt-slot.time>7500 || !owner() || "x_"+owner()!==a.owner ||
          !operations[a.action][Number(on)].includes(op)) continue;
      if (typeof r.requestBody!=="string") {slot.unreadable=true;continue;}
      try {
        const vars=JSON.parse(r.requestBody).variables;
        const target=vars?.tweetId??vars?.tweet_id??(!on && a.action==="repost"?vars?.source_tweet_id:undefined);
        if (target!==a.target) continue;
        slot.count=(slot.count??0)+1;
        const {data,errors}=JSON.parse(r.body);
        if (Array.isArray(errors) && errors.length) slot.rejected=true;
        else if (r.status===200 && data && (!errors || Array.isArray(errors))) slot.targeted=true;
      } catch { /* Missing evidence requires an independent read. */ }
    }
  },{requestBody:true});
}

export const postState:Command=({document:doc},a:Attempt)=>{
  const match=doc.location.pathname.endsWith("/status/"+a.target) && !signedOut(doc);
  if (a.action==="delete") {
    // X renders its missing-page explanation as adjacent text runs.
    const deleted=match && !doc.querySelector("article") && [...doc.querySelectorAll('main,[role="main"]')]
      .some(n=>/(?:This post was deleted by the post author|this page doesn.t exist\. Try searching for something else\.)/i.test(n.textContent??""));
    return {own:!!viewer() && "x_"+viewer()===a.owner && !signedOut(doc),on:deleted?true:null};
  }
  const on=control(doc,a,true)?.button;
  const yes=match && !!on && (a.action!=="like" || on.getAttribute("aria-pressed")==="true");
  const no=match && !!control(doc,a,false);
  return {own:allowed(doc,a),on:yes===no?null:yes};
};
// Only the final guard arms the write. A failed opener or missing
// confirmation before that point cannot have submitted a repost.
export const cancelRepost:Command=({document:doc},a:Attempt)=>{
  const safe=()=>a.action==="repost" && !pending.has(a.id) && !!control(doc,a,!a.desired.repost) && "x_"+viewer()===a.owner && !signedOut(doc);
  if(!safe())return {armed:true};
  const css='[role="menu"],[role="menuitem"]';
  const menu=doc.querySelector(css);
  if(!menu)return {armed:false};
  return {steps:[{op:"press",key:"Escape",target:{css,nth:0}}],
    guard:(el:Element)=>safe() && el===menu,until:()=>!menu.isConnected,deadlineMs:1500};
};
export const engagementReceipt:Command=({document:doc},a:Attempt)=>{
  const slot=pending.get(a.id);
  pending.delete(a.id);
  if (!allowed(doc,a) || slot?.attempt.target!==a.target || slot.attempt.action!==a.action) return null;
  return {targeted:slot.targeted,rejected:!!slot.rejected,count:slot.count??0,inverse:!!control(doc,a,!!a.desired[a.action])};
};
