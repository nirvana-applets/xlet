import {useContext,useEffect,useState} from "react";
import {useRouterActions} from "hacklet/sdk/react";
import type {Lease} from "../../account/boundary";
import type {Person} from "../../shared/profile";
import {Icon} from "../../ui/Icon";
import {useToast} from "../../ui/feedback";
import {RecoveryContext} from "../settings/Recovery";
import {Panel} from "../../sheets/Panel";

export function FollowButton({lease,handle,following}:{lease:Lease;handle:string;following:boolean}) {
  const journal=useContext(RecoveryContext)!;
  const {show}=useToast();
  const [busy,setBusy]=useState(false),[confirm,ask]=useState(false);
  const [unknown,check]=useState(false);
  const [on,set]=useState(following);
  const target=handle.toLowerCase();
  useEffect(()=>set(following),[target,following]);
  if (!lease.handle || target===lease.handle || !/^\w{1,15}$/.test(target)) return null;
  async function change(event:Event) {
    if(busy || lease.signal.aborted)return;
    ask(false);setBusy(true);
    try {
      const prior=(await journal.list(lease)).find(a=>a.action==="follow" && a.target===target);
      const result=prior?await journal.check(lease,prior):unknown?"cancelled":
        await journal.submit(event,lease,{action:"follow",target,desired:{follow:!on}});
      if(lease.signal.aborted)return;
      check(result==="unknown");
      if(result==="observed")set(prior?!!prior.desired.follow:!on);
      else if(result==="failed"&&prior)set(!prior.desired.follow);
      else show({text:result==="unknown"?"Couldn’t confirm. Check before continuing.":"Couldn’t update this account."});
    } finally {setBusy(false);}
  }
  return <><button disabled={busy} className={"button follow-pill "+(on?"secondary":"primary")}
    onClick={e=>on&&!unknown?ask(true):void change(e.nativeEvent)}>{busy?"Updating…":unknown?"Check":on?"Following":"Follow"}</button>
    {confirm&&<Panel kind="dialog" title="Unfollow" close={()=>ask(false)}>
      <h2>Unfollow @{handle}?</h2>
      <button className="row" onClick={e=>void change(e.nativeEvent)}>Unfollow</button>
      <button className="row" onClick={()=>ask(false)}>Cancel</button>
    </Panel>}</>;
}
export function UserRow({person,lease}:{person:Person;lease:Lease}) {
  const {navigate}=useRouterActions();
  return <div className="user-line">
    <button className="row" onClick={()=>navigate({url:"/"+person.handle,sameDocument:true})}>
      {person.avatar?<img loading="lazy" decoding="async" className="portrait" src={person.avatar} alt="" referrerPolicy="no-referrer"/>:<Icon name="person"/>}
      <span><b>{person.name}{person.verified&&<Icon name="verified" size={16}/>}</b><small>@{person.handle}</small>{person.bio&&<span>{person.bio}</span>}</span>
    </button>
    {person.isFollowing!=null&&<FollowButton lease={lease} handle={person.handle} following={person.isFollowing}/>}
  </div>;
}
