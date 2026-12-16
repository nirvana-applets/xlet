import type {Command} from "hacklet/sdk/page";
import {signedOut} from "./identity";
import type {Entry} from "../shared/sections";
import {imageUrl} from "../shared/post";
import {messageKey,type ChatAction} from "../shared/messages";

let viewer:()=>string|null=()=>null;
export function bindMessages(read:typeof viewer){viewer=read;}
export function chatRoot(doc:Document):Document|ShadowRoot{
  for(const host of doc.querySelectorAll("main > *,main > * > *,main > * > * > *"))if(host.shadowRoot)return host.shadowRoot;
  return doc;
}
function locked(root:ParentNode){
  return [...root.querySelectorAll("h1,h2,h3,p,span,div,[role=heading]")].some(el=>
    !el.children.length && !el.closest("[role=option],[role=listitem],[role=log],article,[role=textbox],[contenteditable=true],[data-message-id]") &&
    /^(enter|create|set up|confirm|forgot|unlock).{0,24}(passcode|pin)\b/i.test(el.textContent?.trim()??""));
}

const item='[data-testid^="dm-conversation-item"],[data-testid="conversation"][data-conversation-id]';
const requests='[data-testid="dm-requests"],[data-testid="dm-message-requests"],[data-testid="dm-requests-list"]';
function conversation(root:ParentNode,path:string){
  const id=path.split("/")[3];
  return !!id && valid.test(id) && !!root.querySelector('[data-conversation-id="'+id+'"]:not([data-testid^="dm-conversation-item"])');
}
const message='[data-message-id]';
const editor='[data-testid="dm-composer"] textarea,[data-testid="dm-composer"] [contenteditable=true],textarea[data-testid="dm-composer-input"],[data-testid=dmComposerTextInput][contenteditable=true]';
const send='button[data-testid="dm-send-button"],button[data-testid=dmComposerSendButton]';
const search='input[data-testid="dm-search-input"],[data-testid="dm-search-input"] input[type=text]';
const choice='[data-testid="dm-recipient-result"][data-user-id]';
const react='button[data-testid="dm-like-button"]';
const valid=/^[a-zA-Z0-9_-]{1,100}$/;
const identifiers=new WeakMap<Element,string>();
function rowId(el:Element){
  const candidate=el.getAttribute("data-conversation-id")??el.getAttribute("data-user-id");
  if(candidate && valid.test(candidate))return candidate;
  if(!identifiers.has(el))identifiers.set(el,crypto.randomUUID());
  return identifiers.get(el)!;
}
function details(el:Element){
  const leaves=[...el.querySelectorAll("span,div,p,time,bdi")].filter(n=>!n.children.length&&!n.closest("svg")&&(!n.closest("button")||n.closest("button")===el)).map(n=>n.textContent?.trim()).filter(Boolean);
  const title=(leaves[0]??el.getAttribute("aria-label")??el.textContent?.trim()??"").slice(0,120);
  const avatar=imageUrl(el.querySelector("img")?.src);
  const timestamp=el.querySelector("time")?.textContent?.trim()??leaves.slice(1).find(value=>/^(?:\d+[smhdw]|\d{1,2}:\d{2}(?: [AP]M)?|[A-Z][a-z]{2} \d{1,2})$/.test(value??""));
  const verified=!!el.querySelector('[data-testid="icon-verified"],[aria-label="Verified account"]');
  return {title,time:timestamp,verified,detail:leaves.slice(1,6).filter(v=>v!==timestamp).join(" · ").slice(0,240),avatars:avatar?[avatar]:[],unread:!!el.querySelector('[data-testid*=unread],[aria-label="Unread"]')};
}
export function messages(doc:Document){
  const root=chatRoot(doc),key=messageKey(doc.location.pathname);
  if(!key)return;
  if(locked(root))return {rows:[{id:"locked",title:"Unlock Messages"}],empty:false};
  const rows:Entry[]=[];
  if(["messages","messages-requests","messages-compose"].includes(key)){
    const pane=key==="messages-requests"?root.querySelector(requests):root;
    if(!pane)return;
    const selector=key==="messages-compose"?choice:item;
    for(const el of [...pane.querySelectorAll(selector)].slice(0,50)){
      const data=details(el);
      const link=el.querySelector('a[role=option][href^="/i/chat/"]')?.getAttribute("href");
      const path=link&&/^\/i\/chat\/[a-zA-Z0-9_-]{1,100}$/.test(link)&&!["requests","compose","unlock","passcode","setup","pin"].includes(link.split("/")[3])?link:undefined;
      if(data.title)rows.push({id:rowId(el),...data,path});
    }
    const empty=key==="messages-requests"&&!!pane.textContent?.match(/no (?:message )?requests|don.t have any requests/i)||!!pane.querySelector('[data-testid="dm-empty-state"],[data-testid=emptyState]');
    if(rows.length||empty||key==="messages-compose"&&root.querySelector(search))return {rows,empty:!rows.length};
  }else{
    if(!conversation(root,doc.location.pathname)){
      // A shell without a conversation id is useful for reading, never for a write.
      const panel=unique(root,'[data-testid="dm-conversation-panel"]');
      const title=panel?.querySelector('[data-testid="dm-conversation-username"]')?.textContent?.trim();
      if(title&&panel?.querySelector('[data-testid="dm-message-list"]')&&panel.querySelector('[data-testid="dm-composer-textarea"]'))
      {
        const list=panel.querySelector('[data-testid="dm-message-list"]')!;
        // This X Chat layout identifies rows but does not prove a send target.
        const photo=imageUrl(panel.querySelector<HTMLImageElement>('img[src*="profile_images"]')?.src);
        rows.push({id:"header",title:title.slice(0,120),avatars:photo?[photo]:[]});
        for(const row of [...list.querySelectorAll("[data-dm-message-row]")].slice(-45)){
          const text=row.querySelector("[data-message-text]")?.textContent?.trim();
          if(text)rows.push({id:rowId(row),title:text.slice(0,4000),detail:row.querySelector("time")?.textContent?.trim().slice(0,60)});
        }
        if(rows.length>1)return {rows,empty:false};
      }
      return;
    }
    for(const el of [...root.querySelectorAll(message)].slice(-45)){
      const id=el.getAttribute("data-message-id"),title=el.querySelector('[data-testid="dm-message-text"],[data-testid=messageEntry]')?.textContent;
      if(!id||!valid.test(id)||!title)continue;
      const like=el.querySelector(react);
      const detail=el.querySelector("time")?.textContent?.trim().slice(0,60);
      rows.push({id,detail,title:title.slice(0,4000),mine:el.getAttribute("data-sender-id")===viewer(),enabled:like?.getAttribute("aria-pressed")==="true",canReact:!!like});
    }
    if(rows.length||root.querySelector(editor))return {rows,empty:!rows.length};
  }
}
function unique(root:ParentNode,css:string){
  const elements=root.querySelectorAll(css);
  return elements.length===1?elements[0]:undefined;
}
function current(doc:Document,a:ChatAction){
  return !!viewer() && a.owner==="x_"+viewer() && !signedOut(doc) && a.path===doc.location.pathname && !!messageKey(a.path) && !locked(chatRoot(doc));
}
function value(el:Element){return (el as HTMLTextAreaElement).value??el.textContent;}
let filled:{receipt:string;input:Element;armed:boolean}|undefined;
export const messageAction:Command=({document:doc},a:ChatAction)=>{
  const blocked={blocked:true};
  if(!current(doc,a))return blocked;
  const root=chatRoot(doc),key=messageKey(a.path);
  const owns=()=>current(doc,a)&&chatRoot(doc)===root;
  const target=(css:string)=>({css,pierce:true,strict:true});
  if(a.kind==="search" && key==="messages-compose" && a.text && a.text.length<=70){
    const el=unique(root,search);
    if(!el)return blocked;
    return {steps:[{op:"fill",target:target(search),value:a.text}],guard:(n:Element)=>n===el&&owns(),until:()=>value(el)===a.text,deadlineMs:2500};
  }
  if(a.kind==="choose"||a.kind==="open"){
    const choosing=a.kind==="choose";
    if(choosing?key!=="messages-compose":key!=="messages"&&key!=="messages-requests")return blocked;
    const css=choosing?choice:item;
    const rows=[...root.querySelectorAll(css)];
    const el=rows.find(n=>rowId(n)===a.id);
    if(!el||(key==="messages-requests"&&!el.closest(requests))||!a.text||details(el).title!==a.text)return blocked;
    const clickable=el.closest("button,[role=button]")??el;
    const selector=clickable===el?css:'button:has('+css+'),[role=button]:has('+css+')';
    return {steps:[{op:"click",target:{css:selector,pierce:true,nth:[...root.querySelectorAll(selector)].indexOf(clickable)}}],
      guard:(n:Element)=>owns()&&n===clickable&&n.contains(el)&&rowId(el)===a.id&&details(el).title===a.text,until:()=>doc.location.pathname!==a.path||locked(root),deadlineMs:4000};
  }
  if(!a.receipt||!key||!conversation(root,a.path)||["messages","messages-compose","messages-requests"].includes(key))return blocked;
  if(a.kind==="react" && a.id && valid.test(a.id)){
    const css='[data-message-id="'+a.id+'"] '+react;
    const el=unique(root,css);
    if(!el||el.getAttribute("aria-pressed")!=="false")return blocked;
    return {steps:[{op:"click",target:target(css)}],guard:(n:Element)=>owns()&&conversation(root,a.path)&&n===el&&n.getAttribute("aria-pressed")==="false",
      until:()=>owns()&&unique(root,css)?.getAttribute("aria-pressed")==="true",deadlineMs:4000};
  }
  const input=unique(root,editor);
  if(a.kind==="clear" && input && a.text && value(input)===a.text && filled?.receipt===a.receipt && filled?.input===input && !filled.armed) {
    return {steps:[{op:"fill",target:target(editor),value:""}],
      guard:(n:Element)=>owns()&&conversation(root,a.path)&&n===input&&value(input)===a.text,
      until:()=>!value(input),deadlineMs:2000};
  }
  if(a.kind!=="send"||!input||value(input)||!a.text?.trim()||a.text.length>4000)return blocked;
  const prior=new Set(messages(doc)?.rows.map(r=>r.id));
  return {steps:[{op:"fill",target:target(editor),value:a.text},{op:"click",target:target(send),timeoutMs:2500}],
    guard:(n:Element,i:number)=>{
      if(!owns() || !conversation(root,a.path) || unique(root,editor)!==input)return false;
      if(i===0){
        if(n!==input || value(input))return false;
        filled={receipt:a.receipt!,input,armed:false};
        return true;
      }
      if(filled?.receipt!==a.receipt || !filled || filled.input!==input || n!==unique(root,send) || value(input)!==a.text)return false;
      filled.armed=true;
      return true;
    },
    until:()=>owns()&&!!messages(doc)?.rows.some(r=>"mine" in r&&r.mine&&!prior.has(r.id)&&r.title===a.text),deadlineMs:6500};
};
