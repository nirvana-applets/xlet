import {useHacklet} from "hacklet/sdk/react";
import {useSyncExternalStore} from "react";
import type {Hacklet} from "hacklet/sdk";
import type {Lease} from "../../account/boundary";
import {useAccount} from "../../account/Account";
import {Icon} from "../../ui/Icon";
import {useToast} from "../../ui/feedback";

export const modes=["Autoplay","Tap to play","Off"] as const;
export const qualities=["Ask each time","Highest","Data saver"] as const;
export type Prefs={mode:typeof modes[number];quality:typeof qualities[number];stopGif:boolean;hideVideo:boolean;wifi:boolean;notice:boolean};
const defaults:Prefs={mode:"Tap to play",quality:"Ask each time",stopGif:true,hideVideo:false,wifi:true,notice:false};
const cache=new WeakMap<Lease,ReturnType<typeof setup>>();
function setup(client:Hacklet,lease:Lease) {
  const entry={collection:"media",key:lease.owner};
  let state=defaults,revision:number|null=null;
  const listeners=new Set<()=>void>();
  function emit(){if(!lease.signal.aborted) listeners.forEach(fn=>fn());}
  async function load(){
    const doc=(await client.storage.get<Prefs>(entry.collection,entry.key)).document;
    revision=doc?.revision??null;
    state={...defaults,...doc?.value};
    emit();
  }
  let queue=load().catch(()=>{});
  return {
    get:()=>state,
    subscribe(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn);};},
    update(patch:Partial<Prefs>){
      const task=queue.then(async()=>{
        if (lease.signal.aborted) return;
        const value={...state,...patch};
        await client.storage.commit({checks:[{...entry,expectedRevision:revision}],puts:[{...entry,value}]});
        await load();
      });
      queue=task.catch(()=>load()).catch(()=>{});
      return task;
    }
  };
}
const idle={get:()=>defaults,subscribe:()=>()=>{},update:async(_:Partial<Prefs>)=>{}};
export function useQuiet(){
  const {lease}=useAccount(),client=useHacklet(),{show}=useToast();
  if(lease&&!cache.has(lease)) cache.set(lease,setup(client,lease));
  const store=lease?cache.get(lease)!:idle;
  const prefs=useSyncExternalStore(store.subscribe,store.get);
  return {prefs,restore:store.update,update:(patch:Partial<Prefs>)=>void store.update(patch).catch(()=>show({text:"Couldn’t save media settings"}))};
}
export function Quiet(){
  const {prefs,update}=useQuiet();
  const toggle=(key:"stopGif"|"hideVideo"|"wifi",label:string)=><button className="row setting" role="switch" aria-checked={prefs[key]} onClick={()=>update({[key]:!prefs[key]})}>
    <span>{label}</span><i className={"sw"+(prefs[key]?" on":"")}/></button>;
  return <><h2>Videos</h2>{modes.map(mode=><button className="row" key={mode} aria-pressed={mode===prefs.mode} onClick={()=>update({mode})}>{mode}{mode===prefs.mode&&<Icon name="check"/>}</button>)}
    <p>Off shows still frames until you play a video. Downloads and View website use data separately.</p>
    {toggle("stopGif","Also stop animated GIFs")}
    {toggle("hideVideo","Hide posts that are only a video")}
    <h3>Downloads</h3>
    {qualities.map(quality=><button className="row" key={quality} aria-pressed={quality===prefs.quality} onClick={()=>update({quality})}>{quality}{quality===prefs.quality&&<Icon name="check"/>}</button>)}
    {toggle("wifi","Show a data reminder before video downloads")}
    <p>Hacklet cannot detect Wi-Fi. Downloads use your current connection.</p></>;
}
