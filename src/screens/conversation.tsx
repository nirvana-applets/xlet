import { useCallback, useRef } from "react";
import { useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { useChat } from "../ai/asks";
import { Conversation } from "../components/conversation";
import { TopBar } from "../ui/frame";
import { Icon } from "../ui/icons";
import { rememberOpener, Sheet } from "../ui/sheet";
import { Notice } from "../ui/states";

/** A chat as a screen pushed over Chat: the post, the messages and the follow-up field. */
export function ConversationScreen({ screen }: { screen: CurrentScreen }) {
  const { navigate } = useRouter();
  const id = screen.params.id ?? "";
  const { chat, loading } = useChat(id || null);
  const scroller = useRef<HTMLDivElement>(null);
  const node = useCallback(() => scroller.current, []);
  return <>
    <TopBar back title={chat?.title ?? "Chat"} sub={chat?.post ? `About a post by @${chat.post.handle}` : undefined}
      actions={chat ? <button type="button" className="icon-button" aria-label="Export this chat"
        onClick={() => { rememberOpener(); navigate({ screen: "export", params: { source: "chat", chatId: id } }); }}><Icon name="download" /></button> : undefined} />
    <div className="screen conversation-screen" ref={scroller}>
      {loading ? <span className="spinner sheet-spinner" role="status" aria-label="Loading the chat" />
        : chat ? <Conversation chatId={id} chat={chat} scroller={node} />
        : <Notice title="This chat is gone"><p>It was deleted.</p></Notice>}
    </div>
  </>;
}

/** The same chat as a sheet, opened from the pill or from Ask when it stays open. */
export function AnswerScreen({ screen }: { screen: CurrentScreen }) {
  const { navigate } = useRouter();
  const id = screen.params.id ?? "";
  const { chat, loading } = useChat(id || null);
  const node = useCallback(() => document.querySelector<HTMLElement>(".stage:not([inert]) .sheet-body"), []);
  return <Sheet title={chat?.title ?? "Answer"}>
    {loading ? <span className="spinner sheet-spinner" role="status" aria-label="Loading the chat" />
      : chat ? <>
        <Conversation chatId={id} chat={chat} scroller={node} sheet />
        <button type="button" className="text-button answer-open" onClick={() => navigate({ screen: "conversation", params: { id }, mode: "replace" })}>Open in Chat</button>
      </>
      : <Notice title="This chat is gone"><p>It was deleted.</p></Notice>}
  </Sheet>;
}
