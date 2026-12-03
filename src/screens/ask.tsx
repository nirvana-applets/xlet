import { useId, useState } from "react";
import { useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { ask, askDraft } from "../ai/asks";
import { materialOf, postRefOf, SUGGESTIONS } from "../ai/prompt";
import { useProviders, type Provider } from "../ai/providers";
import { PostCard } from "../components/conversation";
import { useSettings } from "../settings";
import { useToast } from "../ui/feedback";
import { Confirm, Sheet } from "../ui/sheet";
import { Notice } from "../ui/states";

/**
 * Ask about a post, or start a general chat: the post as a small card, suggestions, the question,
 * and the provider and model it goes to. Send closes the sheet and the answer comes in the
 * background (the pill says when), unless "Keep Ask open" is on: then the sheet becomes the
 * conversation. `params.postId` names the post the opened post screen handed over; without it the
 * chat is a general one.
 */
export function AskScreen({ screen }: { screen: CurrentScreen }) {
  const { back, navigate } = useRouter();
  const { show } = useToast();
  const [settings] = useSettings();
  const { providers, loading, defaultProvider } = useProviders(settings.defaultProviderId);
  const postId = screen.params.postId ?? "";
  const [draft] = useState(() => postId ? askDraft(postId) : null);
  const [question, setQuestion] = useState("");
  const [chosen, setChosen] = useState<Provider | null>(null);
  const [picking, setPicking] = useState(false);
  const [withReplies, setWithReplies] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const field = useId();
  const provider = chosen ?? defaultProvider;
  const replies = draft?.replies.length ?? 0;
  const title = postId ? "Ask about this post" : "New chat";

  if (postId && !draft) return <Sheet title={title}><Notice title="Open the post again"><p>This post is no longer open, so it can't be sent.</p></Notice></Sheet>;
  if (!loading && !provider) return <Sheet title={title}>
    <Notice title="Add a provider to ask">
      <p>Ask uses your own API key for Anthropic, OpenAI, xAI, OpenRouter or another compatible service, or the demo that sends nothing.</p>
      <div className="row-buttons">
        <button type="button" className="button primary" onClick={() => navigate({ screen: "settings", params: { section: "assistant" }, mode: "replace" })}>Settings</button>
      </div>
    </Notice>
  </Sheet>;

  // Every post the material sends is checked, the included replies too (X-23).
  const lockedReply = withReplies && !!draft?.replies.some(reply => reply.protected);
  const locked = !!draft?.post.protected || draft?.earlier.some(post => post.protected) === true || lockedReply;

  const send = (text: string, confirmed = false) => {
    const words = text.trim();
    if (!words || !provider) return;
    if (locked && provider.kind !== "demo" && !confirmed) return setConfirming(words);
    const chatId = ask({
      post: draft ? postRefOf(draft.post) : null,
      material: draft ? materialOf(draft.post, draft.earlier, withReplies ? draft.replies : null) : "",
      question: words, providerId: provider.id, model: provider.model,
    });
    if (settings.askStay) return navigate({ screen: "answer", params: { id: chatId }, mode: "replace" });
    back();
    show({ text: "Asked. The answer will be in Chat." });
  };

  const footer = <div className="ask-send">
    <label className="visually-hidden" htmlFor={field}>Your question</label>
    <textarea id={field} className="input textarea" rows={2} value={question} maxLength={4000} placeholder={draft ? "Ask about this post" : "Ask anything"}
      onChange={event => setQuestion(event.target.value)} />
    <button type="button" className="button primary" disabled={!question.trim() || !provider || !!confirming} onClick={() => send(question)}>Send</button>
  </div>;

  return <Sheet title={title} footer={footer}>
    {draft && <PostCard post={postRefOf(draft.post)} />}
    {draft && <div className="chips ask-chips" role="group" aria-label="Suggestions">
      {SUGGESTIONS.map(text => <button key={text} type="button" className="chip" disabled={!provider || !!confirming} onClick={() => send(text)}>{text}</button>)}
    </div>}
    {provider && <div className="ask-provider">
      <button type="button" className="text-button" aria-expanded={picking} onClick={() => setPicking(open => !open)}>
        {provider.kind === "demo" ? `${provider.label} · sends nothing` : `${provider.label} · ${provider.model}`}
      </button>
      {picking && <div className="chips" role="group" aria-label="Provider for this chat">
        {providers.map(option => <button key={option.id} type="button" className="chip" aria-pressed={option.id === provider.id}
          onClick={() => { setChosen(option); setPicking(false); }}>{option.label}</button>)}
      </div>}
    </div>}
    {draft && replies > 0 && <label className="setting">
      <span className="setting-text"><strong>Include replies ({replies} loaded)</strong><span>Only the replies this screen has shown are sent.</span></span>
      <span className="switch">
        <input type="checkbox" role="switch" checked={withReplies} onChange={event => setWithReplies(event.target.checked)} />
        <span className="switch-track" aria-hidden="true" />
        <span className="switch-thumb" aria-hidden="true" />
      </span>
    </label>}
    {confirming !== null && provider && <Confirm danger={false} text={draft?.post.protected ? `This post is from a protected account. Send its text to ${provider.label}?`
      : `Some of these posts are from a protected account. Send their text to ${provider.label}?`}
      confirm="Send" cancel="Cancel" onCancel={() => setConfirming(null)} onConfirm={() => { const text = confirming; setConfirming(null); send(text, true); }} />}
  </Sheet>;
}
