import type {Command,PageRuntime} from "hacklet/sdk/page";
import type {Attempt} from "../write/journal";
import {profileButtons,relationshipLabel} from "./profile";
import {signedOut} from "./identity";

let viewerHandle:()=>string|undefined=()=>undefined;
let viewer:()=>string|null=()=>null;
let attempt:{a:Attempt;time:number;matched:boolean}|undefined;
function owns(doc:Document,a:Attempt) {
  return !!viewer() && a.owner==="x_"+viewer() && /^\w{1,15}$/.test(a.target) &&
    doc.location.pathname.toLowerCase()==="/"+a.target.toLowerCase() && !signedOut(doc);
}
function button(doc:Document,a:Attempt,on:boolean) {
  if (!owns(doc,a) || !viewerHandle() || viewerHandle()===a.target.toLowerCase()) return;
  const candidates=profileButtons(doc,a.target).filter(n=>relationshipLabel(n,a.target)===(on?"Following":"Follow"));
  if (candidates.length===1) return candidates[0];
}
export const relationshipLocate:Command=({document:doc},a:Attempt)=>button(doc,a,!a.desired.follow)?
  {id:a.id,target:a.target,owner:a.owner}:null;
export const relationshipRead:Command=({document:doc},a:Attempt)=>{
  const on=button(doc,a,true),off=button(doc,a,false);
  return !!on===!!off?null:{...a,fields:{follow:!!on},rejected:!!on===a.desired.follow?[]:["follow"]};
};
export const relationshipChange:Command=({document:doc},a:Attempt & {receipt:string})=>{
  const first=button(doc,a,!a.desired.follow);
  if (!a.receipt || !first || doc.querySelector('[role=dialog],[role=alertdialog]')) return {blocked:true};
  const css='button,[role=button]';
  const opener={op:"click",target:{css,nth:[...doc.querySelectorAll(css)].indexOf(first)}};
  const confirm={op:"click",target:{css:'[role=dialog] button,[role=alertdialog] button',text:"Unfollow",exact:true,strict:true},timeoutMs:3000};
  return {steps:a.desired.follow?[opener]:[opener,confirm],guard:(el:Element,index:number)=>{
    if (!el || first!==button(doc,a,!a.desired.follow)) return false;
    if (!index && el!==first) return false;
    if (!index && !a.desired.follow) return true;
    if (index && !el.closest('[role=dialog],[role=alertdialog]')?.textContent?.toLowerCase().includes("@"+a.target.toLowerCase())) return false;
    attempt={a,time:Date.now(),matched:false};
    return true;
  },until:()=>attempt?.a.id===a.id && attempt.matched && !!button(doc,a,!!a.desired.follow),deadlineMs:7000};
};
export function observeRelationship(page:PageRuntime,owner:()=>string|null,handle:()=>string|undefined) {
  viewerHandle=handle;
  viewer=owner;
  page.net.tap(["/friendships/create","/friendships/destroy","/FollowUser","/UnfollowUser"],r=>{
    const slot=attempt;
    if (!slot || !owns(page.document,slot.a) || Date.now()-slot.time>7000 || r.status!==200 || r.method!=="POST") return;
    const url=new URL(r.url);
    if (!["https://x.com","https://api.x.com"].includes(url.origin)) return;
    try {
      const body=JSON.parse(r.body);
      const user=body.data?.user?.result??body;
      if (!body.errors?.length && (user.core?.screen_name??user.screen_name)?.toLowerCase()===slot.a.target.toLowerCase()
        && (user.relationship_perspectives?.following??user.following)===slot.a.desired.follow) slot.matched=true;
    } catch { /* Unmatched status. */ }
  });
}
