import type { Command, PageRuntime } from "hacklet/sdk/page";
import type { Attempt } from "../write/journal";
import { signedOut } from "./identity";

let viewerHandle:()=>string|undefined=()=>undefined;
let viewer:()=>string|null=()=>null;
let opened:{button:Element;owner:string;target:string;handle:string}|undefined;
let active:{attempt:Attempt;ack:boolean;time:number}|undefined;
const selector='[role="alertdialog"] button,[role="menuitem"],[role="menu"] button,[role="dialog"] button';
const choices:Record<string,string>={delete:"Delete",pin:"Pin to your profile",unpin:"Unpin from profile",report:"Report post"};
function valid(doc:Document,a:Pick<Attempt,"owner"|"target">) {
  return !!viewer() && a.owner==="x_"+viewer() && /^\d{1,20}$/.test(a.target) && !signedOut(doc);
}
function article(doc:Document,target:string) {
  const rows=[...doc.querySelectorAll("article")].filter(row=>{
    return [...row.querySelectorAll('a[href$="/status/'+target+'"]')].some(link=>
      link.closest("article")===row && !link.closest('[data-testid="quoteTweet"]') &&
      (link.querySelector("time") || doc.location.pathname.endsWith("/status/"+target)));
  });
  return rows.length===1?rows[0]:undefined;
}
function current(doc:Document,a:Attempt) {
  return valid(doc,a) && opened?.owner===a.owner && opened.target===a.target &&
    article(doc,a.target)?.contains(opened.button);
}
function label(action:string) {
  return action==="block"?"Block @"+opened?.handle:action==="mute"?"Mute @"+opened?.handle:choices[action];
}
function item(doc:Document,action:string) {
  const nodes=[...doc.querySelectorAll(selector)].filter(n=>!n.closest("article") && n.textContent?.trim()===label(action));
  return nodes.length===1?nodes[0]:undefined;
}
export const openOptions:Command=({document:doc},a:Attempt & {handle:string})=>{
  if (!valid(doc,a) || !/^\w{1,15}$/.test(a.handle) || doc.querySelector('[role=menu],[role=dialog]')) return {blocked:true};
  const row=article(doc,a.target);
  const css='article button[aria-label="More"],article button[data-testid="caret"]';
  const button=row?.querySelector('button[aria-label="More"],button[data-testid="caret"]');
  if (!row || !button || !row.querySelector('a[href="/'+a.handle+'/status/'+a.target+'" i]')) return {blocked:true};
  const target={css,nth:[...doc.querySelectorAll(css)].indexOf(button)};
  return {steps:[{op:"scroll",target,to:"intoView"},{op:"click",target,timeoutMs:1000}],
    guard:(el:Element)=> {
      if (el!==button || !valid(doc,a) || article(doc,a.target)!==row) return false;
      opened={button,owner:a.owner,target:a.target,handle:a.handle};
      return true;
    },until:()=>!!doc.querySelector(selector),deadlineMs:3000};
};
export const optionList:Command=({document:doc},a:Attempt)=>current(doc,a)?
  [...Object.keys(choices),"mute","block"].filter(key=>item(doc,key)):null;
// Stop at X’s confirmation or reason screen. Never click the final control.
export const prepareModeration:Command=({document:doc},a:Attempt)=>{
  const first=item(doc,a.action);
  if (!first || !current(doc,a) || a.action!=="block") return {blocked:true};
  return {steps:[{op:"click",target:{css:selector,text:label(a.action),exact:true,strict:true}}],
    guard:(el:Element)=>current(doc,a) && el===first && item(doc,a.action)===el,
    until:()=>!first.isConnected && !!doc.querySelector('[role="alertdialog"],[role="dialog"]'),deadlineMs:3500};
};
export const closeOptions:Command=({document:doc},a:Attempt)=>{
  if (!current(doc,a) || !doc.querySelector(selector)) return {satisfied:true};
  return {steps:[{op:"press",key:"Escape",target:{css:selector,nth:0}}],
    guard:()=>current(doc,a),until:()=>!doc.querySelector(selector),deadlineMs:1500};
};
function own(doc:Document,a:Attempt) {
  return current(doc,a) && !!viewerHandle() && viewerHandle()===opened?.handle.toLowerCase() && ["delete","pin","unpin"].includes(a.action);
}
export const locateOption:Command=({document:doc},a:Attempt)=>own(doc,a) && item(doc,a.action)?
  {id:a.id,owner:a.owner,target:a.target}:null;
export const activateOption:Command=({document:doc},a:Attempt & {receipt:string})=>{
  const first=item(doc,a.action),confirm=a.action==="delete"?"Delete":a.action==="pin"?"Pin":"Unpin";
  if (!a.receipt || !first || !own(doc,a)) return {blocked:true};
  const dialog='[role="alertdialog"] button,[role="dialog"] button';
  return {steps:[{op:"click",target:{css:selector,text:label(a.action),exact:true,strict:true}},
    {op:"click",target:{css:dialog,text:confirm,exact:true,strict:true},timeoutMs:3000}],
    guard:(el:Element,index:number)=>{
      if (!el || !own(doc,a)) return false;
      if (!index) return el===first && item(doc,a.action)===el;
      if (el===first || el.textContent?.trim()!==confirm || !el.closest('[role=alertdialog],[role=dialog]')) return false;
      active={attempt:a,time:Date.now(),ack:false};
      return true;
    },until:()=>{
      if (active?.attempt.id!==a.id || !valid(doc,a) || doc.querySelector(dialog)) return false;
      if (active.ack) return true;
      return a.action==="delete" && !article(doc,a.target) && [...doc.querySelectorAll('[role=status],[role=alert],[data-testid=toast]')]
        .some(el=>!el.closest("article") && /^(?:Your post was deleted|Post deleted|Your post has been deleted)\.?$/i.test(el.textContent?.trim()??""));
    },deadlineMs:6500};
};
export function observeOptions(page:PageRuntime,owner:()=>string|null,handle:()=>string|undefined) {
  viewerHandle=handle;
  viewer=owner;
  page.net.tap(["/DeleteTweet","/deleteTweet","/PinTweet","/UnpinTweet"],r=>{
    const slot=active;
    if (!slot || r.method!=="POST" || r.status!==200 || Date.now()-slot.time>6500) return;
    const a=slot.attempt,url=new URL(r.url);
    if (!valid(page.document,a) || !["https://x.com","https://api.x.com"].includes(url.origin) ||
      !(a.action==="delete"?/\/(?:DeleteTweet|deleteTweetMutation|deleteTweet)$/.test(url.pathname):url.pathname.endsWith(a.action==="pin"?"/PinTweet":"/UnpinTweet"))) return;
    try {
      const {data,errors}=JSON.parse(r.body);
      const result=data?.[a.action+"_tweet"];
      if (!errors?.length && result && (result.tweet_id===a.target || result.tweet_results?.result?.rest_id===a.target)) slot.ack=true;
    } catch { /* No receipt. */ }
  });
}
export const threadChoices:Command=({document:doc},a:Attempt)=>{
  if (!valid(doc,a) || !doc.location.pathname.endsWith("/status/"+a.target)) return [];
  return [...new Set([...doc.querySelectorAll('button,[role="button"]')].filter(n=>!n.closest("article"))
    .map(n=>n.textContent?.trim()).filter(t=>t && ["Show more replies","Show probable spam","Show additional replies"].includes(t)))];
};
export const threadControl:Command=({document:doc},a:Attempt & {choice:string})=>{
  const allowed=()=>valid(doc,a) && doc.location.pathname.endsWith("/status/"+a.target);
  if (!allowed() || !["Show more replies","Show probable spam","Show additional replies"].includes(a.choice)) return {blocked:true};
  const css='button,[role="button"]';
  const nodes=[...doc.querySelectorAll(css)].filter(n=>!n.closest("article") && n.textContent?.trim()===a.choice);
  const button=nodes[0];
  if (!button) return {blocked:true};
  return {steps:[{op:"click",target:{css,nth:[...doc.querySelectorAll(css)].indexOf(button)}}],
    guard:(el:Element)=>el===button && allowed() && el.textContent?.trim()===a.choice,
    until:()=>!button.isConnected,deadlineMs:5000};
};
