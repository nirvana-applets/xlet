import type { Hacklet } from "hacklet/sdk";
// Hold one slot from locate through settlement. A failed job never replays.
let tail=Promise.resolve();
export function serial<T>(job:()=>Promise<T>):Promise<T>{
  const next=tail.then(job);
  tail=next.then(()=>{},()=>{});
  return next;
}

// Server-rendered controls can exist before X attaches its click handlers.
// The page publishes once when its client has received a session response.
export async function waitForTarget(ctx:ReturnType<Hacklet["context"]>,css:string,signal:AbortSignal) {
  await ctx.wait({target:{css},state:"attached"},12000);
  if (signal.aborted) throw Error("Account changed");
  const ready=ctx.watch<boolean>("prepare-interactive",{reader:"interactive"},{persist:false});
  try {
    await new Promise<void>((resolve,reject)=>{
      const timer=setTimeout(cancel,8000);
      const stop=ready.subscribe(check);
      function finish() {
        clearTimeout(timer);
        signal.removeEventListener("abort",cancel);
        stop();
      }
      function cancel(){finish();reject(Error("Page unavailable"));}
      function check(){
        const state=ready.get();
        if (state.bound && !state.stale && state.status==="ready" && state.value===true) {
          finish();
          resolve();
        }
      }
      signal.addEventListener("abort",cancel,{once:true});
      check();
    });
  } finally {ready.close();}
}
