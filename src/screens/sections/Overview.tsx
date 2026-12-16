import {Collection} from "./Collection";
import {WebsiteCue} from "../../ui/states";
import {useRouter} from "hacklet/sdk/react";
import type {Lease} from "../../account/boundary";
import {Sections} from "./Sections";
import {Timeline} from "../home/Timeline";

export function Overview({path,lease}:{path:string;lease:Lease}) {
  const {navigate,viewWebsite}=useRouter();
  const match=path.match(/^\/i\/communities\/(\d{1,20})(?:\/(about|members))?$/);
  if (path==="/i/premium_sign_up" || path==="/i/communities/suggested") return <>
    <h2 style={{paddingInline:"var(--edge)"}}>{path.endsWith("suggested")?"Explore Communities":"Plans and benefits"}</h2>
    <Sections key={path} path={path} lease={lease}/>
  </>;
  if (!match) return <button className="row" onClick={()=>viewWebsite("primary")}>Continue on X <WebsiteCue/></button>;
  const base="/i/communities/"+match[1];
  return <>
    {base===path&&<Collection key={path} lease={lease} path={path}/>}
    <button className="row" onClick={()=>{if(!lease.signal.aborted)viewWebsite("primary");}}>Manage membership on X <WebsiteCue/></button>
    <div className="timelines" role="tablist">{["Posts","About","Members"].map(label=>{
      const url=base+(label==="Posts"?"":"/"+label.toLowerCase());
      return <button key={url} role="tab" aria-selected={url===path} onClick={()=>navigate({url,sameDocument:true})}>{label}</button>;
    })}</div>
    {match[2]?<Sections key={path} path={path} lease={lease}/>:<Timeline key={path} surface={"community-"+match[1]} header={<></>} empty="No posts yet"/>}
  </>;
}
