import type {Command,PageRuntime} from "hacklet/sdk/page";
import type {Attempt} from "../write/journal";
import {signedOut,numeric} from "./identity";

type Input=Attempt & {text:string;files:number;receipt?:string};
let viewer:()=>string|null=()=>null;
let prepared:{owner:string;target:string;action:string;dialog:Element;field:Element;url:string}|undefined;
export function retireComposer() {
  if (!prepared?.dialog.isConnected) prepared=undefined;
}
const canonical=(s:string)=>s.replace(/\r\n?/g,"\n").normalize("NFC");
let submission:{a:Input;time:number;post?:string}|undefined;
const editor='[role="dialog"] textarea:not([aria-hidden=true]),[role="dialog"] [contenteditable=true][role=textbox]';
function owns(doc:Document,a:Attempt) {
  return !!viewer() && a.owner==="x_"+viewer() && !signedOut(doc);
}
export const composeOwner:Command=({document:doc},a:Attempt)=>({verified:owns(doc,a),fields:doc.querySelectorAll(editor).length,dialog:doc.querySelectorAll('[role=dialog]').length,textarea:doc.querySelectorAll('textarea').length,editable:doc.querySelectorAll('[contenteditable=true]').length,compose:doc.location.pathname==="/compose/post",post: [...doc.querySelectorAll('button')].filter(b=>b.textContent?.trim()==="Post").length,links:doc.querySelectorAll('a[href="/compose/post"]').length,buttons:doc.querySelectorAll('button[aria-label="Post"]').length});
export const composeOpen:Command=({document:doc},a:Attempt)=>{
  if (!owns(doc,a) || doc.querySelector('[role="dialog"]')) return {blocked:true};
  prepared=undefined;
  const standalone=a.action==="post";
  if (!standalone && (!numeric(a.target) || !["reply","quote"].includes(a.action))) return {blocked:true};
  const label=a.action==="reply"?"Reply":"Repost";
  const css=standalone?'a[href="/compose/post"],button[aria-label="Post"]':
    'article:has(a[href$="/status/'+a.target+'"]) :is(button[aria-label="'+label+'"],button[aria-label$=". '+label+'"])';
  const controls=doc.querySelectorAll(css);
  const opener=controls[0];
  if (controls.length!==1 || !opener) return {blocked:true};
  const target=()=>{
    if (standalone) return true;
    const row=opener.closest("article");
    if (!row || !doc.location.pathname.endsWith("/status/"+a.target)) return false;
    // A detail article can show a media link before its own timestamp.
    // A quoted article's permalink must never authorize the outer button.
    return [...row.querySelectorAll('a[href$="/status/'+a.target+'"]')].some(link=>
      link.closest("article")===row && !link.closest('[data-testid="quoteTweet"]') &&
      (link.querySelector("time") || row===doc.querySelector("article")));
  };
  const steps=[{op:"click",target:{css,strict:true}}] as Array<Record<string,unknown>>;
  if (a.action==="quote") steps.push({op:"click",target:{css:'[role=menuitem],[role=dialog] button',text:"Quote",exact:true,strict:true},timeoutMs:3000});
  let opened=false;
  return {steps,guard:(el:Element,index:number)=>{
    if (!owns(doc,a) || !target() || !opener.isConnected || (index?el?.textContent?.trim()!=="Quote":el!==opener)) return false;
    opened=index===steps.length-1;
    return true;
  },until:()=>{
    if (!opened) return false;
    const fields=doc.querySelectorAll(editor);
    const dialog=fields[0]?.closest('[role="dialog"]');
    if (!dialog || fields.length!==1 || !owns(doc,a)) return false;
    prepared={owner:a.owner,action:a.action,target:a.target,dialog,field:fields[0],url:doc.location.href};
    return true;
  },deadlineMs:5500};
};
function ready(doc:Document,a:Input) {
  if (!owns(doc,a)) return;
  if (a.action==="post") {
    if (doc.location.pathname!=="/compose/post" || doc.location.search || a.target!=="new") return;
  } else if (prepared?.owner!==a.owner || prepared.action!==a.action || prepared.target!==a.target) return;
  const fields=doc.querySelectorAll(editor);
  if (fields.length!==1) return;
  const field=fields[0] as HTMLElement;
  const text=field.tagName==="TEXTAREA"?(field as HTMLTextAreaElement).value:field.innerText;
  const dialog=field.closest('[role="dialog"]')!;
  if (a.action!=="post") {
    if (!prepared || dialog!==prepared.dialog || doc.querySelectorAll('[role="dialog"]').length!==1) return;
    const links=dialog.querySelectorAll('a[href*="/status/"]');
    if (!dialog.querySelector('a[href$="/status/'+a.target+'"]')) {
      // Mobile replies can omit the parent permalink. Require continuity
      // from the exact guarded opener through the original editor instead.
      // Opening the modal unmounts the article on mobile.
      if (a.action!=="reply" || links.length || field!==prepared.field ||
          doc.location.href!==prepared.url) return;
    }
  }
  const label=a.action==="reply"?"Reply":"Post";
  const buttons=[...dialog.querySelectorAll("button")].filter(b=>b.textContent?.trim()===label && !b.matches(":disabled,[aria-disabled=true]"));
  if (canonical(text)!==canonical(a.text) || buttons.length!==1 || (!text.trim() && !a.files)) return;
  const previews=dialog.querySelectorAll('img[src^="blob:"],video[src^="blob:"]');
  const removals=dialog.querySelectorAll('button[aria-label^="Remove media"],button[aria-label="Remove"],button[aria-label="Remove photo"],button[aria-label="Remove image"]');
  if (a.files && Math.max(previews.length,removals.length)!==a.files) return;
  if (!a.files && (previews.length || removals.length)) return;
  return buttons[0];
}
export const composeLocate:Command=({document:doc},a:Input)=>ready(doc,a)?{owner:a.owner,id:a.id,target:a.target}:null;
export const composeSend:Command=({document:doc},a:Input)=>{
  const button=ready(doc,a);
  if (!button || !a.receipt) return {blocked:true};
  const css='[role="dialog"] button';
  return {steps:[{op:"click",target:{css,nth:[...doc.querySelectorAll(css)].indexOf(button)}}],
    guard:(el:Element)=>{
      if (el!==button || ready(doc,a)!==el) return false;
      prepared=undefined;
      submission={a,time:Date.now()};
      return true;
    },until:()=>submission?.a.id===a.id && !!submission.post,deadlineMs:9500};
};
export const composeReceipt:Command=({document:doc},a:Attempt)=>
  owns(doc,a) && submission?.a.id===a.id && submission.a.target===a.target ? submission.post??null:null;
export function observeCompose(page:PageRuntime,owner:()=>string|null) {
  viewer=owner;
  page.net.tap(["/CreateTweet","/createTweet"],r=>{
    const slot=submission,url=new URL(r.url);
    if (!slot || r.status!==200 || r.method!=="POST" || !["https://x.com","https://api.x.com"].includes(url.origin)
      || Date.now()-slot.time>30000 || !owns(page.document,slot.a)) return;
    try {
      const {data,errors}=JSON.parse(r.body),a=slot.a;
      const result=data?.create_tweet?.tweet_results?.result;
      const legacy=result?.legacy,user=result?.core?.user_results?.result;
      const handle=user?.core?.screen_name??user?.legacy?.screen_name;
      if (errors?.length || !numeric(result?.rest_id) || !legacy || !handle ||
        "x_"+numeric(user.rest_id)!==a.owner) return;
      const parent=legacy.in_reply_to_status_id_str??result.details?.in_reply_to_status_id_str??result.reply_to_results?.result?.rest_id??result.reply_to?.tweet_id;
      const quote=legacy.quoted_status_id_str??result.quoted_tweet_results?.result?.rest_id??result.quoted_status_result?.result?.rest_id;
      if ((parent??null)!==(a.action==="reply"?a.target:null) || (quote??null)!==(a.action==="quote"?a.target:null)) return;
      const text=legacy.full_text??result.details?.full_text;
      if (typeof text!=="string" || (canonical(text)!==canonical(a.text) && !((a.action==="quote" || a.files>0) && text.replace(/(?: https:\/\/t\.co\/\w+){1,2}$/,"")===a.text))) return;
      if ((result.media_entities2?.length??legacy.extended_entities?.media?.length??legacy.entities?.media?.length??0)!==a.files) return;
      slot.post=result.rest_id;
    } catch { /* Unrecognized receipt stays unknown. */ }
  });
}
