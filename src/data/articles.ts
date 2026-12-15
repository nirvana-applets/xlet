import { feedStore } from "hacklet/sdk/data";
import type { Hacklet } from "hacklet/sdk";
import type { Lease } from "../account/boundary";
import type { Post } from "../shared/post";
import { blank, merge } from "./feed";

// A mounted list owns its subscription. Revocation drops both its in-memory rows and its page watch.
export function articleStore(client:Hacklet, lease:Lease, filter:string, reading:()=>boolean,context:"primary"|"act"="primary") {
  const watch = feedStore<Post>(client.context(context),"articles", {
    key:lease.owner.slice(2)+"-"+filter,persist:false,...(/^(list|community|post)-/.test(filter)?{id:"posts-"+filter}:{}),
  });
  let feed = blank<Post>();
  const listeners = new Set<()=>void>();
  const notify = () => listeners.forEach(fn => fn());
  function update() {
    if (lease.signal.aborted) return;
    const snapshot = watch.getSnapshot();
    if (snapshot.status === "ready" && watch.watch.get().bound) {
      feed = merge(feed,{kind:feed.rows.length && snapshot.items.length>feed.rows.length &&
        feed.rows.every((row,i)=>row.id===snapshot.items[i].id)?"append":"refresh",rows:snapshot.items,end:snapshot.complete && !snapshot.truncated,empty:!snapshot.items.length && snapshot.complete},reading() && !!feed.rows.length);
      if (snapshot.truncated && (filter==="for-you" || filter==="following")) feed={...feed,limited:true};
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
