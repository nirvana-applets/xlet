import {createPortal} from "react-dom";
import {WebsiteCue} from "../../ui/states";
import {SelfTest} from "../../diagnostics/SelfTest";
import {Alerts} from "../../alerts";
import {Word} from "./Word";
import {Quiet} from "../media/Quiet";
import {openBrowser} from "../../ui/Outside";
import {useLayoutEffect,useRef,useState} from "react";
import {useHacklet,useRouter} from "hacklet/sdk/react";
import {useAccount} from "../../account/Account";
import {SettingRow} from "../../ui/Controls";
import {useToast} from "../../ui/feedback";
import {Panel} from "../../sheets/Panel";
import {Sections} from "../sections/Sections";
import {section} from "../../shared/sections";
import {Icon,type Glyph} from "../../ui/Icon";
import {tree} from "./tree";

const resources:Record<string,string>={"Help Center":"https://help.x.com/","Terms of Service":"https://x.com/tos","Privacy Policy":"https://x.com/privacy"};
const offsets=new WeakMap<object,Map<string,number>>();
export function Settings({path,theme,appearance}:{path:string;theme:string;appearance():void}) {
  const {navigate,reload,viewWebsite}=useRouter();
  const {lease,boundary}=useAccount();
  const client=useHacklet();
  const {show}=useToast();
  const [search,find]=useState("");
  const [sheet,open]=useState("");
  const [busy,wait]=useState(false);
  const page=path.split("/settings/")[1]||"";
  const list=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const screen=list.current?.closest<HTMLElement>(".screen");
    if(!lease||!screen)return;
    if(!offsets.has(lease))offsets.set(lease,new Map());
    const saved=offsets.get(lease)!;
    screen.scrollTop=saved.get(path)??0;
    const remember=()=>saved.set(path,screen.scrollTop);
    screen.addEventListener("scroll",remember,{passive:true});
    return ()=>screen.removeEventListener("scroll",remember);
  },[lease,path]);
  const term=search.trim().toLowerCase();
  const matches=(text:string)=>text.toLowerCase().includes(term);
  const visible=(id:string)=>!!section("/settings/"+id) || ["account","security_and_account_access","privacy_and_safety","notifications","mute_and_block","about"].includes(id);
  const rows=Object.entries(tree).filter(([id])=>visible(id)).filter(([,v])=>term?matches(v.title):(v.parent??"")===page);
  const go=(url:string)=>navigate({url,sameDocument:true});
  const local=page==="accessibility";
  const menu=["account","security_and_account_access","privacy_and_safety","notifications","direct_messages","explore","spaces","accessibility","Appearance","languages","data","AI and integrations","Bookmarks","Stats","Diagnostics","about","Unconfirmed actions","Erase Keep","Erase searches and drafts","Log out"];
  const descriptions:Record<string,string>={
    account:"Account information and profile",
    security_and_account_access:"Security, connected apps and sessions",
    privacy_and_safety:"What you share and see on X",
    notifications:"Choose which alerts you receive",
    direct_messages:"Manage who can message you",
    explore:"Location and trends",spaces:"Control who can see your listening activity",
    languages:"Choose languages for your content",accessibility:"Display and playback options"
  };
  const entries=(term?[...new Set([...menu,...Object.keys(tree).filter(visible)])]:menu).filter(id=>matches(tree[id]?.title??id));
  function item(id:string){
    const node=tree[id];
    if(node) return <SettingRow key={id} icon={node.icon??({direct_messages:"mail",explore:"search",spaces:"spaces",data:"views",languages:"globe"} as Record<string,Glyph>)[id]} label={node.title} detail={descriptions[id]} value={id==="account"&&lease?.handle?"@"+lease.handle:undefined} onPress={()=>go("/settings/"+id)}/>;
    if(id==="Diagnostics")return <SettingRow key={id} label={id} icon="info" detail="Self-test" onPress={()=>open("Diagnostics")}/>;
    if(id==="Stats")return <SettingRow key={id} label={id} icon="views" onPress={()=>navigate({screen:"stats",params:{label:id}})}/>;
    if(id==="AI and integrations")return <SettingRow key={id} icon="chat" label={id} onPress={()=>navigate({screen:"ai-settings",params:{label:id}})}/>;
    if(id==="Appearance") return <SettingRow key={id} icon="sun" label={id} value={theme} detail="On this device" onPress={appearance}/>;

    if(id==="Bookmarks") return <SettingRow key={id} icon="bookmark" label={id} onPress={()=>navigate({screen:"keep",params:{label:"Keep"}})}/>;
    if(id==="Unconfirmed actions") return <SettingRow key={id} icon="clock" label={id} onPress={()=>navigate({screen:"recovery-journal"})}/>;
    if(id==="Erase Keep")return <SettingRow key={id} icon="bookmark" label={id} disabled={!lease} onPress={()=>open("erase-keep")}/>;
    if(id==="Erase searches and drafts") return <SettingRow key={id} icon="close" label={id} disabled={!lease} detail="On this device" onPress={()=>open("erase")}/>;
    if(id==="Log out")return <SettingRow key={id} label={id} icon="lock" disabled={!lease} onPress={()=>open("logout")}/>;
    return null;
  }
  const observed=section(path);
  const erase=async()=>{
    if (!lease || busy) return;
    wait(true);
    try {
      const failed=await boundary.erase(lease,["searches","drafts"]);
      show({text:failed.length?"Couldn’t erase "+failed.join(", "):"Local searches and drafts erased"});
      reload();
    } catch {show({text:"Couldn’t erase local data"});}
    finally {wait(false);open("");}
  };
  const [slot,setSlot]=useState<HTMLElement|null>(null);
  useLayoutEffect(()=>{setSlot(document.getElementById("settings-search"));},[page]);
  if(page==="add_muted_keyword")return <Word/>;
  const field=<div className="search-entry"><form onSubmit={e=>e.preventDefault()}><Icon name="search" size={18}/>
      <input type="search" placeholder="Search settings" aria-label="Search settings" value={search} onChange={e=>find(e.target.value)}/>
    </form></div>;
  return <>
    {!page&&(slot?createPortal(field,slot):field)}
    <div ref={list} style={observed?{maxHeight:"50%",overflowY:"auto"}:undefined}>
    {page==="notifications"&&lease&&<Alerts lease={lease}/>}
    {page&&rows.map(([id,item])=><SettingRow key={id} icon={item.icon} label={item.title} onPress={()=>go("/settings/"+id)}/>)}
    {lease&&["display","accessibility","data"].includes(page)&&<SettingRow icon="play" label="Videos and downloads" onPress={()=>open("media")}/>}
    {local&&matches("Appearance font size theme")&&<SettingRow icon="sun" label="Appearance" value={theme} detail="On this device" onPress={appearance}/>}
    {!page&&(entries.length?entries.map(item):<p className="notice">No matching settings</p>)}
    {page==="about"&&Object.keys(resources).map(label=><SettingRow key={label} label={label} detail="Outside link" onPress={()=>void openBrowser(client,resources[label]).then(ok=>{if(!ok)open(label);})}/>)}
    {page==="muted_keywords"&&<SettingRow label="Add muted word" icon="plus" onPress={()=>go("/settings/add_muted_keyword")}/>}
    {page==="account"&&<SettingRow label="Edit profile" onPress={()=>go("/settings/profile")}/>}
    {page==="account"&&<SettingRow label="Account settings on X" detail="Opens website" onPress={()=>viewWebsite("primary")}/>}
    {page==="security_and_account_access"&&<SettingRow label="Security on X" detail="Opens website" onPress={()=>go("/settings/security")}/>}
    {sheet==="logout"&&<Panel title="Log out" kind="dialog" close={()=>open("")}>
      <h2>Log out of X?</h2><p>Continue to X to finish signing out. This won’t delete your account.</p>
      <button className="button danger" onClick={()=>{open("");navigate({url:"/logout",skipGuard:true});}}>Continue on X</button>
      <button className="button secondary" onClick={()=>open("")}>Cancel</button>
    </Panel>}
    {page==="data"&&<p className="notice">Outside links open in your browser.</p>}
    {page && !observed && !rows.length && !["about","account","security_and_account_access","direct_messages"].includes(page)&&<section className="unavailable"><button className="button primary" onClick={()=>viewWebsite("primary")}>Continue on X <WebsiteCue/></button><button className="button secondary" onClick={()=>reload()}>Retry</button></section>}
    </div>
    {observed&&lease&&<Sections key={path} path={path} lease={lease}/>}
    {sheet==="media"&&lease&&<Panel kind="sheet" title="Media" close={()=>open("")}><Quiet/><button className="row" onClick={()=>open("")}>Done</button></Panel>}
    {sheet==="erase-keep"&&lease&&<Panel kind="dialog" title="Erase Keep" close={()=>{if(!busy)open("");}}>
      <h2>Erase Keep?</h2><p>This deletes all saved copies, notes and folders for this account on this device. X bookmarks stay unchanged.</p>
      <button className="row" disabled={busy} onClick={async()=>{wait(true);try{const failed=await boundary.erase(lease,["keep"]);show({text:failed.length?"Couldn’t erase Keep":"Keep erased"});open("");reload();}catch{show({text:"Couldn’t erase Keep. Refresh to check."});}finally{wait(false);}}}>Erase Keep</button>
      <button className="row" disabled={busy} onClick={()=>open("")}>Cancel</button></Panel>}
    {sheet==="Diagnostics"&&<Panel kind="sheet" title="Diagnostics" close={()=>open("")}><SelfTest client={client}/><button className="row" onClick={()=>open("")}>Close</button></Panel>}
    {sheet&&sheet!=="Diagnostics"&&sheet!=="logout"&&sheet!=="media"&&sheet!=="erase-keep"&&<Panel title={sheet==="erase"?"Erase local data":sheet} kind="dialog" close={()=>{if(!busy)open("")}}>
      {sheet==="erase"?<><h2>Erase searches and drafts?</h2><p>This permanently removes this account’s recent searches and drafts saved in the app on this device. X and your action history stay unchanged.</p>
      <button className="button danger" disabled={busy} onClick={()=>void erase()}>{busy?"Erasing…":"Erase"}</button></>:<>
      <h2>{sheet}</h2><p>{resources[sheet]}</p>
      <button className="row" onClick={()=>void navigator.clipboard.writeText(resources[sheet]).then(()=>{open("");show({text:"Link copied"});}).catch(()=>show({text:"Couldn’t copy link"}))}>Copy link</button>
      <button className="row" onClick={()=>void client.share({url:resources[sheet]}).catch(()=>show({text:"Couldn’t share link"}))}>Share</button></>}
      <button className="button secondary" disabled={busy} onClick={()=>open("")}>Cancel</button>
    </Panel>}
  </>;
}
