import {serial} from "./queue";
import type { Hacklet } from "hacklet/sdk";
import type { Boundary, Lease } from "../account/boundary";

declare const __HACKLET_DEBUG__:boolean;
type Fields = Record<string, boolean | number>;
export type Intent = {action:string; target:string; desired:Fields;contentDigest?:string;postId?:string};
export type Attempt = Intent & {owner:string; id:string; time:number};
type Proof = Pick<Attempt,"id"|"owner"|"target">;
type Receipt = Proof & {fields:Fields; rejected?:string[]};
export type Driver = {
  locate(attempt:Attempt):Promise<Proof|null>;
  // The page command must verify the control again synchronously before its single click.
  validate(attempt:Attempt):Promise<Proof|null>;
  activate(attempt:Attempt):Promise<Receipt|null>;
  read(attempt:Attempt):Promise<Receipt|null>;
};
function matches(a:Attempt,p?:Proof|null) {
  return !!p && p.id === a.id && p.owner === a.owner && p.target === a.target;
}
const used = new WeakSet<Event>();
const key = (owner:string) => ({collection:"unconfirmed",key:owner});
export function createJournal(client:Hacklet,boundary:Boundary) {
  const drivers = new Map<string,Driver>();
  const pending = new Set<string>();
  async function read(owner:string) {
    return (await client.storage.get<Attempt[]>("unconfirmed",owner)).document;
  }
  let commits=Promise.resolve();
  function update(ticket:Lease,change:(rows:Attempt[])=>Attempt[]) {
    const result=commits.then(()=>commit(ticket,change));
    commits=result.catch(()=>{});
    return result;
  }
  async function commit(ticket:Lease,change:(rows:Attempt[])=>Attempt[]) {
    const doc = await read(ticket.owner);
    if (!boundary.current(ticket)) throw new Error("Account changed");
    const value = change(doc?.value ?? []);
    const entry = key(ticket.owner);
    await client.storage.commit({checks:[{...entry,expectedRevision:doc?.revision ?? null}],puts:[{...entry,value}]});
  }
  boundary.register("journal",{
    clear:()=>pending.clear(),
    async erase(owner) {
      const doc = await read(owner);
      if (!doc) return;
      const entry = key(owner);
      await client.storage.commit({checks:[{...entry,expectedRevision:doc.revision}],deletes:[entry]});
    },
  });
  async function settle(ticket:Lease, a:Attempt, receipt:Receipt|null) {
    if (!receipt || !matches(a,receipt) || !boundary.current(ticket)) return "unknown";
    const unresolved:Fields = {};
    let failed = false;
    for (const [name,value] of Object.entries(a.desired)) {
      if (receipt.rejected?.includes(name)) failed = true;
      else if (!Object.hasOwn(receipt.fields,name) || receipt.fields[name] !== value) unresolved[name]=value;
    }
    const partial = Object.keys(unresolved).length > 0;
    await update(ticket,rows => rows.flatMap(row => row.id !== a.id ? [row] : partial ? [{...row,desired:unresolved}] : []));
    return partial ? "unknown" : failed ? "failed" : "observed";
  }
  return {
    register(action:string,driver:Driver) { drivers.set(action,driver); },
    async recordPost(ticket:Lease,a:Attempt,postId:string) {
      if (!boundary.current(ticket) || a.owner!==ticket.owner || !/^\d{1,20}$/.test(postId)) return;
      await update(ticket,rows=>rows.map(row=>matches(a,row)?{...row,postId}:row));
    },
    async list(ticket:Lease) {
      const doc = await read(ticket.owner);
      if (!boundary.current(ticket)) return [];
      return (doc?.value ?? []).filter(row => row.owner === ticket.owner);
    },
    async dismiss(ticket:Lease,a:Attempt) {
      if (ticket.owner!==a.owner || !boundary.current(ticket) || pending.has(a.id)) return false;
      if(a.action==="report"){
        const receipts=await client.actions.lookup(a.owner,"report:"+a.target);
        for(const receipt of receipts){
          if(!boundary.current(ticket) || receipt.state==="dispatching")return false;
          await receipt.consume();
        }
      }
      await update(ticket,rows=>{
        if (pending.has(a.id)) throw Error("Still pending");
        return rows.filter(row=>!matches(a,row) || row.action!==a.action);
      });
      return boundary.current(ticket);
    },
    async check(ticket:Lease,a:Attempt) {
      const driver = drivers.get(a.action);
      if (!driver || !boundary.current(ticket) || ticket.owner !== a.owner || pending.has(a.id)) return "unknown";
      try { return await serial(async()=>boundary.current(ticket)?settle(ticket,a,await driver.read(a)):"unknown" as const); } catch { return "unknown"; }
    },
    async submit(event:Event,ticket:Lease,intent:Intent,loseReceipt=false) {
      const driver = drivers.get(intent.action);
      if (!driver || !event.isTrusted || event.type !== "click" || used.has(event) ||
        !boundary.current(ticket) || !navigator.onLine || !Object.keys(intent.desired).length) return "cancelled";
      used.add(event);
      const a:Attempt = {...intent,desired:{...intent.desired},owner:ticket.owner,id:crypto.randomUUID(),time:Date.now()};
      pending.add(a.id);
      return serial<"cancelled"|"unknown"|"failed"|"observed">(async()=>{
        let saved = false;
        try {
          if (!boundary.current(ticket) || !matches(a,await driver.locate(a)) || !boundary.current(ticket)) return "cancelled";
          await update(ticket, rows => {
            if (rows.length>=100) throw Error("Check unresolved actions first");
            if (rows.some(row => row.action === a.action && row.target === a.target)) throw new Error("Check the earlier action");
            return [...rows,a];
          });
          saved = true;
          if (!boundary.current(ticket)) return "unknown";
          if (typeof __HACKLET_DEBUG__ !== "undefined" && __HACKLET_DEBUG__ && loseReceipt) return "unknown";
          const proof = await driver.validate(a);
          if (!boundary.current(ticket)) return "unknown";
          if (!matches(a,proof) || !navigator.onLine) {
            await update(ticket,rows => rows.filter(row => row.id !== a.id));
            return "cancelled";
          }
          return await settle(ticket,a,await driver.activate(a));
        } catch { return saved ? "unknown" : "failed"; }
        finally { pending.delete(a.id); }
      });
    },
  };
}
export type Journal = ReturnType<typeof createJournal>;
