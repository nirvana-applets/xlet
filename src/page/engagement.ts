import type { Command, PageRuntime } from "hacklet/sdk/page";
import type { Attempt } from "../write/journal";
import { signedOut } from "./identity";

let viewer:()=>string|null=()=>null;
let active: {attempt:Attempt; time:number; accepted:boolean;received:boolean}|undefined;
type Decision = Attempt & {receipt?:string};

function allowed(doc:Document,a:Decision) {
  return !!viewer() && "x_"+viewer()===a.owner &&
    /^\d{1,20}$/.test(a.target) && a.action==="like" && typeof a.desired.like==="boolean" &&
    !signedOut(doc) && !doc.querySelector('[role="dialog"]');
}

function control(doc:Document,a:Decision,on:boolean) {
  if (!/^\d{1,20}$/.test(a.target)) return;
  const label=on?"Liked":"Like";
  const article='article:has(a[href$="/status/'+a.target+'"])';
  const selector=article+' :is(button[aria-label="'+label+'"],button[aria-label$=". '+label+'"],button[aria-label$=" '+label+'"])';
  const rows=doc.querySelectorAll(article);
  if (rows.length!==1) return;
  const row=rows[0];
  const links=[...row.querySelectorAll("a[href*='/status/']")].filter(el=>el.closest("article")===row);
  const own=links.find(el=>el.querySelector("time")) ?? links[0];
  const focal=doc.location.pathname.endsWith("/status/"+a.target) && row===doc.querySelector("article");
  if (!focal && !own?.getAttribute("href")?.endsWith("/status/"+a.target)) return;
  const buttons=doc.querySelectorAll(selector);
  if (buttons.length!==1 || buttons[0].closest("article")!==row || buttons[0].matches(":disabled,[aria-disabled=true]")) return;
  return {selector,button:buttons[0]};
}
function proof(a:Attempt) {return {owner:a.owner,id:a.id,target:a.target};}
export const locateEngagement:Command=({document:doc},a:Decision)=>
  allowed(doc,a) && control(doc,a,!a.desired.like) ? proof(a) : null;

export const activateEngagement:Command=({document:doc},a:Decision)=>{
  const found=control(doc,a,!a.desired.like);
  if (!a.receipt || !found || !allowed(doc,a) || (active && !active.accepted && Date.now()-active.time<10000)) return {blocked:true};
  return {steps:[{op:"click",target:{css:found.selector,strict:true}}],
    guard:(element:Element|null)=>{
      if (!element || element!==found.button || !allowed(doc,a) || control(doc,a,!a.desired.like)?.button!==element) return false;
      active={attempt:a,time:Date.now(),accepted:false,received:false};
      return true;
    },
    until:()=>active?.attempt.id===a.id && active.accepted && !!control(doc,a,!!a.desired.like),
    deadlineMs:7500};
};

export function observeEngagement(page:PageRuntime,owner:()=>string|null) {
  viewer=owner;
  page.net.tap(["/graphql/"],r=>{
    const slot=active;
    if (!slot || r.method!=="POST" || Date.now()-slot.time>7500 || r.status!==200) return;
    const url=new URL(r.url);
    if (!["https://x.com","https://api.x.com"].includes(url.origin)) return;
    const a=slot.attempt;
    const op=url.pathname.split("/").at(-1);
    if ("x_"+owner()!==a.owner || !op || !/^[a-zA-Z_]{1,70}$/.test(op) || !/favorite|like/i.test(op)) return;
    if (!(a.desired.like ? ["FavoriteTweet","likeButtonControlFavoriteMutation"] : ["UnfavoriteTweet","likeButtonControlUnfavoriteMutation"]).includes(op)) return;
    slot.received=true;
    try {
      const {data,errors}=JSON.parse(r.body);
      // The mutation acknowledgement alone has no target. Require a fresh
      // document for the exact post and re-prove its owner before settling.
      const body=a.desired.like?data.favorite_tweet:data.unfavorite_tweet;
      if (!errors?.length && (body==="Done" || (body?.tweet_results?.result?.rest_id===a.target &&
          body.tweet_results.result.perspective?.favorited===a.desired.like))) slot.accepted=true;
    } catch { /* No evidence from a malformed mutation. */ }
  });
}

export const postState:Command=({document:doc},a:Attempt)=>{
  const match=doc.location.pathname.endsWith("/status/"+a.target) && !signedOut(doc);
  const yes=match && control(doc,a,true)?.button.getAttribute("aria-pressed")==="true";
  const no=match && !!control(doc,a,false);
  return {own:allowed(doc,a),on:yes===no?null:yes};
};
export const engagementReceipt:Command=({document:doc},a:Attempt)=>{
  if (!allowed(doc,a) || active?.attempt.id!==a.id) return null;
  return {received:active.received,accepted:active.accepted,inverse:!!control(doc,a,!!a.desired.like)};
};
