import { useEffect, useState } from "react";
import { useHacklet, useRouter } from "hacklet/sdk/react";
import { SettingRow } from "../ui/Controls";
import type { Lease } from "../account/boundary";
import { defaults, read, save, settings } from "./provider";
import { keep } from "../data/keep";
import type { Stats } from "./stats";
import { Skeleton } from "../ui/states";
import { Quiet } from "../screens/media/Quiet";
import { Panel } from "../sheets/Panel";
export function Welcome({ lease: l }: { lease: Lease }) {
  const c = useHacklet(),
    { navigate } = useRouter(),
    [visible, show] = useState(false),
    [error, fail] = useState(false);
  useEffect(() => {
    void settings(c, l).then(
      (s) => show(!s.dismissed),
      () => {},
    );
  }, [l]);
  function dismiss(setup: boolean) {
    show(false);
    if (setup) navigate({ screen: "setup", params: { label: "Set up" } });
    void save(c, l, (s) => ({ ...s, dismissed: true })).catch(() => {
      show(true);
      fail(true);
    });
  }
  return visible ? (
    <aside className="ai welcome">
      <b>Make X your own</b>
      <p>Choose how videos play, save posts privately or ask your own AI. Everything is optional.</p>
      <button className="button primary" onClick={() => dismiss(true)}>
        Set up
      </button>
      <button className="button secondary" onClick={() => dismiss(false)}>
        Not now
      </button>
      {error && <p role="alert">Couldn’t save that choice. Try again.</p>}
    </aside>
  ) : null;
}
export function Setup() {
  const { navigate } = useRouter(),
    [quiet, open] = useState(false);
  return (
    <section className="ai">
      <h2>Choose what works for you</h2>
      <p>Nothing here is required. Change any choice in Settings.</p>
      <SettingRow icon="sun" label="Quiet" detail="Decide when videos play" onPress={() => open(true)} />
      <SettingRow
        icon="bookmark"
        label="Keep"
        detail="Save private copies and organize folders"
        onPress={() => navigate({ screen: "keep", params: { label: "Keep" } })}
      />
      {["Ask", "Check"].map((x, i) => (
        <SettingRow
          key={x}
          icon={i ? "check" : "chat"}
          label={x}
          detail={
            i
              ? "Connect Pangram for private writing estimates"
              : "Choose a provider and enter a key in Hacklet"
          }
          onPress={() => navigate({ screen: "ai-settings", params: { label: "AI and integrations" } })}
        />
      ))}
      <SettingRow
        label="Stats"
        icon="views"
        onPress={() => navigate({ screen: "stats", params: { label: "Stats" } })}
      />
      {quiet && (
        <Panel title="Quiet" kind="sheet" close={() => open(false)}>
          <Quiet />
          <button className="row" onClick={() => open(false)}>
            Done
          </button>
        </Panel>
      )}
    </section>
  );
}
export function Statistics({ lease: l }: { lease: Lease }) {
  const c = useHacklet(),
    [info, set] = useState<Stats & { saved?: number }>(),
    [error, fail] = useState(false);
  function load() {
    fail(false);
    void Promise.all([read<Stats>(c, l, "private-stats", {}), keep(c, l).library()]).then(
      ([s, lib]) => set({ ...s, saved: lib.counts.all }),
      () => fail(true),
    );
  }
  useEffect(load, [l]);
  if (error)
    return (
      <button className="row" onClick={load}>
        Couldn’t load stats. Retry
      </button>
    );
  if (!info) return <Skeleton retry={load} label="Loading stats" />;
  return (
    <section className="ai">
      <h2>Only you can see this</h2>
      <p>On this device, since tracking began. Saved copies reflect your current library.</p>
      <dl className="stats">
        {Object.entries({
          "Saved copies": info.saved,
          "Questions saved": info.asked,
          "Answers received": info.answered,
          "Answer opens from the pill": info.opened,
          "Writing checks": info.checked,
          "Gallery downloads": info.downloaded,
        }).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v ?? 0}</dd>
          </div>
        ))}
      </dl>
      <p>
        Exact Quiet data savings aren’t available. Set your provider rates in AI and integrations for monthly
        usage estimates.
      </p>
    </section>
  );
}
export function Prompts({ lease: l, initial, close }: { lease: Lease; initial?: string[]; close(): void }) {
  const c = useHacklet(),
    [text, edit] = useState((initial ?? defaults).join("\n")),
    [error, fail] = useState(false);
  const lines = text
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
  return (
    <Panel title="Suggested questions" kind="sheet" close={close}>
      <div className="ai">
        <h2>Suggested questions</h2>
        <p>One per line, up to eight. The first four appear in Ask.</p>
        <textarea
          aria-label="Suggested questions"
          rows={8}
          value={text}
          maxLength={1400}
          onChange={(e) => edit(e.target.value)}
        />
        <button className="row" onClick={() => edit(defaults.join("\n"))}>
          Restore defaults
        </button>
        {error && <p>Couldn’t save. Try again.</p>}
        <button
          className="button primary"
          disabled={!lines.length || lines.length > 8 || new Set(lines).size !== lines.length}
          onClick={() => void save(c, l, (s) => ({ ...s, prompts: lines })).then(close, () => fail(true))}
        >
          Save
        </button>
        <button className="row" onClick={close}>
          Cancel
        </button>
      </div>
    </Panel>
  );
}
