import type { Hacklet } from "hacklet/sdk";
import type { Boundary,Lease } from "../account/boundary";
import type { Attempt, Driver, Journal } from "./journal";

// A retained profile or search result can outlive X’s deletion acknowledgement.
const removed=new WeakMap<Lease,Set<string>>();
export function wasDeleted(lease:Lease,id:string){
  return removed.get(lease)?.has(id)??false;
}
function forgetPost(lease:Lease,id:string){
  const ids=removed.get(lease)??new Set<string>();
  if(ids.size>=256)ids.delete(ids.values().next().value!);
  ids.add(id);
  removed.set(lease,ids);
}
export const reportChoices=new WeakMap<Lease,string[]>();
export const menuScopes=new WeakMap<Lease,Map<string,string>>();
export function installOptions(client:Hacklet,journal:Journal,boundary:Boundary,verifyPost:Driver["read"]) {
  const ctx=client.context("primary");
  async function membership(a:Attempt){
    const item=(await ctx.invoke<Attempt & {on?:boolean}>("collectionRead",a)).value;
    if(item?.owner!==a.owner||item.target!==a.target||item.id!==a.id||typeof item.on!=="boolean")return null;
    return {...a,fields:{member:item.on}};
  }
  const before:Driver["locate"]=async a=>(await membership(a))?.fields.member===!a.desired.member?a:null;
  journal.register("membership",{locate:before,validate:before,async read(a){
    const lease=boundary.get().lease;
    const result=await membership(a);
    if(!lease||lease.owner!==a.owner||!boundary.current(lease)||result?.fields.member!==a.desired.member)return null;
    for(const saved of await client.actions.lookup(a.owner,"membership:"+a.target)){
      if(!boundary.current(lease)||saved.state==="dispatching"||saved.desired!==a.desired.member)return null;
      await saved.consume();
    }
    return result;
  },async activate(a){
    const lease=boundary.get().lease;
    const owns=()=>!!lease&&boundary.current(lease)&&lease.owner===a.owner;
    const result=await client.actions.perform(a.owner,"membership:"+a.target,!!a.desired.member,owns,async receipt=>{
      const r=await ctx.invoke<{blocked?:boolean}>("collectionChange",{...a,receipt});
      if(r.value?.blocked||r.outcome==="failed"&&!r.completedSteps)return "reject";
      return owns()&&r.outcome==="observed"&&(await membership(a))?.fields.member===a.desired.member?"confirm":"unknown";
    },s=>s);
    return result.state==="confirm"?{...a,fields:a.desired}:result.state==="reject"?{...a,fields:{},rejected:["member"]}:null;
  }});
  const reportLocate:Driver["locate"]=async a=>(await ctx.invoke<Attempt>("readReport",a)).value??null;
  journal.register("report",{
    locate:reportLocate,validate:reportLocate,
    async activate(a){
      const lease=boundary.get().lease;
      const labels=lease && reportChoices.get(lease);
      if(!lease || !labels)return null;
      const owns=()=>boundary.current(lease) && lease.owner===a.owner;
      const result=await client.actions.perform(a.owner,"report:"+a.target,true,owns,async receipt=>{
        const r=await ctx.invoke<{blocked:boolean}>("submitReport",{...a,receipt,labels},{deadlineMs:10000});
        if(!owns())return "unknown";
        if(r.value?.blocked)return "reject";
        return r.outcome==="observed" && r.completedSteps===2?"confirm":"unknown";
      },state=>state);
      return result.state==="unknown"?null:{...a,fields:a.desired,rejected:result.state==="reject"?["index"]:[]};
    },
    async read(){return null;},
  });
  const scope=(a:Attempt)=>{
    const lease=boundary.get().lease;
    return lease && lease.owner===a.owner?menuScopes.get(lease)?.get(a.target):undefined;
  };
  const social:Driver["locate"]=async a=>(await ctx.invoke<Attempt>("socialLocate",{...a,scope:scope(a)})).value??null;
  for (const action of ["mute","block","menuFollow"]) journal.register(action,{
    locate:social,validate:social,
    async activate(a) {
      const lease=boundary.get().lease;
      const owns=()=>!!lease && boundary.current(lease) && lease.owner===a.owner;
      const result=await client.actions.perform(a.owner,action+":"+a.target,!!a.desired[action],owns,async receipt=>{
        const r=await ctx.invoke<{blocked:boolean}>("socialChange",{...a,scope:scope(a),receipt},{deadlineMs:9000});
        if(!owns())return "unknown";
        if(r.value?.blocked || (r.outcome==="failed" && !r.completedSteps))return "reject";
        return r.outcome==="observed"?"confirm":"unknown";
      },state=>state);
      return result.state==="unknown"?null:{...a,fields:a.desired,rejected:result.state==="reject"?[action]:[]};
    },
    async read(a) {
      const target=scope(a);
      if (!target) return null;
      const options=(await ctx.invoke<string[]>("optionList",{...a,target})).value;
      const verb=action==="menuFollow"?"follow":action;
      if (!options || options.includes(verb)===options.includes("un"+verb))return null;
      const on=options.includes("un"+verb);
      return {...a,fields:{[action]:on},rejected:on===a.desired[action]?[]:[action]};
    },
  });
  const locate:Driver["locate"]=async a=>(await ctx.invoke<Attempt>("locateOption",a)).value??null;
  const driver:Driver={
    locate,validate:locate,
    async activate(a) {
      const lease=boundary.get().lease;
      const owns=()=>!!lease && boundary.current(lease) && lease.owner===a.owner;
      const result=await client.actions.perform(a.owner,"post:"+a.target+":"+a.action,true,owns,async receipt=>{
        const response=await ctx.invoke<{blocked?:boolean}>("activateOption",{...a,receipt},{deadlineMs:8500});
        client.debug("post.option",{steps:response.completedSteps??0,observed:response.outcome==="observed"});
        if (response.value?.blocked || (response.outcome==="failed" && response.completedSteps===0)) return "reject";
        if (!owns()) return "unknown";
        if (response.outcome==="observed") return "confirm";
        if (a.action==="delete" && response.completedSteps===2) {
          const check=await verifyPost(a);
          if (owns() && check?.fields.delete===true) return "confirm";
        }
        return "unknown";
      },state=>state);
      if (result.state==="reject") return {...a,fields:{},rejected:[a.action]};
      if (result.state==="confirm"){
        if(a.action==="delete" && lease && owns())forgetPost(lease,a.target);
        return {...a,fields:{[a.action]:true}};
      }
      return null;
    },
    async read(a) {
      if (a.action==="delete"){
        const lease=boundary.get().lease,proof=await verifyPost(a);
        if(lease && lease.owner===a.owner && boundary.current(lease) && proof?.fields.delete===true)forgetPost(lease,a.target);
        return proof;
      }
      const options=(await ctx.invoke<string[]>("optionList",a)).value;
      if (!options?.includes(a.action==="pin"?"unpin":"pin")) return null;
      return {...a,fields:{[a.action]:true}};
    },
  };
  for (const key of ["delete","pin","unpin"]) journal.register(key,driver);
}
