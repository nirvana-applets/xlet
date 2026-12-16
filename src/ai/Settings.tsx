import { Backup } from "./Backup";
import { payload, decoder } from "./stream";
import { Mutes } from "./Tools";
import { Prompts } from "./Setup";
import { jobs } from "./jobs";
import { useAccount } from "../account/Account";
import { useEffect, useRef, useState } from "react";
import { useHacklet, useRouter } from "hacklet/sdk/react";
import type { Lease } from "../account/boundary";
import { SettingRow } from "../ui/Controls";
import { Skeleton } from "../ui/states";
import { Panel } from "../sheets/Panel";
import {
  bedrock, regions, awsModels,
  spent,
  available,
  unavailable,
  base,
  binding,
  catalog,
  change,
  label,
  originOf,
  read,
  recent,
  revoke,
  save,
  send,
  settings,
  type Meta,
  type Provider,
  type Settings,
} from "./provider";
import "./ai.css";
type Pending={preview(p:Provider):string;send(p:Provider):void};
export function AddProvider({lease, done, check=false,pending}:{lease:Lease;done():void;check?:boolean;pending?:Pending}) {
  const [adding,open]=useState(false);
  return <>
    <p>{check?"Check needs a Pangram key.":"Choose an AI provider or try Demo offline."}</p>
    <button className="button primary" onClick={()=>open(true)}>Add a provider</button>
    {adding && <Panel kind="sheet" title="AI providers" close={()=>open(false)}>
      <AISettings pending={pending&&{...pending,send:p=>{open(false);pending.send(p);}}} lease={lease} initial={check?"pangram":""} saved={()=>{open(false);done();}}/>
      <button className="row" onClick={()=>open(false)}>Back</button>
    </Panel>}
  </>;
}
export function AISettings({ lease: l, initial="", saved,pending }: { pending?:Pending;lease: Lease; initial?:string; saved?:()=>void }) {
  const { boundary } = useAccount();
  const erasing=useRef(false);
  const [eraseState,markErase]=useState<"idle"|"busy"|"failed">("idle");
  async function erase() {
    if (erasing.current || l.signal.aborted) return;
    erasing.current=true;
    markErase("busy");
    try {
      const failed=await boundary.erase(l,["providers","chats"]);
      markErase(failed.length?"failed":"idle");
    } catch { markErase("failed"); }
    finally { erasing.current=false; }
  }
  const c = useHacklet(),
    { navigate } = useRouter();
  const [data, set] = useState<Settings>(),
    [ready, enable] = useState(false),
    [error, fail] = useState(""),
    [panel, open] = useState(""),
    [log, logs] = useState<Meta[]>([]);
  const [keys,status]=useState<Record<string,boolean>>({});
  function destinationsForKeys(){return catalog.filter(p=>!["keyless","demo"].includes(p.id));}
  function refresh() {
    fail("");
    void Promise.all([settings(c, l), available(c), read<Meta[]>(c, l, "ai-log", [])])
      .then(([s, a, r]) => {
        void Promise.all(destinationsForKeys().map(async p=>{
          const result=await c.secrets.has(binding(l.owner,p.id));
          return [p.id,"present" in result && result.present] as const;
        })).then(entries=>status(Object.fromEntries(entries)),()=>status({}));
        set(s);
        enable(a);
        logs(r.filter(recent));
      })
      .catch(() => fail("Couldn’t read settings."));
  }
  useEffect(refresh, [l]);
  useEffect(()=>{if(data && initial)open(initial);},[!!data,initial]);
  if (error)
    return (
      <button className="row" onClick={refresh}>
        {error} Retry
      </button>
    );
  if (!data) return <Skeleton retry={refresh} label="Loading providers" />;
  const entry = catalog.find((p) => p.id === panel);
  function close() {
    open("");
    refresh();
  }
  return (
    <section className="ai">
      <h2>Providers</h2>
      <p>
        Questions go straight to the provider you choose. Review the exact content before it leaves this
        phone. Only Hacklet can read your saved key.
      </p>
      {!ready && <p role="status">{unavailable}</p>}
      {catalog.filter(p=>!saved || (initial==="pangram"?p.id==="pangram":p.id!=="pangram")).filter(p=>!bedrock(p.id)||p===regions[0]).map((row) => {
        const p=bedrock(row.id)?regions.find(r=>data.providers.some(x=>x.id===r.id))??row:row;
        const item = data.providers.find((x) => x.id === p.id);
        return (
          <SettingRow
            key={p.id}
            label={bedrock(p.id)?"Amazon Bedrock":p.label}
            detail={
              item
                ? (item.id==="demo"?"On this device":item.origin) +
                  " · " +
                  item.model +
                  (item === data.providers.find((x) => x.id !== "pangram") ? " · Default" : "")
                : p.id==="demo"?"Sample answers on this device":(p.origin ?? "Choose your own HTTPS destination")
            }
            value={p.id==="demo"?"Offline":p.id==="keyless"?(item?"Confirmed":"Add"):
              keys[p.id]===undefined?"Unknown":!keys[p.id]?"No key":item?.refused?"Refused":"Key saved"}
            onPress={() => open(p.id)}
          />
        );
      })}
      {!saved && <><SettingRow label="Set up" onPress={() => navigate({ screen: "setup", params: { label: "Set up" } })} />
      <SettingRow
        label="Suggested questions"
        detail="Edit, add or reorder prompts"
        onPress={() => open("prompts")}
      />
      {panel === "prompts" && <Prompts initial={data.prompts} lease={l} close={close} />}
      <SettingRow
        label="Suggest a folder"
        checked={!!data.suggest}
        detail={
          "On request, send post text and folder names to " +
          (data.providers.find((p) => p.id !== "pangram")?.origin ?? "your default provider") +
          ". Review each send."
        }
        onPress={() =>
          void save(c, l, (s) => ({ ...s, suggest: !s.suggest })).then(refresh, () =>
            fail("Couldn’t save preference."),
          )
        }
      />
      <SettingRow label="Mute in Home" detail="Private words and accounts" onPress={() => open("mutes")} />
      {panel === "mutes" && <Mutes lease={l} initial={data.mutes ?? []} close={close} />}
      <SettingRow
        label="Monthly usage"
        detail="Estimates from your rates and reported token counts"
        onPress={() => open("usage")}
      />
      {panel === "usage" && (
        <Panel title="Usage" kind="sheet" close={close}>
          <h2>This month · UTC</h2>
          <p>Estimates exclude responses with no usage data. Check the provider for exact charges.</p>
          {data.providers
            .filter((p) => p.id !== "pangram")
            .map((p) => (
              <button key={p.id} className="row" onClick={() => open(p.id)}>
                {label(p.id)} · {p.rate ? "$" + spent(p).toFixed(4) : "Set a rate"}
                {p.limit ? " · Limit $" + p.limit : ""}
              </button>
            ))}
          <button className="row" onClick={close}>
            Close
          </button>
        </Panel>
      )}
      <SettingRow
        label="Usage and stats"
        onPress={() => navigate({ screen: "stats", params: { label: "Stats" } })}
      />
      <SettingRow
        label="Backup and restore"
        detail="Transfer settings without keys or account data"
        onPress={() => open("backup")}
      />
      {panel==="backup"&&<Backup lease={l} data={data} close={close}/>}
      <SettingRow
        label="Request log"
        detail="Host, model, size, time and outcome · 30 days"
        onPress={() => open("log")}
      />
      <SettingRow label="Chat" onPress={() => navigate({ screen: "chat" })} />
      <SettingRow
        label="Erase AI data"
        detail="Chats, keys, settings and private results"
        onPress={() => open("erase")}
      />
      {panel === "erase" && (
        <Panel kind="dialog" title="Erase AI data" close={()=>{if(!erasing.current)close();}}>
          <h2>Erase AI data?</h2>
          <p>This permanently deletes this account’s chats, keys and AI settings.</p>
          {eraseState==="failed" && <p role="alert">Some data remains.</p>}
          <button className="row" disabled={eraseState==="busy"} onClick={()=>void erase()}>
            {eraseState==="busy"?"Erasing…":eraseState==="failed"?"Retry erase":"Erase AI data"}
          </button>
          <button className="row" disabled={eraseState==="busy"} onClick={close}>
            Cancel
          </button>
        </Panel>
      )}
      </>}
      {entry && (
        <Editor pending={pending} saved={saved} key={bedrock(entry.id)?"bedrock":entry.id} region={open}
          lease={l}
          ready={ready || panel==="demo"}
          id={entry.id}
          previous={data.providers.find((p) => p.id === panel)}
          close={close}
        />
      )}
      {panel === "log" && (
        <Panel kind="sheet" title="Request log" close={close}>
          <h2>Request log</h2>
          <p>No questions, posts or keys are recorded here.</p>
          {!log.length ? (
            "No recent requests"
          ) : (
            <button
              className="row"
              onClick={() =>
                void change(c, l, "ai-log", [], () => []).then(close, () => fail("Couldn’t clear log"))
              }
            >
              Clear log
            </button>
          )}
          {log.map((m, i) => (
            <div className="row" key={i}>
              <span>
                {m.host} · {m.outcome}
                <small>
                  {m.model} · {m.size} bytes {m.tokens ? " · " + m.tokens + " tokens" : ""} ·{" "}
                  {new Date(m.at).toLocaleString()}
                </small>
              </span>
            </div>
          ))}
          <button className="row" onClick={close}>
            Close
          </button>
        </Panel>
      )}
    </section>
  );
}
function Editor({
  pending,saved,
  region,
  lease: l,
  ready,
  id,
  previous,
  close,
}: {
  lease: Lease;
  pending?:Pending;
  saved?:()=>void;
  region(id:string):void;
  ready: boolean;
  id: string;
  previous?: Provider;
  close(): void;
}) {
  const c = useHacklet(),
    entry = catalog.find((x) => x.id === id)!;
  const [customOrigin, url] = useState(previous?.origin ?? entry.origin ?? ""),
    [model, choose] = useState(
      previous?.model ??
        (bedrock(id)?awsModels[0]:undefined) ??
        ({ openai:"gpt-4.1-mini",anthropic:"claude-sonnet-4-6",xai:"grok-4.7",openrouter:"openrouter/auto", pangram: "Pangram" } as Record<string, string>)[id] ??
        "",
    );
  const origin=entry.origin||customOrigin;
  const [note, report] = useState(""),
    [busy, wait] = useState(false),
    [models, list] = useState<string[]>(bedrock(id)?awsModels:[]),
    [instructions, edit] = useState(previous?.instructions ?? "");
  const [rate, price] = useState(String(previous?.rate ?? "")),
    [limit, cap] = useState(String(previous?.limit ?? ""));
  const [consent,approve]=useState("");
  let preview="";
  if(pending && model.trim() && id!=="demo"){
    try{
      const dest=originOf(origin.trim());
      preview=dest+" · "+model.trim()+"\n"+pending.preview({id,origin:dest,model:model.trim(),instructions,binding:""});
    }catch{/* Invalid inputs must be corrected before reviewing. */}
  }
  const key = binding(l.owner, id);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  const [present,markPresent]=useState(false);
  useEffect(()=>{
    let active=true;
    markPresent(false);approve("");report("");
    if (id!=="keyless" && id!=="demo") void c.secrets.has(binding(l.owner,id)).then(r=>{
      if (active && "present" in r && r.present) markPresent(true);
    }).catch(()=>{});
    return ()=>{active=false;};
  },[c,l,id]);
  async function run(action: string) {
    if (busy || l.signal.aborted) return;
    wait(true);
    report("");
    try {
      if (action === "remove") {
        if (previous) revoke(previous);
        const r = id==="demo" ? {deleted:true} : await c.secrets.delete(key);
        if (!("deleted" in r)) throw Error(unavailable);
        markPresent(false);
        if (previous) await jobs(c, l).remove(previous);
        await save(c, l, (s) => ({ ...s, providers: s.providers.filter((p) => p.id !== id) }));
        if(mounted.current)close();
        return;
      }
      if (!ready) throw Error(unavailable);
      const dest = originOf(origin.trim());
      if ((!model.trim() && action!=="test") || new TextEncoder().encode(model).length > 128) throw Error("Enter a model name.");
      if (action === "test" && previous) {
        const start = performance.now();
        if (bedrock(id)) {
          const stream=decoder(id);
          const test={...previous,model:model.trim()};
          await send(c,l,test,payload(test,"Reply OK",[]),s=>stream.push(s),undefined,stream.usage);
          stream.finish();
          report("Connected");
          return;
        }
        // The public OpenRouter model list does not authenticate a key.
        if(id==="openrouter")await send(c,l,previous,{method:"GET",path:"/api/v1/key"},()=>{});
        let body = "";
        await send(
          c,
          l,
          previous,
          id === "pangram"
            ? {
                method: "POST",
                path: "/task",
                body: JSON.stringify({
                  text: "This is a connection test with sample text from the application. ".repeat(5),
                  public_dashboard_link: false,
                }),
                contentType: "application/json",
              }
            : { method: "GET", path: base(id) + "models" },
          (s) => (body += s),
        );
        if (id==="pangram") {report("Connected");return;}
        let ids: string[] = [];
        try {
          ids = JSON.parse(body)
            .data.filter((v: { id: unknown }) => typeof v.id === "string")
            .slice(0, 100)
            .map((v: { id: string }) => v.id);
        } catch { throw Error("Invalid model list."); }
        if (!ids.length) throw Error("No models returned. Check access or enter a model ID.");
        list(ids);
        if(!ids.includes(model)){
          const candidate=ids.find(id=>/^(gpt-|o[134]|claude-|grok-|openrouter\/auto)/.test(id) &&
            !/(embedding|audio|image|realtime|transcribe|tts|search|moderation)/.test(id));
          choose(candidate??"");
        }
        report("Connected · " + ((performance.now() - start) / 1000).toFixed(1) + " seconds");
        return;
      }
      if ([rate, limit].some((v) => v && (!Number.isFinite(+v) || +v <= 0 || +v > 1000000)))
        throw Error("Enter positive amounts or leave blank.");
      if (+limit && !+rate)throw Error("Enter a token rate to set a monthly limit.");
      if (action === "key") {
        const r =
          id === "keyless"
            ? await c.outbound.confirmOrigin({ id, account: l.owner, origin: dest })
            : await c.secrets.set({ ...key, ...(!entry.origin ? { origin: dest } : {}) });
        if (!("status" in r)) throw Error(unavailable);
        if (r.status !== "saved") {
          report("Cancelled");
          return;
        }
        markPresent(true);
        if (previous) {
          revoke(previous);
          await jobs(c, l).remove(previous);
        }
      }
      if (id !== "keyless") {
        const result = await c.secrets.has(key);
        if (!("present" in result && result.present)) throw Error("Enter a key first.");
      }
      const item = {
        id,
        origin: dest,
        model: model.trim(),
        instructions,
        refused:action==="key"?false:previous?.refused,
        rate: +rate || undefined,
        limit: +limit || undefined,
        binding: action === "key" ? crypto.randomUUID() : previous!.binding,
      };
      await save(c, l, (s) => {
        const others = s.providers.filter((p) => p.id !== id);
        return {
          ...s,
          providers:
            action === "default" || s.providers[0]?.id === id
              ? [{ ...s.providers.find((x) => x.id === id), ...item }, ...others]
              : [...others, { ...s.providers.find((x) => x.id === id), ...item }],
        };
      });
      if(mounted.current){
        if(action==="key"&&preview&&consent===preview&&!l.signal.aborted&&pending)pending.send(item);
        else (saved??close)();
      }
    } catch (e) {
      report(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Couldn’t update provider. Check the destination and try again.",
      );
    } finally {
      wait(false);
    }
  }
  if (id==="demo") return <Panel title="Demo" kind="sheet" close={close}>
    <div className="ai"><h2>Demo · offline</h2>
      <p>Sample answers stream on this phone. No network, key or charges.</p>
      <button className="button primary" disabled={busy} onClick={async()=>{
        wait(true);
        try {
          const demo=previous ?? {id,model:"Demo",origin,binding:crypto.randomUUID()};
          await save(c,l,s=>({...s,providers:saved?[...s.providers.filter(p=>p.id!==id),demo]:[demo,...s.providers.filter(p=>p.id!==id)]}));
          if(mounted.current)(saved??close)();
        } catch { report("Couldn’t save Demo."); } finally { wait(false); }
      }}>{saved?"Use Demo":"Use Demo as default"}</button>
      {previous && <button className="row" disabled={busy} onClick={()=>void run("remove")}>Remove Demo</button>}
      <p role="status">{note}</p><button className="row" onClick={close}>Close</button>
    </div></Panel>;
  return (
    <Panel
      title={entry.label}
      kind="sheet"
      close={close}
    >
      <div className="ai">
        <h2 tabIndex={-1} autoFocus>{label(id)}</h2>
        {bedrock(id) && <>
          <p>Use a Bedrock bearer API key. Access keys and SigV4 signing are unsupported. Converse returns the complete answer without streaming. Some models route across regions within the selected geography. Model availability varies by region. Remove this key before changing regions.</p>
          <label>Region<select disabled={busy||!!previous} value={id} onChange={e=>region(e.target.value)}>
            {regions.map(r=><option key={r.id} value={r.id}>{r.id.slice(8)}</option>)}
          </select></label>
        </>}
        <label>
          HTTPS origin
          <input
            value={origin}
            disabled={!!entry.origin || !!previous || busy}
            onChange={(e) => url(e.target.value)}
          />
        </label>
        {previous && !entry.origin && <small>Remove this destination before changing hosts.</small>}
        {id !== "pangram" && (
          <>
            <label>
              {bedrock(id)?"Model ID · pick a suggestion or enter your own":"Model · enter a name or save the key first, then load models"}
              <input list="models" value={model} maxLength={128} onChange={(e) => choose(e.target.value)} />
            </label>
            {!!models.length && <select aria-label="Choose model" value={models.includes(model)?model:""} onChange={e=>choose(e.target.value)}>
              <option value="">Enter another ID</option>{models.map(m=><option key={m}>{m}</option>)}
            </select>}
            <datalist id="models">
              {models.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
            <label>
              Blended USD per million tokens (optional)
              <input inputMode="decimal" value={rate} onChange={(e) => price(e.target.value)} />
            </label>
            <label>
              Monthly limit in USD (optional)
              <input inputMode="decimal" value={limit} onChange={(e) => cap(e.target.value)} />
            </label>
            {!!limit&&<button className="row" onClick={()=>cap("")}>Remove monthly limit on save</button>}
            <label>
              Instructions
              <textarea
                maxLength={500}
                value={instructions}
                placeholder="Keep answers short, neutral and sourced."
                onChange={(e) => edit(e.target.value)}
              />
            </label>
          </>
        )}
        <p>
          {!ready
            ? unavailable
            : id === "keyless"
              ? "Hacklet will confirm this destination."
              : (previous ? "•••••••• · " : "") + "Keys stay in Hacklet’s secure storage on this phone."}
        </p>
        <p role="status">{busy ? "Working…" : note}</p>
        {preview && <><details><summary>Review pending request</summary><pre>{preview}</pre></details>
          <label><input type="checkbox" checked={consent===preview} disabled={busy}
            onChange={e=>approve(e.target.checked?preview:"")}/> Send this request to {origin} after saving. Provider charges may apply.</label></>}
        <button className="button primary" disabled={busy || !ready} onClick={() => void run("key")}>
          {id === "keyless" ? "Confirm destination" : previous ? "Replace key" : "Enter key"}
        </button>
        {previous && (
          <>
            <button className="row" disabled={busy || !ready} onClick={() => void run("test")}>
              {bedrock(id) ? "Test model · may use quota" : id === "pangram" ? "Test with sample text · may use quota" : "Test connection and load models"}
            </button>
            {id !== "pangram" && (
              <>
                <button className="row" disabled={busy || !ready} onClick={() => void run("save")}>
                  Save changes
                </button>
                <button className="row" disabled={busy || !ready} onClick={() => void run("default")}>
                  Make default
                </button>
              </>
            )}
          </>
        )}
        {(previous || present) && (
          <>
            <button className="row" disabled={busy} onClick={() => void run("remove")}>
              Remove provider and key
            </button>
          </>
        )}
        <button className="row" disabled={busy} onClick={close}>
          Close
        </button>
      </div>
    </Panel>
  );
}
