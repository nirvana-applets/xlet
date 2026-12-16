import { destinations, warmSettings } from "../ai/provider";
import type { Hacklet } from "hacklet/sdk";

export type Identity = {state:"verified"; id:string;handle?:string;displayName?:string;following?:number;followers?:number;avatar?:string} | {state:"handle";handle:string} | {state:"menu" | "unverified" | "signed-out" | "changed"};
export type Lease = { owner:string; handle?:string; displayName?:string;following?:number;followers?:number;avatar?:string; generation:number; signal: AbortSignal };
type Snapshot = { checkingHandle?:string; lease: Lease | null; state: Identity["state"] | "clearing" | "clear-failed" | "unavailable" };
type Store = { clear(): void; erase?(owner:string): Promise<void> };

export function createBoundary(client: Hacklet) {
  let snapshot: Snapshot = { lease:null, state:"unverified" };
  let generation = 0;
  let resolving=-1;
  let lifetime = new AbortController();
  const stores = new Map<string,Store>();
  const listeners = new Set<() => void>();
  stores.set("searches",{clear(){},async erase(owner){
    const doc=(await client.storage.get("searches",owner)).document;
    const key={collection:"searches",key:owner};
    if (doc) await client.storage.commit({checks:[{...key,expectedRevision:doc.revision}],deletes:[key]});
  }});
  stores.set("chats",{clear(){},async erase(owner){
    const result=await client.services.request("chats","/v1/"+owner+"/",{method:"DELETE"});
    if(result.status!==204)throw Error("Chats were not erased");
  }});
  stores.set("providers",{clear(){},async erase(owner){
    for (const {id:outbound} of destinations){
      const result=await client.secrets.delete({name:"key",account:owner,outbound});
      if(!("deleted" in result))throw Error("Provider removal unavailable");
    }
    for(const collection of ["ai","ai-log","writing-checks","private-stats","private-hints"]){
      const key={collection,key:owner},doc=(await client.storage.get(collection,owner)).document;
      if(doc)await client.storage.commit({checks:[{...key,expectedRevision:doc.revision}],deletes:[key]});
    }
  }});
  const primary = client.context("primary");
  const viewer = primary.watch<Identity>("account-viewer", {reader:"viewer"}, {persist:false});
  function publish(next: Snapshot) {
    client.debug("viewer.state",{state:next.state});
    snapshot = next;
    listeners.forEach(fn => fn());
  }
  function current(ticket: Lease) {
    return !client.website.state.shown && ticket === snapshot.lease && !ticket.signal.aborted;
  }
  let clearing:Promise<void>|undefined;
  function clear(next:"signed-out"|"unverified"="unverified"){
    return clearing??=reset(next).finally(()=>{clearing=undefined;});
  }
  async function reset(next: "signed-out" | "unverified" = "unverified") {
    if (snapshot.state === "clearing") return;
    resolving=-1;
    attempted=-1;
    bound.clear();
    generation++;
    publish({state:"clearing", lease:null});
    lifetime.abort();
    lifetime = new AbortController();
    let failed = false;
    for (const store of stores.values()) {
      try { store.clear(); } catch { failed = true; }
    }
    for (const id of client.contextIds) client.context(id).forget({ current:true, retireSource:true });
    const results = await Promise.allSettled(client.contextIds.map(id => client.forgetCached(id)));
    publish({state: failed || results.some(r => r.status === "rejected") ? "clear-failed" : next, lease:null});
  }
  let ready=Promise.resolve();
  let attempted = -1;
  function unavailable(gen:number) {
    if (gen!==primary.state.generation || snapshot.lease || !["unverified","unavailable"].includes(snapshot.state)) return;
    resolving=-1;
    publish({state:"unavailable",lease:null});
  }
  async function inspectMenu(generation:number) {
    client.debug("proof.stage",{stage:"menu"});
    attempted = generation;
    const result = await primary.invoke("openViewer");
    // X ignores Escape during the drawer entrance. Identity is delivered
    // independently while it animates. Never dismiss a different document.
    if (result.noop || (result.outcome !== "observed" && result.completedSteps !== 1)) return unavailable(generation);
    if (result.outcome!=="observed") return unavailable(generation);
    if (primary.state.generation === generation && !client.website.state.shown)
      await primary.invoke("closeViewer");
  }
  async function resolveProfile(handle:string,gen:number,fresh=false):Promise<void> {
    const act=client.context("act"), signal=lifetime.signal;
    const previous=act.state.generation;
    const warm=!fresh && act.state.bound && act.state.url==="https://x.com/settings";
    client.debug("proof.stage",{stage:"handle",warm});
    const watch=act.watch<{handle:string;id:string}>(fresh?"account-profile-fresh":"account-profile",{reader:"profileIdentity"},{persist:false});
    try {
      await act.navigate("https://x.com/"+handle,{sameDocument:warm,mode:"replace"});
      client.debug("proof.stage",{stage:"navigation"});
      await new Promise<void>((resolve,reject)=>{
        const timer=setTimeout(()=>finish(false),warm?4500:12000);
        const stop=watch.subscribe(check);
        function finish(ok:boolean) {
          clearTimeout(timer); stop(); signal.removeEventListener("abort",cancel);
          if (ok) resolve(); else reject(Error("Viewer not resolved"));
        }
        function cancel(){ finish(false); }
        function check() {
          const event=watch.get();
          if (signal.aborted || gen!==primary.state.generation || client.website.state.shown) return cancel();
          if ((!warm && act.state.generation===previous) || act.state.url?.toLowerCase()!=="https://x.com/"+handle || event.stale || !event.bound || event.status!=="ready" ||
              event.value?.handle!==handle || !/^[1-9][0-9]{0,19}$/.test(event.value.id)) return;
          client.debug("proof.stage",{stage:"profile"});
          warmSettings(client,"x_"+event.value.id,signal);
          void primary.invoke("bindViewer",event.value).catch(()=>unavailable(gen));
          finish(true);
        }
        signal.addEventListener("abort",cancel,{once:true});
        check();
      });
    } catch(error) {
      if(!warm || signal.aborted || primary.state.generation!==gen || client.website.state.shown || snapshot.lease)throw error;
      return resolveProfile(handle,gen,true);
    } finally { watch.close(); }
  }
  const act=client.context("act");
  // Overlap X's script startup with the primary Home document. No profile
  // or account-specific destination is chosen before the menu proves it.
  for(const service of ["library","chats"])void client.services.request(service,"/health").catch(()=>{});
  const secondary=act.watch<Identity>("act-viewer",{reader:"viewer"},{persist:false});
  const bound=new Map<typeof primary,number>();
  function inherit(ctx:typeof primary,value:Identity|null) {
    const lease=snapshot.lease;
    if (!lease || !value) return;
    if (value.state==="changed" || value.state==="signed-out" ||
        (value.state==="verified" && "x_"+value.id!==lease.owner) ||
        ("handle" in value && value.handle && lease.handle && lease.handle!==value.handle)) {
      void clear(value.state==="signed-out"?"signed-out":"unverified");
      return;
    }
    if (client.website.state.shown || !lease.handle || (value.state==="verified" && value.handle) || bound.get(ctx)===ctx.state.generation) return;
    const generation=ctx.state.generation;
    bound.set(ctx,generation);
    void ctx.invoke("bindViewer",{handle:lease.handle,id:lease.owner.slice(2)}).catch(()=>{
      if(bound.get(ctx)===generation)bound.delete(ctx);
    });
  }
  function readSecondary(){
    const event=secondary.get();
    if(event.status==="ready" && event.bound && !event.stale)inherit(act,event.value);
  }
  const stopSecondary=secondary.subscribe(readSecondary);
  function read() {
    if (snapshot.state === "clearing" || snapshot.state === "clear-failed") return;
    const event = viewer.get();
    if (event.status!=="ready" || !event.bound || event.stale) return;
    const value=event.value;
    if (snapshot.lease) {
      inherit(primary,value);
      if (!snapshot.lease || value?.state!=="verified") return;
    }
    if (value?.state === "menu" && attempted !== primary.state.generation && !client.website.state.shown)
      { const gen=primary.state.generation; ready=inspectMenu(gen).catch(()=>unavailable(gen)); }
    if (value?.state==="handle" && /^[a-z0-9_]{1,15}$/.test(value.handle)) {
      const handle=value.handle, gen=primary.state.generation;
      if (snapshot.lease?.handle && snapshot.lease.handle!==handle) { void clear(); return; }
      if (resolving===gen || client.website.state.shown) return;
      resolving=gen;
      const lease=snapshot.lease;
      if (lease?.handle===handle) {
        void primary.invoke("bindViewer",{handle,id:lease.owner.slice(2)}).catch(()=>{});
      } else {
        publish({lease:null,state:"unverified",checkingHandle:handle});
        ready=resolveProfile(handle,gen).catch(()=>unavailable(gen));
      }
      return;
    }
    const owner = value?.state==="verified" && /^[1-9][0-9]{0,19}$/.test(value.id) ? "x_"+value.id : null;
    const handle=value?.state==="verified"?value.handle:undefined;
    if (snapshot.lease) {
      if (value?.state==="changed" || value?.state==="signed-out" || (owner && owner!==snapshot.lease.owner)) {
        void clear(value?.state==="signed-out"?"signed-out":"unverified");
      } else if (owner && handle && snapshot.lease.handle!==handle) {
        snapshot.lease.handle=handle;
        publish({...snapshot});
      }
      return;
    }
    if (client.website.state.shown) return;
    if (owner) { publish({state:"verified", lease:{owner,handle,following:value?.state==="verified"?value.following:undefined,followers:value?.state==="verified"?value.followers:undefined,displayName:value?.state==="verified"?value.displayName:undefined,avatar:value?.state==="verified"?value.avatar:undefined,generation:++generation,signal:lifetime.signal}}); readSecondary(); }
    else {
      const state = value?.state === "signed-out" ? "signed-out" : "unverified";
      if (state !== snapshot.state) publish({state,lease:null});
    }
  }
  const stop = viewer.subscribe(read);
  read();
  return {
    get: () => snapshot, current, clear, ready:()=>ready,
    // Register even a late start response. A resource created after revocation is cancelled immediately.
    track(ticket: Lease, resource: { requestId:number } | { transferId:number }) {
      const cancel = () => {
        if ("requestId" in resource && client.limits.outbound)
          void client.outbound.cancel(resource).catch(() => {});
        if ("transferId" in resource && client.limits.fileTransfer)
          void client.files.cancel(resource).catch(() => {});
      };
      if (current(ticket)) ticket.signal.addEventListener("abort", cancel, {once:true});
      else cancel();
      return () => ticket.signal.removeEventListener("abort", cancel);
    },
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    register(name: string, store: Store) {
      if (stores.has(name)) throw new Error("Duplicate account store");
      stores.set(name,store);
      return () => { stores.delete(name); };
    },
    // A failed store remains selectable for a reader-initiated retry.
    async erase(ticket: Lease, names = [...stores.keys()]) {
      if (!current(ticket)) throw new Error("Account changed");
      const failed: string[] = [];
      for (const name of names) {
        const store = stores.get(name);
        if (!current(ticket) || !store) { failed.push(name); continue; }
        try { await store.erase?.(ticket.owner); } catch { failed.push(name); }
      }
      if (!failed.length && current(ticket)) await clear();
      return failed;
    },
    dispose() { stopSecondary(); secondary.close(); stop(); viewer.close(); lifetime.abort(); listeners.clear(); },
  };
}
export type Boundary = ReturnType<typeof createBoundary>;
