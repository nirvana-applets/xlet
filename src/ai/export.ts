import type { Chat, Message } from "./chats";
import type { Attachment } from "./stream";
export type Transcript = { chat: Chat; messages: Message[] };
export function transcript(rows: Transcript[], format: string) {
  const entries = rows.map(({ chat, messages }) => ({
    title: chat.title,
    posts: JSON.parse(chat.snapshot || "[]") as Attachment[],
    saved: "Saved copy · current status unknown",
    messages,
  }));
  if (format === "JSON") return JSON.stringify(entries, null, 2);
  const escape = (s: string) => s.replace(/[\\`*_{}[\]()<>#!|~]/g, "\\$&");
  return entries
    .map((e) =>
      [
        ...e.posts.map(
          (p) =>
            "> " +
            escape(p.text).replaceAll("\n", "\n> ") +
            "\n> " +
            p.url +
            " · " +
            e.saved +
            (p.savedAtMs ? " · " + new Date(p.savedAtMs).toISOString() : ""),
        ),
        "# " + escape(e.title),
        ...e.messages.map(
          (m) => "## " + (m.role === "user" ? "You" : escape(m.model)) + "\n\n" + escape(m.text),
        ),
      ].join("\n\n"),
    )
    .join("\n\n---\n\n");
}
