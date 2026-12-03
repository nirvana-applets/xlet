import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ScrollMemory, useGenesis, useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { actionMessage } from "../actions";
import { ORIGIN } from "../model";
import { DETECTION_BLOCKED, maskedKey, useProviders } from "../ai/providers";
import { useSettings, type Settings } from "../settings";
import { actions, libraryMessage, useAccount } from "../store";
import { useBusy, useToast } from "../ui/feedback";
import { TopBar } from "../ui/frame";
import { Icon, type IconName } from "../ui/icons";
import { rememberOpener } from "../ui/sheet";
import { WebsiteCue } from "../ui/states";

/** The word the person types to clear the library. */
const CLEAR_WORD = "clear";

/**
 * Settings, an overlay screen opened from the side menu, the Chat tab and the private row.
 * `params.section` scrolls to one section (`assistant`, `detection`). Everything here is kept in
 * applet storage on the phone; the applet never writes X's own settings, it only opens them.
 */
export function SettingsScreen({ screen }: { screen: CurrentScreen }) {
  const [settings, update] = useSettings();
  const section = screen.params.section ?? "";
  const scroller = useRef<HTMLDivElement>(null);
  const { show } = useToast();

  useEffect(() => {
    if (!section) return;
    const target = scroller.current?.querySelector<HTMLElement>(`#settings-${CSS.escape(section)}`);
    if (!target) return;
    target.scrollIntoView({ block: "start" });
    target.classList.add("flash");
  }, [section]);

  // A failed write puts the switch back (the settings take it back) and says so.
  const toggle = (key: keyof Settings) => (on: boolean) => {
    update({ [key]: on }).catch(() => show({ text: "Couldn't save the setting. Try again." }));
  };

  return <>
    <TopBar title="Settings" back />
    <ScrollMemory className="screen settings-body">
      <div ref={scroller}>
        <LibrarySection mirror={settings.mirrorToX} onMirror={toggle("mirrorToX")} />
        <Section id="media" title="Media">
          <Switch label="Autoplay GIFs" sub={settings.autoplayGifs ? "On: a GIF plays by itself as it comes into view." : "Off: a GIF shows a still and plays when you tap it."} on={settings.autoplayGifs} onChange={toggle("autoplayGifs")} />
          <Switch label="Hide posts that are only a video" sub="Feeds leave out posts with a video and no text or photos." on={settings.hideVideoOnly} onChange={toggle("hideVideoOnly")} />
          <AutoplayOnX />
          <p>Videos play only when you tap them.</p>
        </Section>
        <AssistantSection defaultId={settings.defaultProviderId} askStay={settings.askStay} onAskStay={toggle("askStay")} />
        <Section id="detection" title="Detection">
          <Row label="Pangram" sub={DETECTION_BLOCKED} disabled icon="shield" />
        </Section>
        <DataSection settings={settings} />
      </div>
    </ScrollMemory>
  </>;
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const heading = useId();
  return <section id={`settings-${id}`} className="settings-section" aria-labelledby={heading}>
    <h2 id={heading}>{title}</h2>
    {children}
  </section>;
}

function Switch({ label, sub, on, onChange }: { label: string; sub?: string; on: boolean; onChange(on: boolean): void }) {
  return <label className="setting">
    <span className="setting-text"><strong>{label}</strong>{sub && <span>{sub}</span>}</span>
    <span className="switch">
      <input type="checkbox" role="switch" checked={on} onChange={event => onChange(event.target.checked)} />
      <span className="switch-track" aria-hidden="true" />
      <span className="switch-thumb" aria-hidden="true" />
    </span>
  </label>;
}

function Row({ label, sub, icon, disabled, children, onClick }: {
  label: string; sub?: string; icon?: IconName; disabled?: boolean; children?: ReactNode; onClick?(): void;
}) {
  return <button type="button" className="setting" disabled={disabled} onClick={onClick}>
    <span className="setting-text"><strong>{label}</strong>{sub && <span>{sub}</span>}</span>
    {children}
    {icon && <Icon name={icon} />}
  </button>;
}

/** The AI providers, the default marked, and Add provider; a row opens its sheet. */
function AssistantSection({ defaultId, askStay, onAskStay }: { defaultId: string; askStay: boolean; onAskStay(on: boolean): void }) {
  const { navigate } = useRouter();
  const { providers, loading, defaultProvider } = useProviders(defaultId);
  const open = (id?: string) => { rememberOpener(); navigate({ screen: "provider", params: id ? { id } : {} }); };
  return <Section id="assistant" title="Assistant">
    <p>Ask a model about a post with your own API key. Keys stay in this app on this phone; questions go straight to the provider you choose.</p>
    {!loading && providers.map(provider => <Row key={provider.id} label={provider.label}
      sub={[provider.id === defaultProvider?.id ? "Default" : "", provider.kind === "demo" ? "Sends nothing" : provider.model,
        provider.apiKey ? maskedKey(provider.apiKey) : ""].filter(Boolean).join(" · ")}
      icon="right" onClick={() => open(provider.id)} />)}
    <Row label="Add provider" sub="Anthropic, OpenAI, xAI, OpenRouter, any OpenAI-compatible address, or the demo." icon="plus" onClick={() => open()} />
    <Switch label="Keep Ask open while it answers" sub="Off: Ask closes when you send, and the answer waits in Chat." on={askStay} onChange={onAskStay} />
  </Section>;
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

  return <Section id="library" title="Library">
    <Switch label="Also bookmark on X" sub="Saving a post also bookmarks it on X." on={mirror} onChange={onMirror} />
    <Row label="Export everything" sub={account ? "Links, a document, data or image cards of every saved post."
      : signedOut ? "Sign in to X first." : "Waiting for your account."}
      disabled={!account} icon="download" onClick={() => { rememberOpener(); navigate({ screen: "export", params: { source: "all" } }); }} />
    <Row label="Clear library" sub={account ? `Deletes every bookmark, folder and note of @${account.handle} in this app. X's own bookmarks stay.`
      : signedOut ? "Sign in to X first." : "Waiting for your account."}
      disabled={!account || confirming} onClick={() => { setConfirming(true); setTyped(""); setMessage(""); }} icon="trash" />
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
  </Section>;
}

/** X's own autoplay setting, opened as X's page: the applet never changes X's settings itself. */
function AutoplayOnX() {
  const { navigate } = useRouter();
  return <Row label="Autoplay on x.com" sub="X's own setting, on X's page." onClick={() => navigate({ url: `${ORIGIN}/settings/autoplay` })}>
    <WebsiteCue />
  </Row>;
}

function base64(text: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function DataSection({ settings }: { settings: Settings }) {
  const genesis = useGenesis();
  const { active } = useRouter();
  const { show } = useToast();
  const [limits, setLimits] = useState(false);

  // Saving a file must start in the tap, with nothing awaited before it.
  const exportSettings = () => {
    if (genesis.limits.userActions !== true) return show({ text: "Saving files isn't available on this phone." });
    const json = JSON.stringify({ app: "x", kind: "settings", version: 1, settings }, null, 2);
    const url = `data:application/json;base64,${base64(json)}`;
    genesis.downloads.save({ context: active, url, filename: "x-settings.json" })
      .then(() => show({ text: "Saved to Downloads" }), error => show({ text: actionMessage(error, "Couldn't save the settings.") }));
  };

  return <Section id="data" title="Data">
    <p>Chats, keys and settings are kept on this phone.</p>
    <Row label="Export settings" sub="A JSON file, without keys." icon="download" onClick={exportSettings} />
    <Row label="What this app cannot do yet" icon={limits ? "up" : "right"} onClick={() => setLimits(open => !open)} />
    {limits && <ul className="settings-limits">
      <li>Save videos. X's player holds them in a way an app can't save yet.</li>
      <li>Keep API keys in the phone's secure storage. They are kept in this app's own storage.</li>
      <li>Check text with Pangram. {DETECTION_BLOCKED}</li>
    </ul>}
  </Section>;
}
