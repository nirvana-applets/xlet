import type { Lease } from "../account/boundary";
export type Row = {id:string};
export type Batch<T> = {
  rows:readonly T[]; kind:"refresh"|"append"|"partial"; end?:boolean; empty?:boolean; rolling?:boolean;
};
export type Feed<T> = {
  rows: readonly T[]; stale:ReadonlySet<string>; incoming:readonly T[];
  limited?:boolean; end:boolean; empty:boolean; error?:"offline"|"rate"|"failed"|"more";
};
export function blank<T>(): Feed<T> {
  return {rows:[],stale:new Set(),incoming:[],end:false,empty:false};
}
export function feedKey(lease:Lease, area:string, params:Record<string,string>, filter:string) {
  return JSON.stringify([lease.owner,area,Object.entries(params).sort(([a],[b]) => a.localeCompare(b)),filter]);
}
// A partial page never proves deletions. Keep the unseen tail marked stale until it is reconciled.
export function merge<T extends Row>(old:Feed<T>, batch:Batch<T>, reading=false): Feed<T> {
  if (!batch.rows.length && !batch.empty && batch.end !== true) return old.error?{...old,error:undefined}:old;
  if (batch.kind === "refresh" && batch.empty && !batch.rows.length) return {...blank<T>(),empty:true,end:batch.end === true};
  const fresh = new Map(batch.rows.slice(0,120).map(r => [r.id,r]));
  const previous = new Map(old.rows.map(r => [r.id,r]));
  for(const [id,row] of fresh){
    const prior=previous.get(id);
    if(prior && (prior===row || JSON.stringify(prior)===JSON.stringify(row)))fresh.set(id,prior);
  }
  const append = batch.kind === "append";
  const stale = new Set(append ? old.stale : previous.keys());
  for (const id of fresh.keys()) stale.delete(id);
  if (!append && batch.end && batch.kind !== "partial" ) {
    return {...blank<T>(),rows:[...fresh.values()],end:true};
  }
  const incoming = new Map(old.incoming.map(r => [r.id,r]));
  if (reading && !append) {
    for (const [id,row] of fresh) if (!previous.has(id)) incoming.set(id,row);
    return {rows:old.rows.map(row => fresh.get(row.id) ?? row),stale,incoming:[...incoming.values()].slice(0,120),empty:false,end:false};
  }
  const rows = append ? new Map([...previous,...fresh]) : new Map(fresh);
  if (!append) for (const [id,row] of previous) if (!rows.has(id)) rows.set(id,row);
  const bounded=batch.rolling && append?[...rows.values()].slice(-120):[...rows.values()].slice(0,120);
  const kept=new Set(bounded.map(row=>row.id));
  return {rows:bounded,stale:new Set([...stale].filter(id=>kept.has(id))),incoming:append ? old.incoming : [],empty:false,end:batch.kind !== "partial" && batch.end === true};
}
