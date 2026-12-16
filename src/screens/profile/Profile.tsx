import {chatIntent} from "../../shared/messages";
import {AccountActions,OptionEditors} from "./AccountActions";
import {Icon} from "../../ui/Icon";
import {UserRow} from "./UserRow";
import {ProfileLink} from "../../ui/Outside";
import {acquire,kept} from "../../data";

import {useContext} from "react";
import {RecoveryContext} from "../settings/Recovery";
import {Panel} from "../../sheets/Panel";
import {useToast} from "../../ui/feedback";
import {useEffect,useState} from "react";
import {useHacklet,useRouter} from "hacklet/sdk/react";
import type {Lease} from "../../account/boundary";
import {profileScope,type Person,type Profile} from "../../shared/profile";
import {Notice,Skeleton} from "../../ui/states";
import {FeedList,position} from "../../ui/FeedList";
import {blank} from "../../data/feed";
import {Timeline} from "../home/Timeline";
import "./profile.css";
const short=new Intl.NumberFormat("en",{notation:"compact",maximumFractionDigits:1});
const tabs:Record<string,string>={Posts:"",Replies:"/with_replies",Media:"/media",Highlights:"/highlights",Articles:"/articles",Likes:"/likes",Videos:"/videos",Reposts:"/reposts"};
const lists:Record<string,string>={"Verified followers":"verified_followers",Followers:"followers",Following:"following","Followers you know":"followers_you_follow"};
export function ProfileScreen({lease,path,list=false}:{lease:Lease;path:string;list?:boolean}) {
  const client=useHacklet();
  const {navigate}=useRouter();
  const journal=useContext(RecoveryContext)!;
  const {show}=useToast();
  const [menu,openMenu]=useState(false);
  const [options,setOptions]=useState<string[]>();
  const [confirm,ask]=useState(false);
  const [busy,work]=useState(false);
  const [unknown,lock]=useState(false);
  const filter=profileScope(path);
  const cached=filter?kept<Person,Profile>(lease,list?"people":"profile",filter):undefined;
  const [info,set]=useState<Profile|undefined>(cached?.value??undefined);
  const account=info?.handle;
  useEffect(()=>{
    if(!menu||!account)return;
    let live=true;
    const ctx=client.context("primary");
    const args={target:"profile:"+account.toLowerCase(),owner:lease.owner,handle:account};
    setOptions(undefined);
    const task=ctx.invoke("openOptions",args).then(async r=>r.outcome==="observed"?
      (await ctx.invoke<string[]>("optionList",args)).value??[]:[]).catch(()=>[]);
    void task.then(rows=>{if(live)setOptions(rows);});
    return ()=>{live=false;void task.then(()=>ctx.invoke("closeOptions",args)).catch(()=>{});};
  },[menu,account,lease,client]);
  const [rows,people]=useState<readonly Person[]>(cached?.items??[]);
  const [failed,fail]=useState(false);
  const [revision,refresh]=useState(0);
  const [memory]=useState(position);
  const [ready,loaded]=useState(!!cached?.items.length || !!cached?.complete),[paging,page]=useState(false),[ended,end]=useState(false),[moreError,miss]=useState(false);
  const [scope,scopeTo]=useState(path);
  if(scope!==path){
    scopeTo(path);people(cached?.items??[]);loaded(!!cached?.items.length || !!cached?.complete);end(false);miss(false);page(false);
    set(cached?.value??undefined);
  }
  const base="/"+path.split("/")[1];
  const go=(url:string)=>navigate({url,sameDocument:true});
  const retry=()=>{refresh(n=>n+1);void client.context("primary").reload().catch(()=>fail(true));};
  useEffect(()=>{
    if (!filter) return;
    fail(false);
    const store=acquire<Person,Profile>(client,lease,list?"people":"profile",filter);
    const route=client.context("primary").subscribe(()=>{if(client.context("primary").state.error)fail(true);});
    function read() {
      if (lease.signal.aborted) return;
      const value=store.getSnapshot();
      if (value.status==="error") fail(true);
      if (value.status!=="ready" || !store.watch.get().bound) return;
      if (list && (value.items.length || value.complete)) {
        people(value.items);loaded(true);end(value.complete || value.items.length>=160);
        page(false);miss(false);
      }
      else if (value.value?.handle?.toLowerCase()===base.slice(1).toLowerCase()) set(value.value);
      else return;
      fail(false);
    }
    const stop=store.subscribe(read);read();
    return ()=>{route();stop();store.close();};
  },[lease,client,filter,list,base,revision]);
  const loading=failed?<Notice title={list?"Couldn’t load accounts":"Couldn’t load this profile"}><button className="button secondary" onClick={retry}>Retry</button></Notice>:<Skeleton retry={retry} label="Loading profile"/>;
  if (list) return <>
    <div className="profile-tabs" role="tablist">{Object.entries(lists).map(([label,value])=><button key={value} role="tab" aria-selected={path.endsWith("/"+value)} onClick={()=>navigate({url:base+"/"+value,sameDocument:true,mode:"replace"})}>{label}</button>)}</div>
    {ready?<FeedList key={path} feed={{...blank<Person>(),rows,empty:!rows.length,end:ended,error:moreError?"more":undefined}} memory={memory}
      more={ended?undefined:async()=>{
        page(true);miss(false);
        try {
          const result=await client.context("primary").invoke<{blocked?:boolean}>("morePosts",{people:true,filter});
          if(result.outcome!=="observed" || result.value?.blocked)miss(true);
        }catch{miss(true);}finally{page(false);}
      }} refresh={retry} reveal={()=>{}} empty="No accounts" busy={paging}
      render={person=><UserRow person={person} lease={lease}/>}/>:loading}
  </>;
  if (!info || !filter) return loading;
  const own=lease.handle===info.handle.toLowerCase();
  const date=Date.parse(info.joined??"");
  async function change(event:Event,follow:boolean) {
    if (!info || busy) return;
    ask(false);work(true);
    const target=info.handle.toLowerCase();
    try {
    const previous=unknown && (await journal.list(lease)).find(a=>a.action==="follow" && a.target===target);
    const result=unknown?previous?await journal.check(lease,previous):"unknown":
      await journal.submit(event,lease,{action:"follow",target,desired:{follow}});
    if (lease.signal.aborted) return;
    lock(result==="unknown");
    if (result!=="observed") show({text:result==="unknown"?"Couldn’t confirm. Check before continuing.":"Couldn’t update this account."});
    } catch {lock(true);show({text:"Couldn’t confirm. Check before continuing."});}
    finally {work(false);}
  }
  const header=<section className="profile-head">
    <div className="cover">{info.banner&&<img decoding="async" loading="eager" width={600} height={200} alt="" src={info.banner} referrerPolicy="no-referrer"/>}</div>
    <div className="profile-summary">
      <div className="profile-actions">{info.avatar?<img decoding="async" loading="eager" width={82} height={82} alt="" src={info.avatar} referrerPolicy="no-referrer"/>:<span/>}
        <button className="icon-button" aria-label="Profile options" onClick={()=>openMenu(true)}><Icon name="more-h"/></button>
        {menu&&<Panel title="Profile options" kind="sheet" close={()=>openMenu(false)}>
          <button className="row" onClick={()=>void navigator.clipboard.writeText("https://x.com/"+info.handle).then(()=>{openMenu(false);show({text:"Link copied"});},()=>show({text:"Couldn’t copy link"}))}><Icon name="copy"/>Copy link</button>
          <button className="row" onClick={()=>void client.share({url:"https://x.com/"+info.handle}).catch(()=>show({text:"Couldn’t share profile"}))}><Icon name="share"/>Share profile</button>
          <button className="row" onClick={()=>{openMenu(false);navigate({url:base+"/lists",sameDocument:true,skipGuard:true});}}><Icon name="list"/>View Lists</button>
          {!own&&options&&<OptionEditors lease={lease} scope={"profile:"+info.handle.toLowerCase()} options={options} close={()=>openMenu(false)}/>}
          {!own && (options?<AccountActions handle={info.handle} lease={lease} scope={"profile:"+info.handle.toLowerCase()} options={options} close={()=>openMenu(false)}/>:<p role="status">Checking actions…</p>)}
        </Panel>}

        {!own&&<button className="icon-button" aria-label="Share profile" onClick={()=>void client.share({url:"https://x.com/"+info.handle}).catch(()=>show({text:"Couldn’t share profile"}))}><Icon name="share"/></button>}
      </div>
      <h2>{info.name}</h2><small>@{info.handle}</small>
      {info.bio && <p>{info.bio}</p>}
      <div className="profile-meta">
        {info.category&&<small><Icon name="briefcase" size={16}/>{info.category}</small>}
        {info.born&&<small><Icon name="person" size={16}/>{info.born}</small>}
        {info.link&&<small><Icon name="link" size={16}/><ProfileLink url={info.link} label={info.linkLabel}/></small>}
        {info.location&&<small><Icon name="pin" size={16}/>{info.location}</small>}
        {Number.isFinite(date)&&<small><Icon name="clock" size={16}/>Joined {new Date(date).toLocaleDateString("en",{month:"long",year:"numeric"})}</small>}
      </div>
      <div><button onClick={()=>go(base+"/following")}><b>{info.following!=null?short.format(info.following):null}</b> Following</button>
        <button onClick={()=>go(base+"/followers")}><b>{info.followers!=null?short.format(info.followers):null}</b> Followers</button></div>
      {!own&&<div className="profile-own">
        {!own&&<button className="button secondary" aria-label="Message" onClick={()=>{chatIntent.set(lease,{handle:info.handle});go("/i/chat/compose");}}>Message</button>}
        {!own && info.relationship==="Pending" && <small>Follow request pending</small>}
        {!own && (info.relationship==="Follow" || info.relationship==="Following" || unknown) &&
          <button className={"button "+(info.relationship==="Follow"?"primary":"secondary")} disabled={busy} onClick={e=>info.relationship==="Following"&&!unknown?ask(true):void change(e.nativeEvent,true)}>
            {busy?"Updating…":unknown?"Check":info.relationship}</button>}
        {confirm && <Panel kind="dialog" title="Unfollow" close={()=>ask(false)}><h2>Unfollow @{info.handle}?</h2>
          <button className="row" onClick={e=>void change(e.nativeEvent,false)}>Unfollow</button><button className="row" onClick={()=>ask(false)}>Cancel</button></Panel>}</div>}
      {own&&<div className="profile-own"><button className="button secondary" onClick={()=>void client.share({url:"https://x.com/"+info.handle}).catch(()=>show({text:"Couldn’t share profile"}))}>Share</button>
        <button className="button secondary" onClick={()=>go("/settings/profile")}>Edit profile</button></div>}
    </div>
    <div className="profile-tabs" role="tablist">{[...new Set(info.tabs.length?info.tabs:["Posts","Replies","Media"])].filter(t=>Object.hasOwn(tabs,t)).map(label=>
      <button key={label} aria-label={label} role="tab" aria-selected={path===base+tabs[label]} onClick={()=>navigate({url:base+tabs[label],sameDocument:true,mode:"replace"})}>{label==="Replies"?<Icon name="reply"/>:label==="Media"?<Icon name="image"/>:label==="Likes"?<Icon name="like"/>:label==="Reposts"?<Icon name="repost"/>:label}</button>)}</div>
  </section>;
  if (info.state) return <div className="feed">{header}<Notice title={info.state}/></div>;
  return <Timeline empty={path.endsWith("/media")?"No media to show":undefined} surface={filter} header={header}/>;
}
