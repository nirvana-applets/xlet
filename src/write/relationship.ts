import {names,type Changes} from "../shared/edit";
import type {Hacklet} from "hacklet/sdk";
import type {Boundary,Lease} from "../account/boundary";
import type {Attempt,Driver,Journal} from "./journal";
export const bioEdits=new WeakMap<Lease,Changes>();
export function installRelationship(client:Hacklet,journal:Journal,boundary:Boundary) {
  const ctx=client.context("primary");
  const locate:Driver["locate"]=async a=>(await ctx.invoke<Attempt>("relationshipLocate",a)).value??null;
  const read:Driver["read"]=async a=>{
    const lease=boundary.get().lease;
    if (lease?.owner!==a.owner || !/^\w{1,15}$/.test(a.target)) return null;
    const result=await ctx.invoke<Attempt & {bodyMatched?:boolean;fields:{follow:boolean};rejected:string[]}>("relationshipRead",a);
    if (!boundary.current(lease) || !result.value || result.value.owner!==a.owner ||
        result.value.id!==a.id || result.value.target!==a.target) return null;
    client.debug("follow.ack",{targeted:!!result.value.bodyMatched,inverse:!result.value.rejected.length});
    for (const receipt of await client.actions.lookup(a.owner,"follow:"+a.target)) {
      if (!boundary.current(lease) || receipt.state==="dispatching") return null;
      await receipt.consume();
    }
    return boundary.current(lease)?result.value:null;
  };
  const edit:Driver["locate"]=async a=>{
    const lease=boundary.get().lease;
    const input=lease && bioEdits.get(lease);
    if (!input) return null;
    return (await ctx.invoke<Attempt>("editLocate",{...a,original:input.original,value:input.value})).value??null;
  };
  journal.register("bio",{locate:edit,validate:edit,read:async a=>(await ctx.invoke<Attempt & {fields:{bio:boolean}}>("editReceipt",a)).value??null,async activate(a) {
    const lease=boundary.get().lease;
    const input=lease && bioEdits.get(lease);
    if (!lease || !input) return null;
    const result=await client.actions.perform(a.owner,"profile:bio",true,()=>boundary.current(lease),async receipt=>{
      const r=await ctx.invoke<{blocked?:boolean}>("editSave",{...a,original:input.original,value:input.value,receipt},{deadlineMs:10000});
      if (r.value?.blocked || (r.outcome==="failed" && (r.completedSteps??0)<=names.filter(k=>input.original[k]!==input.value[k]).length)) return "reject";
      return r.outcome==="observed"?"confirm":"unknown";
    },state=>state);
    return result.state==="unknown"?null:{...a,fields:{bio:true},rejected:result.state==="reject"?["bio"]:[]};
  }});
  journal.register("follow",{locate,validate:locate,read,async activate(a) {
    const lease=boundary.get().lease;
    const owns=()=>!!lease && boundary.current(lease) && lease.owner===a.owner;
    // Older builds settled the applet journal but left the host receipt.
    // Resolve that earlier decision only if its state is proved on this profile.
    for (const prior of await client.actions.lookup(a.owner,"follow:"+a.target)) {
      if (!owns() || prior.state==="dispatching" || prior.desired===a.desired.follow) return null;
      const proof=await ctx.invoke<{fields:{follow:boolean};owner:string;target:string}>("relationshipRead",a);
      if (!owns() || proof.value?.owner!==a.owner || proof.value.target!==a.target ||
          proof.value.fields.follow!==prior.desired) return null;
      await prior.consume();
    }
    const result=await client.actions.perform(a.owner,"follow:"+a.target,!!a.desired.follow,owns,async receipt=>{
      const r=await ctx.invoke<{blocked?:boolean}>("relationshipChange",{...a,receipt});
      if (r.value?.blocked || (r.outcome==="failed" && !r.completedSteps)) return "reject";
      return r.outcome==="observed"?"confirm":"unknown";
    },state=>state);
    if (result.state==="reject") return {...a,fields:{},rejected:["follow"]};
    return result.state==="confirm"?read(a):null;
  }});
}
