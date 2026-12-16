import {digest} from "../shared/digest";
import {serial,waitForTarget} from "./queue";
import type {Hacklet,PickedFile} from "hacklet/sdk";
import type {Lease,Boundary} from "../account/boundary";
import type {Attempt,Driver,Journal} from "./journal";
import type {Post} from "../shared/post";
type Kind="post"|"reply"|"quote";
type Draft={replyRule?:string;poll?:string[];duration?:number[];thread:string[];action:Kind;target:string;text:string;files:readonly PickedFile[]};
const drafts=new WeakMap<Lease,Draft>();
const results=new WeakMap<Lease,string>();
const targets=new WeakMap<Lease,{action:Kind;post:Post}>();
export function setTarget(lease:Lease,action:Kind,post?:Post) {
  if (post) targets.set(lease,{action,post});
  else targets.delete(lease);
}
export const targetFor=(lease:Lease)=>targets.get(lease);
const pause=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
const field='[role="dialog"] textarea:not([aria-hidden=true]),[role="dialog"] [contenteditable=true][role=textbox]';
export function prepareComposer(client:Hacklet,lease:Lease,action:Kind,target:string) {
  return serial(()=>prepare(client,lease,action,target));
}
async function prepare(client:Hacklet,lease:Lease,action:Kind,target:string) {
  if(lease.signal.aborted)throw Error("Account changed");
  const ctx=client.context("act");
  const a={action,target,owner:lease.owner};
  if (!ctx.state.bound || /\/compose\//.test(ctx.state.url??"") ||
      (await ctx.invoke<{dialog:number}>("composeOwner",a)).value?.dialog) {
    const old=ctx.state.generation;
    await ctx.navigate("https://x.com/home");
    const deadline=Date.now()+10000;
    while (!ctx.state.bound || old===ctx.state.generation) {
      if (lease.signal.aborted || Date.now()>=deadline) throw Error("Editor unavailable");
      await pause(100);
    }
    await waitForTarget(ctx,'a[href="/compose/post"],button[aria-label="Post"],article',lease.signal);
  }
  let gen=ctx.state.generation;
  const verify=()=>{if (lease.signal.aborted || gen!==ctx.state.generation) throw Error("Account changed");};
  verify();
  if (lease.handle) await ctx.invoke("bindViewer",{handle:lease.handle,id:lease.owner.slice(2)});
  verify();
  const owner=await ctx.invoke<{verified:boolean;links:number;buttons:number}>("composeOwner",a);
  client.debug("compose.owner",owner.value??{missing:true});
  if (!owner.value?.verified) throw Error("Viewer unavailable");
  async function bindDestination(){
    if(lease.signal.aborted) throw Error("Account changed");
    gen=ctx.state.generation;
    if(lease.handle)await ctx.invoke("bindViewer",{handle:lease.handle,id:lease.owner.slice(2)});
    verify();
  }
  if (action==="post") {
    await ctx.navigate("https://x.com/compose/post",{sameDocument:true});
    await waitForTarget(ctx,field,lease.signal);
    await bindDestination();
    const proof=await ctx.invoke<{verified:boolean}>("composeOwner",a);
    client.debug("compose.editor",proof.value??{missing:true});
    verify();
    if (!proof.value?.verified || (proof.value as {fields?:number}).fields!==1) throw Error("Viewer unavailable");
    return gen;
  } else {
    if (!/^\d{1,20}$/.test(target)) throw Error("Invalid target");
    const handle=targetFor(lease)?.post.author.handle;
    if (!handle || !/^\w{1,15}$/.test(handle)) throw Error("Invalid author");
    await ctx.navigate("https://x.com/"+handle+"/status/"+target,{sameDocument:true});
    await ctx.wait({target:{css:'article a[href$="/status/'+target+'"]'},state:"attached"},10000);
    await bindDestination();
  }
  const result=await ctx.invoke<{blocked?:boolean}>("composeOpen",a);
  verify();
  client.debug("compose.open",{blocked:!!result.value?.blocked,steps:result.completedSteps??0,observed:result.outcome==="observed"});
  if (result.outcome!=="observed" || result.value?.blocked) throw Error("Editor unavailable");
  return gen;
}
export async function sendDraft(journal:Journal,event:Event,lease:Lease,draft:Draft) {
  if (drafts.has(lease)) return {result:"cancelled"};
  drafts.set(lease,draft);
  results.delete(lease);
  try {
    const result=await journal.submit(event,lease,{action:draft.action,target:draft.target,desired:{sent:true},contentDigest:draft.thread.length?(await Promise.all([draft.text,...draft.thread].map(digest))).join("."):await digest(draft.poll?JSON.stringify([draft.text,draft.poll]):draft.text)});
    return {result,id:results.get(lease)};
  } finally {drafts.delete(lease);}
}
export function installCompose(client:Hacklet,journal:Journal,boundary:Boundary) {
  const ctx=client.context("act");
  const payload=(a:Attempt)=>{
    const lease=boundary.get().lease;
    const draft=lease && drafts.get(lease);
    return draft && lease?.owner===a.owner && draft.target===a.target && draft.action===a.action?
      {...a,replyRule:draft.replyRule,text:draft.text,poll:draft.poll,duration:draft.duration,thread:draft.thread,files:draft.files.length}:null;
  };
  const validate:Driver["validate"]=async a=>{
    const input=payload(a);
    if (!input) return null;
    return (await ctx.invoke<Attempt>("composeLocate",input)).value??null;
  };
  const read:Driver["read"]=async a=>{
    const lease=boundary.get().lease;
    if (lease?.owner!==a.owner) return null;
    const receipt=async()=>(await ctx.invoke<string>("composeReceipt",a)).value;
    let id=await receipt().catch(()=>null);
    if (!id && (!drafts.has(lease) || a.contentDigest?.includes(".")) && lease.handle && (a.contentDigest || a.postId)) {
      if(!boundary.current(lease))return null;
      const path=a.postId?"/i/web/status/"+a.postId:"/"+lease.handle+(a.action==="reply"?"/with_replies":"");
      const old=ctx.state.generation;
      await ctx.navigate("https://x.com"+path);
      const deadline=Date.now()+12000;
      while(boundary.current(lease) && Date.now()<deadline) {
        if(ctx.state.bound && ctx.state.generation!==old){
          id=await receipt().catch(()=>null);
          if(id)break;
        }
        await pause(250);
      }
    }
    if (!id || !/^\d{1,20}$/.test(id) || !boundary.current(lease)) return null;
    const evidence=await ctx.invoke<boolean>("composeEvidence",a).catch(()=>null);
    client.debug("compose.ack",{targeted:evidence?.value===true});
    await journal.recordPost(lease,a,id);
    results.set(lease,id);
    return {...a,fields:{sent:true}};
  };
  const driver:Driver={
    async locate(a) {
      const input=payload(a),lease=boundary.get().lease;
      if (!input || !lease) return null;
      const files=drafts.get(lease)!.files;
      const gen=ctx.state.generation;
      const current=()=>boundary.current(lease) && gen===ctx.state.generation;
      if (!(await ctx.invoke<{verified:boolean}>("composeOwner",a)).value?.verified || !current()) return null;
      if (input.text) await ctx.fill({css:field,strict:true},input.text);
      if(input.poll || input.thread.length){
        if(!current() || files.length || a.action!=="post")return null;
        const kind=input.poll?"poll":"thread";
        const result=await ctx.invoke<{blocked:boolean}>("composeExtras",{...input,kind});
        if(!current())return null;
        if(result.value?.blocked || result.outcome!=="observed"){
          client.debug("compose.tools",(await ctx.invoke<Record<string,number>>("composeOwner",a)).value??{});
          return null;
        }
        if(input.poll){
          const css='[role=dialog] input:is([name^=choice i],[aria-label^=Choice i],[placeholder^=Choice i]):is(:not([type]),[type=text])';
          for(let prior=2;prior<input.poll.length;prior++){
            if(!current())return null;
            const extra=await ctx.invoke<{blocked:boolean}>("composeExtras",{...input,kind:"choice",prior});
            if(!current()||extra.value?.blocked||extra.outcome!=="observed")return null;
          }
          for(const [i,value] of (input.duration??[]).entries()){
            if(!current())return null;
            await ctx.select({css:'[role=dialog] select[aria-label="'+["Days","Hours","Minutes"][i]+'" i]',strict:true},{values:[String(value)]});
          }
          for(const [nth,value] of input.poll.entries()){
            if(!current())return null;
            await ctx.fill({css,nth},value);
          }
        }else for(const [index,part] of input.thread.entries()){
          if(!current())return null;
          if(index){
            const added=await ctx.invoke<{blocked:boolean}>("composeExtras",{...input,kind,prior:index});
            if(!current()||added.value?.blocked||added.outcome!=="observed")return null;
          }
          await ctx.fill({css:field,nth:index+1},part);
        }
      }
      if (files.length && current()) {
        const attached=await ctx.attachFiles({css:'[role="dialog"] input[type=file]',strict:true},files);
        if (!current() || attached.outcome!=="observed") return null;
        await ctx.wait({target:{css:'[role="dialog"] :is(img[src^="blob:"],video[src^="blob:"],button[aria-label^="Remove"])'},state:"attached"},6000);
        if (!current()) return null;
      }
      await ctx.wait({target:{css:'[role="dialog"] button:not(:disabled):not([aria-disabled=true])',text:a.action==="reply"?"Reply":input.thread.length?"Post all":"Post",exact:true},state:"visible"},5000);
      return current()?validate(a):null;
    },
    validate,read,
    async activate(a) {
      const lease=boundary.get().lease;
      const owns=()=>!!lease && boundary.current(lease) && lease.owner===a.owner;
      const result=await client.actions.perform(a.owner,"compose:"+a.id,true,owns,async receipt=>{
        const input=payload(a);
        if (!input) return null;
        const r=await ctx.invoke<{blocked?:boolean}>("composeSend",{...input,receipt},{deadlineMs:11000});
        if (r.value?.blocked || (r.outcome==="failed" && !r.completedSteps)) return {...a,fields:{},rejected:["sent"]};
        return read(a);
      },r=>!r?"unknown":r.rejected?.length?"reject":"confirm");
      return result.state==="reject"?{...a,fields:{},rejected:["sent"]}:result.value??null;
    },
  };
  for (const action of ["post","reply","quote"]) journal.register(action,driver);
  boundary.register("drafts",{clear(){},async erase(owner){
    const doc=(await client.storage.get("drafts",owner)).document;
    if (doc) await client.storage.commit({checks:[{collection:"drafts",key:owner,expectedRevision:doc.revision}],deletes:[{collection:"drafts",key:owner}]});
  }});
}
