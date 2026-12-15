import type { Command, PageRuntime } from "hacklet/sdk/page";
import type { Attempt } from "../write/journal";
import { signedOut } from "./identity";

let viewer:()=>string|null=()=>null;
let active: {attempt:Attempt; time:number; accepted:boolean;received:boolean}|undefined;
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
  if (!a.receipt || !found || !allowed(doc,a) || (active && !active.accepted && Date.now()-active.time<10000 && !control(doc,active.attempt,!!active.attempt.desired[active.attempt.action]))) return {blocked:true};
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
      active={attempt:a,time:Date.now(),accepted:false,received:false};
      return true;
    },
    until:()=>active?.attempt.id===a.id && (active.accepted || a.action==="repost" || a.action==="like") && !!control(doc,a,!!a.desired[a.action]),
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
    if ("x_"+owner()!==a.owner || !op || !/^[a-zA-Z_]{1,70}$/.test(op)) return;
    const operations=a.action==="bookmark" ? a.desired.bookmark?["CreateBookmark","BookmarkAdd"]:["DeleteBookmark","BookmarkDelete"]
      :a.action==="repost" ? a.desired.repost?["CreateRetweet"]:["DeleteRetweet"]
      :a.desired.like?["FavoriteTweet","likeButtonControlFavoriteMutation"]:["UnfavoriteTweet","likeButtonControlUnfavoriteMutation"];
    if (!operations.includes(op)) return;
    slot.received=true;
    try {
      const {data,errors}=JSON.parse(r.body);
      // The mutation acknowledgement alone has no target. Require a fresh
      // document for the exact post and re-prove its owner before settling.
      if (errors?.length || !data) return;
      if (a.action==="bookmark") {
        slot.accepted=(a.desired.bookmark?data.tweet_bookmark_put:data.tweet_bookmark_delete)==="Done";
        return;
      }
      if (a.action==="repost") {
        const tweet=(a.desired.repost?data.create_retweet:data.unretweet)?.retweet_results?.result;
        slot.accepted=!!tweet && (tweet.rest_id===a.target || tweet.legacy?.retweeted_status_result?.result?.rest_id===a.target);
        return;
      }
      const body=a.desired.like?data.favorite_tweet:data.unfavorite_tweet;
      if (body==="Done" || (body?.tweet_results?.result?.rest_id===a.target &&
          body.tweet_results.result.perspective?.favorited===a.desired[a.action])) slot.accepted=true;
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
  if (!allowed(doc,a) || active?.attempt.id!==a.id) return null;
  return {received:active.received,accepted:active.accepted,inverse:!!control(doc,a,!!a.desired[a.action])};
};
