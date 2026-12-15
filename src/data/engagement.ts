import type { Lease } from "../account/boundary";
import type { Outcome } from "../shared/post";

function createState() {
  let values=new Map<string,{state:Outcome;on:boolean}>();
  const listeners=new Set<()=>void>();
  return {
    subscribe(fn:()=>void){listeners.add(fn); return ()=>{listeners.delete(fn);};},
    get:()=>values,
    dismiss(id:string) {
      if (values.get(id)?.state!=="unknown") return;
      values=new Map(values);
      values.delete(id);
      listeners.forEach(fn=>fn());
    },
    set(id:string,state:Outcome,on:boolean) {
      values=new Map(values);
      values.set(id,{state,on});
      listeners.forEach(fn=>fn());
    },
  };
}
const byLease=new WeakMap<Lease,ReturnType<typeof createState>>();
export function engagementStore(lease:Lease) {
  if (!byLease.has(lease)) byLease.set(lease,createState());
  return byLease.get(lease)!;
}
export function reconcile(lease:Lease,id:string,action:string,on:boolean) {
  engagementStore(lease).set(action+id,on?"on":"off",on);
}
