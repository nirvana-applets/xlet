import { card, COLORS } from "../../cards";
import { read } from "../../ai/provider";
import { fingerprint, type Result } from "../../ai/pangram";
import { transcript, type Transcript } from "../../ai/export";
import { useEffect, useRef, useState } from "react";
import { useHacklet } from "hacklet/sdk/react";
import { useAccount } from "../../account/Account";
import type { Lease } from "../../account/boundary";
import type { Folder, Saved } from "../../data/keep";
import { Panel } from "../../sheets/Panel";

const formats = {
  Links: ["txt", "text/plain"],
  Markdown: ["md", "text/markdown"],
  CSV: ["csv", "text/csv"],
  JSON: ["json", "application/json"],
};
type Format = keyof typeof formats;
function cell(text: string) {
  const safe = /^[\s]*[=+@-]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}
function escape(text: string) {
  return text.replace(/[\\`*_{}[\]()<>#!|~]/g, (c) => "\\" + c).replace(/\n/g, " ");
}
export function format(
  rows: Saved[],
  folders: Folder[],
  kind: Format,
  notes: boolean,
  checks?: Map<string, Result>,
) {
  const entries = rows.map(({ url, snapshot, savedAtMs, note, folderIds }) => ({
    url,
    snapshot,
    saved: new Date(savedAtMs).toISOString(),
    status: "Saved copy · current status unknown",
    ...(kind === "JSON" && checks?.has(snapshot.id)
      ? {
          privateCheck: {
            source: "Pangram",
            label: checks.get(snapshot.id)!.label,
            at: checks.get(snapshot.id)!.at,
            fraction: checks.get(snapshot.id)!.fraction,
          },
        }
      : {}),
    folders: folderIds.map((id) => folders.find((f) => f.id === id)?.name ?? ""),
    ...(notes ? { note } : {}),
  }));
  if (kind === "JSON") return JSON.stringify(entries, null, 2);
  if (kind === "Links") return entries.map((i) => i.url).join("\n");
  if (kind === "CSV")
    return [
      "Link,Author,Saved,Text,Folders,Note,Status",
      ...entries.map((i) =>
        [i.url, i.snapshot.handle, i.saved, i.snapshot.text, i.folders.join(", "), i.note ?? "", i.status]
          .map(cell)
          .join(","),
      ),
    ].join("\r\n");
  return entries
    .map((i) =>
      [
        "- [@" + escape(i.snapshot.handle) + "](" + i.url.replace(/[()<>\\\s]/g, c=>"%"+c.charCodeAt(0).toString(16)) + ") · " + i.status + " · " + i.saved,
        "  " + escape(i.snapshot.text),
        i.folders.length ? "  Folders · " + escape(i.folders.join(", ")) : "",
        i.note ? "  Note · " + escape(i.note) : "",
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");
}
export function Export({
  rows,
  folders,
  lease,
  close,
  chats,
}: {
  chats?: Transcript[];
  rows: Saved[];
  folders: Folder[];
  lease: Lease;
  close: () => void;
}) {
  const client = useHacklet(),
    { boundary } = useAccount();
  const [png,image]=useState(false),[index,pick]=useState(0),[palette,paint]=useState<keyof typeof COLORS>("dusk");
  const [includeChecks, toggleChecks] = useState(false);
  async function contents() {
    if (chats) return transcript(chats, kind);
    if (!includeChecks || kind !== "JSON") return format(rows, folders, kind, notes);
    const cached = await read<Result[]>(client, lease, "writing-checks", []);
    const matches = new Map<string, Result>();
    for (const row of rows) {
      if (task.current.cancelled || lease.signal.aborted) throw Error();
      const key = await fingerprint([row.snapshot], "This post");
      const match = cached.find((x) => x.key === key);
      if (match) matches.set(row.snapshot.id, match);
    }
    return format(rows, folders, kind, notes, matches);
  }
  const [kind, choose] = useState<Format>(chats ? "Markdown" : "Links"),
    [notes, include] = useState(false);
  const [status, report] = useState(""),
    [busy, wait] = useState(false),
    [ready, set] = useState(false);
  const task = useRef<{ id?: number; stop?: () => void; cancelled: boolean }>({ cancelled: false });
  const prepared=useRef<Uint8Array|null>(null);
  function cancel() {
    const t = task.current;
    t.cancelled = true;
    t.stop?.();
    if (t.id !== undefined) void client.files.cancel({ transferId: t.id }).catch(() => {});
    t.id = undefined;
  }
  useEffect(() => cancel, []);
  async function prepare(reuse?:Uint8Array) {
    if ((!reuse && busy) || (!rows.length && !chats?.length) || lease.signal.aborted) return;
    wait(true);
    report("Preparing…");
    const t: typeof task.current = { cancelled: false };
    task.current = t;
    try {
      if (rows.length > 500) throw Error();
      const data = reuse??(png?await card(rows[index],palette,lease):new TextEncoder().encode(await contents()));
      prepared.current=data;
      if (data.length > 16 * 1024 * 1024) throw Error();
      const [ext, mime] = png?["png","image/png"]:formats[kind];
      const result = await client.files.begin({
        name: png?"Keep-"+(index+1)+".png":(chats ? "Chats." : "Keep.") + ext,
        mime,
        size: data.length,
      });
      if (!("transferId" in result)) throw Error();
      t.id = result.transferId;
      t.stop = boundary.track(lease, result);
      if (t.cancelled || lease.signal.aborted) {
        cancel();
        return;
      }
      for (let at = 0, seq = 0; at < data.length; at += 49152, seq++) {
        if (t.cancelled || lease.signal.aborted) return;
        let binary="";
        const end=Math.min(data.length,at+49152);
        for(let i=at;i<end;i+=4096)binary+=String.fromCharCode(...data.subarray(i,Math.min(end,i+4096)));
        const chunk=btoa(binary);
        if (await client.files.chunk({ ...result, seq, data: chunk })) throw Error();
        report(Math.min(100, Math.round((100 * (at + 49152)) / data.length)) + "%");
      }
      if (!t.cancelled) {
        report("File ready");
        set(true);
      }
    } catch {
      cancel();
      report("Couldn’t prepare this file. Choose fewer items or try again.");
    } finally {
      wait(false);
    }
  }
  async function deliver(share: boolean) {
    const t = task.current;
    if (t.id === undefined || busy || lease.signal.aborted) return;
    wait(true);
    try {
      const result = await client.files[share ? "share" : "save"]({ transferId: t.id });
      if("saved" in result && !result.saved){
        // Android consumes the transfer even when its picker is cancelled.
        // Re-stage the exact bytes. Delivery still needs another tap.
        if(t.cancelled || lease.signal.aborted || !prepared.current)return;
        cancel();set(false);
        await prepare(prepared.current);
        return;
      }
      cancel();
      set(false);
      report(
        "opened" in result
          ? "Share sheet opened"
          : "saved" in result
            ? result.saved
              ? "Saved"
              : "Cancelled"
            : "File action unavailable",
      );
    } catch {
      cancel();set(false);report("Couldn’t deliver file");
    } finally {
      wait(false);
    }
  }
  const preview = chats
    ? transcript(chats.slice(0, 1), kind)
    : format(rows.slice(0, 1), folders, kind, notes);
  return (
    <Panel kind="sheet" title="Export" close={close}>
      <h2>{chats ? (chats.length === 1 ? "Export chat" : "Export " + chats.length + " chats") : "Export · " + rows.length + " saved copies"}</h2>
      <div className="keep-rail keep-actions">
        {!chats&&client.limits.fileTransfer&&<button disabled={busy||ready} aria-pressed={png} onClick={()=>{report("");image(true);}}>PNG card</button>}
        {(Object.keys(formats) as Format[])
          .filter((f) => !chats || f === "Markdown" || f === "JSON")
          .map((f) => (
            <button key={f} disabled={busy || ready} aria-pressed={!png&&kind === f} onClick={() => { report(""); image(false); choose(f); }}>
              {f}
            </button>
          ))}
      </div>
      {png && <>
        <label>Card theme<select disabled={busy||ready} value={palette} onChange={e=>paint(e.target.value as keyof typeof COLORS)}>
          {Object.keys(COLORS).map(k=><option key={k}>{k}</option>)}</select></label>
        <label>Saved post<select disabled={busy||ready} value={index} onChange={e=>pick(+e.target.value)}>
          {rows.map((r,i)=><option value={i} key={i}>{i+1} · @{r.snapshot.handle}</option>)}</select></label>
        <p>One PNG per save. Up to 30 lines of text. Includes the first image when still loaded. Private notes stay out.</p>
      </>}
      {!png && !chats && kind !== "Links" && (
        <label className="row">
          <input
            style={{ width: "auto" }}
            type="checkbox"
            disabled={busy || ready}
            checked={notes}
            onChange={(e) => include(e.target.checked)}
          />
          Include private notes
        </label>
      )}
      {!png && !chats && kind === "JSON" && client.limits.fileTransfer && (
        <label className="row">
          <input
            type="checkbox"
            style={{ width: "auto" }}
            disabled={busy || ready}
            checked={includeChecks}
            onChange={(e) => toggleChecks(e.target.checked)}
          />
          Include matching private Pangram results in the file
        </label>
      )}
      {png?<pre className="keep-preview">{rows[index].snapshot.text.slice(0,550)}</pre>:<><h3>First item</h3>
      <pre className="keep-preview">{preview.slice(0, 550)}</pre>
      <small>{chats
        ? "Full conversation text and attached post links. PDF and image cards are unavailable."
        : "Up to 500 loaded copies. Text only. PDF, archives and embedded media unavailable."}</small></>}
      <p role="status">{status}</p>
      {!client.limits.fileTransfer ? (
        <button
          className="row"
          onClick={() => {
            const text=chats?transcript(chats,kind):format(rows,folders,kind,notes);
            if(text.length>4000)return report("Share up to 4,000 characters. Choose fewer items.");
            void client.share({text}).catch(()=>report("Couldn’t share. Choose fewer items."));
          }}
        >
          Share text
        </button>
      ) : ready ? (
        <>
          <button className="row" disabled={busy} onClick={() => void deliver(false)}>
            Save file
          </button>
          <button className="row" disabled={busy} onClick={() => void deliver(true)}>
            Share file
          </button>
        </>
      ) : (
        <button className="button primary" disabled={busy} onClick={() => void prepare()}>
          Prepare file
        </button>
      )}
      <button className="row" onClick={close}>
        {busy ? "Cancel" : "Close"}
      </button>
    </Panel>
  );
}
