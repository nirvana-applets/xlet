import { useEffect, useRef, useState, type ComponentType } from "react";
import { useAppResume, useGenesis, useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { attachAsks, resumeCutOff, usePill } from "./ai/asks";
import { AskPill } from "./components/pill";
import { scrollToTop, stopHolding } from "./feed-hold";
import { ORIGIN } from "./model";
import { SHEETS } from "./routes";
import { useForgetOnSignOut } from "./screen";
import { useAppliedTheme, useSettings, useSettingsLoaded } from "./settings";
import { useAccountWatch } from "./store";
import { ToastProvider, ToastRegion } from "./ui/feedback";
import { Icon, type IconName } from "./ui/icons";
import { usePressWake } from "./ui/wake";
import { GhostLayer, reducedMotion, Stage, usePlaceMotion, type Motion, type Place } from "./ui/motion";
import { lazyScreen, prefetchScreens, ScreenBoundary } from "./ui/lazy";
import { AccountScreen } from "./screens/account";
import { ExploreScreen } from "./screens/explore";
import { LibraryScreen, LibrarySearchScreen, ShelfScreen } from "./screens/library";
import { MenuScreen } from "./screens/menu";
import { PostScreen } from "./screens/post";
import { ProfileScreen } from "./screens/profile";
import { TimelineScreen } from "./screens/timeline";

type ScreenProps = { screen: CurrentScreen };

// The first screen's code is Home, the tabs and their rows. Every other screen is a chunk of its own,
// fetched on first use and in the background once Home shows (see `ui/lazy.tsx`).
const ComposeScreen = lazyScreen(() => import("./screens/compose"), m => m.ComposeScreen);
const MediaScreen = lazyScreen(() => import("./screens/media"), m => m.MediaScreen);
const SettingsScreen = lazyScreen(() => import("./screens/settings"), m => m.SettingsScreen);
const ChatScreen = lazyScreen(() => import("./screens/chat"), m => m.ChatScreen);
const ChatMenuScreen = lazyScreen(() => import("./screens/chat"), m => m.ChatMenuScreen);
const ConversationScreen = lazyScreen(() => import("./screens/conversation"), m => m.ConversationScreen);
const AnswerScreen = lazyScreen(() => import("./screens/conversation"), m => m.AnswerScreen);
const AskScreen = lazyScreen(() => import("./screens/ask"), m => m.AskScreen);
const ProviderScreen = lazyScreen(() => import("./screens/provider"), m => m.ProviderScreen);
const KeyRefusedScreen = lazyScreen(() => import("./screens/keyrefused"), m => m.KeyRefusedScreen);
const ExportScreen = lazyScreen(() => import("./screens/export"), m => m.ExportScreen);
const DownloadScreen = lazyScreen(() => import("./screens/download"), m => m.DownloadScreen);
const FoldersScreen = lazyScreen(() => import("./screens/folders"), m => m.FoldersScreen);
const FolderScreen = lazyScreen(() => import("./screens/folder"), m => m.FolderScreen);
const BookmarkScreen = lazyScreen(() => import("./screens/bookmark"), m => m.BookmarkScreen);
const KeepScreen = lazyScreen(() => import("./screens/keep"), m => m.KeepScreen);
const RepostScreen = lazyScreen(() => import("./screens/repost"), m => m.RepostScreen);
// The first run's screens load only on a first run; they are not prefetched.
const FirstRun = lazyScreen(() => import("./components/intro"), m => m.FirstRun, { prefetch: false });

const SCREENS: Record<string, ComponentType<ScreenProps>> = {
  home: TimelineScreen, notifications: TimelineScreen, saved: TimelineScreen, explore: ExploreScreen, post: PostScreen,
  profile: ProfileScreen, media: MediaScreen, account: AccountScreen, compose: ComposeScreen, library: LibraryScreen,
  shelf: ShelfScreen, libsearch: LibrarySearchScreen, keep: KeepScreen,
  chat: ChatScreen, conversation: ConversationScreen, settings: SettingsScreen,
};
const SHEET_SCREENS: Record<string, ComponentType<ScreenProps>> = {
  folders: FoldersScreen, folder: FolderScreen, bookmark: BookmarkScreen, repost: RepostScreen, menu: MenuScreen, download: DownloadScreen,
  export: ExportScreen, provider: ProviderScreen, ask: AskScreen, answer: AnswerScreen, chatmenu: ChatMenuScreen, keyrefused: KeyRefusedScreen,
};

type TabId = "home" | "search" | "chat" | "saved" | "profile";
/** The start pages of the primary context: Home, Notifications (from the bell in Home's header) and Bookmarks. */
type PrimaryPage = "home" | "notifications" | "saved";

/**
 * The five tabs of the redesign, icons only. Search is the Explore context; Chat is an overlay
 * screen with no website page and a dot when an answer is ready; Profile is the account context,
 * which opens the signed-in account's profile. Home, Notifications and Bookmarks share the primary
 * context, whose start page is Home; Notifications is reached from the bell in Home's header and
 * marks the Home tab.
 */
const TABS: { id: TabId; label: string; icon: IconName }[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "search", label: "Search", icon: "search" },
  { id: "chat", label: "Chat", icon: "sparkle" },
  { id: "saved", label: "Bookmarks", icon: "bookmark" },
  { id: "profile", label: "Profile", icon: "person" },
];

const PATHS: Record<PrimaryPage, string> = { home: "/home", notifications: "/notifications", saved: "/i/history" };

/** The primary start page a URL is, or null for a page opened from one, such as a post. */
function primaryTab(url: string | null): PrimaryPage | null {
  const path = url ? new URL(url).pathname : "/home";
  if (path === "/home" || path === "/") return "home";
  if (path === "/notifications") return "notifications";
  if (path.startsWith("/i/history") || path === "/i/bookmarks") return "saved";
  return null;
}

export function App() {
  return <ToastProvider><Shell /></ToastProvider>;
}

function Shell() {
  const { screen, active, state, select, navigate, status } = useRouter();
  useForgetOnSignOut(status(active).signedIn);
  // The account watch sits on the primary page: its first live value is that page's.
  const primaryLive = useAccountWatch();
  // Read once here so a row's tap handler finds the settings without its own subscription.
  const [settings] = useSettings();
  const firstRun = useSettingsLoaded() && !settings.introDone;
  useAppliedTheme();
  // The ask manager keeps the client for its storage; attaching starts nothing. On resume it asks
  // again, once, for an answer that going to the background cut off.
  const genesis = useGenesis();
  attachAsks(genesis);
  // A press wakes the page of the context an open from the shown screen navigates, once the
  // primary page is live: before that, Genesis would take the hold's end for the first screen done.
  usePressWake(genesis, active, primaryLive);
  useAppResume(() => { void resumeCutOff().catch(() => undefined); });
  const baseLayer = useRef<HTMLDivElement>(null);
  const sheetLayer = useRef<HTMLDivElement>(null);

  // A sheet keeps the last screen under it, under that screen's own key, without motion.
  const sheet = screen && SHEETS.has(screen.id) ? screen : null;
  const lastBase = useRef<CurrentScreen | null>(null);
  if (screen && !sheet) lastBase.current = screen;
  const base = sheet ? lastBase.current : screen;

  // Context screen keys end in the history index; overlay screens keep the last index seen.
  const index = useRef(0);
  const match = base && !base.overlay ? /:(\d+)$/.exec(base.key) : null;
  if (match) index.current = Number(match[1]);
  const depth = state.overlay.filter(entry => !SHEETS.has(entry.id)).length;

  // The page the primary context shows, an open navigation's target included, so the tab bar and
  // `choose` follow the screen on show rather than the last committed page.
  const primary = primaryTab(status("primary").url || (state.contexts.primary?.url ?? null));
  const lastPrimary = useRef<PrimaryPage>("home");
  if (active === "primary" && depth === 0 && primary) lastPrimary.current = primary;
  if (base?.id === "library") lastPrimary.current = "saved";
  // The Bookmarks tab opens the Library unless On X or Likes was the last segment shown.
  const lastSaved = useRef<"x" | "library">("library");
  if (base?.id === "library") lastSaved.current = "library";
  else if (base?.id === "saved" && primary === "saved") lastSaved.current = "x";

  const root = isTabRoot(base, state.contexts);
  const place: Place = { id: base?.key ?? "website", index: index.current, depth, tab: root, drawer: false };
  const baseMotion = usePlaceMotion(place);
  const sheetMotion = useSheetMotion(sheet);

  const page = primary ?? lastPrimary.current;
  const current: TabId | null = base?.id === "chat" ? "chat" : base?.id === "library" || base?.id === "shelf" || base?.id === "libsearch" || base?.id === "keep" ? "saved"
    : active === "explore" ? "search" : active === "account" ? "profile" : page === "notifications" ? "home" : page;
  const answerReady = usePill()?.state === "ready";

  const toTop = () => {
    const scroller = document.querySelector<HTMLElement>(".stage .screen");
    if (scroller) scrollToTop(scroller, reducedMotion() ? "auto" : "smooth");
  };
  const choose = (tab: TabId) => {
    const here = tab === current;
    if (tab === "search") return select("explore");
    if (tab === "profile") {
      if (here && active === "account" && root) return toTop();
      return select("account");
    }
    if (tab === "chat") {
      if (here) return toTop();
      // Over the Library, Chat stacks on it so Back returns to the Library; elsewhere Back closes
      // it and shows the tab under it.
      return navigate({ screen: "chat", mode: base?.id === "library" ? "push" : "root" });
    }
    // A reselect goes to the top: a held list putting its row back must not pull the list down again.
    if (here) stopHolding();
    // Reselecting the tab on its own page scrolls to the top (Home's start page does that on select).
    if (here && tab !== "home" && (primary === tab || base?.id === "library") && active === "primary") return toTop();
    // Home from Notifications goes back to the timeline.
    if (tab === "home" && primary === "notifications" && active === "primary") return navigate({ url: `${ORIGIN}${PATHS.home}`, context: "primary" });
    if (tab === "saved" && lastSaved.current === "library") return navigate({ screen: "library", mode: "root" });
    if (tab === primary || (tab === "home" && active === "primary" && depth === 0)) return select("primary");
    navigate({ url: `${ORIGIN}${PATHS[tab]}`, context: "primary" });
  };

  // Once the first screen shows, the other screens' chunks load in the background.
  const shown = !!base;
  useEffect(() => { if (shown) prefetchScreens(); }, [shown]);

  const Base = base ? SCREENS[base.id] : undefined;
  const Sheet = sheet ? SHEET_SCREENS[sheet.id] : undefined;
  // The tab bar is hidden while a sheet is open, so nothing behind the sheet takes taps.
  const tabs = root && !sheet;
  const barsAway = useBarsAway(place.id) && tabs;
  return <div className={`app${tabs ? " has-tabs" : ""}${barsAway ? " bars-away" : ""}`}>
    <main className="content">
      <Stage id={place.id} motion={sheet ? "none" : baseMotion} layer={baseLayer} zIndex={10} inert={!!sheet}>
        <ScreenBoundary at={base?.key}>{Base && base && <Base key={base.key} screen={base} />}</ScreenBoundary>
      </Stage>
      <GhostLayer layer={baseLayer} />
    </main>
    {tabs && <nav className="tabs" aria-label="Sections">
      {TABS.map(tab => {
        const here = tab.id === current;
        return <button type="button" key={tab.id} className="tab" aria-current={here ? "page" : undefined} aria-label={tab.id === "chat" && answerReady ? "Chat, answer ready" : tab.label} onClick={() => choose(tab.id)}>
          <span className="tab-icon"><Icon name={tab.icon} filled={here} />{tab.id === "chat" && answerReady && <span className="tab-dot" />}</span>
        </button>;
      })}
    </nav>}
    <div className="sheet-host">
      <Stage id={sheet?.key ?? null} motion={sheetMotion} layer={sheetLayer} zIndex={30}>
        <ScreenBoundary at={sheet?.key}>{Sheet && sheet && <Sheet key={sheet.key} screen={sheet} />}</ScreenBoundary>
      </Stage>
      <GhostLayer layer={sheetLayer} />
    </div>
    <AskPill hidden={!!sheet || base?.id === "compose" || base?.id === "conversation"} />
    <ToastRegion />
    {firstRun && <ScreenBoundary quiet><FirstRun /></ScreenBoundary>}
  </div>;
}

/**
 * The tab roots, where the tab bar shows: Home, Notifications, Bookmarks (Library, On X, Likes),
 * Chat, Explore's start page, and the Profile context's own profile, reached when the side menu
 * opened Profile before the account was known (no tab is marked there).
 */
function isTabRoot(screen: CurrentScreen | null, contexts: Record<string, { url?: string | null; index?: number } | undefined>): boolean {
  if (!screen) return false;
  if (screen.id === "library" || screen.id === "chat") return true;
  const atStart = (contexts[screen.context]?.index ?? 0) === 0;
  switch (screen.id) {
    case "home": case "notifications": return true;
    case "saved": return primaryTab(contexts.primary?.url ?? null) === "saved";
    case "explore": return screen.context === "explore" && atStart;
    case "account": case "profile": return screen.context === "account" && atStart;
    default: return false;
  }
}

/** Scrolling this far in one direction moves the bars; near the top they always show. */
const BAR_SLACK_PX = 12;
const BAR_TOP_PX = 80;
/** How long after the reader's last touch a scroll still counts as theirs, while a fling runs. */
const BAR_FLING_MS = 1500;

/**
 * True while the user scrolls down a screen, as X's app moves its bars out of the way to show more
 * posts. Scrolling up, reaching the top or changing screens brings them back. Only the reader's
 * own scrolls move them: a list putting its row back also scrolls, and moving the bars then would
 * move the row it just put back.
 */
function useBarsAway(placeId: string): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    setAway(false);
    const last = new WeakMap<Element, number>();
    let touchedAt = -Infinity;
    const touched = () => { touchedAt = performance.now(); };
    const onScroll = (event: Event) => {
      const scroller = event.target;
      if (!(scroller instanceof HTMLElement) || !scroller.matches(".stage .screen")) return;
      const top = scroller.scrollTop;
      const delta = top - (last.get(scroller) ?? top);
      const own = performance.now() - touchedAt < BAR_FLING_MS;
      if (top < BAR_TOP_PX) { setAway(false); last.set(scroller, top); }
      else if (!own) last.set(scroller, top);
      else if (Math.abs(delta) >= BAR_SLACK_PX) { setAway(delta > 0); last.set(scroller, top); }
      else if (!last.has(scroller)) last.set(scroller, top);
    };
    const touchEvents = ["touchstart", "touchmove", "touchend"] as const;
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    for (const name of touchEvents) document.addEventListener(name, touched, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", onScroll, { capture: true });
      for (const name of touchEvents) document.removeEventListener(name, touched, { capture: true });
    };
  }, [placeId]);
  return away;
}

/** Sheets drawn from the start edge, which leave the way they came. */
const SIDE_SHEETS = new Set(["menu"]);

/** A sheet rises with CSS on mount, sinks when it closes, and swaps when another replaces it. */
function useSheetMotion(sheet: CurrentScreen | null): Motion {
  const key = sheet?.key ?? null;
  const last = useRef<{ key: string | null; id: string | null; motion: Motion }>({ key: null, id: null, motion: "none" });
  if (last.current.key !== key) {
    const from = last.current;
    const close: Motion = from.id && SIDE_SHEETS.has(from.id) ? "sheet-close-left" : "sheet-close";
    last.current = { key, id: sheet?.id ?? null, motion: from.key === null ? "none" : key === null ? close : "sheet-swap" };
  }
  return last.current.motion;
}
