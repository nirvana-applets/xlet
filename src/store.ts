/**
 * Bookmarks, kept by the shared `bookmarks` servelet (service `library`) on the phone. Each X
 * account has its own namespace, `x:<handle>`. One module store per namespace holds the folders,
 * the counts and the saved post ids, so every screen reads the same state and a save shows on
 * every row in the same frame. Lists of saved posts are read page by page from the servelet,
 * which also searches them.
 */
import { createElement, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { serviceMessage } from "@nirvanacp/sdk";
import { useAppResume, useGenesis, useHold, useRouter, useWatch, type Genesis } from "@nirvanacp/sdk/react";
import { forgetOwnAvatar, imageUrl, isObject, postUrl, safeLink, validHandle, validId, type AccountData, type PostView, type TextPart } from "./model";

// ---- Records --------------------------------------------------------------------------------

/** The post as it was when saved. The servelet stores it unread; only this applet reads it. */
export interface PostSnapshot {
  v: 2;
  kind: "x.post";
  postId: string;
  url: string;
  handle: string;
  name: string;
  avatar: string;
  verified: boolean;
  protected: boolean;
  dateTime: string;
  text: string;
  parts: TextPart[];
  photos: string[];
  poster: string;
  media: "none" | "photo" | "gif" | "video";
  quote: { handle: string; name: string; text: string; url: string } | null;
  capturedAtMs: number;
  /** Likes and views as X showed them when saved, such as "2.1K"; absent on posts saved before they were kept. */
  likes?: string;
  views?: string;
}

export interface Namespace { id: string; label: string; revision: number; createdAtMs: number; updatedAtMs: number }

export interface Folder {
  id: string; name: string; color: FolderColor; position: number; count: number;
  revision: number; createdAtMs: number; updatedAtMs: number;
}

export interface Counts { all: number; unfiled: number }

export interface Library { namespace: Namespace; folders: Folder[]; counts: Counts }

/** A saved post. `post` is null when the stored snapshot is not one this applet can read. */
export interface Bookmark {
  itemId: string; url: string; snapshot: unknown; post: PostSnapshot | null; note: string; folderIds: string[];
  revision: number; savedAtMs: number; updatedAtMs: number;
}

export interface BookmarkPage { bookmarks: Bookmark[]; next: string | null }

/** Every saved post, the ones in no folder, or one folder's. */
export type FolderFilter = "all" | "unfiled" | string;

export const FOLDER_COLORS = ["", "blue", "green", "yellow", "orange", "red", "pink", "purple", "gray"] as const;
export type FolderColor = typeof FOLDER_COLORS[number];

export const NOTE_LIMIT = 280;
export const FOLDER_LIMIT = 200;
export const FOLDERS_PER_POST = 20;
const NAME_LIMIT = 80;
const TEXT_LIMIT = 4000;
const PARTS_BUDGET = 24 * 1024;
const SEARCH_BYTES = 4096;

// ---- Validation -----------------------------------------------------------------------------

const isString = (value: unknown): value is string => typeof value === "string";
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const validFolderId = (value: unknown): value is string => isString(value) && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(value);

function validFolder(value: unknown): value is Folder {
  return isObject(value) && validFolderId(value.id) && isString(value.name) && FOLDER_COLORS.includes(value.color as FolderColor)
    && isCount(value.position) && isCount(value.count) && isCount(value.revision)
    && isCount(value.createdAtMs) && isCount(value.updatedAtMs);
}

function validNamespace(value: unknown): value is Namespace {
  return isObject(value) && isString(value.id) && isString(value.label) && isCount(value.revision)
    && isCount(value.createdAtMs) && isCount(value.updatedAtMs);
}

function validLibrary(value: unknown): value is Library {
  return isObject(value) && validNamespace(value.namespace) && Array.isArray(value.folders) && value.folders.every(validFolder)
    && isObject(value.counts) && isCount(value.counts.all) && isCount(value.counts.unfiled);
}

const validPart = (value: unknown): value is TextPart =>
  isObject(value) && isString(value.text) && (value.href === undefined || safeLink(value.href) === value.href);

/** True for a snapshot this applet wrote, with every field of the right type. */
export function validSnapshot(value: unknown): value is PostSnapshot {
  if (!isObject(value) || value.v !== 2 || value.kind !== "x.post" || !validId(value.postId) || !validHandle(value.handle)) return false;
  if (postUrl(value.url)?.postId !== value.postId || !isString(value.name) || !isString(value.avatar) || !isString(value.dateTime)) return false;
  if (typeof value.verified !== "boolean" || typeof value.protected !== "boolean" || !isString(value.text) || value.text.length > TEXT_LIMIT) return false;
  if (!Array.isArray(value.parts) || !value.parts.every(validPart) || !isString(value.poster) || !isCount(value.capturedAtMs)) return false;
  if (!Array.isArray(value.photos) || value.photos.length > 4 || !value.photos.every(photo => imageUrl(photo) === photo)) return false;
  if ((value.avatar && imageUrl(value.avatar) !== value.avatar) || (value.poster && imageUrl(value.poster) !== value.poster)) return false;
  if (!["none", "photo", "gif", "video"].includes(value.media as string)) return false;
  if ((value.likes !== undefined && !isString(value.likes)) || (value.views !== undefined && !isString(value.views))) return false;
  const quote = value.quote;
  return quote === null || (isObject(quote) && isString(quote.handle) && isString(quote.name) && isString(quote.text) && isString(quote.url)
    && (!quote.url || postUrl(quote.url) !== null));
}

function readBookmark(value: unknown): Bookmark {
  if (!isObject(value) || !isString(value.itemId) || !isString(value.url) || !isObject(value.snapshot) || !isString(value.note)
    || !Array.isArray(value.folderIds) || !value.folderIds.every(validFolderId) || !isCount(value.revision)
    || !isCount(value.savedAtMs) || !isCount(value.updatedAtMs)) throw invalidAnswer();
  const post = validSnapshot(value.snapshot) && value.snapshot.postId === value.itemId ? value.snapshot : null;
  return {
    itemId: value.itemId, url: value.url, snapshot: value.snapshot, post, note: value.note, folderIds: value.folderIds,
    revision: value.revision, savedAtMs: value.savedAtMs, updatedAtMs: value.updatedAtMs,
  };
}

// ---- Snapshots ------------------------------------------------------------------------------

const encoder = new TextEncoder();
const bytes = (value: string) => encoder.encode(value).length;

/** The longest start of `value` that fits in `limit` bytes of UTF-8, never splitting a character. */
function cutBytes(value: string, limit: number): string {
  if (bytes(value) <= limit) return value;
  let size = 0;
  let end = 0;
  for (const char of value) {
    size += bytes(char);
    if (size > limit) break;
    end += char.length;
  }
  return value.slice(0, end);
}

/** The start of `value` within `limit` UTF-16 units (the measure the validator uses), never splitting a pair. */
function cutUnits(value: string, limit: number): string {
  if (value.length <= limit) return value;
  const end = /[\uD800-\uDBFF]/u.test(value[limit - 1] ?? "") ? limit - 1 : limit;
  return value.slice(0, end);
}

/** `value` within `limit` units, ending in an ellipsis when it was cut. */
const cutWithMark = (value: string, limit: number) => value.length <= limit ? value : `${cutUnits(value, limit - 1)}…`;

/** What the library keeps about a post when it is saved. */
export function snapshotOf(post: PostView): PostSnapshot {
  const text = cutUnits(post.parts.map(part => part.text).join(""), TEXT_LIMIT);
  const parts = post.parts.map(part => part.href && safeLink(part.href) === part.href ? { text: part.text, href: part.href } : { text: part.text });
  const quote = post.quote ? {
    handle: post.quote.handle && validHandle(post.quote.handle) ? post.quote.handle : "",
    name: post.quote.name.slice(0, 200),
    text: cutWithMark(post.quote.text, TEXT_LIMIT),
    url: postUrl(post.quote.url)?.url ?? "",
  } : null;
  const snapshot: PostSnapshot = {
    v: 2,
    kind: "x.post",
    postId: post.postId,
    url: postUrl(post.url)?.url ?? post.url,
    handle: post.handle,
    name: post.name.slice(0, 200),
    avatar: imageUrl(post.avatar) ?? "",
    verified: post.verified,
    protected: post.protected,
    dateTime: post.dateTime ?? "",
    text,
    parts,
    photos: post.photos.flatMap(photo => imageUrl(photo) ?? []).slice(0, 4),
    poster: imageUrl(post.poster) ?? "",
    media: post.video?.gif ? "gif" : post.videos > 0 ? "video" : post.photos.length ? "photo" : "none",
    quote,
    capturedAtMs: Date.now(),
    likes: post.likes.slice(0, 20),
    views: post.views.slice(0, 20),
  };
  // Long posts keep their plain text; the rich runs go when they would take the snapshot past 24 KiB.
  if (bytes(JSON.stringify(snapshot)) > PARTS_BUDGET) snapshot.parts = [];
  return snapshot;
}

/** What search matches besides the note and folder names: the author and the text. */
export const searchTextOf = (snapshot: PostSnapshot) =>
  cutBytes(`${snapshot.name} @${snapshot.handle} ${snapshot.text} ${snapshot.quote?.text ?? ""}`, SEARCH_BYTES);

/** Trims a folder name to the form the servelet keeps, or throws a message for the user. */
export function folderName(raw: string): string {
  const name = raw.trim().replace(/\s+/gu, " ");
  if (!name || [...name].length > NAME_LIMIT) throw new LibraryError("INVALID_NAME", "Use a folder name of 1 to 80 characters.");
  return name;
}

// ---- Errors ---------------------------------------------------------------------------------

/** A failure the servelet answered, with its own code, or a check the applet made first. */
export class LibraryError extends Error {
  constructor(readonly code: string, message: string, readonly retryable = false) {
    super(message);
    this.name = "LibraryError";
  }
}

const MESSAGES: Record<string, string> = {
  FOLDER_NAME_TAKEN: "You already have a folder with that name",
  FOLDER_LIMIT: `You have reached ${FOLDER_LIMIT} folders`,
  MEMBERSHIP_LIMIT: `A post can be in up to ${FOLDERS_PER_POST} folders`,
  BOOKMARK_LIMIT: "Your library is full.",
  SNAPSHOT_TOO_LARGE: "This post is too large to save.",
  FOLDER_NOT_FOUND: "That folder no longer exists.",
  REVISION_CONFLICT: "This changed elsewhere. Try again.",
  CHANGED: "This changed elsewhere. Try again.",
  SIGN_IN: "Sign in to X to use your bookmarks.",
  ACCOUNT_UNKNOWN: "Checking your X account. Try again in a moment.",
  CONFIGURATION_REQUIRED: "Bookmarks need the bookmark store. Reinstall the applet.",
};

export const reasonOf = (error: unknown) => (error as { code?: string } | null)?.code;

/** A sentence for a library failure. */
export function libraryMessage(error: unknown): string {
  const code = reasonOf(error);
  if (code && MESSAGES[code]) return MESSAGES[code];
  if (error instanceof LibraryError) return error.message;
  return serviceMessage(error);
}

const invalidAnswer = () => new LibraryError("SERVICE_FAILURE", "The bookmark store sent an answer this app can't read.", true);
const changedElsewhere = () => new LibraryError("CHANGED", MESSAGES.CHANGED);

// ---- Requests -------------------------------------------------------------------------------

const SERVICE = "library";
let session: Genesis | null = null;

/** Sends one request to the servelet and returns its body, or throws its error as a `LibraryError`. */
async function call(path: string, method = "GET", body?: unknown): Promise<unknown> {
  if (!session) throw new LibraryError("SERVICE_FAILURE", "Bookmarks are not ready yet.", true);
  const started = performance.now();
  const response = await session.services.request<unknown>(SERVICE, path, body === undefined ? { method } : { method, body });
  // Names, statuses and durations only: paths carry post ids, which stay out of the log.
  session.debug("library.request", { method, status: response.status, ms: Math.round(performance.now() - started) });
  if (response.status >= 200 && response.status < 300) return response.body;
  const detail = isObject(response.body) && isObject(response.body.error) ? response.body.error : {};
  throw new LibraryError(isString(detail.code) ? detail.code : "SERVICE_FAILURE",
    isString(detail.message) ? detail.message : "The bookmark store refused the request.", response.status >= 500);
}

export const namespaceOf = (handle: string) => "x:" + handle.toLowerCase();
const base = (ns: string) => `/v1/namespaces/${encodeURIComponent(ns)}`;
const item = (ns: string, itemId: string) => `${base(ns)}/bookmarks/${encodeURIComponent(itemId)}`;

/** The namespace is created once per run, before its first other request. */
const ensured = new Map<string, Promise<void>>();

function ensure(ns: string): Promise<void> {
  let done = ensured.get(ns);
  if (!done) {
    const handle = account.handle && namespaceOf(account.handle) === ns ? account.handle : ns.slice(2);
    done = call(base(ns), "PUT", { label: `X (@${handle})` }).then(() => undefined);
    done.catch(() => ensured.delete(ns));
    ensured.set(ns, done);
  }
  return done;
}

async function request(ns: string, path: string, method = "GET", body?: unknown): Promise<unknown> {
  await ensure(ns);
  return call(base(ns) + path, method, body);
}

// ---- The account ----------------------------------------------------------------------------

/**
 * The handle the Profile tab's context last showed, kept across its pages: X's own pages there,
 * such as the Following list, show no route but keep the same account. It is forgotten when the
 * person is signed out and on resume, until the account page loads again, since the website or
 * time away may have changed the account.
 */
const account = { handle: null as string | null, signedOut: false, listeners: new Set<() => void>() };
/** The last handle the pages confirmed, kept across a resume, to notice a change of account. */
let confirmedHandle: string | null = null;

function setAccount(handle: string | null, signedOut: boolean) {
  if (account.handle === handle && account.signedOut === signedOut) return;
  account.handle = handle;
  account.signedOut = signedOut;
  // Nothing of one account shows after it signs out or to another account (X-16, X-24).
  if (signedOut || (handle && confirmedHandle && handle.toLowerCase() !== confirmedHandle.toLowerCase())) forgetOwnAvatar();
  if (handle) confirmedHandle = handle;
  if (signedOut) confirmedHandle = null;
  if (handle) rememberNamespace(namespaceOf(handle));
  if (signedOut) rememberNamespace(null);
  for (const listener of [...account.listeners]) listener();
}

const subscribeAccount = (listener: () => void) => {
  account.listeners.add(listener);
  return () => { account.listeners.delete(listener); };
};

/** Home has shown rows read from X's page in this run. */
let homeFresh = false;
const homeListeners = new Set<() => void>();

/** Called by the Home screen when its rows are read from X's page, not kept from the last run. */
export function markHomeFresh() {
  if (homeFresh) return;
  homeFresh = true;
  for (const listener of [...homeListeners]) listener();
}

/** How long a start with a stored handle waits for Home before it reads the account anyway. */
const ACCOUNT_LATE_MS = 12_000;

/**
 * Whether the account page may load. With a handle stored from the last run, the applet neither
 * watches nor holds the `account` context until Home is fresh or `ACCOUNT_LATE_MS` have passed,
 * so X's account page does not load beside Home on a cold start. Without one it loads at once.
 */
function useAccountDue(): boolean {
  const [due, setDue] = useState(() => lastNamespace === null || homeFresh);
  useEffect(() => {
    if (due) return;
    const start = () => setDue(true);
    homeListeners.add(start);
    if (homeFresh) start();
    const timer = setTimeout(start, ACCOUNT_LATE_MS);
    return () => {
      homeListeners.delete(start);
      clearTimeout(timer);
    };
  }, [due]);
  return due;
}

type Seen = string | false | null;

/** The one `account` watch: what the page module's `account` reader sees on the Profile tab's current page. */
function AccountReader({ onSeen }: { onSeen(seen: Seen): void }) {
  const watch = useWatch<Seen>("library:account", { reader: "account" }, { context: "account" });
  const fresh = watch.status === "ready" && !watch.stale && !watch.idle;
  const seen = fresh && watch.value !== null ? watch.value : null;
  useEffect(() => onSeen(seen), [onSeen, seen]);
  return null;
}

/**
 * Reads the signed-in account for the whole applet. Call once, in the shell, and render what it
 * returns: it holds the one account watch and gives the library its session.
 */
export function useAccountWatch(): ReactNode {
  session = useGenesis();
  const router = useRouter();
  const status = router.status("account");
  // The shown context's page also says when X has no account, as on a sign-in page reached from
  // any tab: the last account's library is forgotten then, not shown to the next one (X-16).
  const shown = router.status(router.active).signedIn;
  const due = useAccountDue();
  const [seen, setSeen] = useState<Seen>(null);
  const signedOut = status.status === "auth" || shown === false;
  useEffect(() => {
    if (signedOut || seen === false) setAccount(null, true);
    else if (typeof seen === "string" && validHandle(seen)) setAccount(seen, false);
    // Signed in again: the account is unknown, with no last library, until its page shows the handle.
    else if (account.signedOut && shown === true) setAccount(null, false);
  }, [signedOut, seen, shown]);
  useAppResume(() => setAccount(null, false));
  // A covered page rests a few seconds after loading and its watch goes idle, so X may draw the
  // account screen after the last read. Keep the page awake until the handle is known.
  const unknown = useSyncExternalStore(subscribeAccount, () => account.handle === null && !account.signedOut);
  useHold(due && unknown, { context: "account", level: "awake" });
  return due ? createElement(AccountReader, { onSeen: setSeen }) : null;
}

/** The signed-in X account as the pages last showed it; X shows the same account in every context. */
export function useAccount(): { account: AccountData | null; signedOut: boolean } {
  const handle = useSyncExternalStore(subscribeAccount, () => account.handle);
  const signedOut = useSyncExternalStore(subscribeAccount, () => account.signedOut);
  return { account: handle && !signedOut ? { handle, name: null } : null, signedOut };
}

// ---- The local copy of saved ids ------------------------------------------------------------

/**
 * The saved ids of each namespace, and the last namespace, are kept in this applet's local storage
 * so feeds fill their bookmark icons without starting the servelet (a WebAssembly runtime of about
 * 50 MB). Only this applet writes its namespaces, so every write here keeps the copy current.
 * Without a copy, a feed reads the store instead.
 */
const IDS_KEY = (ns: string) => `x:saved-ids:v1:${ns}`;
const LAST_KEY = "x:library-namespace:v1";

function readIds(ns: string): Set<string> | null {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(IDS_KEY(ns)) ?? "null");
    return Array.isArray(raw) && raw.every(isString) ? new Set(raw) : null;
  } catch {
    return null;
  }
}

function writeIds(ns: string, ids: ReadonlySet<string>) {
  try { localStorage.setItem(IDS_KEY(ns), JSON.stringify([...ids])); } catch { /* storage unavailable: feeds read the store */ }
}

function readLast(): string | null {
  try { return localStorage.getItem(LAST_KEY); } catch { return null; }
}

let lastNamespace = readLast();

function rememberNamespace(ns: string | null) {
  if (ns === lastNamespace) return;
  lastNamespace = ns;
  try {
    if (ns) localStorage.setItem(LAST_KEY, ns); else localStorage.removeItem(LAST_KEY);
  } catch { /* storage unavailable: the icons wait for the account */ }
}

/**
 * The namespace screens show: the signed-in account's, or while it is being checked again the
 * last one seen. Writes use only a confirmed account (`writable`).
 */
function shownNamespace(): string | null {
  if (account.signedOut) return null;
  return account.handle ? namespaceOf(account.handle) : lastNamespace;
}

function writable(): string {
  if (account.signedOut) throw new LibraryError("SIGN_IN", MESSAGES.SIGN_IN);
  if (!account.handle) throw new LibraryError("ACCOUNT_UNKNOWN", MESSAGES.ACCOUNT_UNKNOWN);
  return namespaceOf(account.handle);
}

// ---- The store ------------------------------------------------------------------------------

export interface Space {
  status: "idle" | "loading" | "ready" | "error";
  error: unknown;
  library: Library | null;
  savedIds: ReadonlySet<string>;
  /** True when the saved ids came from the local copy and the store has not been read yet. */
  cached: boolean;
  /** Rises on every change to the bookmarks, so lists of saved posts read again. */
  version: number;
  /** When the store was last read in full on this run, for the Library's "Synced" line; null before. */
  syncedAtMs: number | null;
}

const spaces = new Map<string, Space>();
const loading = new Map<string, Promise<void>>();
/**
 * The saves and removals made while a load runs, by namespace: the id list it fetched may predate
 * them, so they are laid over it (X-5).
 */
const changedDuringLoad = new Map<string, Map<string, boolean>>();
/** When each namespace's shown folders and counts were requested: an older answer never replaces a newer one. */
const libraryAsked = new Map<string, number>();
let asks = 0;

/** True, and noted, when an answer to a request made at `at` is the newest for `ns`. */
function newest(ns: string, at: number): boolean {
  if ((libraryAsked.get(ns) ?? 0) > at) return false;
  libraryAsked.set(ns, at);
  return true;
}
const listeners = new Set<() => void>();
const EMPTY: Space = { status: "idle", error: null, library: null, savedIds: new Set(), cached: false, version: 0, syncedAtMs: null };

function spaceOf(ns: string | null): Space {
  if (!ns) return EMPTY;
  let space = spaces.get(ns);
  if (!space) {
    const ids = readIds(ns);
    space = { ...EMPTY, savedIds: ids ?? new Set(), cached: ids !== null };
    spaces.set(ns, space);
  }
  return space;
}

function set(ns: string, change: Partial<Space>, bump = true) {
  const previous = spaceOf(ns);
  if (change.savedIds && change.savedIds !== previous.savedIds) writeIds(ns, change.savedIds);
  spaces.set(ns, { ...previous, ...change, version: bump ? previous.version + 1 : previous.version });
  for (const listener of [...listeners]) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const off = subscribeAccount(listener);
  return () => { listeners.delete(listener); off(); };
};

function readLibrary(value: unknown): Library {
  if (!validLibrary(value)) throw invalidAnswer();
  return { ...value, folders: [...value.folders].sort((a, b) => a.position - b.position) };
}

/** Reads the folders, the counts and every saved id. Calls made while one runs share it. */
function load(ns: string): Promise<void> {
  const running = loading.get(ns);
  if (running) return running;
  if (spaceOf(ns).status !== "ready") set(ns, { status: "loading" }, false);
  const changes = new Map<string, boolean>();
  changedDuringLoad.set(ns, changes);
  const work = (async () => {
    const at = ++asks;
    const library = readLibrary(await request(ns, ""));
    const ids = new Set<string>();
    let after: string | null = null;
    do {
      const page = await request(ns, `/bookmark-ids?limit=2000${after ? `&after=${encodeURIComponent(after)}` : ""}`);
      if (!isObject(page) || !Array.isArray(page.itemIds) || !page.itemIds.every(isString) || !(page.next === null || isString(page.next))) throw invalidAnswer();
      for (const id of page.itemIds) ids.add(id);
      after = page.next as string | null;
    } while (after);
    for (const [id, saved] of changes) { if (saved) ids.add(id); else ids.delete(id); }
    set(ns, { status: "ready", error: null, library: newest(ns, at) ? library : spaceOf(ns).library ?? library, savedIds: ids, cached: false, syncedAtMs: Date.now() });
  })().catch(error => {
    set(ns, { status: spaceOf(ns).status === "ready" ? "ready" : "error", error }, false);
  }).finally(() => {
    loading.delete(ns);
    if (changedDuringLoad.get(ns) === changes) changedDuringLoad.delete(ns);
  });
  loading.set(ns, work);
  return work;
}

/**
 * Reads again after a write failed. A load already running may have fetched before the write's real
 * outcome (the write may have landed when only its answer was lost), so one more load runs after it
 * settles rather than joining it (APP2-4).
 */
function reloadAfterFailure(ns: string) {
  const running = loading.get(ns);
  if (running) void running.then(() => load(ns));
  else void load(ns);
}

/** Rereads the folders and counts only, after a write that changed them. */
async function reloadLibrary(ns: string) {
  try {
    const at = ++asks;
    const library = readLibrary(await request(ns, ""));
    if (newest(ns, at)) set(ns, { library });
  } catch {
    void load(ns);
  }
}

function markSaved(ns: string, ids: string[], saved: boolean) {
  const next = new Set(spaceOf(ns).savedIds);
  const during = changedDuringLoad.get(ns);
  for (const id of ids) { if (saved) next.add(id); else next.delete(id); during?.set(id, saved); }
  set(ns, { savedIds: next });
}

function setFoldersOf(ns: string, folders: Folder[]) {
  const library = spaceOf(ns).library;
  if (library) set(ns, { library: { ...library, folders: [...folders].sort((a, b) => a.position - b.position) } });
}

// ---- Reads ----------------------------------------------------------------------------------

/** One saved post, or null when it is not saved. */
export async function getBookmark(postId: string, ns = writable()): Promise<Bookmark | null> {
  try {
    return readBookmark(await request(ns, `/bookmarks/${encodeURIComponent(postId)}`));
  } catch (error) {
    if (reasonOf(error) === "BOOKMARK_NOT_FOUND") return null;
    throw error;
  }
}

/** One page of saved posts, newest first, in a folder and matching a search. */
export async function listBookmarks(ns: string, { folder = "all", q = "", after = null, limit = 30 }: {
  folder?: FolderFilter; q?: string; after?: string | null; limit?: number;
}): Promise<BookmarkPage> {
  const query = new URLSearchParams({ limit: String(limit) });
  if (folder !== "all") query.set("folder", folder);
  const text = q.trim();
  if (text) query.set("q", [...text].slice(0, 100).join(""));
  if (after) query.set("after", after);
  const page = await request(ns, `/bookmarks?${query}`);
  if (!isObject(page) || !Array.isArray(page.bookmarks) || !(page.next === null || isString(page.next))) throw invalidAnswer();
  return { bookmarks: page.bookmarks.map(readBookmark), next: page.next as string | null };
}

// ---- Writes ---------------------------------------------------------------------------------

/** Runs `write` with the record's revision; on a conflict it reads the record once more and tries once again. */
async function withRevision<T>(ns: string, postId: string, revision: number | undefined, write: (revision: number) => Promise<T>): Promise<T> {
  let current = revision;
  if (current === undefined) {
    const bookmark = await getBookmark(postId, ns);
    if (!bookmark) throw new LibraryError("BOOKMARK_NOT_FOUND", "This post is no longer in your bookmarks.");
    current = bookmark.revision;
  }
  try {
    return await write(current);
  } catch (error) {
    if (reasonOf(error) !== "REVISION_CONFLICT") throw error;
  }
  const fresh = await getBookmark(postId, ns);
  if (!fresh) throw changedElsewhere();
  try {
    return await write(fresh.revision);
  } catch (error) {
    throw reasonOf(error) === "REVISION_CONFLICT" ? changedElsewhere() : error;
  }
}

/**
 * Saves a post that is not saved yet. Its icon fills at once and empties again on failure.
 * `restore` puts back a removed bookmark with its old time, folders and note.
 */
const saving = new Map<string, Promise<unknown>>();

/** Settles once a save of this post that is under way has finished, so a reader sees it. */
export const whenSaved = (postId: string) => Promise.resolve(saving.get(postId)).catch(() => undefined);

function savePost(snapshot: PostSnapshot, options: { folderIds?: string[]; note?: string; savedAtMs?: number; raw?: unknown; url?: string } = {}): Promise<Bookmark> {
  const work = sendSave(snapshot, options);
  saving.set(snapshot.postId, work);
  void work.catch(() => undefined).finally(() => { if (saving.get(snapshot.postId) === work) saving.delete(snapshot.postId); });
  return work;
}

async function sendSave(snapshot: PostSnapshot, options: { folderIds?: string[]; note?: string; savedAtMs?: number; raw?: unknown; url?: string }): Promise<Bookmark> {
  const ns = writable();
  markSaved(ns, [snapshot.postId], true);
  try {
    const raw = await request(ns, `/bookmarks/${encodeURIComponent(snapshot.postId)}`, "PUT", {
      url: options.url ?? snapshot.url, snapshot: options.raw ?? snapshot, searchText: searchTextOf(snapshot),
      ...(options.note ? { note: options.note } : {}),
      ...(options.folderIds?.length ? { folderIds: options.folderIds } : {}),
      ...(options.savedAtMs !== undefined ? { savedAtMs: options.savedAtMs } : {}),
      revision: null,
    });
    void reloadLibrary(ns);
    return readBookmark(raw);
  } catch (error) {
    // The save may have landed when the answer was lost; the reread settles the icon.
    markSaved(ns, [snapshot.postId], false);
    reloadAfterFailure(ns);
    throw error;
  }
}

/** Removes a saved post and returns what it was, for Undo; null when it was not saved. */
async function removePost(postId: string): Promise<Bookmark | null> {
  const ns = writable();
  markSaved(ns, [postId], false);
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const current = await getBookmark(postId, ns);
      if (!current) { void reloadLibrary(ns); return null; }
      try {
        await request(ns, `/bookmarks/${encodeURIComponent(postId)}?revision=${current.revision}`, "DELETE");
        void reloadLibrary(ns);
        return current;
      } catch (error) {
        if (reasonOf(error) !== "REVISION_CONFLICT") throw error;
      }
    }
    throw changedElsewhere();
  } catch (error) {
    markSaved(ns, [postId], true);
    reloadAfterFailure(ns);
    throw error;
  }
}

/** Saves a removed post again where it was: its time, its folders that still exist and its note. */
function restore(removed: Bookmark): Promise<Bookmark> {
  const ns = writable();
  const live = new Set(spaceOf(ns).library?.folders.map(folder => folder.id) ?? []);
  const folderIds = removed.folderIds.filter(id => live.has(id));
  const snapshot = removed.post ?? fallbackSnapshot(removed);
  return savePost(snapshot, { folderIds, note: removed.note, savedAtMs: removed.savedAtMs, raw: removed.snapshot, url: removed.url });
}

/** A stand-in for search text when a stored snapshot is not one this applet reads. */
function fallbackSnapshot(bookmark: Bookmark): PostSnapshot {
  const parsed = postUrl(bookmark.url);
  return {
    v: 2, kind: "x.post", postId: bookmark.itemId, url: bookmark.url, handle: parsed?.handle ?? "", name: "", avatar: "",
    verified: false, protected: false, dateTime: "", text: "", parts: [], photos: [], poster: "", media: "none", quote: null,
    capturedAtMs: 0,
  };
}

async function setFolders(postId: string, folderIds: string[], revision?: number): Promise<Bookmark> {
  const ns = writable();
  const bookmark = await withRevision(ns, postId, revision, async current =>
    readBookmark(await request(ns, `/bookmarks/${encodeURIComponent(postId)}/folders`, "PUT", { folderIds, revision: current })));
  void reloadLibrary(ns);
  return bookmark;
}

async function setNote(postId: string, note: string, revision?: number): Promise<Bookmark> {
  const ns = writable();
  const text = note.trim();
  if ([...text].length > NOTE_LIMIT) throw new LibraryError("INVALID_NOTE", `Keep the note to ${NOTE_LIMIT} characters.`);
  const bookmark = await withRevision(ns, postId, revision, async current =>
    readBookmark(await request(ns, `/bookmarks/${encodeURIComponent(postId)}/note`, "PUT", { note: text, revision: current })));
  set(ns, {});
  return bookmark;
}

async function createFolder(raw: string, color: FolderColor = ""): Promise<Folder> {
  const ns = writable();
  const name = folderName(raw);
  const library = spaceOf(ns).library;
  if (library?.folders.some(folder => folder.name.toLowerCase() === name.toLowerCase())) throw new LibraryError("FOLDER_NAME_TAKEN", MESSAGES.FOLDER_NAME_TAKEN);
  if (library && library.folders.length >= FOLDER_LIMIT) throw new LibraryError("FOLDER_LIMIT", MESSAGES.FOLDER_LIMIT);
  const folder = await request(ns, "/folders", "POST", { id: crypto.randomUUID(), name, ...(color ? { color } : {}) });
  if (!validFolder(folder)) throw invalidAnswer();
  const current = spaceOf(ns).library;
  if (current) setFoldersOf(ns, [...current.folders.filter(entry => entry.id !== folder.id), folder]);
  return folder;
}

/** Renames or recolours a folder. A conflict reads the folders again and applies the change once more. */
async function renameFolder(folder: Folder, change: { name?: string; color?: FolderColor }): Promise<Folder> {
  const ns = writable();
  const name = change.name === undefined ? folder.name : folderName(change.name);
  const color = change.color ?? folder.color;
  const put = async (revision: number) => {
    const saved = await request(ns, `/folders/${encodeURIComponent(folder.id)}`, "PUT", { name, color, revision });
    if (!validFolder(saved)) throw invalidAnswer();
    return saved;
  };
  let saved: Folder;
  try {
    saved = await put(folder.revision);
  } catch (error) {
    if (reasonOf(error) !== "REVISION_CONFLICT") throw error;
    await load(ns);
    const fresh = spaceOf(ns).library?.folders.find(entry => entry.id === folder.id);
    if (!fresh) throw changedElsewhere();
    try { saved = await put(fresh.revision); } catch (again) {
      throw reasonOf(again) === "REVISION_CONFLICT" ? changedElsewhere() : again;
    }
  }
  const library = spaceOf(ns).library;
  if (library) setFoldersOf(ns, library.folders.map(entry => entry.id === saved.id ? { ...saved, count: entry.count } : entry));
  return saved;
}

/** Deletes a folder. Its posts stay saved; the ones in no other folder become Unfiled. */
async function deleteFolder(folder: Folder): Promise<void> {
  const ns = writable();
  const library = spaceOf(ns).library;
  if (library) setFoldersOf(ns, library.folders.filter(entry => entry.id !== folder.id));
  try {
    try {
      await request(ns, `/folders/${encodeURIComponent(folder.id)}?revision=${folder.revision}`, "DELETE");
    } catch (error) {
      if (reasonOf(error) === "FOLDER_NOT_FOUND") return;
      if (reasonOf(error) !== "REVISION_CONFLICT") throw error;
      const fresh = (await request(ns, "").then(readLibrary)).folders.find(entry => entry.id === folder.id);
      if (!fresh) return;
      await request(ns, `/folders/${encodeURIComponent(folder.id)}?revision=${fresh.revision}`, "DELETE")
        .catch(again => { throw reasonOf(again) === "REVISION_CONFLICT" ? changedElsewhere() : again; });
    }
  } catch (error) {
    // Read the store again rather than put back a copy older than changes made meanwhile.
    reloadAfterFailure(ns);
    throw error;
  } finally {
    void reloadLibrary(ns);
  }
}

/** Puts the folders in this order; every folder id once. */
async function reorderFolders(folderIds: string[]): Promise<void> {
  const ns = writable();
  const library = spaceOf(ns).library;
  if (library) {
    const byId = new Map(library.folders.map(folder => [folder.id, folder]));
    setFoldersOf(ns, folderIds.flatMap((id, position) => { const folder = byId.get(id); return folder ? [{ ...folder, position }] : []; }));
  }
  try {
    const answer = await request(ns, "/folder-order", "POST", { folderIds });
    if (!isObject(answer) || !Array.isArray(answer.folders) || !answer.folders.every(validFolder)) throw invalidAnswer();
    setFoldersOf(ns, answer.folders);
  } catch (error) {
    reloadAfterFailure(ns);
    throw error;
  }
}

/** One change to many saved posts at once, as one transaction: file, unfile or remove them. */
async function batch(itemIds: string[], change: { addFolderIds?: string[]; removeFolderIds?: string[]; remove?: boolean }): Promise<number> {
  const ns = writable();
  const ids = [...new Set(itemIds)];
  if (change.remove) markSaved(ns, ids, false);
  let changed = 0;
  try {
    for (let start = 0; start < ids.length; start += 100) {
      const answer = await request(ns, "/bookmarks/batch", "POST", {
        itemIds: ids.slice(start, start + 100),
        ...(change.remove ? { remove: true } : {}),
        ...(!change.remove && change.addFolderIds?.length ? { addFolderIds: change.addFolderIds } : {}),
        ...(!change.remove && change.removeFolderIds?.length ? { removeFolderIds: change.removeFolderIds } : {}),
      });
      if (!isObject(answer) || !isCount(answer.changed)) throw invalidAnswer();
      changed += answer.changed;
    }
  } catch (error) {
    reloadAfterFailure(ns);
    throw error;
  } finally {
    void reloadLibrary(ns);
  }
  return changed;
}

/**
 * Deletes the account's whole library (bookmarks, folders, notes) and creates its namespace
 * again, empty. The delete sends the namespace's revision; on a conflict it reads it once more.
 */
async function clearLibrary(): Promise<void> {
  const ns = writable();
  const remove = async () => {
    const library = readLibrary(await request(ns, ""));
    await call(`${base(ns)}?revision=${library.namespace.revision}`, "DELETE");
  };
  try {
    await remove();
  } catch (error) {
    if (reasonOf(error) !== "REVISION_CONFLICT") throw error;
    try {
      await remove();
    } catch (again) {
      throw reasonOf(again) === "REVISION_CONFLICT" ? changedElsewhere() : again;
    }
  }
  ensured.delete(ns);
  set(ns, { status: "loading", error: null, library: null, savedIds: new Set(), cached: false });
  await load(ns);
}

export const actions = {
  save: (post: PostView, folderIds?: string[]) => savePost(snapshotOf(post), { folderIds }),
  remove: removePost,
  restore,
  setFolders,
  setNote,
  createFolder,
  renameFolder,
  deleteFolder,
  reorderFolders,
  batch,
  clearLibrary,
};

// ---- Hooks ----------------------------------------------------------------------------------

export interface LibraryView extends Space {
  namespace: string | null;
  signedOut: boolean;
  isSaved(postId: string): boolean;
  reload(): Promise<void>;
  actions: typeof actions;
}

/** The library of the signed-in account; the first use reads it, and each return to the app reads it again. */
export function useLibrary(): LibraryView {
  const ns = useSyncExternalStore(subscribe, shownNamespace);
  const space = useSyncExternalStore(subscribe, () => spaceOf(shownNamespace()));
  const signedOut = useSyncExternalStore(subscribeAccount, () => account.signedOut);
  useEffect(() => {
    if (ns && spaceOf(ns).status === "idle") void load(ns);
  }, [ns]);
  useAppResume(() => { const current = shownNamespace(); if (current) void load(current); });
  return {
    ...space, namespace: ns, signedOut, actions,
    isSaved: id => space.savedIds.has(id),
    reload: () => { const current = shownNamespace(); return current ? load(current) : Promise.resolve(); },
  };
}

/**
 * Whether one post is saved; a row that uses only this redraws only when its answer changes. It
 * reads the local copy of the saved ids, and the store only when there is no copy.
 */
export function useIsSaved(postId: string): boolean {
  const ns = useSyncExternalStore(subscribe, shownNamespace);
  useEffect(() => {
    const space = spaceOf(ns);
    if (ns && space.status === "idle" && !space.cached) void load(ns);
  }, [ns]);
  return useSyncExternalStore(subscribe, () => spaceOf(ns).savedIds.has(postId));
}
