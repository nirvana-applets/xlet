import type {Command,PageRuntime} from "hacklet/sdk/page";
import type {Attempt} from "../write/journal";
import {signedOut} from "./identity";
let viewerHandle:()=>string|undefined=()=>undefined;
let viewer:()=>string|null=()=>null;
type Edit=Attempt & {value:string;original:string;receipt?:string};
let attempt:{a:Edit;time:number;confirmed:boolean}|undefined;
const bio='[role="dialog"] textarea[name="description"],[role="dialog"] textarea[aria-label="Bio"]';
function form(doc:Document,a:Edit) {
  if (a.owner!=="x_"+viewer() || !viewer() || viewerHandle()!==a.target || signedOut(doc) || doc.location.pathname!=="/settings/profile") return;
  const fields=doc.querySelectorAll<HTMLTextAreaElement>(bio);
  if (fields.length===1 && !fields[0].disabled && !fields[0].readOnly) return fields[0];
}
export const editLocate:Command=({document:doc},a:Edit)=>{
  const field=form(doc,a);
  if (!field || field.value!==a.original || a.value.length>160 || field.value===a.value) return null;
  return {owner:a.owner,target:a.target,id:a.id};
};
export const editSave:Command=({document:doc},a:Edit)=>{
  const field=form(doc,a);
  if (!field || field.value!==a.original || !a.receipt || a.value.length>160 || field.value===a.value) return {blocked:true};
  const dialog=field.closest('[role=dialog]');
  return {steps:[{op:"fill",target:{css:bio,strict:true},value:a.value},
    {op:"click",target:{css:'[role=dialog] button',text:"Save",exact:true,strict:true},timeoutMs:3500}],
    guard:(el:Element,index:number)=>{
      if (!el || form(doc,a)!==field) return false;
      if (!index) return el===field && field.value===a.original;
      if (field.value!==a.value || el.closest('[role=dialog]')!==dialog || el.textContent?.trim()!=="Save") return false;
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
      if (!body.errors?.length && user.screen_name?.toLowerCase()===slot.a.target && user.description===slot.a.value) slot.confirmed=true;
    } catch { /* An unknown profile response is not a receipt. */ }
  });
}
