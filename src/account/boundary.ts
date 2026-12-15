import type { Hacklet } from "hacklet/sdk";

export type Identity = {state:"verified"; id:string} | {state:"menu" | "unverified" | "signed-out" | "changed"};
export type Lease = { owner:string; generation:number; signal: AbortSignal };
type Snapshot = { lease: Lease | null; state: Identity["state"] | "clearing" | "clear-failed" };
type Store = { clear(): void; erase?(owner:string): Promise<void> };

export function createBoundary(client: Hacklet) {
  let snapshot: Snapshot = { lease:null, state:"unverified" };
  let generation = 0;
  let paused:Lease|null=null;
  let documentGeneration=-1;
  let lifetime = new AbortController();
  const stores = new Map<string,Store>();
  const listeners = new Set<() => void>();
  stores.set("searches",{clear(){},async erase(owner){
    const doc=(await client.storage.get("searches",owner)).document;
    const key={collection:"searches",key:owner};
    if (doc) await client.storage.commit({checks:[{...key,expectedRevision:doc.revision}],deletes:[key]});
  }});
  const primary = client.context("primary");
  const viewer = primary.watch<Identity>("account-viewer", {reader:"viewer"}, {persist:false});
  function publish(next: Snapshot) {
    client.debug("viewer.state",{state:next.state});
    snapshot = next;
    listeners.forEach(fn => fn());
  }
  function current(ticket: Lease) {
    return ticket === snapshot.lease && !ticket.signal.aborted;
  }
  async function clear(next: "signed-out" | "unverified" = "unverified") {
    if (snapshot.state === "clearing") return;
    paused=null;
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
  async function inspectMenu(generation:number) {
    attempted = generation;
    const result = await primary.invoke("openViewer");
    // X ignores Escape during the drawer entrance. Identity is delivered
    // independently while it animates. Never dismiss a different document.
    if (result.noop || (result.outcome !== "observed" && result.completedSteps !== 1)) return;
    await new Promise(resolve => setTimeout(resolve,500));
    if (primary.state.generation === generation && !client.website.state.shown)
      await primary.invoke("closeViewer");
  }
  function read() {
    if (snapshot.state === "clearing" || snapshot.state === "clear-failed") return;
    const event = viewer.get();
    // The SDK briefly unbinds every watch during same-document navigation.
    // Freeze rendering and submission until that document delivers fresh proof.
    if ((snapshot.lease || paused) && primary.state.generation===documentGeneration &&
        (event.status==="loading" || !event.bound || event.stale) && !event.error) {
      if (snapshot.lease) {
        paused=snapshot.lease;
        publish({state:"unverified",lease:null});
      }
      return;
    }
    const value = event.bound && !event.stale && event.status === "ready" ? event.value : null;
    if (value?.state === "menu" && !snapshot.lease && attempted !== primary.state.generation && !client.website.state.shown)
      ready=inspectMenu(primary.state.generation).catch(()=>{});
    const owner = value?.state === "verified" && /^(?:[1-9][0-9]{0,19}|handle_[a-z0-9_]{1,15})$/.test(value.id) ? "x_" + value.id : null;
    if (paused) {
      const ticket=paused;
      paused=null;
      if (owner===ticket.owner && primary.state.generation===documentGeneration)
        publish({state:"verified",lease:ticket});
      else void clear(value?.state==="signed-out"?"signed-out":"unverified");
      return;
    }
    if (snapshot.lease) {
      if (snapshot.lease.owner !== owner) void clear(value?.state === "signed-out" ? "signed-out" : "unverified");
      return;
    }
    documentGeneration=primary.state.generation;
    if (owner) publish({state:"verified", lease:{owner,generation:++generation,signal:lifetime.signal}});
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
      if (current(ticket)) await clear();
      return failed;
    },
    dispose() { stop(); viewer.close(); lifetime.abort(); listeners.clear(); },
  };
}
export type Boundary = ReturnType<typeof createBoundary>;
