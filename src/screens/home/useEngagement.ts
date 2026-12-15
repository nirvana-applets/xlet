import {invalidateHistory} from "../../data";
import { engagementStore } from "../../data/engagement";
import { useHacklet, useRouterActions } from "hacklet/sdk/react";
import { useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import type { Lease } from "../../account/boundary";
import { useToast } from "../../ui/feedback";
import { RecoveryContext } from "../settings/Recovery";
import type { Post } from "../../shared/post";

export type Toggle="like"|"bookmark"|"repost";
const toggles:Toggle[]=["like","bookmark","repost"];
export function useEngagement(lease:Lease) {
  const client=useHacklet();
  const {navigate}=useRouterActions();
  const journal=useContext(RecoveryContext)!;
  const {show}=useToast();
  const store=engagementStore(lease);
  const values=useSyncExternalStore(store.subscribe,store.get);
  useEffect(()=>{
    let current=true;
    void journal.list(lease).then(rows=>{
      if (!current || lease.signal.aborted) return;
      for (const a of rows) if (toggles.includes(a.action as Toggle)) {
        const key=a.action+a.target;
        if (!store.get().has(key)) store.set(key,"unknown",!!a.desired[a.action]);
      }
    }).catch(()=>{});
    return ()=>{current=false;};
  },[lease,store,journal]);
  const cache=useMemo(()=>new WeakMap<Post,{row:Post;states:unknown[]}>(),[store]);
  const render=useCallback((post:Post):Post=>{
    const prior=cache.get(post);
    if(prior && toggles.every((action,i)=>prior.states[i]===values.get(action+post.id))) return prior.row;
    let row=post;
    for (const action of toggles) {
      const value=values.get(action+post.id);
      if (!value) continue;
      const count=post.counts?.[action];
      const delta=value.state==="unknown"?0:Number(value.on)-Number(post.actions?.[action]==="on");
      row={...row,actions:{...row.actions,[action]:value.state==="failed"?(value.on?"on":"off"):value.state},pendingOn:value.on && value.state==="pending"?action:row.pendingOn,
        counts:{...row.counts,[action]:count===undefined?undefined:Math.max(0,count+delta)}};
    }
    cache.set(post,{row,states:toggles.map(action=>values.get(action+post.id))});
    return row;
  },[cache,values]);
  async function toggle(post:Post,action:Toggle,event:Event) {
    const key=action+post.id;
    const prior=store.get().get(key);
    if (prior?.state==="pending" || lease.signal.aborted) return;
    const check=prior?.state==="unknown";
    const on=check ? prior.on : post.actions?.[action]!=="on";
    store.set(key,"pending",on);
    try {
      const previous=check && (await journal.list(lease)).find(a=>a.action===action && a.target===post.id);
      let result=check ? previous ? await journal.check(lease,previous) : "unknown"
        : await journal.submit(event,lease,{action,target:post.id,desired:{[action]:on}});
      if (lease.signal.aborted) return;
      // The site can remove a control before the response tap identifies
      // its request. Check the journalled target once, without another tap.
      if (!check && result==="unknown") {
        const unresolved=(await journal.list(lease)).find(a=>a.action===action && a.target===post.id && a.desired[action]===on);
        if(unresolved && !lease.signal.aborted)result=await journal.check(lease,unresolved);
        if(lease.signal.aborted)return;
      }
      client.debug("engagement.elapsed",{action,on,check,result,ms:Math.round(performance.now()-event.timeStamp)});
      if (result==="observed") {
        invalidateHistory(lease,action);
        store.set(key,on?"on":"off",on);
        if (action==="bookmark") show({text:on?"Added to your Bookmarks":"Bookmark removed",
          action:on?{label:"View",run:()=>navigate({url:"/i/history"})}:undefined});
        return {on};
      }
      else if (result==="unknown") {
        store.set(key,"unknown",on);
        show({text:"Couldn’t confirm. Tap Check to verify."});
      } else {
        store.set(key,!on?"on":"off",!on);
        if(result==="cancelled") {show({text:"Action cancelled"});return;}
        show({text:"Couldn’t update this post. Tap again to retry."});
      }
    } catch { store.set(key,"unknown",on); show({text:"Couldn’t confirm this action"}); }
  }
  return {render,toggle};
}
