import type {Hacklet} from "hacklet/sdk";
import type {Boundary} from "../account/boundary";
import type {Attempt,Journal} from "./journal";
export function installSettings(client:Hacklet,journal:Journal,boundary:Boundary) {
  const ctx=client.context("primary");
  const locate=async(a:Attempt)=>(await ctx.invoke<Attempt>("settingLocate",a)).value??null;
  const sent=new Map<string,number>();
  boundary.register("setting-proofs",{clear:()=>sent.clear()});
  ctx.subscribe(()=>{
    for (const [id,generation] of sent) if (generation!==ctx.state.generation) sent.delete(id);
  });
  async function read(a:Attempt){
    const lease=boundary.get().lease;
    if (!lease || lease.owner!==a.owner || new URL(ctx.state.url??"https://x.com").pathname!=="/settings/"+(a.target.includes(".")?a.target.split(".")[0]:"accessibility")) return null;
    // A check on a later, independently verified document must not
    // reload it again. X hides the account menu behind Settings on reload.
    const generation=sent.get(a.id);
    if (generation===ctx.state.generation) await ctx.reload();
    if (generation!==ctx.state.generation) sent.delete(a.id);
    for(let i=0;i<16 && boundary.current(lease);i++){
      await new Promise(resolve=>setTimeout(resolve,500));
      if(ctx.state.generation===generation || !boundary.current(lease)) continue;
      const proof=await ctx.invoke<Attempt & {fields:{enabled:boolean}}>("settingRead",a).catch(()=>null);
      if (proof?.value?.owner!==a.owner || proof.value.target!==a.target || proof.value.id!==a.id ||
        proof.value.fields.enabled!==a.desired.enabled || !boundary.current(lease)) continue;
      for(const saved of await client.actions.lookup(a.owner,"setting:"+a.target)) {
        if (!boundary.current(lease) || saved.state==="dispatching" || saved.desired!==a.desired.enabled) return null;
        await saved.consume();
      }
      sent.delete(a.id);
      return proof.value;
    }
    return null;
  }
  journal.register("setting",{locate,validate:locate,read,async activate(a){
    const lease=boundary.get().lease;
    if (!lease || lease.owner!==a.owner) return null;
    const result=await client.actions.perform(a.owner,"setting:"+a.target,!!a.desired.enabled,()=>boundary.current(lease),async receipt=>{
      sent.set(a.id,ctx.state.generation);
      const r=await ctx.invoke<{blocked?:boolean}>("settingChange",{...a,receipt}).catch(error=>{
        // Keep this generation excluded until the document changes.
        if (ctx.state.generation!==sent.get(a.id)) sent.delete(a.id);
        throw error;
      });
      if(r.value?.blocked || (r.outcome==="failed" && !r.completedSteps)) {sent.delete(a.id);return "reject";}
      return "unknown";
    },state=>state);
    return result.state==="reject"?{...a,fields:{},rejected:["enabled"]}:read(a);
  }});
}
