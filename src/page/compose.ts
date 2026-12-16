import {digest} from "../shared/digest";
import type {Command,PageRuntime} from "hacklet/sdk/page";
import type {Attempt} from "../write/journal";
import {signedOut,numeric} from "./identity";

type Input=Attempt & {replyRule?:string;poll?:string[];duration?:number[];thread?:string[];prior?:number;text:string;files:number;receipt?:string};
let viewer:()=>string|null=()=>null;
let prepared:{owner:string;target:string;action:string;dialog:Element;field:Element;url:string}|undefined;
export function retireComposer() {
  if (!prepared?.dialog.isConnected) prepared=undefined;
}
const canonical=(s:string)=>s.replace(/\r\n?/g,"\n").normalize("NFC");
let submission:{a:Input;time:number;chain?:string[];post?:string;bodyMatched?:boolean}|undefined;
const editor='[role="dialog"] textarea:not([aria-hidden=true]),[role="dialog"] [contenteditable=true][role=textbox]';
function owns(doc:Document,a:Attempt) {
  return !!viewer() && a.owner==="x_"+viewer() && !signedOut(doc);
}
export const composeOwner:Command=({document:doc},a:Attempt)=>({verified:owns(doc,a),choices:doc.querySelectorAll(choices).length,inputs:doc.querySelectorAll('[role=dialog] input[type=text]').length,fields:doc.querySelectorAll(editor).length,dialog:doc.querySelectorAll('[role=dialog]').length,textarea:doc.querySelectorAll('textarea').length,editable:doc.querySelectorAll('[contenteditable=true]').length,compose:doc.location.pathname==="/compose/post",post: [...doc.querySelectorAll('button')].filter(b=>b.textContent?.trim()==="Post").length,links:doc.querySelectorAll('a[href="/compose/post"]').length,buttons:doc.querySelectorAll('button[aria-label="Post"]').length});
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
  const target=(control:Element)=>{
    if (standalone) return true;
    const row=control.closest("article");
    if (!row || !doc.location.pathname.endsWith("/status/"+a.target)) return false;
    // A detail article can show a media link before its own timestamp.
    // A quoted article's permalink must never authorize the outer button.
    return [...row.querySelectorAll('a[href$="/status/'+a.target+'"]')].some(link=>
      link.closest("article")===row && !link.closest('[data-testid="quoteTweet"]') &&
      (link.querySelector("time") || row===doc.querySelector("article")));
  };
  const steps=[{op:"scroll",target:{css,strict:true},to:"intoView"},{op:"click",target:{css,strict:true},timeoutMs:1500}] as Array<Record<string,unknown>>;
  if (a.action==="quote") steps.push({op:"click",target:{css:'[role=menuitem],[role=dialog] button',text:"Quote",exact:true,strict:true},timeoutMs:3000});
  let opened=false;
  return {steps,guard:(el:Element,index:number)=>{
    if (!owns(doc,a))return false;
    // X may replace the reply button during hydration or scrolling.
    // Validate the exact current row again before either operation.
    if(a.action==="reply"){
      const current=doc.querySelectorAll(css);
      if(current.length!==1 || current[0]!==el || !el?.isConnected || !target(el))return false;
    } else if (!target(opener) || !opener.isConnected || (index===2?el?.textContent?.trim()!=="Quote":el!==opener)) return false;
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
const choices='[role=dialog] input:is([name^=choice i],[aria-label^=Choice i],[placeholder^=Choice i]):is(:not([type]),[type=text])';
const controls='[role=dialog] button';
function editorText(field:Element){
  return field.tagName==="TEXTAREA"?(field as HTMLTextAreaElement).value:(field as HTMLElement).innerText;
}
function tool(doc:Document,kind:string){
  const labels:Record<string,RegExp>={choice:/^Add (?:a |another )?(?:poll )?choice(?: [34])?$/i,poll:/^(?:Add a poll|Add poll|Create a poll|Create poll|Poll)$/i,
    thread:/^(?:Add post|Add another post|Add a post|Add Tweet|Add another Tweet)$/i};
  if(!Object.hasOwn(labels,kind))return;
  const matches=[...doc.querySelectorAll(controls)].filter(b=>!b.matches(":disabled,[aria-disabled=true]") &&
    labels[kind].test(b.getAttribute("aria-label")??b.textContent?.trim()??""));
  return matches.length===1?matches[0]:undefined;
}
// A clean editor may hand off to a site-only tool. No text or files are transferred.
const siteTools:Record<string,RegExp>={
  gif:/^(?:Add a GIF|Add GIF|GIF|Search GIFs)$/i,
  drafts:/^(?:Drafts|Unsent posts)$/i,
  audience:/^(?:Everyone|Choose audience|Select audience)$/i,
  schedule:/^Schedule(?: post)?$/i,
  location:/^(?:Add location|Tag location)$/i,
};
const toolButtons='[role=dialog] button,[role=dialog] a[href]';
export const composeTools:Command=({document:doc},a:Attempt & {kind?:string})=>{
  const field=doc.querySelector(editor);
  function find(kind:string){
    if(!Object.hasOwn(siteTools,kind)||!owns(doc,a)||doc.location.pathname!=="/compose/post"||doc.location.search||
      !field?.isConnected||doc.querySelectorAll(editor).length!==1||editorText(field).trim()||doc.querySelector(choices))return;
    const buttons=[...doc.querySelectorAll(toolButtons)].filter(el=>
      el.closest("[role=dialog]")===field.closest("[role=dialog]")&&!el.matches(":disabled,[aria-disabled=true]")&&
      siteTools[kind].test(el.getAttribute("aria-label")||el.textContent?.trim()||""));
    return buttons.length===1?buttons[0]:undefined;
  }
  const kind=a.kind;
  if(!kind)return Object.keys(siteTools).filter(find);
  const button=find(kind);
  if(!button)return {blocked:true};
  const target={css:toolButtons,nth:[...doc.querySelectorAll(toolButtons)].indexOf(button)};
  return {steps:[{op:"click",target}],guard:(el:Element)=>el===button && find(kind)===el,
    until:()=>!button.isConnected||!!doc.querySelector('[role=menu],[role=listbox]')||doc.querySelectorAll('[role=dialog]').length>1||
      !!doc.querySelector('input[placeholder*="GIF" i]'),deadlineMs:2500};
};
export const composeExtras:Command=({document:doc},a:Input & {kind:string})=>{
  const button=tool(doc,a.kind),field=doc.querySelector(editor);
  const prior=a.kind==="thread"?a.prior??0:0;
  const priorMatches=()=>[...doc.querySelectorAll(editor)].every((node,i)=>!i||
    node.closest("[role=dialog]")===field?.closest("[role=dialog]") &&
    canonical(editorText(node))===canonical(a.thread?.[i-1]??""));
  if(a.kind==="poll" && owns(doc,a) && doc.location.pathname==="/compose/post" && !doc.location.search &&
    a.action==="post" && a.target==="new" && field && doc.querySelectorAll(editor).length===1 &&
    canonical(editorText(field))===canonical(a.text) && doc.querySelectorAll(choices).length===2 &&
    [...doc.querySelectorAll<HTMLInputElement>(choices)].every(c=>!c.value && c.closest("[role=dialog]")===field.closest("[role=dialog]")))
    return {satisfied:true};
  const valid=()=>owns(doc,a) && doc.location.pathname==="/compose/post" && !doc.location.search &&
    a.action==="post" && a.target==="new" && doc.querySelectorAll(editor).length===1+prior && priorMatches() &&
    doc.querySelector(editor)===field && field && canonical(editorText(field))===canonical(a.text) &&
    field.closest("[role=dialog]")===button?.closest("[role=dialog]") && tool(doc,a.kind)===button;
  if(!button || !valid())return {blocked:true};
  const count=doc.querySelectorAll(choices).length;
  if(a.kind==="choice" && (count<2 || count>=4 || count!==a.prior))return {blocked:true};
  const target={css:controls,nth:[...doc.querySelectorAll(controls)].indexOf(button)};
  // The narrow layout hides the poll tool while the text field has focus.
  // Only this non-submitting toolbar action may run without a layout box.
  const hiddenPoll=a.kind==="poll" && !button.getClientRects().length;
  return {steps:[{op:"scroll",target,to:"intoView"},{op:"click",target,timeoutMs:2200,force:hiddenPoll}],
    guard:(el:Element)=>el===button && !!valid(),
    until:()=>owns(doc,a) && (a.kind==="choice"?doc.querySelectorAll(choices).length===count+1:a.kind==="poll"?doc.querySelectorAll(choices).length===2:doc.querySelectorAll(editor).length===2+prior),deadlineMs:4000};
};
const replyControl='[role=dialog] :is(button,[role=button])';
const replyOptions='[role=menuitem],[role=menuitemradio],[role=radio]';
function replyLabel(el:Element){
  const label=el.getAttribute("aria-label")?.trim();
  return label?.endsWith(" can reply")?label:(el.textContent?.trim()||label||"").trim();
}
function replyButton(doc:Document){
  const dialog=doc.querySelector(editor)?.closest("[role=dialog]");
  if(!dialog)return;
  const found=[...doc.querySelectorAll(replyControl)].filter(el=>el.closest("[role=dialog]")===dialog && /^(everyone|verified accounts|accounts you follow|people you follow|only accounts you mention|only people you mention|accounts you mention) can reply$/i.test(replyLabel(el)));
  return found.length===1?found[0]:undefined;
}
export const composeReplies:Command=({document:doc},a:Input & {choice?:string;open?:boolean})=>{
  const valid=()=>owns(doc,a)&&doc.location.pathname==="/compose/post"&&!doc.location.search&&doc.querySelectorAll(editor).length===1;
  if(!valid())return null;
  const button=replyButton(doc);
  const options=()=>[...doc.querySelectorAll(replyOptions)].filter(el=>/^(everyone|verified accounts|accounts you follow|people you follow|only accounts you mention|only people you mention)$/i.test(replyLabel(el)));
  if(!a.open&&!a.choice)return {label:button?replyLabel(button):"",options:options().map(replyLabel)};
  const css=a.open?replyControl:replyOptions;
  const matches=options().filter(n=>replyLabel(n)===a.choice);
  const el=a.open?button:matches.length===1?matches[0]:undefined;
  if(!el||a.open&&options().length)return {blocked:true};
  return {steps:[{op:"click",target:{css,nth:[...doc.querySelectorAll(css)].indexOf(el)}}],
    guard:(node:Element)=>valid()&&node===el&&(a.open?replyButton(doc)===el:options().includes(el)&&replyLabel(el)===a.choice),
    until:()=>valid()&&(a.open?options().length>0:!options().length&&!!replyButton(doc)),deadlineMs:2500};
};
function ready(doc:Document,a:Input) {
  if (!owns(doc,a)) return;
  if(a.replyRule){const button=replyButton(doc);if(!button||replyLabel(button)!==a.replyRule)return;}
  if (a.action==="post") {
    if (doc.location.pathname!=="/compose/post" || doc.location.search || a.target!=="new") return;
  } else if (prepared?.owner!==a.owner || prepared.action!==a.action || prepared.target!==a.target) return;
  const fields=doc.querySelectorAll(editor);
  if (fields.length!==(1+(a.thread?.length??0))) return;
  if ((a.thread?.length || a.poll) && (a.action!=="post" || a.files || (a.poll && a.thread?.length)))return;
  if(a.thread?.some((part,i)=>!part.trim()||canonical(editorText(fields[i+1]))!==canonical(part)))return;
  const field=fields[0] as HTMLElement;
  const text=field.tagName==="TEXTAREA"?(field as HTMLTextAreaElement).value:field.innerText;
  const dialog=field.closest('[role="dialog"]')!;
  if (a.action!=="post") {
    if (!prepared || dialog!==prepared.dialog || doc.querySelectorAll('[role="dialog"]').length!==1) return;
    const links=dialog.querySelectorAll('a[href*="/status/"]');
    if (!dialog.querySelector('a[href$="/status/'+a.target+'"]')) {
      // Mobile editors can omit the parent permalink. Require continuity
      // from the exact guarded opener through the original editor instead.
      // Opening the modal unmounts the article on mobile.
      if (links.length || field!==prepared.field ||
          doc.location.href!==prepared.url) return;
    }
  }
  if([...fields].some(field=>field.closest("[role=dialog]")!==dialog))return;
  const inputs=[...doc.querySelectorAll<HTMLInputElement>(choices)];
  if(a.poll){
    if(a.duration && (a.duration.length!==3 || a.duration.some((v,i)=>{
      const nodes=dialog.querySelectorAll<HTMLSelectElement>('select[aria-label="'+["Days","Hours","Minutes"][i]+'" i]');
      return nodes.length!==1 || nodes[0].value!==String(v);
    })))return;
    if(inputs.length!==a.poll.length || inputs.length<2 || inputs.length>4 || inputs.some((n,i)=>n.closest("[role=dialog]")!==dialog ||
      !a.poll![i].trim() || n.value!==a.poll![i]))return;
  } else if(dialog.querySelector('[data-testid=poll],[name^=choice],input[placeholder^=Choice]'))return;
  const label=a.action==="reply"?"Reply":a.thread?.length?"Post all":"Post";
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
type Candidate={id:string;owner:string;created:number;parent?:string;quote?:string;hash:string};
let recent:Candidate[]=[];
export const composeEvidence:Command=(_,a:Attempt)=>submission?.a.id===a.id && !!submission.bodyMatched;
export const composeReceipt:Command=({document:doc},a:Attempt)=>{
  if (!owns(doc,a)) return null;
  if (submission?.a.id===a.id && submission.a.target===a.target && submission.post) return submission.post;
  if(a.contentDigest?.includes(".")){
    const [first,...rest]=a.contentDigest.split(".");
    const candidates=recent.filter(row=>row.owner===a.owner && !row.quote && row.created>=a.time-1000 && row.created<a.time+60000);
    const roots=candidates.filter(row=>{
      if(row.parent||row.hash!==first)return false;
      let parent=row.id;
      for(const hash of rest){
        const next=candidates.filter(reply=>reply.parent===parent && reply.hash===hash);
        if(next.length!==1)return false;
        parent=next[0].id;
      }
      return true;
    });
    return roots.length===1?roots[0].id:null;
  }
  const matches=recent.filter(row=>row.owner===a.owner && (a.postId ? row.id===a.postId :
    !!a.contentDigest && row.hash===a.contentDigest && row.created>=a.time-1000 && row.created<a.time+60000 &&
    (a.action==="reply"?row.parent===a.target:!row.parent) && (a.action==="quote"?row.quote===a.target:!row.quote)));
  return matches.length===1?matches[0].id:null;
};
export function observeCompose(page:PageRuntime,owner:()=>string|null) {
  viewer=owner;
  // Only the author's own placements can settle a lost send. Ignore ambiguous matches.
  page.net.tap(["/UserOriginalsTimeline","/UserTweets","/UserReplies","/TweetDetail"],r=>{
    if (r.status!==200 || !["https://x.com","https://api.x.com"].includes(new URL(r.url).origin)) return;
    try {
      const data=JSON.parse(r.body).data;
      const user=data?.user_result_by_screen_name?.result??data?.user?.result;
      const instructions=user?.timeline_v2?.timeline?.instructions??user?.timeline?.timeline?.instructions??user?.timeline?.instructions??[];
      const candidates=[data?.tweet_result_by_rest_id?.result];
      for (const i of instructions) for(const entry of i.entries??[]) {
        const content=entry.content;
        candidates.push(content?.itemContent?.tweet_results?.result);
        for(const child of content?.items??[]) candidates.push(child.item?.itemContent?.tweet_results?.result);
      }
      for(const row of candidates.slice(0,60)){
        const post=row?.tweet??row,id=numeric(post?.rest_id),author=numeric(post?.core?.user_results?.result?.rest_id);
        if(!id || !author || author!==owner())continue;
        const legacy=post.legacy,text=post.details?.full_text??legacy?.full_text;
        if(typeof text!=="string" || legacy?.retweeted_status_result || post.retweeted_status_result)continue;
        const created=Number(post.details?.created_at_ms)||Date.parse(legacy?.created_at);
        const parent=legacy?.in_reply_to_status_id_str??post.details?.in_reply_to_status_id_str??post.reply_to_results?.result?.rest_id??post.reply_to?.tweet_id;
        const quote=legacy?.quoted_status_id_str??post.quoted_tweet_results?.result?.rest_id??post.quoted_status_result?.result?.rest_id;
        void digest(quote?text.replace(/ https:\/\/t\.co\/\w+$/,""):text).then(hash=>{
          if(owner()!==author)return;
          recent=[{id,owner:"x_"+author,created,parent,quote,hash},...recent.filter(r=>r.id!==id)].slice(0,64);
        }).catch(()=>{});
      }
    } catch { /* A missing post does not prove rejection. */ }
  });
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
      if (a.thread?.length) {
        const vars=r.requestBody?JSON.parse(r.requestBody).variables:undefined;
        const text=vars?.tweet_text??vars?.tweetText??result.details?.full_text??legacy.full_text;
        const parent=vars?.reply?.in_reply_to_tweet_id??vars?.reply?.inReplyToTweetId??vars?.reply?.inReplyToTweetIdStr??legacy.in_reply_to_status_id_str??result.details?.in_reply_to_status_id_str??result.reply_to_results?.result?.rest_id??result.reply_to?.tweet_id;
        if(typeof text!=="string")return;
        const chain=slot.chain??=[];
        const expected=chain.length?a.thread[chain.length-1]:a.text;
        if(expected===undefined || (chain.length?parent!==chain.at(-1):!!parent) || canonical(text)!==canonical(expected))return;
        chain.push(result.rest_id);
        if(chain.length===a.thread.length+1)slot.post=chain[0];
        return;
      }
      if(a.poll && !result.card && !legacy.card && !result.card_results?.result)return;
      if (typeof r.requestBody==="string") {
        const v=JSON.parse(r.requestBody).variables;
        const input=v?.tweet_text??v?.tweetText;
        const reply=v?.reply?.in_reply_to_tweet_id??v?.reply?.inReplyToTweetId??v?.reply?.inReplyToTweetIdStr;
        const link=v?.attachment_url??v?.attachmentUrl;
        const quote=link?.match(/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/(?:\w+|i\/web)\/status\/(\d+)(?:\?.*)?$/)?.[1];
        if (typeof input==="string" && canonical(input)!==canonical(a.text)) return;
        if ((reply && (a.action!=="reply" || reply!==a.target)) ||
            (quote && (a.action!=="quote" || quote!==a.target))) return;
        if (typeof input==="string" &&
            (a.action==="reply"?reply===a.target:!reply) && (a.action==="quote"?quote===a.target:!link) &&
            (v.media?.media_entities??v.media?.mediaEntities??[]).length===a.files) {
          slot.bodyMatched=true;
          slot.post=result.rest_id;
          return;
        }
      }
      const parent=legacy.in_reply_to_status_id_str??result.details?.in_reply_to_status_id_str??result.reply_to_results?.result?.rest_id??result.reply_to?.tweet_id;
      const quote=legacy.quoted_status_id_str??result.quoted_tweet_results?.result?.rest_id??result.quoted_status_result?.result?.rest_id;
      if ((parent??null)!==(a.action==="reply"?a.target:null) || (quote??null)!==(a.action==="quote"?a.target:null)) return;
      const text=legacy.full_text??result.details?.full_text;
      if (typeof text!=="string" || (canonical(text)!==canonical(a.text) && !((a.action==="quote" || a.files>0) && text.replace(/(?: https:\/\/t\.co\/\w+){1,2}$/,"")===a.text))) return;
      if ((result.media_entities2?.length??legacy.extended_entities?.media?.length??legacy.entities?.media?.length??0)!==a.files) return;
      slot.post=result.rest_id;
    } catch { /* Unrecognized receipt stays unknown. */ }
  },{requestBody:true});
}
