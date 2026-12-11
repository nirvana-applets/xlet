import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useHacklet, useRouter } from "@nirvanacp/sdk/react";
import {
  cutOff, followUp, isBusy, regenerate, stop, useChatMessages, useLiveAnswer, type StoredChat, type StoredMessage,
} from "../ai/asks";
import { Markdown } from "../ai/markdown";
import { KEY_REFUSED, useProviders, type Provider } from "../ai/providers";
import type { PostRef } from "../export";
import { ORIGIN } from "../model";
import { currentSettings } from "../settings";
import { useToast } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { rememberOpener } from "../ui/sheet";
import { InlineError } from "./states";

/** Opens a link from an answer: an x.com address through the route table, any other https address in another app. */
export function useAnswerLink() {
  const hacklet = useHacklet();
  const { navigate } = useRouter();
  const { show } = useToast();
  return useCallback((url: string) => {
    let host = "";
    try { host = new URL(url).hostname.toLowerCase(); } catch { return; }
    if (host === "x.com" || host === "www.x.com" || host === "twitter.com" || host === "mobile.twitter.com") {
      try { navigate({ url: `${ORIGIN}${new URL(url).pathname}${new URL(url).search}` }); } catch { show({ text: "Couldn't open this link." }); }
      return;
    }
    hacklet.links.openExternal(url).catch(() => show({ text: "Couldn't open this link." }));
  }, [hacklet, navigate, show]);
}

/** The post a chat is about, as a card that opens it. */
export function PostCard({ post, onOpen }: { post: PostRef; onOpen?(): void }) {
  const body = <>
    <span className="ask-post-who"><strong>{post.name || post.handle}</strong>{post.handle && <span> @{post.handle}</span>}</span>
    <span className="ask-post-text">{post.text || "(no text)"}</span>
  </>;
  return onOpen
    ? <button type="button" className="ask-post" onClick={onOpen} aria-label={`Open the post by ${post.name || post.handle}`}>{body}</button>
    : <div className="ask-post">{body}</div>;
}

const tokensLabel = (message: StoredMessage) => message.usage ? `${(message.usage.inputTokens + message.usage.outputTokens).toLocaleString("en-US")} tokens` : "";

/**
 * A chat's messages and the follow-up field. The live answer is laid over its stored message;
 * the list follows the end while it streams unless the reader scrolled up. `scroller` is the
 * element that scrolls (the screen or the sheet body).
 */
/** `sheet`: shown in the answer sheet, so another sheet replaces it instead of stacking. */
export function Conversation({ chatId, chat, scroller, sheet = false }: { chatId: string; chat: StoredChat; scroller: () => HTMLElement | null; sheet?: boolean }) {
  const hacklet = useHacklet();
  const { navigate } = useRouter();
  const { show } = useToast();
  const { messages, loading, error } = useChatMessages(chatId);
  const live = useLiveAnswer(chatId);
  const { providers, loading: providersLoading } = useProviders(currentSettings().defaultProviderId);
  const onLink = useAnswerLink();
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [choice, setChoice] = useState<Provider | null>(null);
  const field = useId();
  const pinned = useRef(true);

  const own = providers.find(provider => provider.id === chat.providerId) ?? null;
  const removed = !providersLoading && !own;
  const switchTo = choice ? { providerId: choice.id, model: choice.model } : undefined;
  const busy = !!live || isBusy(chatId);

  // Follow the end while it grows, unless the reader scrolled away from it.
  useEffect(() => {
    const node = scroller();
    if (!node) return;
    const onScroll = () => { pinned.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80; };
    node.addEventListener("scroll", onScroll, { passive: true });
    return () => node.removeEventListener("scroll", onScroll);
  }, [scroller]);
  const liveText = live?.text ?? "";
  useLayoutEffect(() => {
    const node = scroller();
    if (node && pinned.current) node.scrollTop = node.scrollHeight;
  }, [scroller, liveText.length, messages.length, loading]);

  const send = () => {
    const question = text.trim();
    if (!question || busy) return;
    if (removed && !switchTo) return setMessage("Choose a provider to continue.");
    setMessage("");
    setText("");
    pinned.current = true;
    followUp(chatId, question, switchTo).catch(() => { setText(question); setMessage("Couldn't send. Try again."); });
  };
  const again = () => {
    if (removed && !switchTo) return setMessage("Choose a provider to continue.");
    setMessage("");
    pinned.current = true;
    regenerate(chatId, switchTo).catch(() => setMessage("Couldn't ask again. Try again."));
  };
  const copy = (answer: string) => {
    const clipboard = navigator.clipboard as Clipboard | undefined;
    if (!clipboard) return show({ text: "Copying isn't available here. Use Share." });
    clipboard.writeText(answer).then(() => show({ text: "Copied" }), () => show({ text: "Couldn't copy. Use Share." }));
  };
  const share = (answer: string) => {
    hacklet.share({ title: chat.title, text: answer }).catch(() => show({ text: "Couldn't share this answer." }));
  };

  const last = messages[messages.length - 1];
  return <div className="conversation">
    {chat.post && <PostCard post={chat.post} onOpen={() => { try { navigate({ url: chat.post!.url }); } catch { show({ text: "Couldn't open the post." }); } }} />}
    {loading && <span className="spinner sheet-spinner" role="status" aria-label="Loading the chat" />}
    {error && <InlineError>Couldn't read this chat.</InlineError>}
    {messages.map(entry => {
      if (entry.role === "user") return <div key={entry.seq} className="bubble user"><p>{entry.text}</p></div>;
      const shownLive = live && live.seq === entry.seq ? live : null;
      const answer = shownLive ? shownLive.text : entry.text;
      const isLast = entry === last;
      const cut = !shownLive && cutOff(entry);
      const failed = !shownLive && (entry.state === "failed" || cut);
      return <div key={entry.seq} className="bubble assistant" aria-busy={!!shownLive}>
        {answer ? <Markdown text={answer} onLink={onLink} />
          : shownLive ? <p className="thinking" role="status">{shownLive.state === "waiting" ? "Waiting…" : "Thinking…"}</p> : null}
        {failed && <p className="answer-error" role="alert">{cut ? "The answer was cut off" : entry.error || "The answer failed"}</p>}
        {!shownLive && entry.state === "stopped" && <p className="answer-note">Stopped</p>}
        {!shownLive && <div className="answer-meta">
          <span>{[entry.model, tokensLabel(entry)].filter(Boolean).join(" · ")}</span>
          <span className="answer-actions">
            {answer && <button type="button" className="icon-button small" aria-label="Copy" onClick={() => copy(answer)}><Icon name="copy" /></button>}
            {answer && <button type="button" className="icon-button small" aria-label="Share" onClick={() => share(answer)}><Icon name="share" /></button>}
            {isLast && !busy && failed && !cut && entry.error === KEY_REFUSED
              && <button type="button" className="button secondary small" onClick={() => {
                if (!sheet) rememberOpener();
                navigate({ screen: "keyrefused", params: { id: chatId }, mode: sheet ? "replace" : "push" });
              }}>Fix the key</button>}
            {isLast && !busy && (failed
              ? <button type="button" className="button secondary small" onClick={again}>Try again</button>
              : <button type="button" className="icon-button small" aria-label="Regenerate" onClick={again}><Icon name="refresh" /></button>)}
          </span>
        </div>}
      </div>;
    })}
    {removed && <div className="provider-removed" role="group" aria-label="Provider removed">
      <p><strong>Provider removed.</strong> {providers.length ? "Choose another provider to continue." : "Add a provider in Settings to continue."}</p>
      {providers.length > 0 ? <div className="chips" role="group" aria-label="Providers">
        {providers.map(provider => <button key={provider.id} type="button" className="chip" aria-pressed={choice?.id === provider.id} onClick={() => setChoice(provider)}>{provider.label}</button>)}
      </div> : <button type="button" className="button secondary small" onClick={() => navigate({ screen: "settings", params: { section: "assistant" } })}>Settings</button>}
    </div>}
    {message && <InlineError>{message}</InlineError>}
    <div className="follow-up">
      <label className="visually-hidden" htmlFor={field}>Ask a follow-up</label>
      <textarea id={field} className="input textarea" rows={1} value={text} maxLength={4000} placeholder="Ask a follow-up"
        onChange={event => setText(event.target.value)} />
      {busy
        ? <button type="button" className="button secondary" onClick={() => stop(chatId)}>Stop</button>
        : <button type="button" className="button primary" disabled={!text.trim()} onClick={send}>Send</button>}
    </div>
  </div>;
}
