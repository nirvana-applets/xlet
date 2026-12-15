import type { Hacklet } from "hacklet/sdk";
import type { Boundary } from "../account/boundary";
import type { Attempt, Driver, Journal } from "./journal";

export function installOptions(client:Hacklet,journal:Journal,boundary:Boundary,verifyPost:Driver["read"]) {
  const ctx=client.context("primary");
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
      if (result.state==="confirm") return {...a,fields:{[a.action]:true}};
      return null;
    },
    async read(a) {
      if (a.action==="delete") return verifyPost(a);
      const options=(await ctx.invoke<string[]>("optionList",a)).value;
      if (!options?.includes(a.action==="pin"?"unpin":"pin")) return null;
      return {...a,fields:{[a.action]:true}};
    },
  };
  for (const key of ["delete","pin","unpin"]) journal.register(key,driver);
}
