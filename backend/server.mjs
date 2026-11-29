// The Lens service: starts fact checks of X posts and drafts, runs them in the background and
// keeps them. The app starts a check with POST /v1/checks and reads it with GET /v1/checks/{id}
// until it ends, because a Genesis service request ends after 15 seconds and a check can take
// longer. Follow-up questions run the same way. Every 10 minutes Lens checks again the posts the
// reader follows, and a changed verdict becomes a correction alert for the notification poll.
import { randomUUID, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer as httpServer } from "node:http";
import { createServer as httpsServer } from "node:https";
import { askCheck, DEPTHS, modelConfigured, runCheck, STEPS } from "./lens.mjs";
import { openStore } from "./store.mjs";

const TOKEN = process.env.LENS_BACKEND_TOKEN;
const DATABASE = process.env.LENS_BACKEND_DB;
const PORT = Number(process.env.LENS_BACKEND_PORT);
const MAX_BODY = 256 * 1024;
const CACHE_MS = 60 * 60 * 1000;   // a finished Quick or Balanced check is reused for an hour
const MAX_TEXT = 4000;
const ENDED = new Set(["done", "stopped", "timeout", "failed"]);
const HOUR = 60 * 60 * 1000;
const SWEEP_MS = 10 * 60 * 1000;   // how often followed posts are looked at
const FOLLOW_MS = 48 * HOUR;       // a post is checked again for two days after its check
const RECHECK_MS = HOUR;           // and at most once an hour
const SWEEP_MAX = 5;
const KEEP_MS = 90 * 24 * HOUR;    // history is kept for 90 days
const UNLISTED_MS = 24 * HOUR;     // a check made while history is paused, for a day
const MAX_QUESTION = 300;
const MAX_THREAD = 20;
const IMAGE = /^https:\/\/pbs\.twimg\.com\/[A-Za-z0-9_./?=&%-]+$/;

/** The reader's Lens settings, as GET /v1/settings returns them. */
const DEFAULT_SETTINGS = {
  autoCheck: false, depth: "balanced", chips: "flagged", pause: true, corrections: true, drafts: false,
  weigh: ["primary", "peer_reviewed"], historyPaused: false,
};
const CHIPS = ["all", "flagged", "none"];
const WEIGH = ["primary", "official", "peer_reviewed", "news"];

if (!TOKEN || !DATABASE || !Number.isInteger(PORT)) {
  console.error("LENS_BACKEND_TOKEN, LENS_BACKEND_DB and LENS_BACKEND_PORT are required");
  process.exit(1);
}
if (!modelConfigured()) console.error("ANTHROPIC_API_KEY is not set: checks answer MODEL_NOT_CONFIGURED");

const store = openStore(DATABASE);
/** Running checks and questions by id. */
const running = new Map();
const settings = () => ({ ...DEFAULT_SETTINGS, ...store.settings() });

function authorized(request) {
  const given = Buffer.from(request.headers.authorization ?? "");
  const expected = Buffer.from(`Bearer ${TOKEN}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

function json(response, status, value) {
  const body = JSON.stringify(value);
  response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", "Content-Length": Buffer.byteLength(body) });
  response.end(body);
}

const problem = (response, status, error, message) => json(response, status, { error, message });

async function readJson(request) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error("Body too large"), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); }
  catch { throw Object.assign(new Error("Invalid JSON"), { status: 400 }); }
}

/** The fields of a check that the history list shows. */
function summary(check) {
  const { checkId, kind, postId, url, author, excerpt, depth, status, verdict, confidence, chipText, summary: text, createdAt, checkedAt, error, follow, update } = check;
  const held = (check.holds ?? []).some(hold => hold.choice !== "anyway");
  return { checkId, kind, postId, url, author, excerpt, depth, status, verdict, confidence, chipText, summary: text, createdAt, checkedAt, error, follow, update, held };
}

/** A check as GET /v1/checks/{id} returns it: everything but the research notes. */
function view(check) {
  const { notes: _notes, ...rest } = check;
  return { ...rest, follow: Boolean(check.follow), thread: check.thread ?? [], holds: check.holds ?? [], update: check.update ?? null };
}

function start(input, recheckOf = null) {
  const createdAt = new Date().toISOString();
  const check = {
    checkId: randomUUID(), kind: input.kind ?? "post", postId: input.postId, url: input.url, author: input.author, text: input.text,
    images: input.images ?? [], excerpt: input.text.length > 280 ? `${input.text.slice(0, 279)}…` : input.text, depth: input.depth,
    status: "extracting", steps: STEPS.map(entry => ({ ...entry, state: "pending", detail: "" })),
    verdict: null, confidence: null, summary: "", chipText: "", claims: [], sources: [], couldNotCheck: [], setAside: [],
    rewrite: "", note: "", media: null, sourcesFound: 0, createdAt, checkedAt: null, error: null, feedback: null,
    follow: false, thread: [], holds: [], update: null,
    ...(recheckOf ? { recheckOf } : {}), ...(settings().historyPaused && !recheckOf ? { unlisted: true } : {}),
  };
  store.add(check);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("timeout"), DEPTHS[input.depth].deadlineMs);
  running.set(check.checkId, controller);
  runCheck(check, { signal: controller.signal, onChange: () => store.save(check), weigh: settings().weigh })
    .catch(() => {
      check.status = controller.signal.reason === "stopped" ? "stopped" : "timeout";
      check.checkedAt = new Date().toISOString();
      check.couldNotCheck = [check.status === "stopped" ? "You stopped Lens before it compared the sources." : "Lens ran out of time before it compared the sources."];
    })
    .finally(() => {
      clearTimeout(timer);
      running.delete(check.checkId);
      store.save(check);
      if (recheckOf) rechecked(recheckOf, check);
    });
  return check;
}

/** Compares a recheck with the check it repeats; a new verdict is kept and, when followed, alerted. */
function rechecked(originalId, recheck) {
  const original = store.get(originalId);
  if (!original) return;
  const at = new Date().toISOString();
  original.recheckedAt = at;
  const current = original.update?.to ?? original.verdict;
  if (recheck.status === "done" && recheck.verdict && recheck.verdict !== current) {
    original.update = { from: current, to: recheck.verdict, at, note: recheck.summary, chipText: recheck.chipText, checkId: recheck.checkId };
    if (original.follow && settings().corrections) {
      store.addNotice({
        id: `lens-${original.checkId}-${Date.parse(at)}`, createdAt: at, title: "A post you follow has a new verdict",
        body: `@${original.author}: ${LABELS[current] ?? current} → ${LABELS[recheck.verdict]}. ${recheck.summary}`.slice(0, 500), url: original.url,
      });
    }
  }
  store.save(original);
}

const LABELS = { supported: "Supported", mixed: "Mixed", context: "Missing context", false: "False", unverified: "Can't verify", developing: "Developing", opinion: "Opinion" };

/** Checks followed or developing posts again, a few at a time, and prunes old history. */
function sweep() {
  const now = Date.now();
  store.prune(new Date(now - KEEP_MS).toISOString());
  for (const check of store.list(1000)) if (check.unlisted && Date.parse(check.createdAt) < now - UNLISTED_MS) store.remove(check.checkId);
  if (!modelConfigured()) return;
  const due = store.followed(new Date(now - FOLLOW_MS).toISOString()).filter(check =>
    check.kind !== "draft" && check.status === "done" && ![...running.keys()].some(id => store.get(id)?.recheckOf === check.checkId)
    && Date.parse(check.recheckedAt ?? check.checkedAt) < now - RECHECK_MS);
  for (const check of due.slice(0, SWEEP_MAX)) {
    start({ kind: "post", postId: check.postId, url: check.url, author: check.author, text: check.text, images: check.images, depth: check.depth === "quick" ? "balanced" : check.depth }, check.checkId);
  }
}

/** Answers a question in the background; the thread entry is read with the check. */
function ask(check, question) {
  const entry = { id: randomUUID(), question, answer: "", sourceIds: [], status: "running", at: new Date().toISOString() };
  check.thread = [...(check.thread ?? []), entry];
  store.save(check);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("timeout"), 40_000);
  running.set(entry.id, controller);
  askCheck(check, question, { signal: controller.signal })
    .then(answer => Object.assign(entry, answer, { status: "done" }))
    .catch(error => Object.assign(entry, { status: "failed", answer: error instanceof SyntaxError ? "Lens's answer couldn't be read. Ask again." : "Lens couldn't answer right now. Ask again." }))
    .finally(() => {
      clearTimeout(timer);
      running.delete(entry.id);
      const saved = store.get(check.checkId);
      if (saved) store.save({ ...saved, thread: (saved.thread ?? []).map(item => (item.id === entry.id ? entry : item)) });
    });
  return entry;
}

function validCheckInput(body) {
  const depth = body.depth ?? settings().depth;
  const kind = body.kind ?? "post";
  if (typeof body.text !== "string" || body.text.trim() === "" || body.text.length > MAX_TEXT) return null;
  if (!Object.hasOwn(DEPTHS, depth)) return null;
  if (kind === "draft") return { kind, postId: "", url: "", text: body.text.trim(), author: "", images: [], depth };
  if (kind !== "post") return null;
  if (typeof body.postId !== "string" || !/^\d{1,25}$/.test(body.postId)) return null;
  if (typeof body.url !== "string" || !/^https:\/\/x\.com\//.test(body.url)) return null;
  const images = body.images ?? [];
  if (!Array.isArray(images) || images.length > 4 || !images.every(image => typeof image === "string" && IMAGE.test(image))) return null;
  const author = typeof body.author === "string" ? body.author.slice(0, 50) : "";
  return { kind, postId: body.postId, url: body.url, text: body.text.trim(), author, images, depth };
}

/** Settings from a PUT body merged over the current ones, or null when a field is wrong. */
function validSettings(body, current) {
  const next = { ...current };
  for (const key of ["autoCheck", "pause", "corrections", "drafts", "historyPaused"]) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== "boolean") return null;
    next[key] = body[key];
  }
  if (body.depth !== undefined) { if (!Object.hasOwn(DEPTHS, body.depth)) return null; next.depth = body.depth; }
  if (body.chips !== undefined) { if (!CHIPS.includes(body.chips)) return null; next.chips = body.chips; }
  if (body.weigh !== undefined) {
    if (!Array.isArray(body.weigh) || !body.weigh.every(key => WEIGH.includes(key))) return null;
    next.weigh = [...new Set(body.weigh)];
  }
  return next;
}

async function handle(request, response) {
  const url = new URL(request.url, "https://localhost");
  if (!authorized(request)) return problem(response, 401, "UNAUTHORIZED", "Missing or wrong token.");
  if (request.method === "GET" && url.pathname === "/health") return json(response, 200, { ready: true, model: modelConfigured() });

  if (url.pathname === "/v1/settings") {
    if (request.method === "GET") return json(response, 200, settings());
    if (request.method === "PUT") {
      const next = validSettings(await readJson(request), settings());
      if (!next) return problem(response, 400, "INVALID_SETTINGS", "A setting has a value Lens doesn't know.");
      store.saveSettings(next);
      return json(response, 200, next);
    }
    return problem(response, 405, "METHOD_NOT_ALLOWED", "Use GET or PUT.");
  }

  // The shell's background poll: correction alerts newer than the cursor.
  if (request.method === "GET" && url.pathname === "/v1/notifications") {
    const since = url.searchParams.get("since") ?? "";
    const notices = settings().corrections ? store.notices(since) : [];
    const cursor = notices.length ? notices[notices.length - 1].createdAt : since || new Date().toISOString();
    return json(response, 200, { cursor, notifications: notices.map(({ id, title, body, url: link }) => ({ id, title, body, url: link })) });
  }

  // The newest finished verdict of each post, for the chips under posts.
  if (request.method === "POST" && url.pathname === "/v1/verdicts") {
    const body = await readJson(request);
    const ids = Array.isArray(body.postIds) ? body.postIds.filter(id => typeof id === "string" && /^\d{1,25}$/.test(id)).slice(0, 100) : [];
    const verdicts = {};
    for (const id of new Set(ids)) {
      const check = store.latestDone(id);
      if (!check) continue;
      verdicts[id] = {
        checkId: check.checkId, verdict: check.update?.to ?? check.verdict, chipText: check.update?.chipText ?? check.chipText,
        note: check.note ?? "", changed: Boolean(check.update), checkedAt: check.update?.at ?? check.checkedAt,
      };
    }
    return json(response, 200, { verdicts });
  }

  if (url.pathname === "/v1/checks") {
    if (request.method === "GET") {
      const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit")) || 50));
      return json(response, 200, { checks: store.list(limit).filter(check => !check.unlisted).map(summary) });
    }
    if (request.method === "POST") {
      const input = validCheckInput(await readJson(request));
      if (!input) return problem(response, 400, "INVALID_CHECK", "The post to check is missing its id, address or text.");
      // A check of the same post at the same depth that is running, or finished within the hour, is reused.
      if (input.kind === "post") {
        const since = new Date(Date.now() - CACHE_MS).toISOString();
        const previous = store.latest(input.postId, input.depth, since);
        if (previous && !previous.recheckOf && (running.has(previous.checkId) || (previous.status === "done" && input.depth !== "deep"))) {
          return json(response, 200, { checkId: previous.checkId, reused: true });
        }
      }
      if (!modelConfigured()) return problem(response, 503, "MODEL_NOT_CONFIGURED", "The Lens server has no Claude API key.");
      return json(response, 201, { checkId: start(input).checkId, reused: false });
    }
    if (request.method === "DELETE") {
      for (const controller of running.values()) controller.abort("stopped");
      store.clear();
      return json(response, 200, { cleared: true });
    }
    return problem(response, 405, "METHOD_NOT_ALLOWED", "Use GET, POST or DELETE.");
  }

  const match = /^\/v1\/checks\/([0-9a-f-]{36})(?:\/(stop|feedback|ask|follow|pause))?$/.exec(url.pathname);
  if (!match) return problem(response, 404, "NOT_FOUND", "No such route.");
  const check = store.get(match[1]);
  if (!check) return problem(response, 404, "CHECK_NOT_FOUND", "Lens has no such check.");
  if (!match[2] && request.method === "GET") return json(response, 200, view(check));
  if (match[2] === "ask" && request.method === "POST") {
    const body = await readJson(request);
    const question = typeof body.question === "string" ? body.question.trim() : "";
    if (!question || question.length > MAX_QUESTION) return problem(response, 400, "INVALID_QUESTION", "Ask a question of at most 300 characters.");
    if (check.status !== "done") return problem(response, 409, "CHECK_NOT_DONE", "Lens can answer questions once the check is done.");
    if ((check.thread ?? []).length >= MAX_THREAD) return problem(response, 409, "THREAD_FULL", "This check has had as many questions as it can take.");
    if ((check.thread ?? []).some(entry => entry.status === "running")) return problem(response, 409, "QUESTION_RUNNING", "Lens is still answering the last question.");
    if (!modelConfigured()) return problem(response, 503, "MODEL_NOT_CONFIGURED", "The Lens server has no Claude API key.");
    return json(response, 202, ask(check, question));
  }
  if (match[2] === "follow" && request.method === "POST") {
    const body = await readJson(request);
    if (typeof body.follow !== "boolean") return problem(response, 400, "INVALID_FOLLOW", "Send follow as true or false.");
    if (check.kind === "draft") return problem(response, 409, "DRAFT", "Lens follows posts, not drafts.");
    const reason = ["asked", "liked", "reposted"].includes(body.reason) ? body.reason : "asked";
    store.save({ ...check, follow: body.follow, followReason: body.follow ? reason : null, followedAt: body.follow ? new Date().toISOString() : null });
    return json(response, 200, { follow: body.follow });
  }
  if (match[2] === "pause" && request.method === "POST") {
    const body = await readJson(request);
    if (!["read", "note", "anyway"].includes(body.choice)) return problem(response, 400, "INVALID_CHOICE", "Send read, note or anyway.");
    const holds = [...(check.holds ?? []), { choice: body.choice, at: new Date().toISOString() }].slice(-20);
    store.save({ ...check, holds });
    return json(response, 200, { holds });
  }
  if (match[2] === "stop" && request.method === "POST") {
    running.get(check.checkId)?.abort("stopped");
    return json(response, 202, { stopping: running.has(check.checkId), status: check.status });
  }
  if (match[2] === "feedback" && request.method === "POST") {
    const body = await readJson(request);
    const helpful = typeof body.helpful === "boolean" ? body.helpful : null;
    const report = typeof body.report === "string" ? body.report.trim().slice(0, 1000) : null;
    if (helpful === null && !report) return problem(response, 400, "INVALID_FEEDBACK", "Send helpful or report.");
    if (!ENDED.has(check.status)) return problem(response, 409, "CHECK_RUNNING", "The check hasn't finished.");
    const feedback = { ...check.feedback, ...(helpful !== null ? { helpful } : {}), ...(report ? { report } : {}), at: new Date().toISOString() };
    store.save({ ...check, feedback });
    return json(response, 200, { feedback });
  }
  return problem(response, 405, "METHOD_NOT_ALLOWED", "This route doesn't take that method.");
}

const listener = (request, response) => {
  handle(request, response).catch(error => {
    if (!response.headersSent) problem(response, error.status ?? 500, error.status ? "BAD_REQUEST" : "INTERNAL", error.status ? error.message : "Lens failed.");
    if (!error.status) console.error(error);
  });
};

const tls = process.env.GENESIS_TLS_CERT && process.env.GENESIS_TLS_KEY;
const server = tls
  ? httpsServer({ cert: readFileSync(process.env.GENESIS_TLS_CERT), key: readFileSync(process.env.GENESIS_TLS_KEY) }, listener)
  : httpServer(listener);
server.requestTimeout = 10_000;
server.headersTimeout = 10_000;
server.listen(PORT, "127.0.0.1", () => console.log(`Lens listening on ${PORT}`));
const sweeper = setInterval(() => { try { sweep(); } catch (error) { console.error(error); } }, SWEEP_MS);
sweep();

// A check still running here is marked as interrupted when the service starts again.
const shutdown = () => { clearInterval(sweeper); server.close(() => process.exit(0)); };
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
