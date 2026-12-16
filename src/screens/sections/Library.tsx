import {Collection} from "./Collection";
import {WebsiteCue} from "../../ui/states";
import {KeepScreen,pendingImport} from "../keep/Keep";
import {useState} from "react";
import {useRouter} from "hacklet/sdk/react";
import {historyKey} from "../../shared/sections";
import type {Lease} from "../../account/boundary";
import {Timeline} from "../home/Timeline";
import {Sections} from "./Sections";

const kept=new WeakSet<Lease>();
export function Library({lease,path}:{lease:Lease;path:string}) {
  const {navigate,viewWebsite,state}=useRouter();
  const manage=(label:string)=><button className="row" onClick={()=>{
    if(!lease.signal.aborted&&new URL(state.contexts.primary.url??"https://x.com").pathname===path)viewWebsite("primary");
  }}>{label} <WebsiteCue/></button>;
  const go=(url:string)=>navigate({url,sameDocument:true,mode:"replace"});
  const [term,search]=useState("");
  const [local,select]=useState(kept.has(lease)||pendingImport.has(lease));
  function show(on:boolean){select(on);if(on)kept.add(lease);else kept.delete(lease);}
  const key=historyKey(path);
  if(key==="history-bookmarks" && pendingImport.has(lease) && !local)show(true);
  const tabs=(items:Record<string,string>)=><div className="timelines" role="tablist">{Object.entries(items).map(([label,url])=>
    <button key={label} role="tab" aria-selected={path===url || path==="/i/bookmarks"&&label==="Bookmarks"} onClick={()=>go(url)}>{label}</button>)}</div>;
  if (key) return <>
    <div className="timelines" role="tablist">
      <button role="tab" aria-selected={!local&&key==="history-bookmarks"} onClick={()=>{show(false);if(key!=="history-bookmarks")go("/i/history");}}>Bookmarks</button>
      <button role="tab" aria-selected={!local&&key==="history-likes"} onClick={()=>{show(false);if(key!=="history-likes")go("/i/history/likes");}}>Likes</button>
      <button role="tab" aria-selected={local} onClick={()=>show(true)}>Keep</button>
    </div>
    {local?<KeepScreen key={lease.generation} lease={lease} history={key==="history-bookmarks"}/>:<>
    <div className="search-entry"><form onSubmit={e=>e.preventDefault()}>
      <input type="search" aria-label="Search loaded posts" placeholder="Search loaded posts" value={term} onChange={e=>search(e.target.value)}/>
    </form></div>
    <Timeline surface={key} search={term} header={<></>} empty={key==="history-likes"?"No likes yet":"Save posts for later"}/></>}
  </>;
  if (/^\/\w{1,15}\/lists(?:\/memberships)?$/.test(path)) {
    const base=path.split("/memberships")[0];
    return <>{base.toLowerCase()==="/"+lease.handle?.toLowerCase()+"/lists"&&path===base&&
      <button className="row" onClick={()=>navigate({url:"/i/lists/create",sameDocument:true})}>Create List</button>}
      {tabs({Lists:base,"Member of":base+"/memberships"})}<Sections key={path} path={path} lease={lease}/></>;
  }
  const list=path.match(/^\/i\/lists\/(\d{1,20})(?:\/(members|followers))?$/);
  if (!list) return manage(path==="/i/lists/create"?"Create List on X":"Manage List on X");
  const base="/i/lists/"+list[1];
  return <>
    {base===path&&<Collection key={path} lease={lease} path={path}/>}
    {manage(list[2]==="members"?"Manage members on X":"List options on X")}
    {tabs({Posts:base,Members:base+"/members",Followers:base+"/followers"})}
    {list[2]?<Sections key={path} path={path} lease={lease}/>:<Timeline surface={"list-"+list[1]} header={<></>} empty="No posts in this List"/>}
  </>;
}
