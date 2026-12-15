// Hold one slot from locate through settlement. A failed job never replays.
let tail=Promise.resolve();
export function serial<T>(job:()=>Promise<T>):Promise<T>{
  const next=tail.then(job);
  tail=next.then(()=>{},()=>{});
  return next;
}
