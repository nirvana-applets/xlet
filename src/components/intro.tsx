import { useId, useState } from "react";
import { useHacklet, useRouter } from "@nirvanacp/sdk/react";
import { DEFAULT_SYSTEM_PROMPT } from "../ai/prompt";
import { PRESETS, useProviders, type Preset, type Provider } from "../ai/providers";
import { RanChecks, CheckRow } from "../screens/settings-pages";
import { currentSettings, useSettings, useSettingsLoaded } from "../settings";
import { Icon, type IconName } from "../ui/icons";

/** The presets the first run offers; Custom and the demo stay in Settings. */
const OFFERED = PRESETS.filter(preset => preset.id !== "custom" && preset.id !== "demo");

const PILLARS: { icon: IconName; title: string; text: string }[] = [
  { icon: "play", title: "Quiet", text: "Videos wait for a tap. GIFs can stay still." },
  { icon: "bookmark", title: "Keep", text: "Save posts into folders, with notes, on this phone." },
  { icon: "ask", title: "Ask", text: "Ask your own AI about a post. Only you see it." },
  { icon: "shield", title: "Verify", text: "A check for AI writing is planned; it can't run yet." },
];

/**
 * The first run: what the app is, an AI key, and a self-test. It shows once, over everything, until
 * the person finishes or skips it; either way `introDone` is stored in settings. Nothing in it
 * starts at launch: the bookmark store and the provider are reached only by the self-test's tap.
 */
export function FirstRun() {
  const loaded = useSettingsLoaded();
  const [settings, update] = useSettings();
  const [step, setStep] = useState(0);
  const [closed, setClosed] = useState(false);
  if (!loaded || settings.introDone || closed) return null;
  const finish = () => { setClosed(true); update({ introDone: true }).catch(() => undefined); };

  return <div className="first-run" role="dialog" aria-modal="true" aria-label="Welcome">
    <div className="first-run-top">
      <span className="first-run-steps" aria-label={`Step ${step + 1} of 3`}>
        {[0, 1, 2].map(index => <span key={index} className={`first-run-step${index <= step ? " on" : ""}`} />)}
      </span>
      <button type="button" className="text-button" onClick={finish}>Skip</button>
    </div>
    <div className="first-run-body">
      {step === 0 ? <Welcome onNext={() => setStep(1)} onSkip={finish} />
        : step === 1 ? <ConnectAi onNext={() => setStep(2)} />
        : <SelfTest onDone={finish} />}
    </div>
  </div>;
}

function Welcome({ onNext, onSkip }: { onNext(): void; onSkip(): void }) {
  return <>
    <span className="first-run-orb" aria-hidden="true"><Icon name="logo" filled /></span>
    <h1 className="display first-run-title">X, calmer</h1>
    <p className="first-run-lead">The same X, read through a quieter window. Nothing here posts, likes or follows for you.</p>
    <ul className="pillars">
      {PILLARS.map(pillar => <li key={pillar.title} className="pillar">
        <span className="row-icon" aria-hidden="true"><Icon name={pillar.icon} /></span>
        <span className="setting-text"><strong>{pillar.title}</strong><span>{pillar.text}</span></span>
      </li>)}
    </ul>
    <div className="first-run-buttons">
      <button type="button" className="button primary wide" onClick={onNext}>Add an AI key</button>
      <button type="button" className="button secondary wide" onClick={onSkip}>Not now</button>
    </div>
  </>;
}

/** Step 2: a provider and its key. The key is stored as in Settings and goes only to that provider. */
function ConnectAi({ onNext }: { onNext(): void }) {
  const [settings, update] = useSettings();
  const { records } = useProviders(settings.defaultProviderId);
  const [preset, setPreset] = useState<Preset>(OFFERED[0]);
  const [key, setKey] = useState("");
  const [model, setModel] = useState(OFFERED[0].models[0] ?? "");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const ids = { key: useId(), model: useId() };

  const pick = (next: Preset) => { setPreset(next); setModel(next.models[0] ?? ""); setMessage(""); };
  const save = async () => {
    if (!key.trim()) return setMessage("Paste the API key, or skip for now.");
    if (!model.trim()) return setMessage("Enter a model.");
    const provider: Provider = {
      id: crypto.randomUUID(), kind: preset.kind, label: preset.label, baseUrl: preset.baseUrl, model: model.trim(),
      apiKey: key.trim(), systemPrompt: DEFAULT_SYSTEM_PROMPT, createdAtMs: Date.now(),
    };
    setSaving(true);
    setMessage("");
    try {
      await records.put(provider.id, provider, null);
      if (!currentSettings().defaultProviderId) await update({ defaultProviderId: provider.id });
      onNext();
    } catch {
      setMessage("Couldn't save the key. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return <>
    <h1 className="display first-run-title">Connect your AI</h1>
    <p className="first-run-lead">Ask uses your own key. It is kept in this app on this phone and sent only to the provider you pick.</p>
    <div className="group-card" role="radiogroup" aria-label="Provider">
      {OFFERED.map(option => <button key={option.id} type="button" role="radio" aria-checked={option.id === preset.id} className="setting radio-row" onClick={() => pick(option)}>
        <span className="setting-text"><strong>{option.label}</strong><span>{option.sub}</span></span>
        <span className={`radio${option.id === preset.id ? " on" : ""}`} aria-hidden="true" />
      </button>)}
    </div>
    <label className="field first-run-field" htmlFor={ids.key}><span>API key</span>
      <input id={ids.key} className="input" type="password" value={key} autoComplete="off" autoCapitalize="none" spellCheck={false}
        placeholder="Paste your key" onChange={event => setKey(event.target.value)} />
    </label>
    {!preset.models.length && <label className="field first-run-field" htmlFor={ids.model}><span>Model</span>
      <input id={ids.model} className="input" value={model} autoComplete="off" autoCapitalize="none" spellCheck={false}
        placeholder="The model's id" onChange={event => setModel(event.target.value)} />
    </label>}
    <p className="first-run-note"><Icon name="lock" />Never exported and never sent to X.</p>
    {message && <p className="inline-error" role="alert">{message}</p>}
    <div className="first-run-buttons">
      <button type="button" className="button primary wide" disabled={saving} aria-busy={saving} onClick={() => void save()}>{saving ? "Saving…" : "Continue"}</button>
      <button type="button" className="button secondary wide" onClick={onNext}>Skip for now</button>
    </div>
  </>;
}

/** Step 3: the self-test, run on a tap, then the timeline. */
function SelfTest({ onDone }: { onDone(): void }) {
  const hacklet = useHacklet();
  const { status, active } = useRouter();
  const [settings] = useSettings();
  const [ran, setRan] = useState(false);
  return <>
    <h1 className="display first-run-title">A quick self-test</h1>
    <p className="first-run-lead">It checks the parts of this app on this phone. Run it again any time from Settings.</p>
    <div className="group-card">
      <CheckRow check={{ label: "X page", state: status(active).signedIn === false ? "bad" : "ok",
        text: status(active).signedIn === false ? "Signed out of X: sign in to read your timeline" : "Readable" }} />
      <CheckRow check={{ label: "File saves", state: hacklet.limits.userActions === true ? "ok" : "bad",
        text: hacklet.limits.userActions === true ? "Allowed, one per tap" : "Not available on this phone" }} />
      {ran ? <RanChecks providerId={settings.defaultProviderId} />
        : <CheckRow check={{ label: "Library and AI", state: "off", text: "Tap Run checks to try them" }} />}
    </div>
    <div className="first-run-buttons">
      {!ran && <button type="button" className="button secondary wide" onClick={() => setRan(true)}>Run checks</button>}
      <button type="button" className="button primary wide" onClick={onDone}>Open my timeline</button>
    </div>
  </>;
}
