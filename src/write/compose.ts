import type {Hacklet,PickedFile} from "hacklet/sdk";
import type {Lease,Boundary} from "../account/boundary";
import type {Attempt,Driver,Journal} from "./journal";
import type {Post} from "../shared/post";
type Kind="post"|"reply"|"quote";
type Draft={action:Kind;target:string;text:string;files:readonly PickedFile[]};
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
export async function prepareComposer(client:Hacklet,lease:Lease,action:Kind,target:string) {
  const ctx=client.context("act");
  const a={action,target,owner:lease.owner};
  const old=ctx.state.generation;
  await ctx.navigate("https://x.com/home");
  const deadline=Date.now()+10000;
  while (Date.now()<deadline && (!ctx.state.bound || old===ctx.state.generation)) {
    if (lease.signal.aborted) throw Error("Account changed");
    await pause(150);
  }
  await ctx.wait({target:{css:'button[aria-label="Account menu"]'},state:"visible"},12000);
  const gen=ctx.state.generation;
  const verify=()=>{if (lease.signal.aborted || gen!==ctx.state.generation) throw Error("Account changed");};
  await ctx.wait({target:{css:"article"},state:"attached"},8000);
  await pause(800);
  verify();
  const menu=await ctx.invoke("openViewer");
  if (!menu.noop) {
    await pause(600); verify();
    await ctx.invoke("closeViewer");
    await pause(400);
  }
  verify();
  if (lease.handle) await ctx.invoke("bindViewer",{handle:lease.handle,id:lease.owner.slice(2)});
  verify();
  const owner=await ctx.invoke<{verified:boolean;links:number;buttons:number}>("composeOwner",a);
  client.debug("compose.owner",owner.value??{missing:true});
  if (!owner.value?.verified) throw Error("Viewer unavailable");
  if (action==="post") {
    await ctx.navigate("https://x.com/compose/post",{sameDocument:true});
    await ctx.wait({target:{css:field},state:"attached"},5500).catch(()=>{});
    const proof=await ctx.invoke<{verified:boolean}>("composeOwner",a);
    client.debug("compose.editor",proof.value??{missing:true});
    verify();
    if (!proof.value?.verified || !(proof.value as {fields?:number}).fields) throw Error("Viewer unavailable");
    return gen;
  } else {
    if (!/^\d{1,20}$/.test(target)) throw Error("Invalid target");
    const handle=targetFor(lease)?.post.author.handle;
    if (!handle || !/^\w{1,15}$/.test(handle)) throw Error("Invalid author");
    await ctx.navigate("https://x.com/"+handle+"/status/"+target,{sameDocument:true});
    await ctx.wait({target:{css:'article a[href$="/status/'+target+'"]'},state:"attached"},10000);
    verify();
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
    const result=await journal.submit(event,lease,{action:draft.action,target:draft.target,desired:{sent:true}});
    return {result,id:results.get(lease)};
  } finally {drafts.delete(lease);}
}
export function installCompose(client:Hacklet,journal:Journal,boundary:Boundary) {
  const ctx=client.context("act");
  const payload=(a:Attempt)=>{
    const lease=boundary.get().lease;
    const draft=lease && drafts.get(lease);
    return draft && lease?.owner===a.owner && draft.target===a.target && draft.action===a.action?
      {...a,text:draft.text,files:draft.files.length}:null;
  };
  const validate:Driver["validate"]=async a=>{
    const input=payload(a);
    if (!input) return null;
    return (await ctx.invoke<Attempt>("composeLocate",input)).value??null;
  };
  const read:Driver["read"]=async a=>{
    const lease=boundary.get().lease;
    if (lease?.owner!==a.owner) return null;
    const id=(await ctx.invoke<string>("composeReceipt",a)).value;
    if (!id || !/^\d{1,20}$/.test(id) || !boundary.current(lease)) return null;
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
      if (files.length && current()) {
        const attached=await ctx.attachFiles({css:'[role="dialog"] input[type=file]',strict:true},files);
        if (!current() || attached.outcome!=="observed") return null;
        await ctx.wait({target:{css:'[role="dialog"] :is(img[src^="blob:"],video[src^="blob:"],button[aria-label^="Remove"])'},state:"attached"},6000);
        if (!current()) return null;
        await ctx.wait({target:{css:'[role="dialog"] button:not(:disabled):not([aria-disabled=true])',text:a.action==="reply"?"Reply":"Post",exact:true},state:"visible"},12000);
      } else await pause(350);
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
