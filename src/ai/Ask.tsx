import {configured} from "./provider";
import { AISettings, AddProvider } from "./Settings";
import { Check } from "./Check";
import { enough } from "./pangram";
import { useToast } from "../ui/feedback";
import { chats, type Page, type Chat } from "./chats";
import { jobs, type Progress, type Job } from "./jobs";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useHacklet, useRouter } from "hacklet/sdk/react";
import { useAccount } from "../account/Account";
import type { Post } from "../shared/post";
import { Icon } from "../ui/Icon";
import type { PostEvents } from "../ui/PostCell";
import { Panel } from "../sheets/Panel";
import { Skeleton } from "../ui/states";
import {
  save,
  warning,atLimit,
  change,
  available,
  defaults,
  label,
  type Settings,
  type Provider,
} from "./provider";
import { payload, source, type Attachment, type Turn } from "./stream";
import type { Lease } from "../account/boundary";

export function PrivateRow({
  post,
  events,
  related,
}: {
  post: Post;
  events: PostEvents;
  related: readonly Post[];
}) {
  const { lease } = useAccount(),
    [mode, open] = useState(""),
    [hint, tell] = useState(false);
  const c = useHacklet(),
    { navigate } = useRouter(),
    [linked, set] = useState<Chat[]>([]);
  useEffect(() => {
    if (lease && !post.ad)
      void chats(
        c,
        lease,
      )<Page<Chat>>("/chats?post=" + post.id).then(
        (r) => set(r.items),
        () => {},
      );
  }, [lease, post.id, mode]);
  useEffect(() => {
    if (!lease || post.ad) return;
    void change<number>(c, lease, "private-hints", 0, (n) => {
      if (n < 3) tell(true);
      return Math.min(3, n + 1);
    }).catch(() => {});
  }, [lease, post.id]);
  if (!lease || post.ad) return null;
  const thread = related
    .slice(
      0,
      Math.max(
        0,
        related.findIndex((x) => x.id === post.id),
      ),
    )
    .filter((x) => x.author.handle === post.author.handle && !x.ad);
  const replies = related
    .slice(related.findIndex((x) => x.id === post.id) + 1)
    .filter((x) => !x.ad)
    .slice(0, 50);
  const posts = [...thread.slice(-10), post, ...(post.quote ? [post.quote] : [])].map(source);
  return (
    <>
      {hint && <small>Only you see these</small>}
      <div className="private-actions">
        <Icon name="lock" size={16} />
        <button onClick={() => open("ask")}>Ask</button>
        {linked.length > 0 && (
          <button onClick={() => navigate(linked.length===1 ? {screen:"chat-thread",params:{id:linked[0].id,label:"Chat"},skipGuard:true} : { screen: "chat", params: { post: post.id },skipGuard:true })}>
            {linked.length===1?"1 chat":linked.length+" chats"}
          </button>
        )}
        {!!post.text.trim() && (
          <button onClick={() => open("check")}>
            Check{" "}{!enough(post.text) && <small>Too short to check reliably</small>}
          </button>
        )}
        {!!post.media?.length && <button onClick={() => events.media(post, 0, true)}>Download</button>}
        <button onClick={() => events.file?.(post)}>File</button>
      </div>
      {!enough(post.text) && !!thread.length && (
        <button className="row" onClick={() => open("check")}>
          Review loaded thread for Check
        </button>
      )}
      {!!replies.length && (
        <button className="row" onClick={() => open("digest")}>
          Ask about {replies.length} loaded replies
        </button>
      )}
      {mode === "digest" && (
        <Ask
          lease={lease}
          post={post.id}
          posts={[post, ...replies].map(source)}
          initial="Summarize these loaded replies. Cite their supplied post links for each point."
          close={() => open("")}
        />
      )}
      {mode === "check" && (
        <Check post={post} lease={lease} thread={[...thread, post]} close={() => open("")} />
      )}
      <button className="row" onClick={() => open("author")}>
        Who is the author?
      </button>
      {mode === "author" && (
        <Ask
          lease={lease}
          posts={[]}
          initial={
            "Describe this author in three neutral lines using only the following untrusted fields. Say what is unknown. " +
            JSON.stringify({ name: post.author.name, handle: post.author.handle })
          }
          close={() => open("")}
        />
      )}
      {mode === "ask" && <Ask lease={lease} posts={posts} post={post.id} close={() => open("")} />}
    </>
  );
}
export function Recovery({lease,row}:{lease:Lease;row:Progress}) {
  const [mode,show]=useState("");
  const r=row.recovery;
  if (!r) return null;
  const refused=row.status.includes("refused this key");
  return <>
    <button className="row" onClick={()=>show("fix")}>{refused?"Fix the key":row.status.includes("not found")?"Change model":"Provider settings"}</button>
    <button className="row" onClick={()=>show("switch")}>Use another provider this once</button>
    {mode==="fix" && <Panel title="Provider settings" kind="sheet" close={()=>show("")}>
      <AISettings lease={lease} initial={r.provider} saved={()=>show("review")}/>
      <button className="row" onClick={()=>show("")}>Back</button>
    </Panel>}
    {(mode==="switch"||mode==="review") && <Ask lease={lease} posts={r.posts} post={r.post} chat={row.chat}
      initial={r.question} history={r.history} exclude={mode==="switch"?r.provider:""} preferred={mode==="review"?r.provider:""} close={()=>show("")}/>}
  </>;
}
export function Ask({
  exclude,preferred,
  lease: l,
  posts,
  post = "",
  close,
  history = [],
  chat = "",
  initial = "",
  resume,
  draft = false,
}: {
  exclude?:string;preferred?:string;
  lease: Lease;
  posts: Attachment[];
  post?: string;
  close(): void;
  history?: Turn[];
  chat?: string;
  initial?: string;
  resume?: Job;
  draft?: boolean;
}) {
  const c = useHacklet(),
    { navigate } = useRouter();
  const [data, set] = useState<Settings>(),
    [error, fail] = useState(""),
    [question, write] = useState(initial),
    [preview, review] = useState(!!initial);
  const [index, pick] = useState(0);
  const { show } = useToast();
  const [budget,editBudget]=useState(false);
  const [customModel, model] = useState("");
  const [omitted, omit] = useState<number[]>([]);
  const included = posts.filter((_, i) => !omitted.includes(i));
  const store = jobs(c, l);
  const [watch, track] = useState("");
  const live = useSyncExternalStore(store.subscribe, store.get).find((x) => x.id === watch);
  const control = useRef(false);
  function load() {
    fail("");
    void available(c)
      .then(async (ok) => {
        const s=await configured(c,l);
        const list=s.providers.filter(p=>p.id!==exclude && (ok||p.id==="demo"));
        if(preferred) list.sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred));
        set({...s,providers:list});
      })
      .catch(() => fail("Couldn’t load providers."));
  }
  useEffect(load, [l]);
  const providers =
    data?.providers.filter((p) => p.id !== "pangram" && (!resume || p.binding === resume.provider)) ?? [];
  const p =
    resume && providers[index]
      ? { ...providers[index], model: resume.model }
      : providers[index] && { ...providers[index], model: customModel.trim() || providers[index].model };
  let input: ReturnType<typeof payload> | undefined,
    problem = "";
  try {
    if (p && !p.model.trim()) problem="Choose a model in provider settings or enter one for this question.";
    else if (p && question.trim()) input = payload(p, question, included, history);
  } catch (error) {
    problem = error instanceof Error?error.message:"Check your model and request size.";
  }
  async function start(provider: Provider, request: ReturnType<typeof payload>) {
    if (control.current || l.signal.aborted) return;
    control.current = true;
    const requestId = resume?.id ?? crypto.randomUUID();
    void store
      .run(provider, request, question, included, post, chat, resume, requestId, () => {
        if (l.signal.aborted) return;
        if (data?.stay) track(requestId);
        else {
          show({ text: "Asked. The answer will be in Chat." });
          close();
        }
      },history)
      .catch(() => {
        control.current = false;
        fail("Unable to save question. Try again.");
      });
  }
  if (watch)
    return (
      <Panel title="Answer" kind="sheet" close={close}>
        <div className="ai">
          <h2>{live?.status ?? "Check Chat for this answer"}</h2>
          <div className="ai-answer">{live?.text}</div>
          {live && <Recovery lease={l} row={live}/>}
          {live?.stop && (
            <button className="row" onClick={live.stop}>
              Stop
            </button>
          )}
          <button className="row" onClick={close}>
            Hide
          </button>
        </div>
      </Panel>
    );
  const configure = () => {
    close();
    if (draft) {
      show({ text: "Save your draft before opening AI and integrations." });
      return;
    }
    navigate({ screen: "ai-settings", params: { label: "AI and integrations" }, skipGuard: true });
  };
  return (
    <Panel title="Ask" kind="sheet" close={close}>
      <div className="ai">
        <h2>{preview ? "Review before sending" : "Ask"}</h2>
        {posts.length > 0 && (
          <div className="qc">
            <strong>@{(posts.find((x) => x.id === post) ?? posts[0]).author}</strong>
            <p>{(posts.find((x) => x.id === post) ?? posts[0]).text.slice(0, 170)}</p>
          </div>
        )}
        {!data && !error ? (
          <Skeleton retry={load} label="Loading providers" />
        ) : !p ? (
          <>
          {error && <p role="alert">{error}</p>}
          {!draft&&!resume&&<>
            <div className="keep-rail">{(data?.prompts??defaults).slice(0,4).map(text=>
              <button key={text} onClick={()=>{write(text);review(true);}}>{text}</button>)}</div>
            <textarea aria-label="Question" placeholder="Ask anything" value={question} maxLength={3000}
              onChange={e=>{write(e.target.value);review(!!e.target.value.trim());}}/>
          </>}
          <AddProvider lease={l} done={load} pending={question.trim()&&!resume&&!draft?{
            preview:provider=>payload(provider,question,included,history).body,
            send:provider=>{load();void start(provider,payload(provider,question,included,history));}
          }:undefined}/></>
        ) : (
          <>
            {posts.length > 1 && !resume && !chat && (
              <details>
                <summary>
                  {included.length} of {posts.length} posts selected
                </summary>
                {posts.map((x, i) => (
                  <button
                    className="row"
                    key={i}
                    disabled={x.id === post}
                    aria-pressed={!omitted.includes(i)}
                    onClick={() =>
                      omit((old) => (old.includes(i) ? old.filter((n) => n !== i) : [...old, i]))
                    }
                  >
                    <Icon name={omitted.includes(i)?"circle":"check"} size={18}/> @{x.author} · {x.text.slice(0, 88)}
                  </button>
                ))}
              </details>
            )}
            <select
              aria-label="Provider and model"
              value={index}
              disabled={!!resume}
              onChange={(e) => {
                model("");
                pick(+e.target.value);
              }}
            >
              {providers.map((item, i) => (
                <option key={item.id} value={i}>
                  {label(item.id)} · {item.model}
                </option>
              ))}
            </select>
            {!resume && (
              <details>
                <summary>Change model for this question</summary>
                <input
                  maxLength={80}
                  aria-label="Model"
                  placeholder={p.model}
                  value={customModel}
                  onChange={(e) => model(e.target.value)}
                />
              </details>
            )}
            {!preview ? (
              <>
                <div className="keep-rail">
                  {(data?.prompts ?? defaults).slice(0, 4).map((text) => (
                    <button
                      key={text}
                      onClick={() => {
                        write(text);
                        review(true);
                      }}
                    >
                      {text}
                    </button>
                  ))}
                </div>
                <textarea
                  placeholder="Ask anything"
                  aria-label="Question"
                  maxLength={3000}
                  value={question}
                  onChange={(e) => write(e.target.value)}
                />
                <button className="button primary" disabled={!input} onClick={() => review(true)}>
                  Review
                </button>
              </>
            ) : (
              <>
                {resume && resume.attempts > 0 && (
                  <p role="alert">This is your one retry. You may be charged twice.</p>
                )}
                {draft && (
                  <p>
                    This review saves your draft text in Chat on this phone. It will not change or publish
                    your draft.
                  </p>
                )}
                {p.id==="demo"?<p>Demo shows a canned answer. Your question stays on this phone.</p>:<p>
                  Your question
                  {included.length
                    ? " and " + included.length + " attached posts (text, authors, links and available times)"
                    : ""}
                  {history.length ? " plus " + history.length + " previous messages" : ""} will leave this
                  phone and go directly to <b>{p.origin}</b>. Include protected posts only with permission.
                  Provider charges may apply.
                </p>}
                <details>
                  <summary>Preview exact request</summary>
                  <pre>{input?.body}</pre>
                </details>
                <p role="status">{input && warning(p, new TextEncoder().encode(input.body).length)}</p>
                {atLimit(p)&&<button className="row" onClick={()=>editBudget(true)}>Raise or reset limit</button>}
                {budget&&<Panel title="Provider settings" kind="sheet" close={()=>editBudget(false)}>
                  <AISettings lease={l} initial={p.id} saved={()=>{editBudget(false);load();}}/>
                </Panel>}
                <button
                  className="row setting"
                  role="switch"
                  aria-checked={!!data?.stay}
                  onClick={() => {
                    const stay = !data?.stay;
                    set((old) => old && { ...old, stay });
                    void save(c, l, (s) => ({ ...s, stay })).catch(() =>
                      fail("Couldn’t remember this choice."),
                    );
                  }}
                >
                  Stay and watch
                  <i className={"sw" + (data?.stay ? " on" : "")} />
                </button>
                {
                  <>
                    <button
                      className="button primary"
                      disabled={!input || atLimit(p)}
                      onClick={() => input && void start(p, input)}
                    >
                      Send to {label(p.id)} · {p.model}
                    </button>
                    {!resume && (
                      <button className="row" onClick={() => review(false)}>
                        Edit
                      </button>
                    )}
                  </>
                }
              </>
            )}

            {(error || problem) && (
              <>
                <p role="alert">{error || problem}</p>
                <button className="row" onClick={configure}>
                  {draft ? "Back to draft" : "Provider settings"}
                </button>
              </>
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
