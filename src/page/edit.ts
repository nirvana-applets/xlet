import {names,profileFields,type Changes,type Field,type Values} from "../shared/edit";
import type {Command,PageRuntime} from "hacklet/sdk/page";
import type {Attempt} from "../write/journal";
import {signedOut} from "./identity";
let viewerHandle:()=>string|undefined=()=>undefined;
let viewer:()=>string|null=()=>null;
type Edit=Attempt & Changes & {receipt?:string};
let attempt:{a:Edit;time:number;confirmed:boolean}|undefined;
const dialog=':is([role=dialog],[role=alertdialog])';
function selector(key:Field){
  const tag=key==="description"?"textarea":"input:not([type]),input[type=text],input[type=url]";
  return dialog+' :is('+tag+'):is([name="'+key+'"],[aria-label="'+profileFields[key][0]+'"])';
}
function field(doc:Document,key:Field){
  const matches=doc.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>(selector(key));
  if(matches.length===1 && !matches[0].disabled && !matches[0].readOnly)return matches[0];
}
function read(doc:Document,a:{owner:string;target:string}){
  if(!viewer()||a.owner!=="x_"+viewer()||!a.target||viewerHandle()!==a.target||signedOut(doc)||doc.location.pathname!=="/settings/profile")return;
  const values:Values={};
  for(const key of names){
    const input=field(doc,key);
    if(input)values[key]=input.value;
  }
  return Object.keys(values).length?values:undefined;
}
// Expose capabilities only. Image data, birth dates and category values stay on X.
export const profileTools:Command=({document:doc},a)=>{
  if(!read(doc,a))return [];
  const pane=field(doc,"name")?.closest(dialog);
  if(!pane)return [];
  const tools:string[]=[];
  if(pane.querySelector('input[type=file][accept*="image"]'))tools.push("Photos");
  const labels=[...pane.querySelectorAll("span,label,button,a")].map(n=>n.textContent?.trim());
  if(labels.some(t=>t==="Birth date"||t==="Date of birth"))tools.push("Birth date");
  if(labels.includes("Category"))tools.push("Category");
  return tools;
};
export const editFields:Command=({document:doc},a)=>read(doc,a)??null;
function edits(doc:Document,a:Edit){
  const values=read(doc,a);
  if(!values||!a.value||!a.original)return;
  const changed=names.filter(key=>a.value[key]!==a.original[key]);
  if(!changed.length||names.some(key=>values[key]!==a.original[key]))return;
  for(const key of changed){
    const value=a.value[key];
    if(values[key]===undefined||typeof value!=="string"||value.length>profileFields[key][1]||key==="name"&&!value.trim())return;
  }
  return changed;
}
export const editLocate:Command=({document:doc},a:Edit)=>edits(doc,a)?{owner:a.owner,target:a.target,id:a.id}:null;
export const editSave:Command=({document:doc},a:Edit)=>{
  const keys=edits(doc,a);
  if(!keys||!a.receipt)return {blocked:true};
  const pane=field(doc,keys[0])?.closest(dialog);
  if(!pane||keys.some(key=>field(doc,key)?.closest(dialog)!==pane))return {blocked:true};
  return {steps:[...keys.map(key=>({op:"fill",target:{css:selector(key),strict:true},value:a.value[key]!})),
    {op:"click",target:{css:dialog+" button",text:"Save",exact:true,strict:true},timeoutMs:3500}],
    guard:(el:Element,index:number)=>{
      const values=read(doc,a);
      if(!values||el.closest(dialog)!==pane||names.some(key=>values[key]!== (keys.slice(0,index).includes(key)?a.value[key]:a.original[key])))return false;
      if(index<keys.length)return el===field(doc,keys[index]);
      if(el.textContent?.trim()!=="Save")return false;
      attempt={a,time:Date.now(),confirmed:false};
      return true;
    },until:()=>attempt?.a.id===a.id && attempt.confirmed,deadlineMs:8500};
};
export const editReceipt:Command=({document:doc},a:Attempt)=>{
  if (!attempt?.confirmed || attempt.a.id!==a.id || attempt.a.owner!==a.owner || attempt.a.target!==a.target ||
    "x_"+viewer()!==a.owner || signedOut(doc)) return null;
  return {id:a.id,owner:a.owner,target:a.target,fields:{bio:true}};
};
export function observeEdit(page:PageRuntime,owner:()=>string|null,handle:()=>string|undefined) {
  viewerHandle=handle;
  viewer=owner;
  page.net.tap(["/update_profile.json","/UpdateProfile"],r=>{
    const slot=attempt;
    if (!slot || "x_"+viewer()!==slot.a.owner || Date.now()-slot.time>8500 || r.status!==200 || r.method!=="POST"
        || !["https://x.com","https://api.x.com"].includes(new URL(r.url).origin)) return;
    try {
      const body=JSON.parse(r.body);
      const user=body.data?.update_profile?.user_results?.result?.legacy??body;
      if (!body.errors?.length && user.screen_name?.toLowerCase()===slot.a.target && names.every(key=>slot.a.value[key]===slot.a.original[key] || (key==="url"?user.entities?.url?.urls?.[0]?.expanded_url??user.url??"":user[key]??"")===slot.a.value[key])) slot.confirmed=true;
    } catch { /* An unknown profile response is not a receipt. */ }
  });
}
