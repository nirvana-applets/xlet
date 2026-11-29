import { useState, type ReactNode } from "react";
import { useNotifications, type CurrentScreen } from "@nirvanacp/sdk/react";
import { DEPTH_LABELS, lensMessage, useLens, type Depth, type LensSettings, type Weigh } from "../lens";
import { refreshVerdicts, setLensSettings, useLensSettings } from "../lens-store";
import { actionMessage } from "../actions";
import { useToast } from "../ui/feedback";
import { TopBar } from "../ui/frame";
import { Confirm } from "../ui/sheet";
import { Notice } from "../ui/states";

const WEIGH_LABELS: Record<Weigh, string> = {
  primary: "Primary sources", official: "Official statistics", peer_reviewed: "Peer-reviewed research", news: "News reporting",
};
const CHIP_LABELS: Record<LensSettings["chips"], string> = { all: "Every checked post", flagged: "Only flagged posts", none: "Never" };

/**
 * P28: Lens settings. Each change is saved to the Lens service at once; if saving fails, the
 * setting goes back and a toast says so.
 */
export function LensSettingsScreen({ screen: _screen }: { screen: CurrentScreen }) {
  const lens = useLens();
  const notifications = useNotifications();
  const { show } = useToast();
  const { settings, available } = useLensSettings();
  const [clearing, setClearing] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!settings) return <div className="screen lens-settings">
    <TopBar title="Lens settings" back />
    {available ? <div className="notice" role="status" aria-busy="true"><span className="spinner" aria-hidden="true" /></div>
      : <Notice title="Lens is unavailable" role="alert"><p>Settings show when the Lens service is reachable.</p></Notice>}
  </div>;

  const save = async (changes: Partial<LensSettings>) => {
    const before = settings;
    setLensSettings({ ...settings, ...changes });
    try {
      setLensSettings(await lens.saveSettings(changes));
      if ("chips" in changes) refreshVerdicts();
    } catch (error) {
      setLensSettings(before);
      show({ text: `${lensMessage(error).title}. The setting wasn't saved.` });
    }
  };
  const toggleWeigh = (weigh: Weigh) => void save({
    weigh: settings.weigh.includes(weigh) ? settings.weigh.filter(item => item !== weigh) : [...settings.weigh, weigh],
  });
  const enableNotifications = async () => {
    try {
      const on = await notifications.enable();
      show({ text: on ? "Notifications are on." : "Notifications are off. You can turn them on in Android settings." });
    } catch (error) {
      show({ text: actionMessage(error, "Couldn't turn notifications on.") });
    }
  };
  const clear = async () => {
    setBusy(true);
    try {
      await lens.clear();
      refreshVerdicts();
      setClearing(false);
      show({ text: "Lens history cleared." });
    } catch (error) {
      show({ text: lensMessage(error).title });
    } finally {
      setBusy(false);
    }
  };

  return <div className="screen lens-settings">
    <TopBar title="Lens settings" back />
    <section className="settings-group" aria-label="Checking">
      <h2>Checking</h2>
      <Toggle label="Check posts when I open them" note="A Quick check starts when you open a post Lens hasn't checked." on={settings.autoCheck} onChange={autoCheck => void save({ autoCheck })} />
      <Toggle label="Check my drafts before posting" note="Lens checks a post's claims when you tap Post." on={settings.drafts} onChange={drafts => void save({ drafts })} />
      <Toggle label="Pause before reposting flagged posts" note="Lens asks once per post. You can always repost." on={settings.pause} onChange={pause => void save({ pause })} />
      <div className="settings-row">
        <span className="settings-label">Default depth</span>
        <div className="lens-filters" role="radiogroup" aria-label="Default depth">
          {(Object.keys(DEPTH_LABELS) as Depth[]).map(depth => <button type="button" role="radio" key={depth} className="lens-filter"
            aria-checked={settings.depth === depth} onClick={() => void save({ depth })}>{DEPTH_LABELS[depth].label}</button>)}
        </div>
      </div>
      <div className="settings-row">
        <span className="settings-label">Show verdict chips on</span>
        <div className="lens-filters" role="radiogroup" aria-label="Show verdict chips on">
          {(Object.keys(CHIP_LABELS) as LensSettings["chips"][]).map(chips => <button type="button" role="radio" key={chips} className="lens-filter"
            aria-checked={settings.chips === chips} onClick={() => void save({ chips })}>{CHIP_LABELS[chips]}</button>)}
        </div>
      </div>
    </section>
    <section className="settings-group" aria-label="Sources">
      <h2>Weigh more heavily</h2>
      {(Object.keys(WEIGH_LABELS) as Weigh[]).map(weigh => <Toggle key={weigh} label={WEIGH_LABELS[weigh]} on={settings.weigh.includes(weigh)} onChange={() => toggleWeigh(weigh)} />)}
    </section>
    <section className="settings-group" aria-label="Corrections">
      <h2>Corrections</h2>
      <Toggle label="Tell me when a verdict changes" note="For posts you follow, like or repost after a check." on={settings.corrections} onChange={corrections => void save({ corrections })} />
      <div className="settings-row">
        <button type="button" className="button secondary" onClick={() => void enableNotifications()}>Turn on notifications</button>
      </div>
    </section>
    <section className="settings-group" aria-label="History">
      <h2>History</h2>
      <Toggle label="Pause history" note="New checks still run, but don't appear in your history." on={settings.historyPaused} onChange={historyPaused => void save({ historyPaused })} />
      <div className="settings-row">
        {clearing ? <Confirm text="Delete every Lens check and alert?" confirm="Clear history" busy={busy}
          onConfirm={() => void clear()} onCancel={() => setClearing(false)} />
          : <button type="button" className="button danger" onClick={() => setClearing(true)}>Clear history</button>}
      </div>
    </section>
  </div>;
}

function Toggle({ label, note, on, onChange }: { label: string; note?: ReactNode; on: boolean; onChange(on: boolean): void }) {
  return <label className="settings-row settings-toggle">
    <span className="settings-text"><span className="settings-label">{label}</span>{note && <small>{note}</small>}</span>
    <input type="checkbox" role="switch" checked={on} onChange={event => onChange(event.target.checked)} />
  </label>;
}
