// The Lens service: starts fact checks of X posts, runs them in the background and keeps them.
// The app starts a check with POST /v1/checks and reads it with GET /v1/checks/{id} until it
// ends, because a Genesis service request ends after 15 seconds and a check can take longer.
import { randomUUID, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer as httpServer } from "node:http";
import { createServer as httpsServer } from "node:https";
import { DEPTHS, modelConfigured, runCheck, STEPS } from "./lens.mjs";
import { openStore } from "./store.mjs";

const TOKEN = process.env.LENS_BACKEND_TOKEN;
const DATABASE = process.env.LENS_BACKEND_DB;
const PORT = Number(process.env.LENS_BACKEND_PORT);
const MAX_BODY = 256 * 1024;
const CACHE_MS = 60 * 60 * 1000;   // a finished Quick or Balanced check is reused for an hour
const MAX_TEXT = 4000;
const ENDED = new Set(["done", "stopped", "timeout", "failed"]);

if (!TOKEN || !DATABASE || !Number.isInteger(PORT)) {
  console.error("LENS_BACKEND_TOKEN, LENS_BACKEND_DB and LENS_BACKEND_PORT are required");
  process.exit(1);
}
if (!modelConfigured()) console.error("ANTHROPIC_API_KEY is not set: checks answer MODEL_NOT_CONFIGURED");

const store = openStore(DATABASE);
/** Running checks by id. */
const running = new Map();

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
  const { checkId, postId, url, author, excerpt, depth, status, verdict, confidence, chipText, summary: text, createdAt, checkedAt, error } = check;
  return { checkId, postId, url, author, excerpt, depth, status, verdict, confidence, chipText, summary: text, createdAt, checkedAt, error };
}

function start(input) {
  const createdAt = new Date().toISOString();
  const check = {
    checkId: randomUUID(), postId: input.postId, url: input.url, author: input.author, text: input.text,
    excerpt: input.text.length > 280 ? `${input.text.slice(0, 279)}…` : input.text, depth: input.depth,
    status: "extracting", steps: STEPS.map(entry => ({ ...entry, state: "pending", detail: "" })),
    verdict: null, confidence: null, summary: "", chipText: "", claims: [], sources: [], couldNotCheck: [], setAside: [],
    sourcesFound: 0, createdAt, checkedAt: null, error: null, feedback: null,
  };
  store.add(check);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("timeout"), DEPTHS[input.depth].deadlineMs);
  running.set(check.checkId, controller);
  runCheck(check, { signal: controller.signal, onChange: () => store.save(check) })
    .catch(() => {
      check.status = controller.signal.reason === "stopped" ? "stopped" : "timeout";
      check.checkedAt = new Date().toISOString();
      check.couldNotCheck = [check.status === "stopped" ? "You stopped Lens before it compared the sources." : "Lens ran out of time before it compared the sources."];
    })
    .finally(() => {
      clearTimeout(timer);
      running.delete(check.checkId);
      store.save(check);
    });
  return check;
}

function validCheckInput(body) {
  const depth = body.depth ?? "balanced";
  if (typeof body.postId !== "string" || !/^\d{1,25}$/.test(body.postId)) return null;
  if (typeof body.url !== "string" || !/^https:\/\/x\.com\//.test(body.url)) return null;
  if (typeof body.text !== "string" || body.text.trim() === "" || body.text.length > MAX_TEXT) return null;
  if (!Object.hasOwn(DEPTHS, depth)) return null;
  const author = typeof body.author === "string" ? body.author.slice(0, 50) : "";
  return { postId: body.postId, url: body.url, text: body.text.trim(), author, depth };
}

async function handle(request, response) {
  const url = new URL(request.url, "https://localhost");
  if (!authorized(request)) return problem(response, 401, "UNAUTHORIZED", "Missing or wrong token.");
  if (request.method === "GET" && url.pathname === "/health") return json(response, 200, { ready: true, model: modelConfigured() });

  if (url.pathname === "/v1/checks") {
    if (request.method === "GET") {
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 50));
      return json(response, 200, { checks: store.list(limit).map(summary) });
    }
    if (request.method === "POST") {
      const input = validCheckInput(await readJson(request));
      if (!input) return problem(response, 400, "INVALID_CHECK", "The post to check is missing its id, address or text.");
      // A check of the same post at the same depth that is running, or finished within the hour, is reused.
      const since = new Date(Date.now() - CACHE_MS).toISOString();
      const previous = store.latest(input.postId, input.depth, since);
      if (previous && (running.has(previous.checkId) || (previous.status === "done" && input.depth !== "deep"))) {
        return json(response, 200, { checkId: previous.checkId, reused: true });
      }
      if (!modelConfigured()) return problem(response, 503, "MODEL_NOT_CONFIGURED", "The Lens server has no Claude API key.");
      return json(response, 201, { checkId: start(input).checkId, reused: false });
    }
    return problem(response, 405, "METHOD_NOT_ALLOWED", "Use GET or POST.");
  }

  const match = /^\/v1\/checks\/([0-9a-f-]{36})(?:\/(stop|feedback))?$/.exec(url.pathname);
  if (!match) return problem(response, 404, "NOT_FOUND", "No such route.");
  const check = store.get(match[1]);
  if (!check) return problem(response, 404, "CHECK_NOT_FOUND", "Lens has no such check.");
  if (!match[2] && request.method === "GET") return json(response, 200, check);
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

// A check still running here is marked as interrupted when the service starts again.
const shutdown = () => server.close(() => process.exit(0));
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
