import {imageUrl} from "../shared/post";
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
    const permalink="/status/"+target;
    const exact=(link:Element)=>link.getAttribute("href")?.endsWith(permalink);
    // The detail timestamp can be plain text, with a media link first.
    const time=links.find(el=>el.querySelector("time"));
    if(time)return exact(time);
    return doc.location.pathname.endsWith(permalink) ? links.some(exact) : !!links[0] && exact(links[0]);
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
  if(action==="lists")return "Add/remove @"+opened?.handle+" from Lists";
  if(action==="replies")return "Change who can reply";
  if(action==="note")return "Request Community Note";
  if(action==="disclosure")return "Content disclosure";
  if(action==="dismissPost")return "Not interested in this post";
  if (action==="report") return opened?.profile?"Report @"+opened.handle:"Report post";
  const names:Record<string,string>={block:"Block",unblock:"Unblock",mute:"Mute",unmute:"Unmute",follow:"Follow",unfollow:"Unfollow"};
  return names[action]?names[action]+" @"+opened?.handle:choices[action];
}
function item(doc:Document,action:string) {
  const expected=label(action)?.toLowerCase();
  if (!expected) return;
  const labels=new Set([expected]);
  if(action==="lists"){
    labels.add("add/remove from lists");
    labels.add("add/remove @"+opened?.handle.toLowerCase()+" from lists");
    labels.add("add or remove @"+opened?.handle.toLowerCase()+" from lists");
  }
  if(action==="note")labels.add("request a community note");
  const nodes=[...doc.querySelectorAll(selector)].filter(n=>!n.closest("article") &&
    labels.has(n.textContent?.trim().toLowerCase()??"") && !n.matches(":disabled,[aria-disabled=true]"));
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
  const candidates=[...doc.querySelectorAll(css)].filter(el=>el.closest("article")===row && !el.closest('[data-testid="quoteTweet"]'));
  const more=candidates.filter(el=>el.matches('[aria-label="More"],[data-testid="caret"]'));
  const button=more.length===1?more[0]:candidates.length===1?candidates[0]:undefined;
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
  [...Object.keys(choices),"lists","replies","note","disclosure","dismissPost","report","mute","block","unmute","unblock","follow","unfollow"].filter(key=>item(doc,key)):null;
// Only open editors. X retains ownership of the form and its final submit.
export const optionEditor:Command=({document:doc},a:Attempt)=>{
  const editor=item(doc,a.action);
  const allowed=()=>current(doc,a) && (a.action==="lists" || (!opened?.profile &&
    (a.action==="note" || (["replies","disclosure"].includes(a.action) && viewerHandle()===opened?.handle.toLowerCase()))));
  if(!editor || !allowed())return {blocked:true};
  return {steps:[{op:"click",target:{css:selector,text:editor.textContent?.trim(),exact:true,strict:true}}],
    guard:(el:Element)=>allowed() && el===editor && item(doc,a.action)===editor,
    until:()=>{
      if(editor.isConnected)return false;
      if(opened?.owner===a.owner&&opened.target===a.target)opened=undefined;
      return true;
    },deadlineMs:2500};
};
export const closeOptions:Command=({document:doc},a:Attempt)=>{
  if (reportPath(doc) || !current(doc,a) || !doc.querySelector(selector)) return {satisfied:true};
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
      if (errors || !result)return;
      const id=result.tweet_id??result.tweet_results?.result?.rest_id;
      if(id===a.target)slot.ack=true;
      else if(!id && a.action==="delete" && r.requestBody){
        const vars=JSON.parse(r.requestBody).variables;
        if((vars?.tweet_id??vars?.tweetId)===a.target)slot.ack=true;
      }
    } catch { /* No receipt. */ }
  },{requestBody:true});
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

// The menu guard binds this document to one target before X replaces the URL.
let report:{owner:string;target:string;attempt?:string}|undefined;
function reportPath(doc:Document) {
  return /^\/i\/safety\/report[_a-z]*$/.test(doc.location.pathname);
}
export const dismissReport:Command=(_,a:Attempt)=>{
  if (report?.owner===a.owner && report.target===a.target) report=undefined;
  return {satisfied:true};
};
export const openReport:Command=({document:doc},a:Attempt)=>{
  report=undefined;
  const button=item(doc,"report");
  if (!button || !current(doc,a) || !viewerHandle() || viewerHandle()===opened?.handle.toLowerCase()) return {blocked:true};
  return {steps:[{op:"click",target:{css:selector,nth:[...doc.querySelectorAll(selector)].indexOf(button)}}],
    guard:(el:Element)=>{
      if (el!==button || item(doc,"report")!==button || !current(doc,a)) return false;
      report={owner:a.owner,target:a.target};
      return true;
    },until:()=>reportPath(doc),deadlineMs:5000};
};
const radios='input[type=radio],[role=radio]';
function reportStep(doc:Document,owner:string) {
  if (!report || report.owner!==owner || "x_"+viewer()!==owner || signedOut(doc) || !reportPath(doc)) return;
  const root=doc.querySelector('[role=dialog]')??doc.querySelector("main,[role=main]")??doc.body;
  // X may render the input and the accessible radio beside the label.
  const controls=[...doc.querySelectorAll("label")].filter(el=>{
    const row=el.closest("li");
    if(el.closest("article,aside,nav") || (row && row.querySelectorAll("label").length!==1))return false;
    return (row??el).querySelector(radios);
  });
  const labels=controls.map(el=>el.textContent?.trim()??"");
  const done=[...root.querySelectorAll('h1,h2,[role=heading],span')].some(n=>!n.closest("article,aside,nav") &&
    /^(?:Report submitted|Submitted|Your report has been submitted)\.?$/i.test(n.textContent?.trim()??""));
  if (done && !controls.length && report.attempt) return {target:report.target,done:true,labels:[],controls:[]};
  if (!labels.length || labels.length>32 || labels.some(t=>!t || t.length>240) || new Set(labels).size!==labels.length) return;
  return {target:report.target,done:false,labels,controls};
}
export const readReport:Command=({document:doc},a:Attempt)=>{
  const step=reportStep(doc,a.owner);
  if(!step)return null;
  if(a.id) return !step.done && step.target===a.target && !report?.attempt && step.labels[a.desired.index as number]?
    {owner:a.owner,target:a.target,id:a.id}:null;
  return {target:step.target,labels:step.labels,done:step.done};
};
export const submitReport:Command=({document:doc},a:Attempt & {receipt:string;labels:string[]})=>{
  const step=reportStep(doc,a.owner),i=a.desired.index as number;
  const radio=step?.controls[i];
  const buttons='button,[role=button]';
  const next=()=>[...doc.querySelectorAll(buttons)].filter(el=>!el.closest("article,aside,nav") &&
    /^(Next|Submit report|Submit|Report)$/i.test(el.textContent?.trim()??""));
  const same=()=>JSON.stringify(reportStep(doc,a.owner)?.labels)===JSON.stringify(a.labels);
  const advance=next();
  if(!step || !radio || !a.receipt || !report || report.attempt || step.target!==a.target || !same() || advance.length!==1 ||
    !advance[0].matches(":disabled,[aria-disabled=true]"))return {blocked:true};
  return {steps:[{op:"click",target:{css:"label",nth:[...doc.querySelectorAll("label")].indexOf(radio)}},
    {op:"click",target:{css:buttons,nth:[...doc.querySelectorAll(buttons)].indexOf(advance[0])},timeoutMs:3000}],
    guard:(el:Element,index:number)=>{
      if(!report || report.target!==a.target || !same() || reportStep(doc,a.owner)?.controls[i]!==radio)return false;
      if(!index)return el===radio && !report.attempt;
      if(el!==advance[0] || next().length!==1 || next()[0]!==el || !(radio.closest("li")??radio).querySelector('input[type=radio]:checked,[role=radio][aria-checked=true]') ||
        el.matches(':disabled,[aria-disabled=true]') || report.attempt)return false;
      report.attempt=a.id;
      return true;
    },until:()=>{
      const updated=reportStep(doc,a.owner);
      if(!report || report.attempt!==a.id || !updated || updated.target!==a.target)return false;
      if(updated.done)return true;
      if(!same()){report.attempt=undefined;return true;}
      return false;
    },deadlineMs:8000};
};

// Keep collection actions outside post, suggestion and navigation rows.
const collectionButtons='main button,[role=main] button';
function collection(doc:Document,a:Pick<Attempt,"owner"|"target">){
  const match=a.target.match(/^\/i\/(lists|communities)\/(\d{1,20})$/);
  if(!match || doc.location.pathname!==a.target || !viewer() || a.owner!=="x_"+viewer() || signedOut(doc) || doc.querySelector("[role=dialog],[role=alertdialog]"))return;
  const list=match[1]==="lists";
  const anchors=[...doc.querySelectorAll('main a[href],[role=main] a[href]')].filter(link=>
    !link.closest("article,aside,nav") && ["members","followers","about"].some(s=>link.getAttribute("href")===a.target+"/"+s));
  if(!anchors.length)return;
  const main=anchors[0].closest("main,[role=main]")!;
  let header=anchors[0].parentElement;
  while(header && header!==main && !header.querySelector("button"))header=header.parentElement;
  if(!header || header===main || header.querySelector('article,aside,nav,[role=listitem],[data-testid=UserCell],[role=tablist]'))return;
  const title=main.querySelector('h1,h2,[role=heading]')?.textContent?.trim().slice(0,120);
  const banner=[...header.querySelectorAll<HTMLImageElement>("img")].find(n=>!n.closest("article,aside,nav")&&/\/(?:list_banners|community_banner|communities)\//.test(n.src));
  const labels=list?["Follow","Following"]:["Join","Joined"];
  const buttons=[...header.querySelectorAll("button")].filter(n=>!n.closest("article,aside,nav,[role=listitem],[data-testid=UserCell]") &&
    !n.matches(":disabled,[aria-disabled=true]")&&labels.includes(n.textContent?.trim()??""));
  const button=buttons.length===1?buttons[0]:undefined;
  return {title,banner:banner?.src,button,on:button?button.textContent?.trim()===labels[1]:undefined};
}
export const collectionRead:Command=({document:doc},a:Attempt)=>{
  const item=collection(doc,a);
  if(!item)return null;
  return {owner:a.owner,target:a.target,id:a.id,title:item.title,banner:imageUrl(item.banner),on:item.on};
};
export const collectionChange:Command=({document:doc},a:Attempt & {receipt?:string})=>{
  const before=collection(doc,a),button=before?.button;
  if(typeof a.desired.member!=="boolean"||!button||!a.receipt||a.action!=="membership"||before.on!==!a.desired.member)return {blocked:true};
  const list=a.target.startsWith("/i/lists/");
  const steps:Array<Record<string,unknown>>=[{op:"click",target:{css:collectionButtons,nth:[...doc.querySelectorAll(collectionButtons)].indexOf(button)}}];
  const confirm=list?"Unfollow":"Leave";
  if(before.on)steps.push({op:"click",target:{css:'[role=dialog] button,[role=alertdialog] button,[role=menuitem]',text:confirm,exact:true,strict:true},timeoutMs:1800});
  return {steps,guard:(el:Element,i:number)=>{
    if(!i)return el===button && collection(doc,a)?.button===el && collection(doc,a)?.on===before.on;
    const pane=el.closest('[role=dialog],[role=alertdialog],[role=menu]');
    return "x_"+viewer()===a.owner && !signedOut(doc) && doc.location.pathname===a.target &&
      el.textContent?.trim()===confirm && !!before.title && !!pane?.textContent?.includes(before.title);
  },until:()=>collection(doc,a)?.on===a.desired.member,deadlineMs:4500};
};
