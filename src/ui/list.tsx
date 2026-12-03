import { useId, type ReactNode } from "react";
import { Icon, type IconName } from "./icons";

/**
 * Grouped inset lists, as the Settings designs draw them: a small uppercase label over a rounded
 * card of rows. `Row` is a button (or a plain line when it has no `onClick`), `SwitchRow` a
 * labelled switch. Later screens use these rather than drawing their own list rows.
 */
export function Group({ id, label, note, children }: { id?: string; label?: string; note?: ReactNode; children: ReactNode }) {
  const heading = useId();
  return <section id={id} className="group" aria-labelledby={label ? heading : undefined}>
    {label && <h2 id={heading} className="group-label">{label}</h2>}
    <div className="group-card">{children}</div>
    {note && <p className="group-note">{note}</p>}
  </section>;
}

/** The leading icon of a row: a small rounded tile in the accent tint. */
export function RowIcon({ name, tone }: { name: IconName; tone?: "accent" | "gradient" | "danger" }) {
  return <span className={`row-icon${tone ? ` ${tone}` : ""}`} aria-hidden="true"><Icon name={name} /></span>;
}

export function Row({ label, sub, icon, tone, value, trailing, chevron, disabled, danger, onClick, children }: {
  label: ReactNode; sub?: ReactNode; icon?: IconName; tone?: "accent" | "gradient" | "danger"; value?: ReactNode;
  trailing?: IconName; chevron?: boolean; disabled?: boolean; danger?: boolean; onClick?(): void; children?: ReactNode;
}) {
  const body = <>
    {icon && <RowIcon name={icon} tone={tone ?? (danger ? "danger" : undefined)} />}
    <span className="setting-text"><strong>{label}</strong>{sub && <span>{sub}</span>}</span>
    {value !== undefined && <span className="setting-value">{value}</span>}
    {children}
    {trailing && <Icon name={trailing} />}
    {chevron && <Icon name="right" />}
  </>;
  const className = `setting${danger ? " danger" : ""}`;
  return onClick || disabled
    ? <button type="button" className={className} disabled={disabled} onClick={onClick}>{body}</button>
    : <div className={className}>{body}</div>;
}

export function SwitchRow({ label, sub, icon, on, onChange }: {
  label: ReactNode; sub?: ReactNode; icon?: IconName; on: boolean; onChange(on: boolean): void;
}) {
  return <label className="setting">
    {icon && <RowIcon name={icon} />}
    <span className="setting-text"><strong>{label}</strong>{sub && <span>{sub}</span>}</span>
    <Switch on={on} onChange={onChange} />
  </label>;
}

/** The switch alone, for a label drawn elsewhere. */
export function Switch({ on, onChange, label }: { on: boolean; onChange(on: boolean): void; label?: string }) {
  return <span className="switch">
    <input type="checkbox" role="switch" aria-label={label} checked={on} onChange={event => onChange(event.target.checked)} />
    <span className="switch-track" aria-hidden="true" />
    <span className="switch-thumb" aria-hidden="true" />
  </span>;
}
