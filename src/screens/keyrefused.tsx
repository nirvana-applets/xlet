import { useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { regenerate, useChat, useChatMessages } from "../ai/asks";
import { useProviders } from "../ai/providers";
import { currentSettings } from "../settings";
import { useToast } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { Sheet } from "../ui/sheet";
import { Notice } from "../ui/states";

/**
 * Key rejected (design 29), from a failed answer whose provider refused the key (`params.id`, the
 * chat). The question stays in the chat: Fix the key opens the provider's form, Use another
 * provider asks the same question there this once, and Not now closes. Nothing is sent again by
 * itself.
 */
export function KeyRefusedScreen({ screen }: { screen: CurrentScreen }) {
  const { back, navigate } = useRouter();
  const { show } = useToast();
  const chatId = screen.params.id ?? "";
  const { chat, loading } = useChat(chatId || null);
  const { messages } = useChatMessages(chatId || null);
  const { providers } = useProviders(currentSettings().defaultProviderId);
  const own = providers.find(provider => provider.id === chat?.providerId) ?? null;
  const other = providers.find(provider => provider.id !== chat?.providerId && provider.kind !== "demo") ?? null;
  const question = [...messages].reverse().find(entry => entry.role === "user")?.text ?? "";
  const name = own?.label ?? "provider";

  const elsewhere = () => {
    if (!other) return;
    back();
    regenerate(chatId, { providerId: other.id, model: other.model }, true).then(
      () => show({ text: `Asked ${other.label}. The answer will be in Chat.` }),
      () => show({ text: "Couldn't ask again. Try again." }),
    );
  };

  if (!loading && !chat) return <Sheet title="Key refused"><Notice title="This chat is gone"><p>It was deleted.</p></Notice></Sheet>;
  return <Sheet title="Key refused">
    <div className="key-refused">
      <span className="key-refused-icon" aria-hidden="true"><Icon name="key" /></span>
      <h3>Your {name} key was turned down</h3>
      <p className="post-meta">{name === "provider" ? "The provider" : name} refused the key. It may have been revoked or mistyped, or its account may have lost access.</p>
      {question && <p className="key-refused-kept"><Icon name="check" /><span>Your question is kept: <q>{question.length > 140 ? `${question.slice(0, 140)}…` : question}</q> Ask again once a key works.</span></p>}
      <div className="key-refused-buttons">
        {own && <button type="button" className="button primary" onClick={() => navigate({ screen: "provider", params: { id: own.id, edit: "1" }, mode: "replace" })}>Fix the key</button>}
        {other && <button type="button" className="button secondary" onClick={elsewhere}>Use {other.label} this time</button>}
        <button type="button" className="text-button" onClick={() => back()}>Not now</button>
      </div>
    </div>
  </Sheet>;
}
