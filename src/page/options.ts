import type { Command, PageRuntime } from "hacklet/sdk/page";
import type { Attempt } from "../write/journal";
import { signedOut } from "./identity";

let viewerHandle:()=>string|undefined=()=>undefined;
let viewer:()=>string|null=()=>null;
let opened:{button:Element;owner:string;target:string;handle:string;profile?:boolean}|undefined;
let active:{attempt:Attempt;ack:boolean;time:number}|undefined;
const selector='[role="alertdialog"] button,[role="menuitem"],[role="menu"] button,[role="dialog"] button';
const choices:Record<string,string>={delete:"Delete",pin:"Pin to your profile",unpin:"Unpin from profile"};
function valid(doc:Document,a:Pick<Attempt,"owner"|"target">) {
  return !!viewer() && a.owner==="x_"+viewer() && /^\d{1,20}$/.test(a.target) && !signedOut(doc);
}
function article(doc:Document,target:string) {
  const rows=[...doc.querySelectorAll("article")].filter(row=>{
    const links=[...row.querySelectorAll('a[href*="/status/"]')].filter(link=>
      link.closest("article")===row && !link.closest('[data-testid="quoteTweet"]'));
    return (links.find(el=>el.querySelector("time"))??links[0])?.getAttribute("href")?.endsWith("/status/"+target);
  });
  return rows.length===1?rows[0]:undefined;
}
function profileMatches(doc:Document,handle:string) {
  return doc.location.pathname.toLowerCase()==="/"+handle.toLowerCase() &&
    [...doc.querySelectorAll("main span,[role=main] span")].some(el=>!el.closest("article,nav,aside,[role=dialog]") &&
      el.textContent?.trim().toLowerCase()==="@"+handle.toLowerCase());
}
function current(doc:Document,a:Attempt) {
  if (opened?.profile) return opened.owner===a.owner && opened.target===a.target &&
    viewer() && a.owner==="x_"+viewer() && !signedOut(doc) && profileMatches(doc,opened.handle);

  return valid(doc,a) && opened?.owner===a.owner && opened.target===a.target &&
    article(doc,a.target)?.contains(opened.button);
}
function label(action:string) {
  const names:Record<string,string>={block:"Block",unblock:"Unblock",mute:"Mute",unmute:"Unmute",follow:"Follow",unfollow:"Unfollow"};
  return names[action]?names[action]+" @"+opened?.handle:choices[action];
}
function item(doc:Document,action:string) {
  const expected=label(action)?.toLowerCase();
  if (!expected) return;
  const nodes=[...doc.querySelectorAll(selector)].filter(n=>!n.closest("article") &&
    n.textContent?.trim().toLowerCase()===expected && !n.matches(":disabled,[aria-disabled=true]"));
  return nodes.length===1?nodes[0]:undefined;
}
export const openOptions:Command=({document:doc},a:Attempt & {handle:string})=>{
  if (!/^\w{1,15}$/.test(a.handle) || !viewer() || "x_"+viewer()!==a.owner || signedOut(doc)) return {blocked:true};
  if (a.target==="profile:"+a.handle.toLowerCase()) {
    if (!profileMatches(doc,a.handle) || doc.querySelector('[role=dialog],[role=menu]')) return {blocked:true};
    const css='button[aria-label="More"],button[aria-haspopup="menu"],button[data-testid="userActions"]';
    const candidates=[...doc.querySelectorAll(css)].filter(n=>!n.closest('article,nav,aside,[role=tablist],header') &&
      !n.textContent?.trim() && !n.matches('[aria-label="Search"]'));
    const button=candidates.length===1?candidates[0]:candidates.find(b=>b.matches('[aria-label="More"],[data-testid="userActions"]'));
    if (!button) return {blocked:true};
    return {steps:[{op:"click",target:{css,nth:[...doc.querySelectorAll(css)].indexOf(button)}}],
      guard:(el:Element)=>{
        if (el!==button || !profileMatches(doc,a.handle) || "x_"+viewer()!==a.owner || signedOut(doc)) return false;
        opened={owner:a.owner,target:a.target,handle:a.handle,button,profile:true};
        return true;
      },until:()=>!!doc.querySelector(selector),deadlineMs:3000};
  }
  if (!valid(doc,a) || !/^\w{1,15}$/.test(a.handle) || doc.querySelector('[role=menu],[role=dialog]')) return {blocked:true};
  const row=article(doc,a.target);
  const css='article button[aria-label="More"],article button[data-testid="caret"],article button[aria-haspopup="menu"],article button[aria-expanded][id^="base-ui-"]';
  const button=row?.querySelector('button[aria-label="More"],button[data-testid="caret"],button[aria-haspopup="menu"],button[aria-expanded][id^="base-ui-"]');
  if (!row || !button || button.closest("article")!==row || button.closest('[data-testid="quoteTweet"]') || !row.querySelector('a[href="/'+a.handle+'/status/'+a.target+'" i]')) return {blocked:true,row:!!row,button:!!button};
  const target={css,nth:[...doc.querySelectorAll(css)].indexOf(button)};
  return {steps:[{op:"scroll",target,to:"intoView"},{op:"click",target,timeoutMs:1000}],
    guard:(el:Element)=> {
      if (el!==button || !valid(doc,a) || article(doc,a.target)!==row) return false;
      opened={button,owner:a.owner,target:a.target,handle:a.handle};
      return true;
    },until:()=>!!doc.querySelector(selector),deadlineMs:3000};
};
export const optionList:Command=({document:doc},a:Attempt)=>current(doc,a)?
  [...Object.keys(choices),"mute","block","unmute","unblock","follow","unfollow"].filter(key=>item(doc,key)):null;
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

type SocialAttempt=Attempt&{scope:string;receipt?:string};
let social:{a:SocialAttempt;time:number;matched:boolean}|undefined;
function socialItem(doc:Document,a:SocialAttempt) {
  if (!opened || !current(doc,{...a,target:a.scope}) || a.target!==opened.handle.toLowerCase() ||
      !viewerHandle() || viewerHandle()===a.target || !["mute","block","menuFollow"].includes(a.action))return;
  const verb=a.action==="menuFollow"?"follow":a.action;
  return item(doc,(a.desired[a.action]?"":"un")+verb);
}
export const socialLocate:Command=({document:doc},a:SocialAttempt)=>
  socialItem(doc,a)?{owner:a.owner,id:a.id,target:a.target}:null;
export const socialChange:Command=({document:doc},a:SocialAttempt)=>{
  const first=socialItem(doc,a);
  if(!first||!a.receipt)return {blocked:true};
  const on=!!a.desired[a.action];
  const confirm=a.action==="block"?(on?"Block":"Unblock"):a.action==="menuFollow"&&!on?"Unfollow":null;
  const dialog='[role="dialog"] button,[role="alertdialog"] button';
  const click={op:"click",target:{css:selector,nth:[...doc.querySelectorAll(selector)].indexOf(first)}};
  return {steps:confirm?[click,{op:"click",target:{css:dialog,text:confirm,exact:true,strict:true},timeoutMs:3500}]:[click],
    guard:(el:Element,index:number)=>{
      if (!el || !viewer() || "x_"+viewer()!==a.owner || signedOut(doc))return false;
      if(!index){
        if(el!==first || socialItem(doc,a)!==first)return false;
        if(confirm)return true;
      } else {
        const root=el.closest('[role="dialog"],[role="alertdialog"]');
        if(!root || el.textContent?.trim()!==confirm || ![...root.querySelectorAll("span,h1,h2,[role=heading]")].some(n=>
          n.textContent?.toLowerCase().match(/@(\w{1,15})\b/)?.[1]===a.target))return false;
      }
      social={a,time:Date.now(),matched:false};
      return true;
    },
    until:()=>social?.a.id===a.id && social.matched && !first.isConnected && !doc.querySelector('[role=alertdialog]') &&
      "x_"+viewer()===a.owner && !signedOut(doc),deadlineMs:7000};
};
export function observeSocial(page:PageRuntime,userId:(handle:string)=>string|undefined) {
  page.net.tap(["/mutes/users/","/blocks/","/friendships/"],r=>{
    const slot=social;
    if(!slot || Date.now()-slot.time>7000 || r.method!=="POST" || r.status!==200)return;
    const {a}=slot,url=new URL(r.url);
    const prefix=a.action==="mute"?"mutes/users":a.action==="block"?"blocks":"friendships";
    if (!["https://x.com","https://api.x.com"].includes(url.origin) ||
        !url.pathname.endsWith("/"+prefix+"/"+(a.desired[a.action]?"create":"destroy")+".json"))return;
    try {
      const body=JSON.parse(r.body);
      if(body.errors||body.error || !viewer() || a.owner!=="x_"+viewer())return;
      const id=userId(a.target),resultId=body.id_str??body.rest_id;
      const name=body.screen_name?.toLowerCase();
      if ((name && name!==a.target) || (id && resultId && id!==resultId))return;
      const request=new URLSearchParams(r.requestBody??"").get("user_id")??url.searchParams.get("user_id");
      if (request && id && request!==id)return;
      slot.matched=!!(id && (resultId===id || request===id)) || (name===a.target && /^\d+$/.test(resultId));
    } catch { /* Keep unknown. */ }
  },{requestBody:true});
}
