import { useId, useState } from "react";
import { ScrollMemory, useGenesis, useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { actionMessage } from "../actions";
import { activeRules } from "../customize";
import { ORIGIN } from "../model";
import { maskedKey, useProviders } from "../ai/providers";
import { useSettings, type Settings } from "../settings";
import { actions, libraryMessage, useAccount } from "../store";
import { useBusy, useToast } from "../ui/feedback";
import { TopBar } from "../ui/frame";
import { Group, Row, SwitchRow } from "../ui/list";
import { Icon } from "../ui/icons";
import { DEFAULT_LIGHT_THEME, DEFAULT_THEME, isSolarized, ownPair, resolveTheme, SOLARIZED_AUTO, solarizedMode, THEMES, themeOf, type ThemeId } from "../ui/themes";
import { rememberOpener } from "../ui/sheet";
import { WebsiteCue } from "../ui/states";
import { AboutPage, BackupPage, DownloadsPage, MutePage, SelfTestPage, StatsPage, StorePage, VERSION } from "./settings-pages";

/** The word the person types to clear the library. */
const CLEAR_WORD = "clear";

type Page = "" | "notify" | "quiet" | "theme" | "assistant" | "library" | "about" | "downloads" | "mute" | "stats" | "store" | "backup" | "selftest";
const TITLES: Record<Page, string> = {
  "": "Settings", notify: "Notifications", quiet: "Quiet", theme: "Appearance", assistant: "AI providers", library: "Library", about: "About",
  downloads: "Downloads", mute: "Mute", stats: "Your stats", store: "Bookmark store", backup: "Backup and restore", selftest: "Self-test",
};
/** Older section names still open their page: `media` is Quiet, `detection` is About. */
const pageOf = (section: string): Page => section === "media" ? "quiet" : section === "detection" ? "about"
  : section in TITLES ? section as Page : "";

/**
 * Settings, an overlay screen opened from the Profile tab, the side menu, Chat and the private row.
 * Its start page groups rows as the redesign does (This build, Your services, About); each row
 * opens a page of the same screen, `params.section`. Everything here is kept in applet storage on
 * the phone; the applet never writes X's own settings, it only opens them.
 */
export function SettingsScreen({ screen }: { screen: CurrentScreen }) {
  const [settings, update] = useSettings();
  const page = pageOf(screen.params.section ?? "");
  const { show } = useToast();

  // A failed write puts the switch back (the settings take it back) and says so.
  const save = (change: Partial<Settings>) => { update(change).catch(() => show({ text: "Couldn't save the setting. Try again." })); };
  const toggle = (key: keyof Settings) => (on: boolean) => save({ [key]: on });

  return <>
    <TopBar title={TITLES[page]} back large={page === ""} />
    <ScrollMemory className="screen settings-body">
      {page === "" ? <SettingsHome settings={settings} />
        : page === "notify" ? <NotifyPage settings={settings} save={save} toggle={toggle} />
        : page === "quiet" ? <QuietPage settings={settings} toggle={toggle} />
        : page === "theme" ? <ThemePage settings={settings} save={save} />
        : page === "assistant" ? <AssistantSection defaultId={settings.defaultProviderId} askStay={settings.askStay} onAskStay={toggle("askStay")} />
        : page === "library" ? <LibrarySection mirror={settings.mirrorToX} onMirror={toggle("mirrorToX")} />
        : page === "downloads" ? <DownloadsPage />
        : page === "mute" ? <MutePage settings={settings} save={save} />
        : page === "stats" ? <StatsPage />
        : page === "store" ? <StorePage />
        : page === "backup" ? <Backup settings={settings} />
        : page === "selftest" ? <SelfTestPage defaultId={settings.defaultProviderId} />
        : <AboutPage />}
    </ScrollMemory>
  </>;
}

function SettingsHome({ settings }: { settings: Settings }) {
  const { navigate } = useRouter();
  const { defaultProvider, loading } = useProviders(settings.defaultProviderId);
  const open = (section: Page) => navigate({ screen: "settings", params: { section } });
  const theme = ownPair(settings) ? "Light and dark pair" : settings.followSystem ? "Solarized" : themeOf(settings.theme).name;
  return <>
    <Group label="This build">
      <Row icon="play" label="Quiet" value={settings.autoplayGifs ? "GIFs play" : "Still"} chevron onClick={() => open("quiet")} />
      <Row icon="sparkle" tone="gradient" label="Appearance" value={theme} chevron onClick={() => open("theme")} />
      <Row icon="download" label="Downloads" value="Original" chevron onClick={() => open("downloads")} />
      <Row icon="filter" label="Mute" value={activeRules(settings) === 0 ? "No rules" : activeRules(settings) === 1 ? "1 rule" : `${activeRules(settings)} rules`} chevron onClick={() => open("mute")} />
    </Group>
    <Group label="Notifications">
      <Row icon="bell" label="Notifications" value={settings.notify ? "On" : "Off"} chevron onClick={() => open("notify")} />
    </Group>
    <Group label="Your services">
      <Row icon="ask" label="AI providers" value={loading ? "" : defaultProvider?.label ?? "None yet"} chevron onClick={() => open("assistant")} />
      <Row icon="bookmark" label="Bookmark store" value="This phone" chevron onClick={() => open("store")} />
      <Row icon="folder" label="Library" sub="Bookmark on X, export, clear" chevron onClick={() => open("library")} />
    </Group>
    <Group label="You">
      <Row icon="chart" label="Your stats" chevron onClick={() => open("stats")} />
      <Row icon="cloud" label="Backup and restore" chevron onClick={() => open("backup")} />
    </Group>
    <Group label="About" note="Chats, keys and settings are kept on this phone.">
      <Row icon="shield" label="Self-test" chevron onClick={() => open("selftest")} />
      <Row icon="info" label="About" value={VERSION} chevron onClick={() => open("about")} />
    </Group>
  </>;
}

/**
 * Notifications (decision-0097): the switch turns them on through Genesis, straight from its tap,
 * which asks Android when needed; each kind has its own switch. They come only while the applet
 * runs, from what X's page loads anyway.
 */
function NotifyPage({ settings, save, toggle }: { settings: Settings; save(change: Partial<Settings>): void; toggle(key: keyof Settings): (on: boolean) => void }) {
  const genesis = useGenesis();
  const { show } = useToast();
  const [asking, setAsking] = useState(false);
  const can = genesis.limits.userActions === true;
  const turn = (on: boolean) => {
    if (!on) return save({ notify: false });
    if (!can) return show({ text: "Notifications aren't available on this phone." });
    if (asking) return;
    setAsking(true);
    // Called in the tap itself: Genesis refuses it later (USER_ACTION_REQUIRED).
    genesis.notifications.enable()
      .then(enabled => {
        save({ notify: enabled });
        if (!enabled) show({ text: "Android didn't allow notifications. Allow them in Applet info." });
      }, error => show({ text: actionMessage(error, "Couldn't turn notifications on.") }))
      .finally(() => setAsking(false));
  };
  return <>
    <Group note="They come while X is open on this phone, in front or in the background, from what X has loaded. Android and the applet's Applet info must allow them; Applet info has them off until you turn them on.">
      <SwitchRow icon="bell" label="Notifications" sub={settings.notify ? "On" : can ? "Off" : "Not available on this phone"} on={settings.notify} onChange={turn} />
    </Group>
    <Group label="Notify me about" note="X's unread count does not say what kind arrived: while Notifications isn't open, any of the first three kinds being on lets it notify.">
      <SwitchRow icon="reply" label="Mentions and replies" on={settings.notifyMentions} onChange={toggle("notifyMentions")} />
      <SwitchRow icon="heart" label="Likes and reposts" on={settings.notifyActivity} onChange={toggle("notifyActivity")} />
      <SwitchRow icon="person" label="New followers" on={settings.notifyFollows} onChange={toggle("notifyFollows")} />
      <SwitchRow icon="send" label="Direct messages" on={settings.notifyMessages} onChange={toggle("notifyMessages")} />
    </Group>
  </>;
}

/** Backup and restore, over the file saves the applet already has. */
function Backup({ settings }: { settings: Settings }) {
  const { navigate } = useRouter();
  const { account } = useAccount();
  const exportSettings = useExportSettings(settings);
  return <BackupPage onExportSettings={exportSettings} canLibrary={!!account}
    onExportLibrary={() => { rememberOpener(); navigate({ screen: "export", params: { source: "all" } }); }} />;
}

/** The video modes of the redesign; only Tap to play is built, so the others say Not yet. */
const VIDEO_MODES = [
  { id: "still", label: "Still", sub: "A poster, never plays" },
  { id: "tap", label: "Tap to play", sub: "Plays when you tap it" },
  { id: "wifi", label: "Wi-Fi only", sub: "Plays by itself on Wi-Fi" },
  { id: "x", label: "As X does", sub: "Autoplay as on x.com" },
] as const;

/** Quiet: how media behaves, as mode cards and switches. */
function QuietPage({ settings, toggle }: { settings: Settings; toggle(key: keyof Settings): (on: boolean) => void }) {
  return <>
    <Group label="Videos" note="Videos play only when you tap them. The other modes are not built yet.">
      <div className="mode-cards" role="radiogroup" aria-label="Video mode">
        {VIDEO_MODES.map(mode => <button key={mode.id} type="button" role="radio" className="mode-card"
          aria-checked={mode.id === "tap"} disabled={mode.id !== "tap"}>
          <Icon name={mode.id === "still" ? "photo" : mode.id === "wifi" ? "refresh" : "play"} />
          <strong>{mode.label}</strong>
          <span>{mode.id === "tap" ? mode.sub : "Not yet"}</span>
        </button>)}
      </div>
    </Group>
    <Group label="Calm">
      <SwitchRow icon="photo" label="Freeze GIFs" sub={settings.autoplayGifs ? "Off: a GIF plays by itself as it comes into view." : "On: a GIF shows a still and plays when you tap it."}
        on={!settings.autoplayGifs} onChange={on => toggle("autoplayGifs")(!on)} />
      <SwitchRow icon="filter" label="Hide posts that are only a video" sub="Feeds leave out posts with a video and no text or photos." on={settings.hideVideoOnly} onChange={toggle("hideVideoOnly")} />
      <AutoplayOnX />
    </Group>
  </>;
}

/** The three main themes, each a card; Solarized's face shows its light and dark variants split diagonally. */
const MAIN_CARDS = [
  { id: "solarized", name: "Solarized", faces: [DEFAULT_THEME, DEFAULT_LIGHT_THEME] },
  { id: "white", name: "White", faces: ["white"] },
  { id: "black", name: "Black", faces: ["black"] },
] as const satisfies readonly { id: string; name: string; faces: readonly ThemeId[] }[];

const SOLARIZED_MODES = [{ id: "auto", label: "Auto" }, { id: "light", label: "Light" }, { id: "dark", label: "Dark" }] as const;

/** A theme's live face, drawn from its own tokens. */
const Face = ({ id }: { id: ThemeId }) =>
  <span className="swatch-face" data-theme={id} aria-hidden="true"><span className="swatch-card" /><span className="swatch-dot" /></span>;

/**
 * Appearance: a preview, the three main themes as cards (Solarized with Auto, Light and Dark under
 * it), the eight others under More themes, and the person's own light and dark pair at the bottom.
 * Every tap applies at once.
 */
function ThemePage({ settings, save }: { settings: Settings; save(change: Partial<Settings>): void }) {
  const [slot, setSlot] = useState<"light" | "dark">(() => systemDark() ? "dark" : "light");
  const pair = ownPair(settings);
  const solarized = isSolarized(settings);
  const showing = themeOf(resolveTheme(settings));
  const pin = (id: ThemeId) => save({ followSystem: false, theme: id, themeChosen: true });
  const pickMain = (id: (typeof MAIN_CARDS)[number]["id"]) => id === "solarized" ? save({ ...SOLARIZED_AUTO, themeChosen: true }) : pin(id);
  const mainChosen = (id: (typeof MAIN_CARDS)[number]["id"]) => id === "solarized" ? solarized : !settings.followSystem && settings.theme === id;
  const pickMode = (mode: "auto" | "light" | "dark") =>
    mode === "auto" ? save({ ...SOLARIZED_AUTO, themeChosen: true }) : pin(mode === "light" ? DEFAULT_LIGHT_THEME : DEFAULT_THEME);
  // Turning the pair on starts from the current pair; when that is Solarized's, from the theme shown and its opposite.
  const startPair = () => {
    if (!isSolarized({ ...settings, followSystem: true })) return save({ followSystem: true, themeChosen: true });
    const current = themeOf(settings.theme);
    const own = current.group !== "main" || current.id === "white" || current.id === "black";
    save({ followSystem: true, themeChosen: true,
      lightTheme: own && current.mode === "light" ? current.id : "white",
      darkTheme: own && current.mode === "dark" ? current.id : "black" });
  };
  const slotTheme = slot === "light" ? settings.lightTheme : settings.darkTheme;
  return <>
    <div className="theme-preview" data-theme={showing.id}>
      <span className="theme-preview-orb" aria-hidden="true" />
      <div className="theme-preview-text"><strong className="display">{showing.name}</strong><span>{showing.note}</span></div>
    </div>
    <Group label="Theme">
      <div className="theme-cards" role="radiogroup" aria-label="Theme">
        {MAIN_CARDS.map(card => <button key={card.id} type="button" role="radio" aria-checked={mainChosen(card.id)}
          className="theme-card" onClick={() => pickMain(card.id)}>
          <span className="theme-card-face">{card.faces.map(face => <Face key={face} id={face} />)}</span>
          <span className="swatch-name">{card.name}</span>
        </button>)}
      </div>
      {solarized && <div className="theme-modes" role="radiogroup" aria-label="Solarized">
        {SOLARIZED_MODES.map(mode => <button key={mode.id} type="button" role="radio" className="theme-mode"
          aria-checked={solarizedMode(settings) === mode.id} onClick={() => pickMode(mode.id)}>{mode.label}</button>)}
      </div>}
    </Group>
    <Group label="More themes">
      <div className="swatches" role="radiogroup" aria-label="More themes">
        {THEMES.filter(theme => theme.group === "more").map(theme => <button key={theme.id} type="button" role="radio"
          aria-checked={!settings.followSystem && settings.theme === theme.id} className="swatch" onClick={() => pin(theme.id)}>
          <Face id={theme.id} />
          <span className="swatch-name">{theme.name}</span>
        </button>)}
      </div>
    </Group>
    <Group label="Own light and dark pair" note="On: Light and Dark each keep a theme, and the phone's setting picks between them.">
      <SwitchRow icon="settings" label="Follow system" on={pair}
        onChange={on => on ? startPair() : pin(resolveTheme(settings))} />
      {pair && <>
        <div className="theme-slots">
          {(["light", "dark"] as const).map(id => <button key={id} type="button" className="chip" aria-pressed={slot === id} onClick={() => setSlot(id)}>
            {id === "light" ? "Light" : "Dark"}: {themeOf(id === "light" ? settings.lightTheme : settings.darkTheme).name}
          </button>)}
        </div>
        <div className="swatches" role="radiogroup" aria-label={`${slot === "light" ? "Light" : "Dark"} theme`}>
          {THEMES.map(theme => <button key={theme.id} type="button" role="radio" aria-checked={slotTheme === theme.id}
            className="swatch" onClick={() => save({ [slot === "light" ? "lightTheme" : "darkTheme"]: theme.id, themeChosen: true })}>
            <Face id={theme.id} />
            <span className="swatch-name">{theme.name}</span>
          </button>)}
        </div>
      </>}
    </Group>
  </>;
}

const systemDark = () => { try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch { return true; } };

/** The AI providers, the default marked, and Add provider; a row opens its sheet. */
function AssistantSection({ defaultId, askStay, onAskStay }: { defaultId: string; askStay: boolean; onAskStay(on: boolean): void }) {
  const { navigate } = useRouter();
  const { providers, loading, defaultProvider } = useProviders(defaultId);
  const open = (id?: string) => { rememberOpener(); navigate({ screen: "provider", params: id ? { id } : {} }); };
  return <>
  <Group label="Providers" note="Ask a model about a post with your own API key. Keys stay in this app on this phone; questions go straight to the provider you choose.">
    {!loading && providers.map(provider => <Row key={provider.id} icon="ask" tone={provider.id === defaultProvider?.id ? "gradient" : undefined} label={provider.label}
      sub={[provider.id === defaultProvider?.id ? "Default" : "", provider.kind === "demo" ? "Sends nothing" : provider.model,
        provider.apiKey ? maskedKey(provider.apiKey) : ""].filter(Boolean).join(" · ")}
      chevron onClick={() => open(provider.id)} />)}
    <Row icon="plus" tone="accent" label="Add provider" sub="Anthropic, OpenAI, xAI, OpenRouter, any OpenAI-compatible address, or the demo." onClick={() => open()} />
  </Group>
  <Group label="Asking">
    <SwitchRow label="Keep Ask open while it answers" sub="Off: Ask closes when you send, and the answer waits in Chat." on={askStay} onChange={onAskStay} />
  </Group>
  </>;
}

function LibrarySection({ mirror, onMirror }: { mirror: boolean; onMirror(on: boolean): void }) {
  const { account, signedOut } = useAccount();
  const { navigate } = useRouter();
  const { show } = useToast();
  const [busy, run] = useBusy();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [message, setMessage] = useState("");
  const field = useId();
  const ready = typed.trim().toLowerCase() === CLEAR_WORD;

  const clear = () => run(async () => {
    setMessage("");
    try {
      await actions.clearLibrary();
      setConfirming(false);
      setTyped("");
      show({ text: "Library cleared" });
    } catch (error) {
      setMessage(libraryMessage(error));
    }
  });

  return <><Group label="Saving">
    <SwitchRow icon="bookmark" label="Also bookmark on X" sub="Saving a post also bookmarks it on X." on={mirror} onChange={onMirror} />
  </Group>
  <Group label="Your library">
    <Row label="Export everything" sub={account ? "Links, a document, data or image cards of every saved post."
      : signedOut ? "Sign in to X first." : "Waiting for your account."}
      disabled={!account} icon="download" chevron onClick={() => { rememberOpener(); navigate({ screen: "export", params: { source: "all" } }); }} />
    <Row label="Clear library" sub={account ? `Deletes every bookmark, folder and note of @${account.handle} in this app. X's own bookmarks stay.`
      : signedOut ? "Sign in to X first." : "Waiting for your account."}
      disabled={!account || confirming} danger onClick={() => { setConfirming(true); setTyped(""); setMessage(""); }} icon="trash" />
    {confirming && account && <div className="settings-confirm" role="group" aria-label="Clear library">
      <label htmlFor={field}><p>This can't be undone. Type <strong>{CLEAR_WORD}</strong> to delete your whole library.</p></label>
      <input id={field} className="input" value={typed} autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="done"
        onChange={event => setTyped(event.target.value)} />
      {message && <p className="inline-error" role="alert">{message}</p>}
      <div className="confirm-buttons">
        <button type="button" className="button secondary" disabled={busy} onClick={() => { setConfirming(false); setTyped(""); setMessage(""); }}>Keep</button>
        <button type="button" className="button danger" disabled={!ready || busy} aria-busy={busy} onClick={() => void clear()}>
          {busy ? "Clearing…" : "Clear library"}
        </button>
      </div>
    </div>}
  </Group></>;
}

/** X's own autoplay setting, opened as X's page: the applet never changes X's settings itself. */
function AutoplayOnX() {
  const { navigate } = useRouter();
  return <Row icon="settings" label="Autoplay on x.com" sub="X's own setting, on X's page." onClick={() => navigate({ url: `${ORIGIN}/settings/autoplay` })}>
    <WebsiteCue />
  </Row>;
}

function base64(text: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** Export settings: a direct save, the first call of its tap. */
function useExportSettings(settings: Settings) {
  const genesis = useGenesis();
  const { active } = useRouter();
  const { show } = useToast();

  // Saving a file must start in the tap, with nothing awaited before it.
  return () => {
    if (genesis.limits.userActions !== true) return show({ text: "Saving files isn't available on this phone." });
    const json = JSON.stringify({ app: "x", kind: "settings", version: 1, settings }, null, 2);
    const url = `data:application/json;base64,${base64(json)}`;
    genesis.downloads.save({ context: active, url, filename: "x-settings.json" })
      .then(() => show({ text: "Saved to Downloads" }), error => show({ text: actionMessage(error, "Couldn't save the settings.") }));
  };
}
