import {waitForTarget} from "./queue";
import type { Boundary } from "../account/boundary";
import type { Hacklet } from "hacklet/sdk";
import type { Attempt, Driver, Journal } from "./journal";

type State={own:boolean;on:boolean|null};
const pause=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
const key=(a:Attempt)=>"post:"+a.target+":"+a.action;

export function installEngagement(client:Hacklet,journal:Journal,boundary:Boundary) {
  const primary=client.context("primary"), act=client.context("act");
  const selected=new WeakMap<Attempt,typeof primary>();
  async function inspect(a:Attempt,prepare=false) {
    const ticket=boundary.get().lease;
    if (!ticket || ticket.owner!==a.owner || !/^\d{1,20}$/.test(a.target)) return null;
    {
      if (prepare) {
        const path="/i/web/status/"+a.target;
        const warm=act.state.bound && !act.state.url?.includes("/compose/");
        await act.navigate("https://x.com"+path,{sameDocument:warm,mode:"replace"});
        await waitForTarget(act,'article a[href$="/status/'+a.target+'"]',ticket.signal);
        const generation=act.state.generation;
        if (!boundary.current(ticket)) return null;
        await act.invoke("bindViewer",{handle:ticket.handle,id:ticket.owner.slice(2)});
        const state=(await act.invoke<State>("postState",a)).value;
        return boundary.current(ticket) && generation===act.state.generation &&
          state?.own && state.on===!a.desired[a.action] ? {...a,fields:{},rejected:[]} : null;
      }
      const old=act.state.generation;
      await act.navigate("https://x.com/i/web/status/"+a.target);
      if (act.state.generation===old || !act.state.bound) {
        await new Promise<void>((resolve,reject)=>{
          const stop=act.subscribe(()=>{
            if (act.state.generation!==old && act.state.bound) {
              clearTimeout(timer); stop(); resolve();
            }
          });
          const timer=setTimeout(()=>{stop(); reject(new Error("No fresh document"));},8000);
        });
      }
      if (a.action==="delete") await act.wait({target:{css:'main,[role="main"]'},state:"attached"},10000);
      else await act.wait({target:{css:'article a[href$="/status/'+a.target+'"]'},state:"attached"},10000);
      if (a.action==="delete") await pause(5200);
      // X can redirect the status URL during hydration. Pin the document
      // immediately before the first evidence read, through viewer proof.
      const gen=act.state.generation;
      const current=()=>boundary.current(ticket) && act.state.generation===gen;
      if (old===gen || !current()) return null;
      // Hydration mounts the permalink before the actionable controls.
      // Poll only the read, never the mutation or a contradictory state.
      const until=Date.now()+3000;
      let state=(await act.invoke<State>("postState",a)).value;
      while (current() && state?.on==null && Date.now()<until && a.action!=="delete") {
        await pause(200);
        if (!current()) return null;
        state=(await act.invoke<State>("postState",a)).value;
      }
      client.debug("engagement.check",{matched:state?.on!=null,desired:state?.on===a.desired[a.action]});
      if (!current() || state?.on==null) return null;
      const evidence={...a,fields:{[a.action]:state.on},rejected:state.on===a.desired[a.action]?[]:[a.action]};
      if (state.own) return evidence;
      if (!ticket.handle) return null;
      await act.invoke("bindViewer",{handle:ticket.handle,id:ticket.owner.slice(2)});
      if (!current()) return null;
      const verified=(await act.invoke<State>("postState",a)).value;
      return current() && verified?.own && verified.on===state.on ? evidence : null;
    }
  }
  const validate:Driver["validate"]=async a=>(await (selected.get(a)??primary).invoke<Attempt>("locateEngagement",a)).value??null;
  const driver:Driver={
    async locate(a) {
      selected.set(a,primary);
      const local=await validate(a);
      // On a virtual timeline X can recycle the article between the
      // repost opener and confirmation. Prepare the stable permalink first.
      if (local && (a.action!=="repost" || primary.state.url?.split("?")[0].endsWith("/status/"+a.target))) return local;
      if (!await inspect(a,true)) return null;
      selected.set(a,act);
      return validate(a);
    },validate,
    async read(a) {
      const result=await inspect(a);
      if (result && boundary.get().lease?.owner===a.owner) {
        for (const receipt of await client.actions.lookup(a.owner,key(a))) {
          if (receipt.state!=="dispatching") await receipt.consume();
        }
      }
      return result;
    },
    async activate(a) {
      const ticket=boundary.get().lease;
      const owns=()=>!!ticket && boundary.current(ticket) && ticket.owner===a.owner;
      const ctx=selected.get(a)??primary;
      const outcome=await client.actions.perform(a.owner,key(a),!!a.desired[a.action],owns,async receipt=>{
        const generation=ctx.state.generation;
        const result=await ctx.invoke<{blocked:boolean}>("activateEngagement",{...a,receipt},{deadlineMs:9000});
        if (a.action==="repost" && (result.outcome==="failed" || result.outcome==="unknown") && owns() && generation===ctx.state.generation) {
          const cleanup=await ctx.invoke<{armed:boolean}>("cancelRepost",a);
          if (cleanup.value?.armed===false || cleanup.completedSteps===1)
            return {...a,fields:{},rejected:[a.action]};
        }
        if (result.value?.blocked || (result.outcome==="failed" && result.completedSteps===0))
          return {...a,fields:{},rejected:[a.action]};
        if (result.outcome!=="observed" || !owns() || generation!==ctx.state.generation) return null;
        const ack=await ctx.invoke<Record<string,boolean>>("engagementReceipt",a);
        client.debug("engagement.ack",ack.value??{missing:true});
        if (!owns() || generation!==ctx.state.generation) return null;
        if (ack.value?.rejected && !ack.value.inverse) return {...a,fields:{},rejected:[a.action]};
        if (!ack.value?.inverse) return null;
        // Scalar acknowledgements cannot identify a post. Verify each such
        // target in a fresh, independently owned document, one read at a time.
        if (!ack.value.targeted || ack.value.rejected) {
          const fresh=await inspect(a);
          if (!owns()) return null;
          if (fresh?.fields[a.action]!==a.desired[a.action])
            return ack.value.rejected && typeof fresh?.fields[a.action]==="boolean" ? {...a,fields:{},rejected:[a.action]} : null;
        }
        return {...a,fields:{[a.action]:a.desired[a.action]},rejected:[] as string[]};
      },result=>!result?"unknown":result.rejected?.length?"reject":"confirm");
      if (outcome.state==="reject") return {...a,fields:{},rejected:[a.action]};
      return outcome.state==="confirm" ? outcome.value??null : null;
    },
  };
  for (const action of ["like","repost","bookmark"]) journal.register(action,driver);
  return driver.read;
}
