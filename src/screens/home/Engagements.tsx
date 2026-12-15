import {useRouter} from "hacklet/sdk/react";
import type {Lease} from "../../account/boundary";
import {postList} from "../../shared/sections";
import {Notice} from "../../ui/states";
import {Sections} from "../sections/Sections";
import {Timeline} from "./Timeline";

export function Engagements({path,lease}:{path:string;lease:Lease}){
  const list=postList(path);
  const {navigate}=useRouter();
  if(!list || (list.kind==="likes"&&lease.owner!=="x_handle_"+list.handle))return <Notice title="Post activity unavailable"/>;
  const own=lease.owner==="x_handle_"+list.handle;
  const tabs=<div className="timelines" role="tablist">
    {Object.entries({quotes:"Quotes",retweets:"Reposts",...(own?{likes:"Likes"}:{})}).map(([kind,label])=>
      <button key={kind} role="tab" aria-selected={list.kind===kind} onClick={()=>navigate({url:path.slice(0,path.lastIndexOf("/")+1)+kind,sameDocument:true,mode:"replace"})}>{label}</button>)}
  </div>;
  if(list.kind==="quotes"||list.kind==="hidden")return <Timeline surface={list.key} header={list.kind==="quotes"?tabs:<></>} empty={list.kind==="quotes"?"No quotes yet":"No hidden replies"}/>;
  return <>{list.kind!=="history"&&tabs}<Sections path={path} lease={lease}/></>;
}
