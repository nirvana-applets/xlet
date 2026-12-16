import type {Command} from "hacklet/sdk/page";
import {signedOut} from "./identity";
import type {Entry} from "../shared/sections";
const list="/settings/muted_keywords";
const add="/settings/add_muted_keyword";
const dialog=':is([role=dialog],[role=alertdialog])';
const input=dialog+' :is(input[type=text],input:not([type]),textarea:not([aria-hidden=true]))';
const links='a[href^="/settings/muted_keywords/"],a[href^="/settings/edit_muted_keyword/"]';
const unmute='button[aria-label^="Unmute"],[role=button][aria-label^="Unmute"]';
const rowIds=new WeakMap<Element,string>();
function pairs(doc:Document){
  const result=new Map<string,{button:Element;title:string}>();
  for(const button of doc.querySelectorAll(unmute)){
    const label=button.getAttribute("aria-label")??"";
    if(!label.startsWith("Unmute "))continue;
    const title=label.slice(7).trim().replace(/^“(.+)”$/,"$1");
    if(!title||title.length>140)continue;
    let box=button.parentElement;
    for(let depth=0;box&&depth<6;depth++,box=box.parentElement){
      if(box.querySelectorAll(unmute).length!==1)break;
      const sibling=[...box.querySelectorAll('button,[role=button],a')].find(n=>n!==button && n.textContent?.trim().startsWith(title));
      if(!sibling)continue;
      if(!rowIds.has(button))rowIds.set(button,crypto.randomUUID());
      result.set(rowIds.get(button)!,{button,title});
      break;
    }
  }
  return result;
}
let owner:()=>string|null=()=>null;
export function enableWords(read:typeof owner){owner=read;}
export function words(doc:Document){
  const rows:Entry[]=[];
  if(doc.location.pathname!==list)return rows;
  for(const el of doc.querySelectorAll(links)){
    const id=el.getAttribute("href")?.split("/").pop();
    const title=el.querySelector("span")?.textContent?.trim();
    if(id&&/^\d{1,24}$/.test(id)&&title)rows.push({id,title:title.slice(0,160)});
  }
  for(const [id,{title}] of pairs(doc))if(!rows.some(row=>row.title===title))rows.push({id,title});
  return rows;
}
type Word={owner:string;word:string;id?:string;receipt?:string};
export const changeWord:Command=({document:doc},a:Word)=>{
  const owns=()=>!!owner() && "x_"+owner()===a.owner && !signedOut(doc);
  const blocked={blocked:true};
  if(!a.receipt||!owns()||!a.word.trim()||a.word.length>140)return blocked;
  if(!a.id){
    const field=doc.querySelector<HTMLInputElement>(input);
    if(doc.location.pathname!==add||!field||field.value||doc.querySelectorAll(input).length!==1)return blocked;
    const pane=field.closest(dialog);
    const save=[...pane!.querySelectorAll("button,[role=button]")].filter(n=>/^Save$/i.test(n.textContent?.trim()||n.getAttribute("aria-label")||""));
    if(save.length!==1)return blocked;
    return {steps:[{op:"fill",target:{css:input,strict:true},value:a.word},
      {op:"click",target:{css:dialog+" :is(button,[role=button])",nth:[...doc.querySelectorAll(dialog+" :is(button,[role=button])")].indexOf(save[0])},timeoutMs:3000}],
      guard:(el:Element,i:number)=>owns()&&doc.location.pathname===add&&field.isConnected&&el.closest(dialog)===pane&&
        (!i?el===field&&!field.value:el===save[0]&&field.value===a.word),
      until:()=>owns()&&words(doc).some(row=>row.title===a.word),deadlineMs:6000};
  }
  const verified=()=>owns()&&words(doc).some(row=>row.id===a.id&&row.title===a.word);
  if(!verified())return blocked;
  const anchor=[...doc.querySelectorAll(links)].find(el=>el.getAttribute("href")?.endsWith("/"+a.id));
  const css=unmute;
  const buttons=anchor?.parentElement?.querySelectorAll(css);
  const button=pairs(doc).get(a.id)?.button??(buttons?.length===1&&anchor?.parentElement?.querySelectorAll(links).length===1?buttons[0]:undefined);
  if(!button)return blocked;
  const before=new Set(doc.querySelectorAll(dialog+" button"));
  let opened=false;
  let confirmation:Element|undefined;
  function removed(){
    if(!confirmation||confirmation.isConnected||!owns()||doc.location.pathname!==list)return false;
    const pane=[...doc.querySelectorAll(dialog)].at(-1)??doc.querySelector("main,[role=main]");
    if(!pane||pane.querySelector('[role=progressbar],[aria-busy=true]'))return false;
    const remaining=words(doc);
    if(remaining.some(row=>row.title===a.word)||[...pane.querySelectorAll(unmute)].some(el=>el.getAttribute("aria-label")==="Unmute "+a.word))return false;
    // Only accept a populated list or its explicit empty state. The add
    // control can be an icon without an accessible name on mobile.
    return remaining.length>0||!!pane.querySelector('[data-testid=emptyState]')||
      [...pane.querySelectorAll("h1,h2,span,div,p,[role=heading]")].some(el=>!el.children.length&&
        /^(?:mute words and phrases|you haven.t muted|no muted words|when you mute words|you aren.t muting)/i.test(el.textContent?.trim()??""));
  }
  function confirm(el:Element,index:number){
    if(!index)return opened=verified()&&el===button;
    const pane=el.closest(dialog);
    if(!opened||!pane||before.has(el)||!owns()||doc.location.pathname!==list)return false;
    const choices=[...pane.querySelectorAll("button")].filter(node=>!before.has(node));
    if(!choices.some(node=>node.textContent?.trim()==="Cancel")||el.textContent?.trim()!=="Unmute")return false;
    confirmation=el;
    return true;
  }
  return {steps:[{op:"click",target:{css,nth:[...doc.querySelectorAll(css)].indexOf(button)}},
    {op:"click",target:{css:dialog+" button",text:"Unmute",exact:true,strict:true},timeoutMs:2200}],
    guard:confirm,
    until:removed,deadlineMs:5500};
};
