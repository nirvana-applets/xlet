import {useState} from "react";
import {useHacklet} from "hacklet/sdk/react";
import {labels,readChoice} from "../ui/appearance";
import {useQuiet,modes,qualities} from "../screens/media/Quiet";
import {Panel} from "../sheets/Panel";
import type {Lease} from "../account/boundary";
import {save,type Settings} from "./provider";

// Rebuild the object in both directions. Never spread a stored settings document.
export function portable(raw:string){
  const {format,theme,dark,size,mode,quality,stopGif,hideVideo,wifi,stay,suggest}=JSON.parse(raw);
  if(format!=="x-settings-1"||typeof theme!=="string"||!Object.hasOwn(labels,theme)||
    !["dim","lightsout"].includes(dark)||!Number.isInteger(size)||size<0||size>4||
    !modes.includes(mode)||!qualities.includes(quality)||
    ![stopGif,hideVideo,wifi,stay,suggest].every(x=>typeof x==="boolean"))throw Error();
  return {format,theme,dark,size,mode,quality,stopGif,hideVideo,wifi,stay,suggest};
}
export function Backup({lease,data,close}:{lease:Lease;data:Settings;close():void}){
  const c=useHacklet(),{prefs,restore}=useQuiet();
  const [raw,type]=useState(""),[note,report]=useState(""),[busy,wait]=useState(false);
  const {theme,dark,size}=readChoice();
  const {mode,quality,stopGif,hideVideo,wifi}=prefs;
  const text=JSON.stringify(portable(JSON.stringify({format:"x-settings-1",theme,dark,size,mode,quality,stopGif,hideVideo,wifi,
    stay:!!data.stay,suggest:!!data.suggest})));
  async function apply(){
    if(busy||lease.signal.aborted)return;
    let next;
    try{next=portable(raw);}catch{report("Invalid backup. Paste the complete settings text.");return;}
    wait(true);
    try{
      const {theme,dark,size,mode,quality,stopGif,hideVideo,wifi,stay,suggest}=next;
      await restore({mode,quality,stopGif,hideVideo,wifi});
      await save(c,lease,s=>({...s,stay,suggest}));
      if(lease.signal.aborted)return;
      localStorage.setItem("x.appearance",JSON.stringify({theme,dark,size}));
      window.dispatchEvent(new Event("x.appearance"));
      report("Settings restored.");type("");
    }catch{report("Some settings may not have been restored. Check them and try again.");}
    finally{wait(false);}
  }
  return <Panel title="Backup and restore" kind="sheet" close={close}><div className="ai">
    <h2>Backup and restore</h2>
    <p>Appearance, video and download preferences, Stay and watch and folder suggestions. No keys, provider details, account data or personal text.</p>
    <label>Current backup<textarea readOnly value={text} onFocus={e=>e.currentTarget.select()}/></label>
    <button className="row" onClick={()=>void c.share({text}).catch(()=>report("Copy the backup text instead."))}>Share settings text</button>
    <label>Paste backup<textarea value={raw} maxLength={2048} onChange={e=>type(e.target.value)}/></label>
    <button className="button primary" disabled={!raw||busy} onClick={()=>void apply()}>Restore settings</button>
    <p role="status">{note}</p><button className="row" onClick={close}>Close</button>
  </div></Panel>;
}
