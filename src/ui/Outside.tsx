import {useState} from "react";
import {useHacklet,useRouterActions} from "hacklet/sdk/react";
import {Panel} from "../sheets/Panel";
import {useToast} from "./feedback";
import type {Hacklet} from "hacklet/sdk";
export async function openBrowser(client:Hacklet,url:string){
  if (!URL.canParse(url)) return false;
  const target=new URL(url);
  if(!/^https?:$/.test(target.protocol)||target.username||target.password||target.origin==="https://x.com")return false;
  try {return "opened" in await client.browser.open({url:target.href});}
  catch{return false;}
}

export function ProfileLink({url,label}:{url:string;label?:string}) {
  const client=useHacklet();
  const {navigate}=useRouterActions();
  const {show}=useToast();
  const [fallback,set]=useState(false);
  if (!URL.canParse(url)) return null;
  const target=new URL(url);
  if (!/^https?:$/.test(target.protocol) || target.username || target.password) return null;
  return <><button className="lk" onClick={()=>{
    if (target.origin==="https://x.com") navigate({url:target.href});
    else void openBrowser(client,url).then(ok=>set(!ok));
  }}>{target.hostname==="t.co"?(label&&!label.includes("t.co/")?label:"Website"):target.host+target.pathname.replace(/\/$/,"")}</button>
  {fallback&&<Panel kind="sheet" title="Outside link" close={()=>set(false)}>
    <p>Browser unavailable</p>
    <button className="row" onClick={()=>void navigator.clipboard.writeText(url).then(()=>set(false),()=>show({text:"Couldn’t copy link"}))}>Copy link</button>
    <button className="row" onClick={()=>void client.share({url}).catch(()=>show({text:"Couldn’t share link"}))}>Share</button>
  </Panel>}</>;
}
