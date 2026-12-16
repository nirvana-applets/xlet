import {useState} from "react";
import type {Hacklet} from "hacklet/sdk";
import {decoder} from "../ai/stream";

export function SelfTest({client}:{client:Hacklet}){
  const [results,show]=useState<string[]>([]),[busy,wait]=useState(false);
  async function run(){
    if(busy)return;
    wait(true);
    const rows:string[]=[];
    async function check(name:string,fn:()=>unknown){
      try{if(!await fn())throw Error();rows.push(name+" · Passed");}
      catch{rows.push(name+" · Failed");}
    }
    await check("Document storage",async()=>{await client.storage.get("diagnostics","probe");return true;});
    await check("PNG rendering",()=>document.createElement("canvas").toDataURL().startsWith("data:image/png"));
    await check("Streaming decoder",()=>{
      const d=decoder("demo");
      d.push('data: {"choices":[{"delta":{"content":"OK"}}]}');
      d.push("\n\ndata: [DONE]\n");
      return d.finish().answer==="OK";
    });
    for(const flag of ["secrets","fileTransfer","mediaSave","outbound"] as const)
      rows.push(flag+" · "+(client.limits[flag]?"Available":"Not advertised"));
    show(rows);wait(false);
  }
  return <section className="ai"><h2>Self-test</h2>
    <p>Local checks only. No provider calls or changes to X.</p>
    <button className="button primary" disabled={busy} onClick={()=>void run()}>{busy?"Checking…":"Run self-test"}</button>
    <div role="status">{results.map(row=><p key={row}>{row}</p>)}</div>
  </section>;
}
