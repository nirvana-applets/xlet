import type {Hacklet} from "hacklet/sdk";
import type {Lease} from "../../account/boundary";
import {acquire} from "../../data";
import type {Post,Media} from "../../shared/post";
import {serial} from "../../write/queue";

const cache=new WeakMap<Lease,Map<string,Promise<Media>>>();
export function resolveMedia(client:Hacklet,lease:Lease,id:string,item:Media){
  const poster=(url:string)=>new URL(url).pathname.replace(/\.(?:jpe?g|png|webp)$/i,"");
  const path=poster(item.poster);
  const key=id+path;
  if(!cache.has(lease))cache.set(lease,new Map());
  const entries=cache.get(lease)!;
  const previous=entries.get(key);
  if(previous)return previous;
  const read=serial(async()=>{
    if(lease.signal.aborted||!/^\d{1,20}$/.test(id))throw Error();
    const ctx=client.context("act");
    await ctx.navigate("https://x.com/i/web/status/"+id,{sameDocument:ctx.state.bound&&!ctx.state.url?.includes("/compose/"),mode:"replace"});
    if(lease.signal.aborted)throw Error();
    if(ctx.state.bound)await ctx.invoke("bindViewer",{handle:lease.handle,id:lease.owner.slice(2)}).catch(()=>{});
    const store=acquire<Post>(client,lease,"articles",id,"act");
    try{
      return await new Promise<Media>((resolve,reject)=>{
        const timer=setTimeout(cancel,9500);
        const stop=store.subscribe(check);
        function done(){
          clearTimeout(timer);
          stop();
          lease.signal.removeEventListener("abort",cancel);
        }
        function cancel(){done();reject(Error());}
        function check(){
          const snap=store.getSnapshot();
          if(lease.signal.aborted)return cancel();
          if(snap.status!=="ready"||!store.watch.get().bound)return;
          const post=snap.items.find(p=>p.id===id);
          const media=post?.media?.find(m=>poster(m.poster)===path && (m.variants?.length||m.hls));
          if(media){done();resolve(media);}
        }
        lease.signal.addEventListener("abort",cancel,{once:true});
        check();
      });
    }finally{store.close();}
  });
  if(entries.size>=24)entries.delete(entries.keys().next().value!);
  entries.set(key,read);
  void read.catch(()=>entries.delete(key));
  return read;
}
