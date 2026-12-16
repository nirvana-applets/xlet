import type {Command} from "hacklet/sdk/page";
import {signedOut} from "./identity";
import type {Attempt} from "../write/journal";
const labels=new Map([["Increase color contrast","contrast"],["Reduce motion","motion"],["Receive image description reminder","description"]]);
const settingsByPage:Record<string,Map<string,string>>={
  accessibility:labels,
  explore:new Map([["Show content in this location","local-trends"],["Trends for you","personal-trends"]]),
  direct_messages:new Map([["Show read receipts","read-receipts"],["Filter low-quality messages","filter-messages"]]),
  data:new Map([["Data saver","save-data"]]),
  "notifications/filters":new Map([["Quality filter","quality-filter"]]),
  display:new Map([["Show media previews","previews"]]),
};
const selector=':is([role=dialog],main,[role=main]) :is([role=switch],[role=checkbox])[aria-checked]';
let owner:()=>string|null=()=>null;
export function enableSettings(viewer:()=>string|null){owner=viewer;}
export function settingLabel(node:Element){
  return (node.getAttribute("aria-label") || node.closest("label")?.textContent ||
    node.parentElement?.parentElement?.querySelector("span")?.textContent)?.trim().slice(0,120);
}
export function settingKey(doc:Document,node:Element) {
  if (!owner() || signedOut(doc) || !doc.location.pathname.startsWith("/settings/") || node.closest("article,nav,aside") ||
    !node.matches(selector) || node.matches(":disabled,[aria-disabled=true]")) return;
  const path=doc.location.pathname.slice(10);
  if(!Object.hasOwn(settingsByPage,path))return;
  const key=settingsByPage[path].get(settingLabel(node)??"");
  return key && (path==="accessibility"?key:path+"."+key);
}
function find(doc:Document,a:Attempt) {
  if (a.action!=="setting" || a.owner!=="x_"+owner() || typeof a.desired.enabled!=="boolean") return;
  const matches=[...doc.querySelectorAll(selector)].filter(n=>settingKey(doc,n)===a.target);
  const value=matches[0]?.getAttribute("aria-checked");
  if (matches.length===1 && (value==="true" || value==="false")) return {node:matches[0],enabled:value==="true"};
}
export const settingLocate:Command=({document:doc},a:Attempt)=>{
  const current=find(doc,a);
  return current && current.enabled!==a.desired.enabled?{id:a.id,target:a.target,owner:a.owner}:null;
};
export const settingChange:Command=({document:doc},a:Attempt & {receipt?:string})=>{
  const before=find(doc,a);
  if (!before || before.enabled===a.desired.enabled || !a.receipt) return {blocked:true};
  const nth=[...doc.querySelectorAll(selector)].indexOf(before.node);
  return {steps:[{op:"click",target:{css:selector,nth}}],
    guard:(el:Element)=>el===before.node && find(doc,a)?.node===el && el.getAttribute("aria-checked")===String(before.enabled),
    until:()=>find(doc,a)?.enabled===a.desired.enabled,deadlineMs:4500};
};
export const settingRead:Command=({document:doc},a:Attempt)=>{
  const current=find(doc,a);
  return current?{id:a.id,target:a.target,owner:a.owner,fields:{enabled:current.enabled}}:null;
};
