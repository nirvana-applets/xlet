import { useId, useState } from "react";
import { useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { InlineError } from "../components/states";
import { DEFAULT_SYSTEM_PROMPT } from "../ai/prompt";
import {
  clientFor, maskedKey, PRESETS, presetOf, ProviderError, REACH_FAILED, useProviders, validBaseUrl, type Preset, type Provider,
} from "../ai/providers";
import { currentSettings, useSettings } from "../settings";
import { useBusy, useToast } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { Sheet } from "../ui/sheet";
import { Notice } from "../ui/states";

/**
 * Add or change an AI provider, as a sheet over Settings: a preset, then the label, the key (a
 * password field; a saved key shows only as `••••` and its last four characters), the address for
 * Custom, the model with Fetch models, Test, the instructions for the model, Save and Remove.
 * `params.id` names a stored provider; without it the sheet adds one.
 */
export function ProviderScreen({ screen }: { screen: CurrentScreen }) {
  const [settings] = useSettings();
  const { providers, loading, records } = useProviders(settings.defaultProviderId);
  const id = screen.params.id ?? "";
  const stored = id ? providers.find(provider => provider.id === id) ?? null : null;
  const [preset, setPreset] = useState<Preset | null>(null);
  const title = stored ? stored.label : preset ? `Add ${preset.id === "demo" ? "Demo" : preset.label}` : "Add provider";

  return <Sheet title={title}>
    {id && loading ? <span className="spinner sheet-spinner" role="status" aria-label="Loading" />
      : id && !stored ? <Notice title="This provider is gone"><p>It was removed.</p></Notice>
      : stored ? <ProviderForm key={stored.id} preset={presetOf(stored)} stored={stored} records={records} count={providers.length} />
      : preset ? <ProviderForm key={preset.id} preset={preset} stored={null} records={records} count={providers.length} onBack={() => setPreset(null)} />
      : <div className="sheet-actions">
        {PRESETS.map(option => <button key={option.id} type="button" className="sheet-action export-format" onClick={() => setPreset(option)}>
          <Icon name={option.id === "demo" ? "play" : option.id === "custom" ? "edit" : "ask"} />
          <span className="setting-text"><strong>{option.label}</strong><span>{option.sub}</span></span>
        </button>)}
      </div>}
  </Sheet>;
}

type TestState = { busy: true } | { busy: false; ok: boolean; text: string } | null;

function ProviderForm({ preset, stored, records, count, onBack }: {
  preset: Preset; stored: Provider | null; count: number; onBack?(): void;
  records: ReturnType<typeof useProviders>["records"];
}) {
  const { back } = useRouter();
  const { show } = useToast();
  const [settings, update] = useSettings();
  const [label, setLabel] = useState(stored?.label ?? (preset.id === "custom" ? "" : preset.label.replace(" (sends nothing)", "")));
  const [key, setKey] = useState("");
  const [baseUrl, setBaseUrl] = useState(stored?.baseUrl ?? preset.baseUrl);
  const [model, setModel] = useState(stored?.model ?? preset.models[0] ?? "");
  const [models, setModels] = useState<string[]>(preset.models);
  const [system, setSystem] = useState(stored?.systemPrompt ?? DEFAULT_SYSTEM_PROMPT);
  const [makeDefault, setMakeDefault] = useState(!stored ? count === 0 : settings.defaultProviderId === stored.id || (!settings.defaultProviderId && count === 1));
  const [test, setTest] = useState<TestState>(null);
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, run] = useBusy();
  const ids = { label: useId(), key: useId(), url: useId(), model: useId(), system: useId() };
  const demo = preset.kind === "demo";
  const custom = preset.id === "custom";
  // A stored key goes only to the address it was saved for: a changed address needs the key again.
  const moved = custom && !!stored && baseUrl.trim().replace(/\/+$/u, "") !== stored.baseUrl;
  const apiKey = key.trim() || (moved ? "" : stored?.apiKey) || "";

  const draft = (): Provider | string => {
    if (!demo && !apiKey) return "Enter the API key.";
    if (custom && !validBaseUrl(baseUrl.trim())) return "Enter an https:// address.";
    if (!model.trim()) return "Enter a model.";
    return {
      id: stored?.id ?? crypto.randomUUID(), kind: preset.kind, label: label.trim() || preset.label,
      baseUrl: custom ? baseUrl.trim().replace(/\/+$/u, "") : preset.baseUrl, model: model.trim(), apiKey: demo ? "" : apiKey,
      systemPrompt: system.trim() || DEFAULT_SYSTEM_PROMPT, createdAtMs: stored?.createdAtMs ?? Date.now(),
    };
  };

  const runTest = () => {
    const provider = draft();
    if (typeof provider === "string") return setTest({ busy: false, ok: false, text: provider });
    setTest({ busy: true });
    clientFor(provider).test(provider.model).then(result => setTest(result.ok
      ? { busy: false, ok: true, text: `Works, ${result.ms.toLocaleString("en-US")} ms` }
      : { busy: false, ok: false, text: result.message }), () => setTest({ busy: false, ok: false, text: REACH_FAILED }));
  };

  const fetchModels = () => {
    if (!apiKey) return setFetchError("Enter the API key.");
    if (custom && !validBaseUrl(baseUrl.trim())) return setFetchError("Enter an https:// address.");
    const probe: Provider = {
      id: "", kind: preset.kind, label: "", baseUrl: custom ? baseUrl.trim().replace(/\/+$/u, "") : preset.baseUrl,
      model: "", apiKey, systemPrompt: "", createdAtMs: 0,
    };
    setFetching(true);
    setFetchError("");
    clientFor(probe).models().then(found => {
      setModels(found.length ? found : preset.models);
      if (!found.length) setFetchError("The provider gave no list of models. Type the model's id.");
      else if (!model.trim()) setModel(found[0]);
    }, (error: unknown) => setFetchError(error instanceof ProviderError ? error.message : REACH_FAILED)).finally(() => setFetching(false));
  };

  const save = () => run(async () => {
    const provider = draft();
    if (typeof provider === "string") return setMessage(provider);
    setMessage("");
    try {
      await records.put(provider.id, provider, stored ? undefined : null);
      const current = currentSettings().defaultProviderId;
      if (makeDefault && current !== provider.id) await update({ defaultProviderId: provider.id });
      else if (!makeDefault && current === provider.id) await update({ defaultProviderId: "" });
      show({ text: stored ? "Provider saved" : "Provider added" });
      back();
    } catch {
      setMessage("Couldn't save the provider. Try again.");
    }
  });

  const remove = () => run(async () => {
    if (!stored) return;
    try {
      await records.remove(stored.id);
      if (currentSettings().defaultProviderId === stored.id) await update({ defaultProviderId: "" });
      show({ text: "Provider removed. Its chats stay in Chat." });
      back();
    } catch {
      setMessage("Couldn't remove the provider. Try again.");
    }
  });

  return <div className="provider-form">
    {onBack && <button type="button" className="text-button provider-back" onClick={onBack}><Icon name="left" />Another provider</button>}
    {demo && <p className="post-meta hint">The demo sends nothing. It answers with the same short text, so you can try Ask and Chat without a key.</p>}
    <label className="field" htmlFor={ids.label}><span>Name</span>
      <input id={ids.label} className="input" value={label} maxLength={40} autoComplete="off" onChange={event => setLabel(event.target.value)} />
    </label>
    {!demo && <label className="field" htmlFor={ids.key}><span>API key</span>
      <input id={ids.key} className="input" type="password" value={key} autoComplete="off" autoCapitalize="none" spellCheck={false}
        placeholder={moved ? "Enter the key for the new address" : stored?.apiKey ? `${maskedKey(stored.apiKey)} (kept unless you enter a new key)` : "Paste your key"}
        onChange={event => { setKey(event.target.value); setTest(null); }} />
      <small>Kept in this app's storage on this phone and sent only to {custom ? "this address" : preset.label}. Never exported.</small>
    </label>}
    {custom && <label className="field" htmlFor={ids.url}><span>Address</span>
      <input id={ids.url} className="input" type="url" inputMode="url" value={baseUrl} placeholder="https://example.com/v1" autoComplete="off" autoCapitalize="none" spellCheck={false}
        onChange={event => { setBaseUrl(event.target.value); setTest(null); }} />
      <small>An OpenAI-compatible address, ending before /chat/completions.</small>
    </label>}
    {!demo && <label className="field" htmlFor={ids.model}><span>Model</span>
      <span className="field-line">
        <input id={ids.model} className="input" value={model} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={event => { setModel(event.target.value); setTest(null); }} />
        <button type="button" className="button secondary small" disabled={fetching} aria-busy={fetching} onClick={fetchModels}>{fetching ? "Fetching…" : "Fetch models"}</button>
      </span>
    </label>}
    {fetchError && <p className="field-note error" role="alert">{fetchError}</p>}
    {!demo && models.length > 0 && <div className="chips model-chips" role="group" aria-label="Models">
      {models.slice(0, 60).map(id => <button key={id} type="button" className="chip" aria-pressed={id === model} onClick={() => { setModel(id); setTest(null); }}>{id}</button>)}
    </div>}
    <div className="field-line test-line">
      <button type="button" className="button secondary small" disabled={test?.busy} aria-busy={test?.busy} onClick={runTest}>{test?.busy ? "Testing…" : "Test"}</button>
      {test && !test.busy && <span className={`test-result${test.ok ? " ok" : " error"}`} role="status">{test.ok && <Icon name="check" />}{test.text}</span>}
    </div>
    <label className="field" htmlFor={ids.system}><span>Instructions for the model</span>
      <textarea id={ids.system} className="input textarea" rows={4} value={system} maxLength={4000} onChange={event => setSystem(event.target.value)} />
      {system.trim() !== DEFAULT_SYSTEM_PROMPT && <button type="button" className="text-button" onClick={() => setSystem(DEFAULT_SYSTEM_PROMPT)}>Use the default</button>}
    </label>
    <label className="setting">
      <span className="setting-text"><strong>Use for new chats</strong><span>The default provider in Ask and Chat.</span></span>
      <span className="switch">
        <input type="checkbox" role="switch" checked={makeDefault} onChange={event => setMakeDefault(event.target.checked)} />
        <span className="switch-track" aria-hidden="true" />
        <span className="switch-thumb" aria-hidden="true" />
      </span>
    </label>
    {message && <InlineError>{message}</InlineError>}
    <div className="confirm-buttons provider-buttons">
      {stored && <button type="button" className="button danger" disabled={saving} onClick={() => void remove()}>Remove</button>}
      <button type="button" className="button primary" disabled={saving} aria-busy={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save"}</button>
    </div>
  </div>;
}
