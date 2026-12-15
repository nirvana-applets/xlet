import {useEffect,useState} from "react";
import {useHacklet} from "hacklet/sdk/react";
import type {Hacklet} from "hacklet/sdk";
import type {Lease} from "./account/boundary";
import {acquire} from "./data";
import type {Entry} from "./shared/sections";
import {change,read} from "./ai/provider";
import {SettingRow} from "./ui/Controls";

const kinds=["Mentions","Likes","Follows","Messages"] as const;
type Kind=typeof kinds[number];
type Options=Record<Kind,boolean>;
const off:Options={Mentions:false,Likes:false,Follows:false,Messages:false};
const changes=new WeakMap<Lease,(prefs:Options)=>void>();

function watch(c:Hacklet,l:Lease,scope:string,prefs:Options){
  const feed=acquire<Entry>(c,l,"sections",scope);
  let previous:Set<string>|undefined;
  function update(){
    const data=feed.getSnapshot();
    if(l.signal.aborted||data.status!=="ready"||!feed.watch.get().bound||(!data.items.length&&!data.complete))return;
    const current=new Set<string>();
    const fresh=new Set<Kind>();
    for(const row of data.items){
      const kind:Kind|undefined=scope==="messages"?(row.unread?"Messages":undefined):
        scope==="alerts-mentions"||/mentioned you/i.test(row.title)?"Mentions":
        /liked your/i.test(row.title)?"Likes":/followed you/i.test(row.title)?"Follows":undefined;
      if(!kind||!prefs[kind])continue;
      const key=kind+row.id;
      current.add(key);
      if(previous&&!previous.has(key) && (row.unread||scope==="alerts-mentions"&&data.items[0]===row))fresh.add(kind);
    }
    previous=current;
    for(const kind of fresh)void c.notifications.post({id:"activity-"+kind,title:"X · "+kind,
      body:"New activity on X. Open the applet to review."}).catch(()=>{});
  }
  const stop=feed.subscribe(update);
  update();
  return ()=>{stop();feed.close();};
}
export function useAlerts(c:Hacklet,l:Lease|null){
  useEffect(()=>{
    if(!l)return;
    let stops:(()=>void)[]=[];
    const reset=()=>{stops.forEach(f=>f());stops=[];};
    function configure(p:Options){
      reset();
      if(!l||l.signal.aborted)return;
      if(p.Mentions||p.Likes||p.Follows)stops.push(watch(c,l,"alerts-all",p));
      if(p.Mentions)stops.push(watch(c,l,"alerts-mentions",p));
      if(p.Messages)stops.push(watch(c,l,"messages",p));
    }
    changes.set(l,configure);
    void read(c,l,"alerts",off).then(p=>{if(changes.get(l)===configure)configure(p);},()=>{});
    return ()=>{changes.delete(l);reset();};
  },[c,l]);
}
export function Alerts({lease}:{lease:Lease}){
  const c=useHacklet(),[prefs,set]=useState<Options>(),[busy,wait]=useState(false),[note,report]=useState("");
  useEffect(()=>{void read(c,lease,"alerts",off).then(set,()=>report("Couldn’t load notification preferences."));},[lease]);
  async function toggle(kind:Kind){
    if(!prefs||busy||lease.signal.aborted)return;
    wait(true);report("");
    try{
      const next={...prefs,[kind]:!prefs[kind]};
      if(next[kind]&&!await c.notifications.enable()){report("Allow notifications in Applet info and Android settings.");return;}
      await change(c,lease,"alerts",off,()=>next);
      set(next);changes.get(lease)?.(next);
    }catch{report("Couldn’t update notifications. Check Applet info.");}
    finally{wait(false);}
  }
  return <section className="ai"><h2>Android notifications</h2>
    <p>Only new activity detected in loaded X lists while the applet runs. No background polling or message previews.</p>
    {kinds.map(k=><SettingRow key={k} label={k} checked={!!prefs?.[k]} disabled={!prefs||busy} onPress={()=>void toggle(k)}/>)}
    {prefs&&Object.values(prefs).some(Boolean)&&<button className="row" onClick={()=>void c.notifications.post({
      id:"activity-test",title:"X",body:"Test notification"}).then(()=>report("Test submitted to Android."),()=>report("Couldn’t send test."))}>Send test notification</button>}
    <p role="status">{note}</p>
  </section>;
}
