/**
 * Export builders: pure functions from saved posts, with their folder names, to text. They read
 * only what the library keeps (each post's snapshot, note and folders), never the website, so a
 * post deleted on X exports the same way. Nothing here holds a key.
 *
 * Every builder returns its text as records (a head, the records and a foot), so a large export
 * can be cut into parts at a record boundary, each part a whole file of its format.
 */
import { postUrl } from "./model";
import type { Bookmark, Folder, PostSnapshot } from "./store";

export type TextFormat = "links-text" | "links-md" | "links-csv" | "data-json" | "document-md";

/** Text as records: `head + records.join(separator) + foot`. */
export interface ExportText {
  head: string;
  records: string[];
  separator: string;
  foot: string;
  extension: "txt" | "md" | "csv" | "json";
  mime: string;
}

/** What an export is built from: the saved posts in order and every folder, to name them. */
export interface ExportInput {
  namespace: string;
  /** "All bookmarks", a folder's name or "Selected posts", for a document's heading. */
  title: string;
  folders: Pick<Folder, "id" | "name" | "color" | "position">[];
  bookmarks: Bookmark[];
  exportedAtMs: number;
}

/**
 * The longest `data:` URL one save can carry. The contract allows 2 MiB, but the save travels in
 * one bridge message and the host refuses a message over `messageMaxBytes` (256 KiB in Genesis),
 * so the lower of the two wins, less room for the request around the URL.
 */
export function saveUrlMax(messageMaxBytes: number | undefined): number {
  return Math.min(2 * 1024 * 1024, messageMaxBytes ?? Infinity) - 4096;
}

/** The most UTF-8 bytes of one part whose base64 `data:` URL fits `saveUrlMax`. */
export const partBytes = (urlMax: number) => Math.floor((urlMax - 128) / 4) * 3;
/** Android's share sheet carries text up to this length; a longer export is saved instead. */
export const SHARE_CHARS = 100_000;

const encoder = new TextEncoder();
export const byteLength = (text: string) => encoder.encode(text).length;

// ---- Pieces ---------------------------------------------------------------------------------

/** The post's address on X: the stored link, or X's address for the id when the link is not one. */
export const linkOf = (bookmark: Bookmark) => postUrl(bookmark.url)?.url ?? `https://x.com/i/status/${bookmark.itemId}`;

const pad = (value: number) => String(value).padStart(2, "0");

/** `2026-12-03` in the phone's time zone, or "" for a time that can't be read. */
export function dayOf(dateTime: string | number): string {
  const at = typeof dateTime === "number" ? dateTime : Date.parse(dateTime);
  if (!Number.isFinite(at)) return "";
  const date = new Date(at);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function timeOf(dateTime: string): string {
  const at = Date.parse(dateTime);
  if (!Number.isFinite(at)) return "";
  const date = new Date(at);
  return `${dayOf(at)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The first `limit` characters of `text` on one line, with an ellipsis when cut. */
function firstChars(text: string, limit: number): string {
  const line = text.replace(/\s+/gu, " ").trim();
  const chars = [...line];
  return chars.length > limit ? `${chars.slice(0, limit).join("").trimEnd()}…` : line;
}

/** Text that stays plain inside a Markdown line: its marks are escaped and its lines joined. */
const inline = (text: string) => text.replace(/\s+/gu, " ").trim().replace(/[\\`*_[\]<>|#]/gu, mark => `\\${mark}`);

/** Text as a Markdown quote, line by line; `<` is escaped so a viewer shows no HTML from a post. */
const quoted = (text: string, depth = 1) => text.split(/\r?\n/u)
  .map(line => `${"> ".repeat(depth)}${line.replace(/[\\<]/gu, mark => `\\${mark}`)}`.trimEnd()).join("\n");

const authorOf = (post: PostSnapshot | null, bookmark: Bookmark) => {
  const handle = post?.handle || postUrl(bookmark.url)?.handle || "";
  const name = post?.name || handle || "Saved post";
  return { name, handle, label: handle ? `${name} (@${handle})` : name };
};

const folderNames = (bookmark: Bookmark, folders: ExportInput["folders"]) => {
  const byId = new Map(folders.map(folder => [folder.id, folder.name]));
  return bookmark.folderIds.flatMap(id => byId.get(id) ?? []);
};

// ---- Links ----------------------------------------------------------------------------------

/** One link per line. */
export function linksText(input: ExportInput): ExportText {
  return { head: "", records: input.bookmarks.map(linkOf), separator: "\n", foot: "\n", extension: "txt", mime: "text/plain" };
}

/** `- [Name (@handle), date](url): first 140 characters`, and the note on the next line. */
export function linksMarkdown(input: ExportInput): ExportText {
  const records = input.bookmarks.map(bookmark => {
    const post = bookmark.post;
    const day = dayOf(post?.dateTime ?? "");
    const label = inline(authorOf(post, bookmark).label) + (day ? `, ${day}` : "");
    const text = post?.text ? `: ${inline(firstChars(post.text, 140))}` : "";
    const note = bookmark.note.trim() ? `\n  Note: ${inline(bookmark.note)}` : "";
    return `- [${label}](${linkOf(bookmark)})${text}${note}`;
  });
  return { head: `# ${inline(input.title)}\n\n`, records, separator: "\n", foot: "\n", extension: "md", mime: "text/markdown" };
}

/**
 * One CSV field: always quoted, quotes doubled, and a field a spreadsheet would read as a formula
 * (starting with `=`, `+`, `-`, `@`, a tab or a carriage return) starts with `'`.
 */
export function csvField(value: string): string {
  const safe = /^[=+\-@\t\r]/u.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/gu, "\"\"")}"`;
}

const CSV_COLUMNS = ["url", "author", "handle", "date", "text", "folders", "note"];

/** A table with the columns `url,author,handle,date,text,folders,note`; each part repeats the header. */
export function linksCsv(input: ExportInput): ExportText {
  const records = input.bookmarks.map(bookmark => {
    const post = bookmark.post;
    const author = authorOf(post, bookmark);
    return [linkOf(bookmark), post?.name ?? "", author.handle, post?.dateTime ?? "", post?.text ?? "",
      folderNames(bookmark, input.folders).join("; "), bookmark.note].map(csvField).join(",");
  });
  // The byte order mark tells spreadsheets the file is UTF-8.
  return { head: `﻿${CSV_COLUMNS.map(csvField).join(",")}\r\n`, records, separator: "\r\n", foot: "\r\n", extension: "csv", mime: "text/csv" };
}

// ---- Data -----------------------------------------------------------------------------------

/**
 * `{ app, kind, version, exportedAtMs, namespace, folders, bookmarks }`, each bookmark with its
 * stored snapshot as the library keeps it, its note and folder ids. One bookmark per line, so
 * each part is a whole JSON document with some of the bookmarks.
 */
export function dataJson(input: ExportInput): ExportText {
  const folders = input.folders.map(({ id, name, color, position }) => ({ id, name, color, position }));
  const header = JSON.stringify({ app: "x", kind: "bookmarks", version: 1, exportedAtMs: input.exportedAtMs, namespace: input.namespace, folders });
  const records = input.bookmarks.map(bookmark => JSON.stringify({
    itemId: bookmark.itemId, url: bookmark.url, savedAtMs: bookmark.savedAtMs, updatedAtMs: bookmark.updatedAtMs,
    folderIds: bookmark.folderIds, note: bookmark.note, snapshot: bookmark.snapshot,
  }));
  return { head: `${header.slice(0, -1)},"bookmarks":[\n`, records, separator: ",\n", foot: "\n]}\n", extension: "json", mime: "application/json" };
}

// ---- Document -------------------------------------------------------------------------------

/** One section per post: author, date, the text as a quote, the quoted post, media as links, note, folders and link. */
export function documentMarkdown(input: ExportInput): ExportText {
  const count = input.bookmarks.length;
  const head = `# ${inline(input.title)}\n\nExported from X on ${dayOf(input.exportedAtMs)}: ${count === 1 ? "1 post" : `${count} posts`}.\n\n---\n\n`;
  const records = input.bookmarks.map(bookmark => {
    const post = bookmark.post;
    const link = linkOf(bookmark);
    const lines = [`## ${inline(authorOf(post, bookmark).label)}`];
    const time = timeOf(post?.dateTime ?? "");
    if (time) lines.push("", time);
    if (post?.text) lines.push("", quoted(post.text));
    if (post?.quote) {
      const who = post.quote.handle ? `${post.quote.name || post.quote.handle} (@${post.quote.handle})` : post.quote.name || "a post";
      lines.push("", `> Quoting ${inline(who)}:`, ">", quoted(post.quote.text, 2));
      if (post.quote.url) lines.push(">", `> ${post.quote.url}`);
    }
    const media = [
      ...(post?.photos ?? []).map((photo, index) => `- [Photo ${index + 1}](${photo})`),
      ...(post?.poster && (post.media === "video" || post.media === "gif") ? [`- [${post.media === "gif" ? "GIF" : "Video"} still](${post.poster})`] : []),
    ];
    if (media.length) lines.push("", "Media:", "", ...media);
    if (bookmark.note.trim()) lines.push("", `Note: ${inline(bookmark.note)}`);
    const names = folderNames(bookmark, input.folders);
    if (names.length) lines.push("", `Folders: ${names.map(inline).join(", ")}`);
    lines.push("", `[${link}](${link})`);
    return lines.join("\n");
  });
  return { head, records, separator: "\n\n---\n\n", foot: "\n", extension: "md", mime: "text/markdown" };
}

export const TEXT_BUILDERS: Record<TextFormat, (input: ExportInput) => ExportText> = {
  "links-text": linksText,
  "links-md": linksMarkdown,
  "links-csv": linksCsv,
  "data-json": dataJson,
  "document-md": documentMarkdown,
};

// ---- Chats ----------------------------------------------------------------------------------

/** The documents of the `chats` and `messages` collections, as the plan's section 4.2 gives them. */
export interface PostRef { postId: string; url: string; handle: string; name: string; text: string }
export interface ChatDoc {
  id: string; title: string; providerId: string; model: string; post: PostRef | null;
  messageCount: number; pinned: boolean; createdAtMs: number; updatedAtMs: number;
}
export interface ChatMessage {
  chatId: string; seq: number; role: "user" | "assistant"; text: string;
  state: "done" | "streaming" | "stopped" | "failed"; error: string; model: string; atMs: number;
}

const inOrder = (messages: ChatMessage[]) => [...messages].sort((a, b) => a.seq - b.seq);

/** A chat as Markdown: a chat about a post starts with the post as a quote and its link. */
export function chatMarkdown(chat: ChatDoc, messages: ChatMessage[]): ExportText {
  let head = `# ${inline(chat.title || "Chat")}\n\n`;
  if (chat.post) {
    const author = chat.post.handle ? `${chat.post.name || chat.post.handle} (@${chat.post.handle})` : chat.post.name || "A post";
    const link = postUrl(chat.post.url)?.url ?? "";
    head += `> **${inline(author)}**\n>\n${quoted(chat.post.text)}\n\n${link ? `[${link}](${link})\n\n` : ""}`;
  }
  head += "---\n\n";
  const records = inOrder(messages).map(message => {
    const who = message.role === "user" ? "**You**" : `**${inline(message.model || chat.model || "Assistant")}**`;
    const state = message.state === "stopped" ? "\n\n*Stopped.*"
      : message.state === "failed" ? `\n\n*Failed${message.error ? `: ${inline(message.error)}` : "."}*`
      : message.state === "streaming" ? "\n\n*Unfinished.*" : "";
    return `${who}\n\n${message.text}${state}`;
  });
  return { head, records, separator: "\n\n", foot: "\n", extension: "md", mime: "text/markdown" };
}

/** A chat as JSON: `{ app, kind, version, exportedAtMs, chat, messages }`, one message per line. */
export function chatJson(chat: ChatDoc, messages: ChatMessage[], exportedAtMs: number): ExportText {
  const header = JSON.stringify({ app: "x", kind: "chat", version: 1, exportedAtMs, chat });
  return {
    head: `${header.slice(0, -1)},"messages":[\n`, records: inOrder(messages).map(message => JSON.stringify(message)),
    separator: ",\n", foot: "\n]}\n", extension: "json", mime: "application/json",
  };
}

// ---- Delivery -------------------------------------------------------------------------------

export const fullText = (text: ExportText) => text.head + text.records.join(text.separator) + text.foot;

/**
 * The text in parts of at most `limit` UTF-8 bytes, cut only between records, each part with
 * the head and foot so it is a whole file. A record larger than a part on its own (none is: a
 * snapshot is at most 32 KiB) takes a part alone. Always at least one part.
 */
export function splitParts(text: ExportText, limit: number): string[] {
  const fixed = byteLength(text.head) + byteLength(text.foot);
  const gap = byteLength(text.separator);
  const parts: string[] = [];
  let current: string[] = [];
  let size = fixed;
  for (const record of text.records) {
    const length = byteLength(record);
    if (current.length && size + gap + length > limit) {
      parts.push(text.head + current.join(text.separator) + text.foot);
      current = [];
      size = fixed;
    }
    size += (current.length ? gap : 0) + length;
    current.push(record);
  }
  parts.push(text.head + current.join(text.separator) + text.foot);
  return parts;
}

/** Text as a base64 `data:` URL of its UTF-8 bytes. */
export function dataUrl(text: string, mime: string): string {
  const data = encoder.encode(text);
  let binary = "";
  for (let start = 0; start < data.length; start += 0x8000) binary += String.fromCharCode(...data.subarray(start, start + 0x8000));
  return `data:${mime};charset=utf-8;base64,${btoa(binary)}`;
}

/** A name for a file name: letters and digits joined by dashes, at most 40 characters. */
export function slug(name: string): string {
  const plain = name.normalize("NFKD").replace(/[̀-ͯ]/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "").slice(0, 40).replace(/-+$/u, "");
  return plain || "export";
}

const compactDay = (atMs: number) => dayOf(atMs).replace(/-/gu, "");

/** `x-bookmarks-<source>-<yyyymmdd>-<part>.<ext>`. */
export const exportFileName = (source: string, atMs: number, part: number, extension: string) =>
  `x-bookmarks-${slug(source)}-${compactDay(atMs)}-${part}.${extension}`;

/** A size for people: "840 bytes", "12 KB", "1.3 MB". */
export function sizeLabel(bytes: number): string {
  if (bytes < 1000) return `${bytes} bytes`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
