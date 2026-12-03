import { useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { TopBar } from "../ui/frame";
import { Notice } from "../ui/states";

/**
 * The Chat tab, an overlay screen with no website page. Until AI providers can be added it only
 * says what is needed and leads to Settings.
 */
export function ChatScreen(_: { screen: CurrentScreen }) {
  const { navigate } = useRouter();
  return <>
    <TopBar title="Chat" />
    <div className="screen chat-empty">
      <Notice title="No chats yet">
        <p>Add an AI provider in Settings to start a chat.</p>
        <div className="row-buttons">
          <button type="button" className="button primary" onClick={() => navigate({ screen: "settings", params: { section: "assistant" } })}>Settings</button>
        </div>
      </Notice>
    </div>
  </>;
}
