import type {Hacklet} from "hacklet/sdk";
import {feedStore,type FeedStore} from "hacklet/sdk/data";
import type {Lease} from "../account/boundary";

// Keep watches only for this lease. Mounted screens pin their entries.
type Entry={store:FeedStore;users:number;invalid:boolean};
const leases=new WeakMap<Lease,Map<string,Entry>>();
let sequence=0;
function registry(lease:Lease){
  let entries=leases.get(lease);
  if(!entries){
    entries=new Map();
    leases.set(lease,entries);
    const owned=entries;
    lease.signal.addEventListener("abort",()=>{
      for(const entry of owned.values())entry.store.close();
      owned.clear();
    },{once:true});
  }
  return entries;
}
export function invalidateHistory(lease:Lease,action:string){
  const filter=action==="bookmark"?"history-bookmarks":action==="like"?"history-likes":null;
  if(!filter)return;
  const entries=leases.get(lease),key="primary:articles:"+filter;
  const entry=entries?.get(key);
  if(!entry)return;
  entry.invalid=true;
  if(!entry.users){entry.store.close();entries!.delete(key);}
}
export function kept<R,V=unknown>(lease:Lease,name:string,scope:string,context="primary"){
  if(lease.signal.aborted)return;
  const entry=leases.get(lease)?.get(context+":"+name+":"+scope);
  if(!entry || entry.invalid)return;
  return (entry.store as FeedStore<R,V>).getSnapshot();
}
export function acquire<R,V=unknown>(client:Hacklet,lease:Lease,name:string,scope:string,context="primary"){
  const entries=registry(lease),key=context+":"+name+":"+scope;
  let entry=entries.get(key);
  if(!entry){
    entry={users:0,invalid:false,store:feedStore(client.context(context),name,{
      key:lease.owner.slice(2)+"-"+scope,id:"kept-"+(++sequence),persist:false,
    })};
  }
  entries.delete(key);
  entries.set(key,entry);
  entry.users++;
  let closed=false;
  return {...entry.store as FeedStore<R,V>,close(){
    if(closed)return;
    closed=true;
    entry.users--;
    for(const [id,candidate] of entries){
      if(!candidate.users && (candidate.invalid || entries.size>12)){
        candidate.store.close();
        entries.delete(id);
      }
    }
  }};
}

// Older saved copies deliberately contain no remote media URLs. Reuse only
// images already identified by a matching live post in this account's cache.
export function retainedPost(lease:Lease,id:string){
  if(lease.signal.aborted)return;
  for(const [key,entry] of leases.get(lease)??[]){
    if(entry.invalid || !key.startsWith("primary:articles:"))continue;
    const post=(entry.store as FeedStore<import("../shared/post").Post>).getSnapshot().items.find(item=>item.id===id);
    if(post)return post;
  }
}
