import type { Command, PageRuntime } from "hacklet/sdk/page";
import type { Attempt } from "../write/journal";
import { signedOut } from "./identity";

let viewer:()=>string|null=()=>null;
type Pending={attempt:Attempt;time:number;targeted:boolean};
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
  const article='article:has(a[href$="/status/'+a.target+'"])';
  const selector=article+' :is('+labels.map(label=>'button[aria-label="'+label+'"],button[aria-label$=". '+label+'"]').join(",")+')';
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
  allowed(doc,a) && control(doc,a,!a.desired[a.action]) ? proof(a) : null;

export const activateEngagement:Command=({document:doc},a:Decision)=>{
  const found=control(doc,a,!a.desired[a.action]);
  for (const [id,slot] of pending) if (Date.now()-slot.time>10000) pending.delete(id);
  if (!a.receipt || !found || !allowed(doc,a) || pending.has(a.id)) return {blocked:true};
  const repost=a.action==="repost";
  const choice=a.desired.repost?"Repost":"Undo repost";
  const opener={op:"click",target:{css:found.selector,strict:true}};
  const confirm={op:"click",target:{css:'[role="menuitem"],[role="dialog"] button,[role="menu"] button',text:choice,exact:true,strict:true},timeoutMs:2500};
  if (repost && doc.querySelector('[role="menu"],[role="menuitem"]')) return {blocked:true};
  return {steps:repost?[opener,confirm]:[opener],
    guard:(element:Element|null,index:number)=>{
      if (repost && index===1) {
        if (!element || element.textContent?.trim()!==choice || element.closest("article") ||
          "x_"+viewer()!==a.owner || signedOut(doc) || control(doc,a,!a.desired.repost)?.button!==found.button) return false;
      } else {
        if (!element || element!==found.button || !allowed(doc,a) || control(doc,a,!a.desired[a.action])?.button!==element) return false;
        if (repost) return true;
      }
      pending.set(a.id,{attempt:a,time:Date.now(),targeted:false});
      return true;
    },
    until:()=>pending.has(a.id) && allowed(doc,a) && !!control(doc,a,!!a.desired[a.action]),
    deadlineMs:7500};
};

export function observeEngagement(page:PageRuntime,owner:()=>string|null) {
  viewer=owner;
  page.net.tap(["/graphql/"],r=>{
    if (!pending.size || r.method!=="POST" || r.status!==200) return;
    const url=new URL(r.url);
    if (!["https://x.com","https://api.x.com"].includes(url.origin)) return;
    const op=url.pathname.split("/").at(-1);
    if (!op) return;
    try {
      const {data,errors}=JSON.parse(r.body);
      if (errors?.length || !data) return;
      for (const slot of pending.values()) {
        const a=slot.attempt, on=a.desired[a.action];
        if (slot.targeted || Date.now()-slot.time>7500 || !owner() || "x_"+owner()!==a.owner) continue;
        if (a.action==="like") {
          const names=on?["FavoriteTweet","likeButtonControlFavoriteMutation"]:["UnfavoriteTweet","likeButtonControlUnfavoriteMutation"];
          if (!names.includes(op)) continue;
          const result=(on?data.favorite_tweet:data.unfavorite_tweet)?.tweet_results?.result;
          slot.targeted=result?.rest_id===a.target && result.perspective?.favorited===on;
        } else if (a.action==="repost" && op===(on?"CreateRetweet":"DeleteRetweet")) {
          const tweet=(on?data.create_retweet:data.unretweet)?.retweet_results?.result;
          slot.targeted=(on?tweet?.legacy?.retweeted_status_result?.result?.rest_id:tweet?.rest_id)===a.target;
        } else if (a.action==="bookmark" && (on?["CreateBookmark","BookmarkAdd"]:["DeleteBookmark","BookmarkDelete"]).includes(op)) {
          const result=(on?data.tweet_bookmark_put:data.tweet_bookmark_delete)?.tweet_results?.result;
          slot.targeted=result?.rest_id===a.target && result.perspective?.bookmarked===on;
        }
      }
    } catch { /* No evidence from a malformed mutation. */ }
  });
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
export const engagementReceipt:Command=({document:doc},a:Attempt)=>{
  const slot=pending.get(a.id);
  pending.delete(a.id);
  if (!allowed(doc,a) || slot?.attempt.target!==a.target || slot.attempt.action!==a.action) return null;
  return {targeted:slot.targeted,inverse:!!control(doc,a,!!a.desired[a.action])};
};
