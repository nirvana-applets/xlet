import {acquire,kept} from "./index";
import type { Hacklet } from "hacklet/sdk";
import type { Lease } from "../account/boundary";
import type { Post } from "../shared/post";
import { blank, merge, type Feed } from "./feed";

// The SDK drops the oldest rows when an append crosses the byte budget.
  // Keep the visible prefix across watch renewals for this account and document.
const timelines=new WeakMap<Lease,Map<string,{generation:number;feed:Feed<Post>}>>();

// A mounted list owns its subscription. Revocation drops both its in-memory rows and its page watch.
export function articleStore(client:Hacklet, lease:Lease, filter:string, reading:()=>boolean,context:"primary"|"act"="primary") {
  const watch=acquire<Post>(client,lease,"articles",filter,context);
  const home=context==="primary" && (filter==="for-you" || filter==="following");
  const source=client.context(context);
  if (home && !timelines.has(lease)) timelines.set(lease,new Map());
  const retained=home?timelines.get(lease):undefined;
  let feed = retainedArticles(lease,filter,context);
  const listeners = new Set<()=>void>();
  const notify = () => listeners.forEach(fn => fn());
  function update() {
    if (lease.signal.aborted) return;
    const snapshot = watch.getSnapshot();
    if (snapshot.status === "ready" && watch.watch.get().bound) {
      const prior=retained?.get(filter);
      if (prior?.generation===source.state.generation) feed=prior.feed;
      const rolling=home && snapshot.truncated && !!feed.rows.length;
      if(filter.startsWith("search-") || filter.startsWith("history-"))feed=blank<Post>();
      feed = merge(feed,{kind:rolling || feed.rows.length && snapshot.items.length>feed.rows.length &&
        feed.rows.every((row,i)=>row.id===snapshot.items[i].id)?"append":"refresh",rows:snapshot.items,end:snapshot.complete && (home || !snapshot.truncated),empty:!snapshot.items.length && snapshot.complete},reading() && !!feed.rows.length);
      if (home && feed.rows.length>=120) feed={...feed,limited:true};
      retained?.set(filter,{generation:source.state.generation,feed});
    } else if (snapshot.status === "error" || snapshot.error)
      feed = {...feed,error:"failed"};
    else if (snapshot.status === "stale")
      feed = {...feed,stale:new Set(feed.rows.map(row => row.id))};
    notify();
  }
  const stop = watch.subscribe(update);
  function close() {
    lease.signal.removeEventListener("abort",close);
    stop(); watch.close(); feed=blank(); notify(); listeners.clear();
  }
  if (lease.signal.aborted) close();
  else { lease.signal.addEventListener("abort", close, {once:true}); update(); }
  return {
    getSnapshot: () => feed,
    subscribe(fn:()=>void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    reveal() {
      if (lease.signal.aborted) return;
      feed = merge(feed,{kind:"partial",rows:[...feed.incoming,...feed.rows]});
      notify();
    },
    close,
  };
}

export function retainedArticles(lease:Lease,filter:string,context="primary"):Feed<Post>{
  const snapshot=kept<Post>(lease,"articles",filter,context);
  if(!snapshot)return blank<Post>();
  return {...blank<Post>(),rows:snapshot.items,end:snapshot.complete,empty:snapshot.complete&&!snapshot.items.length};
}
