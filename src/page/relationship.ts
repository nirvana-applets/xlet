import type {Command,PageRuntime} from "hacklet/sdk/page";
import type {Attempt} from "../write/journal";
import {personButton,profileButtons,relationshipLabel} from "./profile";
import {signedOut} from "./identity";

let viewerHandle:()=>string|undefined=()=>undefined;
let viewer:()=>string|null=()=>null;
let attempt:{a:Attempt;time:number;matched:boolean;bodyMatched?:boolean}|undefined;
function detail(doc:Document,handle:string){
  const match=doc.location.pathname.match(/^\/(\w{1,15})\/status\/(\d{1,20})$/);
  return match&&match[1].toLowerCase()===handle.toLowerCase()?match[2]:undefined;
}
function owns(doc:Document,a:Attempt) {
  return !!viewer() && a.owner==="x_"+viewer() && /^\w{1,15}$/.test(a.target) &&
    (!!detail(doc,a.target)||doc.location.pathname.toLowerCase()==="/"+a.target.toLowerCase() ||
      /^\/(?:search|\w+\/(?:following|followers|verified_followers|followers_you_follow))$/.test(doc.location.pathname)) && !signedOut(doc);
}
function button(doc:Document,a:Attempt,on:boolean) {
  if (!owns(doc,a) || !viewerHandle() || viewerHandle()===a.target.toLowerCase()) return;
  const id=detail(doc,a.target);
  if(id){
    const candidates=[...doc.querySelectorAll("article button[aria-label],article [role=button][aria-label]")].filter(el=>{
      const article=el.closest("article");
      const link=article?.querySelector('a[href*="/status/"] time')?.closest("a");
      return !el.closest('[data-testid=quoteTweet]')&&link?.getAttribute("href")?.toLowerCase()==="/"+a.target.toLowerCase()+"/status/"+id&&
        /^(follow|following|unfollow) @/i.test(el.getAttribute("aria-label")??"")&&
        el.getAttribute("aria-label")?.split("@")[1]?.toLowerCase()===a.target.toLowerCase()&&
        relationshipLabel(el,a.target)===(on?"Following":"Follow");
    });
    return candidates.length===1?candidates[0]:undefined;
  }
  if (doc.location.pathname.toLowerCase()!=="/"+a.target.toLowerCase()) {
    const row=personButton(doc,a.target);
    return row && relationshipLabel(row,a.target)===(on?"Following":"Follow")?row:undefined;
  }
  const candidates=profileButtons(doc,a.target).filter(n=>relationshipLabel(n,a.target)===(on?"Following":"Follow"));
  if (candidates.length===1) return candidates[0];
}
export const relationshipLocate:Command=({document:doc},a:Attempt)=>button(doc,a,!a.desired.follow)?
  {id:a.id,target:a.target,owner:a.owner}:null;
export const relationshipRead:Command=({document:doc},a:Attempt)=>{
  const on=button(doc,a,true),off=button(doc,a,false);
  return !!on===!!off?null:{...a,bodyMatched:attempt?.a.id===a.id && !!attempt.bodyMatched,fields:{follow:!!on},rejected:!!on===a.desired.follow?[]:["follow"]};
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
export function observeRelationship(page:PageRuntime,owner:()=>string|null,handle:()=>string|undefined,userId:(handle:string)=>string|undefined) {
  viewerHandle=handle;
  viewer=owner;
  page.net.tap(["/friendships/create","/friendships/destroy","/FollowUser","/UnfollowUser"],r=>{
    const slot=attempt;
    if (!slot || !owns(page.document,slot.a) || Date.now()-slot.time>7000 || r.status!==200 || r.method!=="POST") return;
    const url=new URL(r.url);
    if (!["https://x.com","https://api.x.com"].includes(url.origin)) return;
    try {
      const following=!!slot.a.desired.follow;
      if (!(following?/\/(?:friendships\/create\.json|FollowUser)$/:/\/(?:friendships\/destroy\.json|UnfollowUser)$/).test(url.pathname)) return;
      const body=JSON.parse(r.body);
      if (body.errors?.length || body.error) return;
      const user=body.data?.user?.result??body;
      const expected=userId(slot.a.target.toLowerCase());
      const resultId=user.rest_id??user.id_str??user.legacy?.id_str;
      const resultName=(user.core?.screen_name??user.screen_name??user.legacy?.screen_name)?.toLowerCase();
      const state=user.relationship_perspectives?.following??user.following;
      if ((resultName && resultName!==slot.a.target.toLowerCase()) ||
          (expected && resultId && expected!==resultId)) return;
      let target:string|null=null;
      if (r.requestBody) {
        if (r.requestBody.trim().startsWith("{")) {
          const vars=JSON.parse(r.requestBody).variables;
          target=vars?.user_id??vars?.userId??target;
        } else target=new URLSearchParams(r.requestBody).get("user_id")??target;
      }
      const bodyTarget=target;
      target??=url.searchParams.get("user_id");
      // X's friendship endpoint may return the old following flag. Require the
      // exact operation, numeric response target and current inverse control.
      if (target) slot.matched=expected?expected===target:
        resultName===slot.a.target.toLowerCase() && /^\d+$/.test(target) && resultId===target;
      else slot.matched=(!!expected && resultId===expected) || (resultName===slot.a.target.toLowerCase() && state===following);
      slot.bodyMatched=!!bodyTarget && slot.matched;
    } catch { /* Unmatched status. */ }
  },{requestBody:true});
}
