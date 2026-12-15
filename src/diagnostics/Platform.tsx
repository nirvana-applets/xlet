import { useEffect, useRef, useState } from "react";
import type { Hacklet } from "hacklet/sdk";

// Isolate fake-key checks from every real numeric viewer partition.
const account = "diagnostic_only";
const binding = { account, name: "key", outbound: "openai" };
const custom = { account, id: "keyless" };
const flags = ["secrets", "outbound", "mediaSave", "fileTransfer", "clipboard", "haptics", "bars", "browser"] as const;

export function Platform({ client }: { client: Hacklet }) {
  const { files, media, secrets, outbound, browser, shell } = client;
  const [report, show] = useState("");
  const [photo, setPhoto] = useState("");
  const [file, setFile] = useState<number>();
  const request = useRef<number | undefined>(undefined);
  const save = useRef<number | undefined>(undefined);
  const sequence = useRef(0);
  const progress = useRef(0);

  useEffect(() => {
    function finish(id: number, result: string) {
      if (id !== request.current) return;
      show(result + " · chunks " + sequence.current);
      request.current = undefined;
    }
    const off = [
      outbound.onChunk(e => {
        if (e.requestId !== request.current) return;
        sequence.current = e.seq === sequence.current ? e.seq + 1 : -1;
        show(sequence.current < 0 ? "Out of order" : "Ordered chunks " + sequence.current);
      }),
      outbound.onDone(e => finish(e.requestId, "Done " + e.status)),
      outbound.onError(e => finish(e.requestId, e.reason + " " + (e.status ?? ""))),
      media.onProgress(e => {
        if (e.saveId === save.current) show("Received " + (progress.current = e.received));
      }),
      media.onSaved(e => {
        if (e.saveId === save.current) show("Gallery saved · progress bytes " + progress.current);
      }),
      media.onFailed(e => {
        if (e.saveId === save.current) show("Gallery " + e.reason);
      }),
    ];
    return () => off.forEach(stop => stop());
  }, [outbound, media]);

  function button(label: string, action: () => unknown) {
    return <button onClick={async () => {
      show(label + "…");
      try {
        const result = await action();
        if (result !== undefined) show(typeof result === "string" ? result : JSON.stringify(result));
      } catch (error) {
        show(label + " " + ((error as {code?: string}).code ?? "failed"));
      }
    }}>{label}</button>;
  }
  async function requestProbe(path: string, id = custom.id) {
    if (request.current !== undefined) return "Cancel first";
    sequence.current = 0;
    const result = await outbound.request(path.startsWith("/server-events/") ? {
      account, id, path, method: "POST", body: '{"event":"probe"}', contentType: "application/json", accept: "text/event-stream",
    } : { account, id, path, method: "GET",
      accept: path === "/test" || path.includes("stream") ? "text/event-stream" : "application/json" });
    if (!("requestId" in result)) return result;
    request.current = result.requestId;
  }
  function confirm(label: string, origin: string) {
    return button(label, () => outbound.confirmOrigin({ ...custom, origin }));
  }
  async function prepare() {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#1484df";
    ctx.fillRect(0, 0, 300, 150);
    ctx.fillStyle = "white";
    ctx.font = "24px sans-serif";
    ctx.fillText("Hacklet PNG", 50, 80);
    const data = canvas.toDataURL("image/png").split(",")[1];
    const result = await files.begin({ name: "hacklet-probe.png", mime: "image/png", size: atob(data).length });
    if (!("transferId" in result)) return result;
    const { transferId } = result;
    setFile(transferId);
    for (let i = 0; i < data.length; i += 512) {
      const failure = await files.chunk({ transferId, seq: i / 512, data: data.slice(i, i + 512) });
      if (failure) return failure;
    }
    return "PNG ready · chunks " + Math.ceil(data.length / 512);
  }
  async function gallery(cancel: boolean) {
    progress.current = 0;
    const result = await media.save({ url: photo, kind: "image", name: "hacklet-probe" });
    if (!("saveId" in result)) return result;
    save.current = result.saveId;
    if (cancel) await media.cancel(result);
  }
  async function bars(dark: boolean) {
    const color = dark ? "#102f50" : "#e0f4ff";
    document.documentElement.dataset.theme = dark ? "dim" : "light";
    return await shell.setBars({ status: color, navigation: color, darkIcons: !dark }) ?? "Bars applied";
  }
  return <details>
    <summary style={{padding:12}}>Platform checks</summary>
    <p role="status">{report}</p>
    {button("Flags", () => flags.map(k => k + "=" + String(client.limits[k])).join(" "))}
    {button("Light bars", () => bars(false))}
    {button("Dark bars", () => bars(true))}
    {(["light", "medium", "selection"] as const).map(kind =>
      <span key={kind}>{button("Tick " + kind, () => {
        client.haptics.tick({kind});
        return "Tick requested " + kind;
      })}</span>)}
    {button("Copy", async () => { await navigator.clipboard.writeText("Hacklet probe"); return "Copied"; })}
    <input placeholder="Paste probe here" onChange={e => show(e.target.value === "Hacklet probe" ? "Matched" : "Mismatch")} />
    {button("Browser", () => browser.open({url:"https://example.org/"}))}
    {button("Refuse X", () => browser.open({url:"https://x.com/"}))}
    {button("Set fake key", () => secrets.set(binding))}
    {button("Has", () => secrets.has(binding))}
    {button("Delete", () => secrets.delete(binding))}
    {button("Models", () => requestProbe("/v1/models", "openai"))}
    {button("Bad path", () => requestProbe("/other", "openai"))}
    {confirm("Site", "https://x.com")}
    {confirm("Private", "https://127.0.0.1")}
    {button("Storage revision", async () => "Revision " + (await client.storage.list("unconfirmed", {limit:1})).namespaceRevision)}
    {confirm("Postman", "https://postman-echo.com")}
    {button("Events", () => requestProbe("/server-events/5"))}
    {button("Long events", () => requestProbe("/server-events/30"))}
    {confirm("SSE host", "https://sse.dev")}
    {button("SSE test", () => requestProbe("/test"))}
    {confirm("GitHub raw", "https://raw.githubusercontent.com")}
    {button("Response cap", () => requestProbe("/datasets/geo-countries/master/data/countries.geojson"))}
    {confirm("Wikimedia", "https://stream.wikimedia.org")}
    {button("Stream", () => requestProbe("/v2/stream/recentchange"))}
    {button("Cancel stream", () => request.current === undefined ? "Idle" : outbound.cancel({ requestId: request.current }))}
    {confirm("HTTPBin", "https://httpbin.org")}
    {button("Redirect", () => requestProbe("/redirect/1"))}
    {button("Prepare PNG", prepare)}
    {file !== undefined && <>
      {button("Save PNG", async () => { const result = await files.save({transferId:file}); setFile(undefined); return result; })}
      {button("Share PNG", async () => { const result = await files.share({transferId:file}); setFile(undefined); return result; })}
      {button("Cancel PNG", async () => { await files.cancel({transferId:file}); setFile(undefined); return "Cancelled"; })}
    </>}
    {button("Find photo", async () => {
      const url = await client.context("primary").read<string>({reader:"feedPhoto"});
      setPhoto(url);
      return url ? "Feed photo ready" : "No feed photo";
    })}
    {photo && <>
      {button("Save photo", () => gallery(false))}
      {button("Cancel photo", () => gallery(true))}
    </>}
  </details>;
}
