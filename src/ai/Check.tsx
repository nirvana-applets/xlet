import { count } from "./stats";
import { useState, useEffect, useRef } from "react";
import { useHacklet, useRouter } from "hacklet/sdk/react";
import { Panel } from "../sheets/Panel";
import type { Lease } from "../account/boundary";
import type { Post } from "../shared/post";
import { available, change, read, settings, unavailable, type Provider } from "./provider";
import { fingerprint, bodyFor, check, enough, type Result } from "./pangram";
export function Check({
  post,
  thread,
  lease: l,
  close,
}: {
  post: Post;
  thread: Post[];
  lease: Lease;
  close(): void;
}) {
  const c = useHacklet(),
    { navigate } = useRouter();
  const [all, toggle] = useState(false),
    [key, identify] = useState(""),
    [provider, set] = useState<Provider>(),
    [result, show] = useState<Result>();
  const [status, report] = useState(""),
    [busy, wait] = useState(false),
    [retry, refresh] = useState(0);
  const task = useRef<AbortController | null>(null);
  const posts = all ? thread : [post],
    text = posts.map((p) => p.text).join("\n\n");
  const scope = all ? thread.length + " loaded posts by this author" : "This post";
  useEffect(() => {
    let live = true;
    identify("");
    report("");
    show(undefined);
    set(undefined);
    void Promise.all([
      fingerprint(posts, scope),
      settings(c, l),
      read<Result[]>(c, l, "writing-checks", []),
      available(c),
    ]).then(
      ([hash, s, rows, ok]) => {
        if (!live) return;
        identify(hash);
        show(rows.find((r) => r.key === hash));
        if (!ok) report(unavailable);
        else set(s.providers.find((p) => p.id === "pangram"));
      },
      () => {
        if (live) report("Couldn’t read private results.");
      },
    );
    return () => {
      live = false;
      task.current?.abort();
    };
  }, [text, scope, retry, l]);
  async function run() {
    if (!provider || !key || task.current) return;
    const a = new AbortController();
    task.current = a;
    wait(true);
    report("");
    try {
      const r = { ...(await check(c, l, provider, text, a.signal)), at: Date.now(), key };
      if (a.signal.aborted) return;
      show(r);
      count(c, l, "checked");
      await change<Result[]>(c, l, "writing-checks", [], (rows) =>
        [r, ...rows.filter((x) => x.key !== key)].slice(0, 120),
      );
    } catch (e) {
      report(e instanceof Error ? e.message : "Couldn’t finish check.");
    } finally {
      wait(false);
      task.current = null;
    }
  }
  return (
    <Panel title="AI-writing check" kind="sheet" close={close}>
      <div className="ai">
        <h2>AI-writing check</h2>
        {thread.length > 1 && (
          <button className="row" disabled={busy} onClick={() => toggle(!all)}>
            {all ? "Check only this post" : "Check loaded thread · " + thread.length + " posts"}
          </button>
        )}
        <strong>{scope}</strong>
        {result && (
          <>
            <h2>{result.label}</h2>
            <progress max={1} value={result.fraction} aria-label="Share marked AI-written" />
            <p>Checked by Pangram · {new Date(result.at).toLocaleString()}</p>
            <details>
              <summary>What does this mean?</summary>The bar shows the share marked AI-written. Mixed can
              include assisted writing. Short or unusual writing can be misclassified. This is a private
              estimate, never proof.
            </details>
          </>
        )}
        {status && <p role="alert">{status}</p>}
        {!key ? (
          status ? (
            <button className="row" onClick={() => refresh(retry + 1)}>
              Retry
            </button>
          ) : (
            <p>Loading…</p>
          )
        ) : !enough(text) ? (
          <p>Too short to check reliably · 50 words minimum</p>
        ) : !provider ? (
          <>
            <p>Set up Pangram for a private writing estimate.</p>
            <button
              className="row"
              onClick={() => {
                close();
                navigate({
                  screen: "ai-settings",
                  params: { label: "AI and integrations" },
                  skipGuard: true,
                });
              }}
            >
              Provider settings
            </button>
          </>
        ) : (
          <>
            <p>
              Send only the selected text to {provider.origin}? This uses provider quota. Include protected
              text only with permission. No public link will be requested.
            </p>
            <details>
              <summary>Preview exact request</summary>
              <pre>{bodyFor(text)}</pre>
            </details>
            {busy ? (
              <button className="row" onClick={() => task.current?.abort()}>
                Checking… Stop
              </button>
            ) : (
              <button className="button primary" onClick={() => void run()}>
                {result ? "Check again" : "Send to Pangram"}
              </button>
            )}
          </>
        )}
        <button className="row" onClick={close}>
          Close
        </button>
      </div>
    </Panel>
  );
}
