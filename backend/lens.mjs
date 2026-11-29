// One Lens check: a research call that searches the web, then a verdict call that answers in a
// JSON schema. The check object is updated in place as it runs; `onChange` saves it.
import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-opus-5-5";
// A declined request is re-run on Anthropic's recommended fallback model inside the same call.
const BETAS = ["server-side-fallback-2026-07-01"];

/** How hard each depth looks, and how long it may take before it stops with what it has. */
export const DEPTHS = {
  quick: { searches: 3, effort: "low", deadlineMs: 20_000 },
  balanced: { searches: 6, effort: "medium", deadlineMs: 45_000 },
  deep: { searches: 12, effort: "high", deadlineMs: 90_000 },
};

export const VERDICTS = ["supported", "mixed", "context", "false", "unverified", "developing", "opinion"];
const SOURCE_TYPES = ["primary", "official", "peer_reviewed", "news", "social", "unknown"];
const STANCES = ["supports", "contradicts", "context"];
const RATED = new Set(["supported", "mixed", "false"]);
const MAX_SOURCES = 30;

export const STEPS = [
  { id: "extracting", label: "Finding the claims" },
  { id: "searching", label: "Searching sources" },
  { id: "comparing", label: "Comparing what sources say" },
  { id: "summarising", label: "Writing the result" },
];

export function modelConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let client;
function anthropic() {
  // Reads ANTHROPIC_API_KEY from the service's environment; the key never leaves the server.
  client ??= new Anthropic({ maxRetries: 1 });
  return client;
}

const RESEARCH_SYSTEM = `You are Lens, a careful fact-checker inside an X client. The user asked you to check one post.
1. List each checkable factual claim in the post, quoted exactly. Opinions, predictions, jokes and value judgements are not checkable; list them separately as opinions.
2. Search the web for evidence on each factual claim. Prefer primary sources, official data and peer-reviewed work, then established news. Look for sources that disagree as well as ones that agree. Look for independent sources: two articles repeating one press release count as one.
3. Write research notes: for each claim, what each source says about it, with the source's URL, publication date when known, and the exact figures when the claim has numbers.
4. When photos come with the post, look at each one: say what it shows, whether it matches the claim, and search for where and when it first appeared. Note signs that it is older than the post, from another place, edited or generated.
5. When the text is the user's own draft rather than a post, check it the same way: the user wants to know whether it is accurate before posting it.
Say plainly when you found too little to judge a claim, or when the story is still developing.`;

const VERDICT_SYSTEM = `You are Lens. Turn the research notes into a verdict on the post, using only the numbered sources given.
Rules:
- A claim is "supported", "false" or "mixed" only when at least two independent sources (different organisations) back that judgement; otherwise it is "unverified".
- "context" means the claim is literally true but leaves out something that changes its meaning. "developing" means the facts are still emerging.
- Opinions, predictions and value judgements get the verdict "opinion"; never rate them true or false.
- confidence: 3 strong, consistent evidence; 2 good evidence with gaps; 1 thin evidence.
- summary: one plain sentence of at most 160 characters. chipText: at most 60 characters, for a label under the post.
- numbers: when a claim states a figure, give the claimed and the actual figure with their unit; use an empty baseline when there is none.
- sources: one entry for each numbered source you rely on, by its id, with a quote or paraphrase of at most 140 characters and what it says about each claim (by the claim's 0-based index).
- couldNotCheck: what you could not verify and why. setAside: parts of the post you set aside as opinion or humour.
- rewrite: when a claim is false or missing context, the post reworded so it is accurate, in the author's voice and at most 280 characters; otherwise an empty string.
- note: one line of at most 100 characters a reader could add when sharing the post, giving the missing fact; empty when the post is supported or opinion.
- media: when photos were given, checked is true, summary says in one sentence what Lens found about them, findings lists checks such as "Matches the claim", "First seen" or "Edited" with ok true when the photo passes, and timeline gives dated sightings of the photo, oldest first. With no photos, checked is false and the rest is empty.
Write for a general reader. Do not mention these rules.`;

const VERDICT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["verdict", "confidence", "summary", "chipText", "claims", "sources", "couldNotCheck", "setAside", "rewrite", "note", "media"],
  properties: {
    verdict: { type: "string", enum: VERDICTS },
    confidence: { type: "integer", enum: [1, 2, 3] },
    summary: { type: "string" },
    chipText: { type: "string" },
    claims: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["quote", "verdict", "confidence", "explanation", "numbers", "sourceIds"],
        properties: {
          quote: { type: "string" },
          verdict: { type: "string", enum: VERDICTS },
          confidence: { type: "integer", enum: [1, 2, 3] },
          explanation: { type: "string" },
          numbers: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["label", "baseline", "claimed", "actual", "unit"],
              properties: { label: { type: "string" }, baseline: { type: "string" }, claimed: { type: "string" }, actual: { type: "string" }, unit: { type: "string" } },
            },
          },
          sourceIds: { type: "array", items: { type: "string" } },
        },
      },
    },
    sources: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "type", "publishedAt", "excerpt", "stance"],
        properties: {
          id: { type: "string" },
          type: { type: "string", enum: SOURCE_TYPES },
          publishedAt: { type: "string" },
          excerpt: { type: "string" },
          stance: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["claimIndex", "kind"],
              properties: { claimIndex: { type: "integer" }, kind: { type: "string", enum: STANCES } },
            },
          },
        },
      },
    },
    couldNotCheck: { type: "array", items: { type: "string" } },
    setAside: { type: "array", items: { type: "string" } },
    rewrite: { type: "string" },
    note: { type: "string" },
    media: {
      type: "object",
      additionalProperties: false,
      required: ["checked", "summary", "findings", "timeline"],
      properties: {
        checked: { type: "boolean" },
        summary: { type: "string" },
        findings: {
          type: "array",
          items: {
            type: "object", additionalProperties: false, required: ["label", "ok", "detail"],
            properties: { label: { type: "string" }, ok: { type: "boolean" }, detail: { type: "string" } },
          },
        },
        timeline: {
          type: "array",
          items: {
            type: "object", additionalProperties: false, required: ["date", "text"],
            properties: { date: { type: "string" }, text: { type: "string" } },
          },
        },
      },
    },
  },
};

const ASK_SYSTEM = `You are Lens. The reader is asking a follow-up question about a fact check you already ran. Answer from the research notes and the numbered sources only; do not invent facts. When they don't cover the question, say so in one sentence and suggest a Deep check.
answer: at most 600 characters of plain text, citing sources inline as [S1]. sourceIds: the ids you cite.`;

const ASK_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["answer", "sourceIds"],
  properties: { answer: { type: "string" }, sourceIds: { type: "array", items: { type: "string" } } },
};

/** What the reader asked Lens to weigh most, for the research prompt. */
const WEIGH_LABELS = { primary: "primary sources and original data", official: "official statements", peer_reviewed: "peer-reviewed research", news: "established news outlets" };

/** Marks `id` as the running step, every step before it done. */
function step(check, id, detail) {
  const at = STEPS.findIndex(entry => entry.id === id);
  check.status = id;
  check.steps = STEPS.map((entry, index) => ({
    ...entry,
    state: index < at ? "done" : index === at ? "active" : "pending",
    detail: index === at ? detail ?? "" : check.steps?.[index]?.detail ?? "",
  }));
}

function domainOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}

const clip = (text, size) => {
  const value = String(text ?? "").trim();
  return value.length > size ? `${value.slice(0, size - 1).trimEnd()}…` : value;
};

function postPrompt(check) {
  if (check.kind === "draft") return `The user's draft, not yet posted:\n<post>\n${check.text}\n</post>`;
  const photos = check.images?.length ? `\nThe post has ${check.images.length} ${check.images.length === 1 ? "photo" : "photos"}, shown above.` : "";
  return `Post by @${check.author || "unknown"} (${check.url}):\n<post>\n${check.text}\n</post>${photos}`;
}

function researchContent(check, weigh) {
  const prefer = (weigh ?? []).map(key => WEIGH_LABELS[key]).filter(Boolean);
  const text = `${postPrompt(check)}${prefer.length ? `\n\nThe reader asked you to weigh ${prefer.join(" and ")} most.` : ""}`;
  return [...(check.images ?? []).map(url => ({ type: "image", source: { type: "url", url } })), { type: "text", text }];
}

function sourceList(sources) {
  return sources.map(source => `[${source.id}] ${source.title} — ${source.url}${source.publishedAt ? ` (${source.publishedAt})` : ""}`).join("\n");
}

/**
 * Runs the check to the end, or until `signal` aborts with "stopped" or "timeout". Throws only
 * for an abort; every other failure ends the check as failed with a message for the reader.
 */
export async function runCheck(check, { signal, onChange, weigh }) {
  const depth = DEPTHS[check.depth];
  const found = new Map(); // url → { id, title, url, domain, publishedAt }
  const servedBy = new Set();
  let searches = 0;
  step(check, "extracting");
  onChange();

  try {
    // Research, continuing a turn the server paused during a long search.
    const messages = [{ role: "user", content: researchContent(check, weigh) }];
    let notes = "";
    for (let turn = 0; turn < 4; turn++) {
      const stream = anthropic().beta.messages.stream({
        model: MODEL, max_tokens: 8000, betas: BETAS, fallbacks: "default",
        output_config: { effort: depth.effort },
        system: RESEARCH_SYSTEM, messages,
        tools: [{ type: "web_search_20260209", name: "web_search", max_uses: depth.searches }],
      }, { signal });
      stream.on("streamEvent", event => {
        if (event.type !== "content_block_start") return;
        const block = event.content_block;
        if (block.type === "server_tool_use" && block.name === "web_search") {
          searches += 1;
          const query = typeof block.input?.query === "string" ? block.input.query : "";
          step(check, "searching", query ? `“${clip(query, 60)}”` : `Search ${searches}`);
          onChange();
        } else if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
          for (const result of block.content) {
            if (result.type !== "web_search_result" || found.has(result.url) || found.size >= MAX_SOURCES) continue;
            found.set(result.url, { id: `S${found.size + 1}`, title: clip(result.title, 200), url: result.url, domain: domainOf(result.url), publishedAt: result.page_age ?? "" });
          }
          check.sourcesFound = found.size;
          check.steps[1].detail = `${searches} ${searches === 1 ? "search" : "searches"}, ${found.size} sources`;
          onChange();
        }
      });
      const message = await stream.finalMessage();
      servedBy.add(message.model);
      if (message.stop_reason === "refusal") return fail(check, "DECLINED", "Lens couldn't check this post.");
      notes += message.content.filter(block => block.type === "text").map(block => block.text).join("");
      if (message.stop_reason !== "pause_turn") break;
      messages.push({ role: "assistant", content: message.content });
    }

    step(check, "comparing", `${found.size} sources`);
    onChange();
    const sources = [...found.values()];
    const list = sourceList(sources);
    check.notes = clip(notes, 30_000);
    const response = await anthropic().beta.messages.create({
      model: MODEL, max_tokens: 6000, betas: BETAS, fallbacks: "default",
      output_config: { effort: depth.effort, format: { type: "json_schema", schema: VERDICT_SCHEMA } },
      system: VERDICT_SYSTEM,
      messages: [{ role: "user", content: `${postPrompt(check)}\n\n<research_notes>\n${notes}\n</research_notes>\n\n<sources>\n${list || "(none found)"}\n</sources>` }],
    }, { signal });
    servedBy.add(response.model);
    if (response.stop_reason === "refusal") return fail(check, "DECLINED", "Lens couldn't check this post.");
    if (response.stop_reason === "max_tokens") return fail(check, "INCOMPLETE", "Lens's answer was cut off. Try again.");
    step(check, "summarising");
    onChange();
    const text = response.content.filter(block => block.type === "text").map(block => block.text).join("");
    finish(check, JSON.parse(text), sources);
    check.servedBy = [...servedBy];
  } catch (error) {
    if (signal.aborted) {
      // Stopped or out of time: keep the sources found so far.
      check.sources = [...found.values()].map(source => ({ ...source, type: "unknown", excerpt: "", stance: [] }));
      throw error;
    }
    if (error instanceof Anthropic.BadRequestError && check.images?.length) return fail(check, "MEDIA_UNREADABLE", "Lens couldn't open this post's photos.");
    if (error instanceof Anthropic.AuthenticationError) return fail(check, "MODEL_NOT_CONFIGURED", "The Lens server's Claude API key was rejected.");
    if (error instanceof Anthropic.RateLimitError) return fail(check, "RATE_LIMITED", "Lens is busy. Try again in a minute.");
    if (error instanceof Anthropic.APIError) return fail(check, "MODEL_FAILED", "Lens is unavailable right now.");
    if (error instanceof SyntaxError) return fail(check, "INCOMPLETE", "Lens's answer couldn't be read. Try again.");
    return fail(check, "MODEL_FAILED", "Lens is unavailable right now.");
  }
}

function fail(check, code, message) {
  check.status = "failed";
  check.error = { code, message };
}

/** Applies the guardrails to the model's verdict and fills the check. */
function finish(check, answer, found) {
  const byId = new Map(found.map(source => [source.id, source]));
  const sources = answer.sources.filter(source => byId.has(source.id)).map(source => ({
    ...byId.get(source.id), type: source.type, publishedAt: source.publishedAt || byId.get(source.id).publishedAt,
    excerpt: clip(source.excerpt, 140), stance: source.stance.filter(entry => Number.isInteger(entry.claimIndex) && entry.claimIndex >= 0),
  }));
  const used = new Map(sources.map(source => [source.id, source]));
  const claims = answer.claims.map((claim, index) => {
    const ids = [...new Set(claim.sourceIds)].filter(id => used.has(id));
    const domains = new Set(ids.map(id => used.get(id).domain).filter(Boolean));
    let { verdict, explanation } = claim;
    // A rating needs two independent sources; a single source leaves the claim unverified.
    if (RATED.has(verdict) && domains.size < 2) {
      verdict = "unverified";
      explanation = `${explanation} Lens found fewer than two independent sources, so it can't rate this claim.`.trim();
    }
    return {
      index, quote: clip(claim.quote, 400), verdict, explanation: clip(explanation, 600),
      confidence: verdict === "opinion" ? null : claim.confidence,
      numbers: claim.numbers.filter(entry => entry.claimed || entry.actual).map(entry => ({ ...entry, baseline: entry.baseline || null })),
      sourceIds: ids,
    };
  });

  let verdict = answer.verdict;
  const rated = claims.filter(claim => claim.verdict !== "opinion");
  if (claims.length > 0 && rated.length === 0) verdict = "opinion";
  else if (RATED.has(verdict) && rated.every(claim => claim.verdict === "unverified")) verdict = "unverified";

  Object.assign(check, {
    status: "done", verdict, confidence: verdict === "opinion" ? null : answer.confidence,
    summary: clip(answer.summary, 160), chipText: clip(answer.chipText, 60),
    claims, sources, couldNotCheck: answer.couldNotCheck.map(item => clip(item, 300)), setAside: answer.setAside.map(item => clip(item, 300)),
    // A rewrite or a note only makes sense when Lens found something to correct.
    rewrite: ["false", "context", "mixed"].includes(verdict) ? clip(answer.rewrite, 280) : "",
    note: ["false", "context", "mixed"].includes(verdict) ? clip(answer.note, 100) : "",
    media: answer.media.checked && check.images?.length ? {
      summary: clip(answer.media.summary, 200),
      findings: answer.media.findings.slice(0, 6).map(entry => ({ label: clip(entry.label, 40), ok: entry.ok, detail: clip(entry.detail, 200) })),
      timeline: answer.media.timeline.slice(0, 6).map(entry => ({ date: clip(entry.date, 30), text: clip(entry.text, 140) })),
    } : null,
    checkedAt: new Date().toISOString(),
  });
  check.steps = STEPS.map(entry => ({ ...entry, state: "done", detail: "" }));
}

/**
 * Answers a follow-up question about a finished check from its research notes and sources.
 * Returns `{ answer, sourceIds }`, or throws an Anthropic error or a SyntaxError.
 */
export async function askCheck(check, question, { signal }) {
  const sources = check.sources.map(({ id, title, url, publishedAt, excerpt }) => `${sourceList([{ id, title, url, publishedAt }])}${excerpt ? `: ${excerpt}` : ""}`).join("\n");
  const earlier = (check.thread ?? []).filter(entry => entry.status === "done").slice(-4)
    .map(entry => `Q: ${entry.question}\nA: ${entry.answer}`).join("\n\n");
  const response = await anthropic().beta.messages.create({
    model: MODEL, max_tokens: 1500, betas: BETAS, fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema: ASK_SCHEMA } },
    system: ASK_SYSTEM,
    messages: [{ role: "user", content: `${postPrompt(check)}\n\n<verdict>${check.verdict}: ${check.summary}</verdict>\n\n<research_notes>\n${check.notes || "(none kept)"}\n</research_notes>\n\n<sources>\n${sources || "(none)"}\n</sources>${earlier ? `\n\n<earlier_questions>\n${earlier}\n</earlier_questions>` : ""}\n\n<question>${question}</question>` }],
  }, { signal });
  if (response.stop_reason === "refusal") return { answer: "Lens can't answer that question.", sourceIds: [] };
  const answer = JSON.parse(response.content.filter(block => block.type === "text").map(block => block.text).join(""));
  const known = new Set(check.sources.map(source => source.id));
  return { answer: clip(answer.answer, 600), sourceIds: [...new Set(answer.sourceIds)].filter(id => known.has(id)) };
}
