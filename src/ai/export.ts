import type { Chat, Message } from "./chats";
import { postLink, type Attachment } from "./stream";
export type Transcript = { chat: Chat; messages: Message[] };
function attachments(raw?: string): Attachment[] {
  try {
    const rows=JSON.parse(raw || "[]");
    return Array.isArray(rows)?rows.filter(p=>p && typeof p.text==="string" &&
      typeof p.url==="string" && typeof p.id==="string" && postLink(p.url)===p.id):[];
  } catch { return []; }
}
export function transcript(rows: Transcript[], format: string) {
  const entries = rows.map(({ chat, messages }) => ({
    title: chat.title,
    posts: attachments(chat.snapshot),
    saved: "Saved copy · current status unknown",
    messages,
  }));
  if (format === "JSON") return JSON.stringify(entries, null, 2);
  const escape = (s: string) => s.replace(/\r\n?/g,"\n").replace(/[\\`*_{}[\]()<>#!|~.+=-]/g, "\\$&");
  return entries
    .map((e) =>
      [
        ...e.posts.map(
          (p) =>
            "> " +
            escape(p.text).replaceAll("\n", "\n> ") +
            "\n> " +
            "<"+p.url.split(/[?#]/,1)[0]+">" +
            " · " +
            e.saved +
            (typeof p.savedAtMs==="number" && Number.isFinite(new Date(p.savedAtMs).getTime()) ? " · " + new Date(p.savedAtMs).toISOString() : ""),
        ),
        "# " + escape(e.title),
        ...e.messages.map(
          (m) => "## " + (m.role === "user" ? "You" : escape(m.model)) + "\n\n" + escape(m.text),
        ),
      ].join("\n\n"),
    )
    .join("\n\n---\n\n");
}
