import { useContext, useEffect, useSyncExternalStore } from "react";
import type { Lease } from "../../account/boundary";
import { useToast } from "../../ui/feedback";
import { RecoveryContext } from "../settings/Recovery";
import type { Post, Outcome } from "../../shared/post";

function createState() {
  let values=new Map<string,{state:Outcome;on:boolean}>();
  const listeners=new Set<()=>void>();
  return {
    subscribe(fn:()=>void){listeners.add(fn); return ()=>{listeners.delete(fn);};},
    get:()=>values,
    set(id:string,state:Outcome,on:boolean) {
      values=new Map(values);
      if (state==="failed") values.delete(id);
      else values.set(id,{state,on});
      listeners.forEach(fn=>fn());
    },
  };
}
const byLease=new WeakMap<Lease,ReturnType<typeof createState>>();
export function useEngagement(lease:Lease) {
  const journal=useContext(RecoveryContext)!;
  const {show}=useToast();
  if (!byLease.has(lease)) byLease.set(lease,createState());
  const store=byLease.get(lease)!;
  const values=useSyncExternalStore(store.subscribe,store.get);
  useEffect(()=>{
    let current=true;
    void journal.list(lease).then(rows=>{
      if (!current || lease.signal.aborted) return;
      for (const a of rows) if (a.action==="like" && !store.get().has(a.target)) store.set(a.target,"unknown",!!a.desired.like);
    }).catch(()=>{});
    return ()=>{current=false;};
  },[lease,store,journal]);
  function render(post:Post):Post {
    const value=values.get(post.id);
    if (!value) return post;
    const count=post.counts?.like;
    const delta=value.state==="unknown"?0:Number(value.on)-Number(post.actions?.like==="on");
    return {...post,actions:{...post.actions,like:value.state},pendingOn:value.on?"like":undefined,
      counts:{...post.counts,like:count===undefined?undefined:Math.max(0,count+delta)}};
  }
  async function like(post:Post,event:Event) {
    const prior=store.get().get(post.id);
    if (prior?.state==="pending" || lease.signal.aborted) return;
    const check=prior?.state==="unknown";
    const on=check ? prior.on : post.actions?.like!=="on";
    store.set(post.id,"pending",on);
    try {
      const previous=check && (await journal.list(lease)).find(a=>a.action==="like" && a.target===post.id);
      const result=check ? previous ? await journal.check(lease,previous) : "unknown"
        : await journal.submit(event,lease,{action:"like",target:post.id,desired:{like:on}});
      if (lease.signal.aborted) return;
      if (result==="observed") store.set(post.id,on?"on":"off",on);
      else if (result==="unknown") {
        store.set(post.id,"unknown",on);
        show({text:"Couldn’t confirm. Tap Check to verify."});
      } else {
        if (check) store.set(post.id,on?"off":"on",!on);
        else store.set(post.id,prior?.state??"failed",prior?.on??false);
        show({text:"Couldn’t update this post. Tap the heart to retry."});
      }
    } catch { store.set(post.id,"unknown",on); show({text:"Couldn’t confirm this action"}); }
  }
  return {render,like};
}
