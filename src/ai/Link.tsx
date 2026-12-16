import { useState, useEffect, useRef } from "react";
import { useHacklet } from "hacklet/sdk/react";
import type { Lease } from "../account/boundary";
import { articleStore } from "../data/articles";
import { Panel } from "../sheets/Panel";
import { source, postLink, type Attachment } from "./stream";

export function LinkPicker({
  lease,
  close,
  done,
}: {
  lease: Lease;
  close(): void;
  done(posts: Attachment[]): void;
}) {
  const c = useHacklet(),
    [url, type] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [posts, attach] = useState<Attachment[]>([]);
  const task = useRef<AbortController | null>(null);
  useEffect(() => () => task.current?.abort(), []);
  async function load() {
    const id = postLink(url.trim());
    if (!id || posts.some((x) => x.id === id)) {
      fail("Enter a new X post link.");
      return;
    }
    if (task.current || lease.signal.aborted || posts.length >= 10) return;
    const a = new AbortController();
    task.current = a;
    wait(true);
    fail("");
    const act = c.context("act"),
      generation = act.state.generation;
    const current = () => !a.signal.aborted && !lease.signal.aborted && !document.hidden;
    try {
      // Prove the viewer before reading a detail route without account controls.
      await act.navigate("https://x.com/home");
      await act.wait({target:{css:'button[aria-label="Account menu"]'},state:"visible"},10000);
      const bound=act.state.generation;
      const same=()=>current() && bound!==generation && act.state.bound && act.state.generation===bound;
      if (!same()) throw Error();
      const menu=await act.invoke("openViewer");
      if (!menu.noop && same()) {
        await new Promise(resolve=>setTimeout(resolve,500));
        if (!same()) throw Error();
        await act.invoke("closeViewer");
      }
      if (!same()) throw Error();
      if (lease.handle) await act.invoke("bindViewer",{handle:lease.handle,id:lease.owner.slice(2)});
      if (!same()) throw Error();
      await act.navigate("https://x.com/i/web/status/"+id,{sameDocument:true});
      await act.wait({ target: { css: 'article a[href$="/status/' + id + '"]' }, state: "attached" }, 10000);
      const matched = () => same() &&
        new URL(act.state.url).origin === "https://x.com" &&
        new URL(act.state.url).pathname.endsWith("/status/" + id);
      if (!matched()) throw Error();
      const feed = articleStore(c, lease, id, () => false, "act");
      try {
        for (let i = 0; i < 40 && matched(); i++) {
          const state = feed.getSnapshot();
          const post = state.rows.find((p) => p.id === id && !p.ad && !state.stale.has(id));
          if (post && /^\w{1,15}$/.test(post.author.handle)) {
            attach((old) => [...old, source(post)]);
            type("");
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, 150));
        }
        throw Error();
      } finally {
        feed.close();
      }
    } catch {
      if (current()) fail("Couldn’t load this post. Check the link and try again.");
    } finally {
      task.current = null;
      wait(false);
    }
  }
  return (
    <Panel title="Attach posts" kind="sheet" close={close}>
      <div className="ai">
        <h2>Attach posts</h2>
        <p>Load up to 10 X posts. Sending saves copies in this chat.</p>
        <input
          type="url"
          aria-label="X post link"
          placeholder="https://x.com/…"
          disabled={busy}
          value={url}
          onChange={(e) => type(e.target.value)}
        />
        {error && <p role="alert">{error}</p>}
        <button
          className="row"
          disabled={!url.trim() || busy || posts.length >= 10}
          onClick={() => void load()}
        >
          {busy ? "Loading post…" : error ? "Retry" : "Load post"}
        </button>
        {posts.map((p) => (
          <button className="row" key={p.id} onClick={() => attach(posts.filter((x) => x.id !== p.id))}>
            Remove · @{p.author} · {p.text.slice(0, 70)}
          </button>
        ))}
        <button className="button primary" disabled={busy || !posts.length} onClick={() => done(posts)}>
          Continue · {posts.length}
        </button>
        <button className="row" onClick={close}>
          Cancel
        </button>
      </div>
    </Panel>
  );
}
