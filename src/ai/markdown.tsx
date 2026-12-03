/**
 * A model's answer as React elements: paragraphs, headings as bold lines, `**bold**`, `*italic*`,
 * `` `code` ``, fenced code in a block that scrolls sideways, ordered and unordered lists, quotes
 * and links. It never sets HTML: every piece of the answer is a text node.
 */
import { memo, type ReactNode } from "react";
import { safeLink } from "../model";

type Block =
  | { kind: "p"; lines: string[] }
  | { kind: "h"; text: string }
  | { kind: "code"; text: string }
  | { kind: "quote"; lines: string[] }
  | { kind: "ul" | "ol"; items: string[]; start: number };

const FENCE = /^\s*(`{3,}|~{3,})/u;
const HEADING = /^\s{0,3}#{1,6}\s+(.*?)\s*#*\s*$/u;
const BULLET = /^\s{0,3}[-*+]\s+(.*)$/u;
const NUMBER = /^\s{0,3}(\d{1,9})[.)]\s+(.*)$/u;
const QUOTE = /^\s{0,3}>\s?(.*)$/u;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/u;

export function blocksOf(text: string): Block[] {
  const blocks: Block[] = [];
  const lines = text.replace(/\r\n?/gu, "\n").split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const fence = FENCE.exec(line);
    if (fence) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) code.push(lines[i++]);
      i++;
      blocks.push({ kind: "code", text: code.join("\n") });
      continue;
    }
    if (!line.trim() || RULE.test(line)) { i++; continue; }
    const heading = HEADING.exec(line);
    if (heading) { blocks.push({ kind: "h", text: heading[1] }); i++; continue; }
    if (QUOTE.test(line)) {
      const quoted: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) quoted.push(QUOTE.exec(lines[i++])![1]);
      blocks.push({ kind: "quote", lines: quoted });
      continue;
    }
    const bullet = BULLET.exec(line);
    const number = NUMBER.exec(line);
    if (bullet || number) {
      const ordered = !bullet;
      const items: string[] = [];
      const start = number ? Number(number[1]) : 1;
      while (i < lines.length) {
        const item = ordered ? NUMBER.exec(lines[i]) : BULLET.exec(lines[i]);
        if (item) { items.push(ordered ? item[2] : item[1]); i++; continue; }
        // An indented line continues the item above it.
        if (items.length && /^\s{2,}\S/u.test(lines[i]) && !BULLET.test(lines[i]) && !NUMBER.test(lines[i])) { items[items.length - 1] += ` ${lines[i++].trim()}`; continue; }
        // A nested list's items join the list, flat.
        const nested = BULLET.exec(lines[i]) ?? NUMBER.exec(lines[i]);
        if (items.length && nested && /^\s{2,}/u.test(lines[i])) { items.push(nested[nested.length - 1]); i++; continue; }
        break;
      }
      blocks.push({ kind: ordered ? "ol" : "ul", items, start });
      continue;
    }
    const paragraph: string[] = [];
    while (i < lines.length && lines[i].trim() && !FENCE.test(lines[i]) && !HEADING.test(lines[i]) && !BULLET.test(lines[i]) && !NUMBER.test(lines[i]) && !QUOTE.test(lines[i])) {
      paragraph.push(lines[i++].trim());
    }
    blocks.push({ kind: "p", lines: paragraph });
  }
  return blocks;
}

/** One inline token: code, a link, bold, italic, a bare https address, or plain text. */
const INLINE = /(`+)([^`]+?)\1|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*\n]+?)\*\*|__([^_\n]+?)__|(?<![\w*])\*([^*\n]+?)\*(?!\w)|(?<![\w_])_([^_\n]+?)_(?!\w)|(https:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/gu;

function inline(text: string, onLink: (url: string) => void, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const match of text.matchAll(INLINE)) {
    const at = match.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const id = `${key}-${n++}`;
    if (match[2] !== undefined) out.push(<code key={id}>{match[2]}</code>);
    else if (match[3] !== undefined) out.push(link(match[3], match[4], onLink, id));
    else if (match[5] !== undefined || match[6] !== undefined) out.push(<strong key={id}>{inline(match[5] ?? match[6], onLink, id)}</strong>);
    else if (match[7] !== undefined || match[8] !== undefined) out.push(<em key={id}>{inline(match[7] ?? match[8], onLink, id)}</em>);
    else if (match[9] !== undefined) out.push(link(match[9], match[9], onLink, id));
    last = at + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** A link as a button that opens through the router; an address that is not https stays text. */
function link(label: string, href: string, onLink: (url: string) => void, key: string): ReactNode {
  const url = safeLink(href);
  if (!url || !url.startsWith("https://")) return label;
  return <button key={key} type="button" className="md-link" onClick={() => onLink(url)}>{label}</button>;
}

/** The answer's Markdown as elements. `onLink` opens a link (the router for X, another app otherwise). */
export const Markdown = memo(function Markdown({ text, onLink }: { text: string; onLink(url: string): void }) {
  const blocks = blocksOf(text);
  return <div className="markdown">
    {blocks.map((block, index) => {
      switch (block.kind) {
        case "p": return <p key={index}>{block.lines.flatMap((line, at) => at ? [<br key={`b${at}`} />, ...inline(line, onLink, `${index}-${at}`)] : inline(line, onLink, `${index}-${at}`))}</p>;
        case "h": return <p key={index} className="md-heading"><strong>{inline(block.text, onLink, `${index}`)}</strong></p>;
        case "code": return <pre key={index} className="md-code" tabIndex={0}><code>{block.text}</code></pre>;
        case "quote": return <blockquote key={index}>{block.lines.flatMap((line, at) => at ? [<br key={`b${at}`} />, ...inline(line, onLink, `${index}-${at}`)] : inline(line, onLink, `${index}-${at}`))}</blockquote>;
        case "ul": return <ul key={index}>{block.items.map((item, at) => <li key={at}>{inline(item, onLink, `${index}-${at}`)}</li>)}</ul>;
        case "ol": return <ol key={index} start={block.start}>{block.items.map((item, at) => <li key={at}>{inline(item, onLink, `${index}-${at}`)}</li>)}</ol>;
      }
    })}
  </div>;
});
