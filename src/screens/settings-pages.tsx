import { useEffect, useMemo, useState } from "react";
import { useCommand, useGenesis, useRecords, useRouter } from "@nirvanacp/sdk/react";
import { clientFor, DETECTION_BLOCKED, REACH_FAILED, useProviders } from "../ai/providers";
import { validChat, type StoredChat } from "../ai/asks";
import { ORIGIN } from "../model";
import { postUrlOf } from "../shared/links";
import type { Settings } from "../settings";
import { libraryMessage, useAccount, useLibrary } from "../store";
import { Group, Row, SwitchRow } from "../ui/list";
import { Icon } from "../ui/icons";
import { WebsiteCue } from "../ui/states";

/**
 * The Settings pages the redesign adds: Downloads, Mute, Your stats, Bookmark store, Backup,
 * Self-test and About. Each one shows only what the applet really keeps or does; what it cannot
 * do yet says so, and nothing here is sample data.
 */

/** Downloads: how a save works today. The save itself stays the first call of its own tap. */
export function DownloadsPage() {
  const genesis = useGenesis();
  const can = genesis.limits.userActions === true;
  return <>
    <Group label="Quality" note="Each photo saves as the original file X keeps, at its full size.">
      <Row icon="photo" label="Photos" value="Original" />
    </Group>
    <Group label="Save to" note={can ? "The phone's Downloads folder. Other places are not offered yet." : "Saving files isn't available on this phone."}>
      <Row icon="download" label="Downloads" sub="Files are named x-handle-post-number" value={can ? "In use" : "Off"} />
    </Group>
    <Group label="What saves" note="One tap saves one file, so the phone can ask you about each one.">
      <Row icon="photo" label="Photos" value="Yes" />
      <Row icon="play" label="GIFs" sub="As the MP4 file X serves" value="Yes" />
      <Row icon="play" label="Videos" sub="X's player holds them in a way an app can't save yet." value="Not yet" />
    </Group>
  </>;
}

/** Mute in plain words: the one rule the applet keeps, X's own muted words, and what is not built. */
export function MutePage({ settings, save }: { settings: Settings; save(change: Partial<Settings>): void }) {
  const { navigate } = useRouter();
  return <>
    <Group label="Rules on this phone" note="Rules hide posts from your feeds here only. Nothing is sent to X.">
      <SwitchRow icon="filter" label="Hide posts that are only a video" sub="A post with a video and no words or photos is left out."
        on={settings.hideVideoOnly} onChange={on => save({ hideVideoOnly: on })} />
    </Group>
    <Group label="Not yet" note="Word, account and topic rules are planned. Until then, X's own muted words still apply to what X sends.">
      <Row icon="filter" label="Hide posts that mention a word" value="Not yet" />
      <Row icon="person" label="Hide an account without muting it on X" value="Not yet" />
    </Group>
    <Group label="On X">
      <Row icon="settings" label="Muted words on x.com" sub="X's own list, on X's page." onClick={() => navigate({ url: `${ORIGIN}/settings/muted_keywords` })}>
        <WebsiteCue />
      </Row>
    </Group>
  </>;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS = 7;

/** Your stats: counts this phone really has. Nothing is tracked beyond what Chat and the library keep. */
export function StatsPage() {
  const chats = useRecords<StoredChat>("chats");
  const library = useLibrary();
  const list = useMemo(() => chats.records.flatMap(record => validChat(record.value) ? [record.value] : []), [chats.records]);
  const days = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const first = start.getTime() - (DAYS - 1) * DAY_MS;
    const counts = Array.from({ length: DAYS }, (_, index) => ({ at: first + index * DAY_MS, count: 0 }));
    for (const chat of list) {
      const index = Math.floor((chat.createdAtMs - first) / DAY_MS);
      if (index >= 0 && index < DAYS) counts[index].count++;
    }
    return counts;
  }, [list]);
  const most = Math.max(1, ...days.map(day => day.count));
  const week = days.reduce((sum, day) => sum + day.count, 0);
  const questions = list.reduce((sum, chat) => sum + Math.ceil(chat.messageCount / 2), 0);
  const counts = library.library?.counts;
  const libraryValue = (value: number | undefined) => library.status === "error" ? "—" : value === undefined ? "…" : value.toLocaleString("en-US");

  return <>
    <Group label="Chats started, last 7 days" note={week ? undefined : "No chats in the last 7 days. Ask about a post to start one."}>
      <div className="bars" role="img" aria-label={days.map(day => `${weekday(day.at)}: ${day.count}`).join(", ")}>
        {days.map(day => <span key={day.at} className="bar">
          <span className="bar-fill" style={{ height: `${Math.round(day.count / most * 100)}%` }} />
          <span className="bar-label">{weekday(day.at)}</span>
        </span>)}
      </div>
    </Group>
    <div className="tiles">
      <Tile value={chats.loading ? "…" : list.length.toLocaleString("en-US")} label="Chats kept" />
      <Tile value={chats.loading ? "…" : questions.toLocaleString("en-US")} label="Questions asked" />
      <Tile value={libraryValue(counts?.all)} label="Posts saved" />
      <Tile value={libraryValue(library.library?.folders.length)} label="Folders" />
    </div>
    <Group label="Not counted" note="The app keeps no record of what you read, so time spent and posts seen are not shown.">
      <Row icon="chart" label="Time in the app" value="Not kept" />
      <Row icon="views" label="Posts seen" value="Not kept" />
    </Group>
    {library.status === "error" && <p className="group-note settings-error" role="alert">{libraryMessage(library.error)}</p>}
  </>;
}

const weekday = (at: number) => new Date(at).toLocaleDateString("en-US", { weekday: "short" });

function Tile({ value, label }: { value: string; label: string }) {
  return <div className="tile"><strong className="display">{value}</strong><span>{label}</span></div>;
}

/** Bookmark store: the store on this phone, and the remote store that is not built yet. */
export function StorePage() {
  const library = useLibrary();
  const { account, signedOut } = useAccount();
  const state = library.status === "ready" ? "Working" : library.status === "error" ? "Not reachable" : signedOut ? "Signed out" : "Starting";
  return <>
    <div className={`status-card${library.status === "ready" ? " ok" : library.status === "error" ? " bad" : ""}`} role="status">
      <span className="status-dot" aria-hidden="true" />
      <span className="setting-text"><strong>{state}</strong>
        <span>{library.status === "error" ? libraryMessage(library.error)
          : account ? `@${account.handle} · ${(library.library?.counts.all ?? 0).toLocaleString("en-US")} posts, ${(library.library?.folders.length ?? 0).toLocaleString("en-US")} folders`
          : signedOut ? "Sign in to X to open your library." : "Waiting for your account."}</span>
      </span>
    </div>
    <Group label="Where bookmarks are kept" note="The bookmark store is a small service on this phone. It keeps each account's library apart.">
      <Row icon="bookmark" label="On this phone" value="In use" />
      <Row icon="cloud" label="Your own server" sub="Keeping the library on a server you run needs a runtime this app doesn't have yet." value="Not yet" />
    </Group>
    {library.status === "error" && <div className="row-buttons settings-buttons">
      <button type="button" className="button secondary" onClick={() => void library.reload()}>Try again</button>
    </div>}
  </>;
}

/** Backup: what a backup holds and the files that can be saved today; restore is not built yet. */
export function BackupPage({ onExportSettings, onExportLibrary, canLibrary }: { onExportSettings(): void; onExportLibrary(): void; canLibrary: boolean }) {
  return <>
    <Group label="What a backup holds">
      <Row icon="settings" label="Settings and theme" value="Yes" />
      <Row icon="bookmark" label="Saved posts, notes and folders" sub="With Export everything, as a data file" value="Yes" />
      <Row icon="ask" label="Chats" sub="Each chat exports from its own menu" value="One by one" />
      <Row icon="key" label="API keys" sub="Never exported" value="No" />
    </Group>
    <Group label="Back up now">
      <Row icon="download" label="Save settings" sub="A JSON file in Downloads, without keys." onClick={onExportSettings} />
      <Row icon="download" label="Export everything" sub={canLibrary ? "Every saved post as a data file." : "Sign in to X first."} disabled={!canLibrary} chevron onClick={onExportLibrary} />
    </Group>
    <Group label="Restore" note="Reading a file back needs a file picker this app doesn't have yet.">
      <Row icon="refresh" label="Restore from a file" value="Not yet" />
    </Group>
  </>;
}

type Check = { label: string; state: "ok" | "bad" | "off"; text: string };

/**
 * Self-test: what the applet can see of its own parts. It reads the library and asks the default
 * provider only when the person taps Run, so nothing starts on its own.
 */
export function SelfTestPage({ defaultId }: { defaultId: string }) {
  const genesis = useGenesis();
  const { status, active } = useRouter();
  const { defaultProvider, loading } = useProviders(defaultId);
  const [ran, setRan] = useState(false);
  return <>
    <Group label="Checks" note="The app reads X's own page and the responses X sends it, and patches nothing on X. These checks look at this phone only.">
      <CheckRow check={{ label: "X page", state: status(active).signedIn === false ? "bad" : "ok",
        text: status(active).signedIn === false ? "Signed out of X" : "Readable" }} />
      <CheckRow check={{ label: "File saves", state: genesis.limits.userActions === true ? "ok" : "bad",
        text: genesis.limits.userActions === true ? "Allowed, one per tap" : "Not available on this phone" }} />
      <CheckRow check={{ label: "Writing check", state: "off", text: DETECTION_BLOCKED }} />
      <LocateCheck />
      {ran ? <RanChecks providerId={defaultProvider?.id ?? ""} />
        : <CheckRow check={{ label: "Library and AI", state: "off", text: loading ? "…" : "Tap Run self-test to check them" }} />}
    </Group>
    <div className="row-buttons settings-buttons">
      <button type="button" className="button primary" onClick={() => setRan(true)} disabled={ran}>{ran ? "Checked" : "Run self-test"}</button>
    </div>
  </>;
}

type Report = { status: string; state: string; control: string | null; proven: number; candidates: number };
type Located = { path: string; ids: string[]; posts: Record<string, Report>[] };

const located = (report: Report) => report.status === "would-click" || report.status === "satisfied";
const summary = (posts: Located["posts"]) => posts.map(post => Object.fromEntries(Object.entries(post).map(([action, report]) =>
  [action, `${report.status}:${report.state}:${report.control}:${report.proven}/${report.candidates}`])));

/**
 * Finds, on the first five posts of Home and on the first one's own page (opened in the `act`
 * page, as a write would), the controls Like, Repost, Bookmark and Quote would click, and clicks
 * none of them: the check that the app still reads X's page right.
 */
function LocateCheck() {
  const genesis = useGenesis();
  const [check, setCheck] = useState<Check>({ label: "Locate actions on the first 5 Home posts", state: "off", text: "Tap to check" });
  const run = async () => {
    setCheck(check => ({ ...check, state: "off", text: "Checking…" }));
    try {
      const home = (await genesis.context("primary").invoke("locateFirst", { limit: 5 }, { deadlineMs: 5000 })).value as Located | undefined;
      const posts = home?.posts ?? [];
      genesis.debug("act.locate", { path: home?.path ?? "", posts: summary(posts) });
      let page: Located | undefined;
      const first = home?.ids[0];
      if (first) {
        const ctx = genesis.context("act");
        await ctx.navigate(postUrlOf(first, null)).catch(() => undefined);
        // The post's page draws the post a moment after it loads, and while it loads can show it
        // twice; a write polls past both the same way (`ELSEWHERE` in the actions).
        for (let tries = 0; tries < 10; tries++) {
          await new Promise(resolve => setTimeout(resolve, 1000));
          page = (await ctx.invoke("locateFirst", { id: first }, { deadlineMs: 5000 }).catch(() => undefined))?.value as Located | undefined;
          if (page?.posts[0] && located(page.posts[0].like)) break;
        }
        genesis.debug("act.locate", { path: page?.path.replace(/^\/[^/]+\//, "/H/").replace(/\d+/g, "N") ?? "", posts: summary(page?.posts ?? []) });
      }
      const all = [...posts, ...page?.posts ?? []].flatMap(post => Object.values(post));
      const found = all.filter(located).length;
      setCheck(check => ({ ...check, state: posts.length && found === all.length ? "ok" : "bad",
        text: posts.length ? `${found} of ${all.length} controls found` : "No posts on Home yet" }));
    } catch {
      setCheck(check => ({ ...check, state: "bad", text: REACH_FAILED }));
    }
  };
  // Drawn as the other checks, with their mark, and run by a tap.
  return <button type="button" className="setting check-row" onClick={() => void run()}>
    <span className={`check-mark ${check.state}`} aria-hidden="true"><Icon name={check.state === "ok" ? "check" : check.state === "bad" ? "close" : "search"} /></span>
    <span className="setting-text"><strong>{check.label}</strong><span>{check.text}</span></span>
    <span className="setting-value">{check.state === "ok" ? "Passed" : check.state === "bad" ? "Failed" : "Run"}</span>
  </button>;
}

/** The checks that reach a service: the bookmark store, and the default provider with its own key. */
export function RanChecks({ providerId }: { providerId: string }) {
  const library = useLibrary();
  const { defaultProvider, loading } = useProviders(providerId);
  const [ai, setAi] = useState<Check | null>(null);
  // Once the providers are read, the default one is asked once, with its own key, to its own address.
  const ready = !loading;
  useEffect(() => {
    if (!ready) return;
    if (!defaultProvider) return setAi({ label: "AI provider", state: "off", text: "None set up" });
    let live = true;
    setAi({ label: "AI provider", state: "off", text: "Testing…" });
    clientFor(defaultProvider).test(defaultProvider.model).then(
      result => live && setAi({ label: "AI provider", state: result.ok ? "ok" : "bad", text: result.ok ? `${defaultProvider.label} works` : result.message }),
      () => live && setAi({ label: "AI provider", state: "bad", text: REACH_FAILED }));
    return () => { live = false; };
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const store: Check = { label: "Bookmark store", state: library.status === "ready" ? "ok" : library.status === "error" ? "bad" : "off",
    text: library.status === "ready" ? "Working" : library.status === "error" ? libraryMessage(library.error) : library.signedOut ? "Signed out of X" : "Starting…" };
  return <>
    <TapChecks />
    <CheckRow check={store} />
    {ai && <CheckRow check={ai} />}
  </>;
}

/** The operation names in X's responses the applet read, most read first, from the page's counts. */
function operationsOf(counts: unknown): { name: string; count: number }[] {
  if (!counts || typeof counts !== "object") return [];
  return Object.entries(counts as Record<string, unknown>)
    .flatMap(([key, count]) => key.startsWith("op.") && typeof count === "number" && count > 0 ? [{ name: key.slice(3), count }] : [])
    .sort((a, b) => b.count - a.count);
}

/**
 * The checks of how the applet reads X: whether X's page hands its own responses to the applet,
 * and which of X's operations it has read since the page opened. A page that answers has its tap;
 * one that read no operation yet says so, since only X's own requests fill it.
 */
function TapChecks() {
  const tapCounts = useCommand<undefined, Record<string, number>>("tapCounts", "primary");
  const [checks, setChecks] = useState<Check[] | null>(null);
  useEffect(() => {
    let live = true;
    tapCounts().then(result => {
      if (!live) return;
      if (result.outcome === "failed" || !result.value || typeof result.value !== "object") {
        return setChecks([{ label: "Reading X's responses", state: "bad", text: "X's page didn't answer. Open Home, then run again." }]);
      }
      const operations = operationsOf(result.value);
      const counted = result.value as Record<string, unknown>;
      const tally = (name: string) => typeof counted[name] === "number" ? counted[name] as number : 0;
      const seen = tally("tap.seen"), fromX = tally("tap.x");
      setChecks(operations.length === 0
        ? [seen === 0
          ? { label: "Reading X's responses", state: "bad", text: "No X responses seen: X's page delivered none to the app. Open Home, then run again." }
          : fromX === 0
            ? { label: "Reading X's responses", state: "bad", text: `No X responses seen: ${seen} other responses reached the app, none from X's API address.` }
            : { label: "Reading X's responses", state: "bad", text: `X answered ${fromX} times, with no operation the app reads.` }]
        : [
          { label: "Reading X's responses", state: "ok", text: "Supported" },
          { label: "Operations seen", state: "ok", text: `${operations.length}: ${operations.slice(0, 4).map(op => op.name).join(", ")}${operations.length > 4 ? ", …" : ""}` },
        ]);
    });
    return () => { live = false; };
  }, [tapCounts]);
  return <>{(checks ?? [{ label: "Reading X's responses", state: "off", text: "Checking…" }]).map(check => <CheckRow key={check.label} check={check} />)}</>;
}

export function CheckRow({ check }: { check: Check }) {
  return <div className="setting check-row" role="status">
    <span className={`check-mark ${check.state}`} aria-hidden="true"><Icon name={check.state === "ok" ? "check" : check.state === "bad" ? "close" : "info"} /></span>
    <span className="setting-text"><strong>{check.label}</strong><span>{check.text}</span></span>
    <span className="visually-hidden">{check.state === "ok" ? "Passed" : check.state === "bad" ? "Failed" : "Not checked"}</span>
  </div>;
}

/** The build's version; keep it with `package.json`. */
export const VERSION = "0.5.0";

/** About: the build, where each kind of data goes, and what the app cannot do yet. */
export function AboutPage() {
  return <>
    <div className="version-card">
      <span className="version-logo" aria-hidden="true"><Icon name="logo" filled /></span>
      <span className="setting-text"><strong className="display">X, calmer</strong><span>Version {VERSION} · alpha</span></span>
    </div>
    <Group label="Where your data goes">
      <Row icon="lock" label="Bookmarks, notes, folders" sub="The bookmark store on this phone" />
      <Row icon="key" label="API keys" sub="This app's storage; sent only to their provider" />
      <Row icon="ask" label="Questions about a post" sub="Straight to the provider you chose" />
      <Row icon="shield" label="Reading and posting" sub="X's own page; this app never posts, likes or follows for you" />
    </Group>
    <Group label="Not yet" note="Chats, keys and settings are kept on this phone.">
      <Row icon="play" label="Save videos" sub="X's player holds them in a way an app can't save yet." />
      <Row icon="shield" label="Keep API keys in secure storage" sub="They are kept in this app's own storage." />
      <Row icon="check" label="Check text with Pangram" sub={DETECTION_BLOCKED} />
    </Group>
  </>;
}
