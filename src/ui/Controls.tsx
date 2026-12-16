import { useEffect, useId, useState, type ReactNode } from "react";
import { Icon, type Glyph } from "./Icon";
import { useBusy, useToast } from "./feedback";
import "./controls.css";

type Variant = "primary" | "secondary" | "accent" | "grey" | "danger" | "text";
export function Button({label,working,run,disabled,variant="primary"}:{
  label:string; working:string; run:()=>unknown; disabled?:boolean; variant?:Variant;
}) {
  const [busy,start] = useBusy();
  const [slow,delay] = useState(false);
  const {show} = useToast();
  useEffect(() => {
    if (!busy) { delay(false); return; }
    const timer = setTimeout(() => delay(true),4000);
    return () => clearTimeout(timer);
  },[busy]);
  const pending = "Still " + working.toLowerCase() + "…";
  return <button type="button" className={"button control "+variant} disabled={disabled || busy}
    aria-busy={busy} onClick={() => void start(run).catch(() => show({text:"Couldn't finish this action"}))}>
    <span aria-hidden="true" className="measure">{label}</span>
    <span aria-hidden="true" className="measure">{pending}</span>
    <span>{busy ? slow ? pending : working+"…" : label}</span>
  </button>;
}

export function TextField({label,value,change,limit,help,error,disabled}:{
  label:string; value:string; change:(text:string)=>void; limit?:number; help?:string; error?:string; disabled?:boolean;
}) {
  const id = useId();
  const count = [...value].length;
  const problem = error || (limit != null && count > limit ? "Too many characters" : "");
  return <div className={"field"+(problem ? " invalid" : "")}>
    <label><span>{label}{limit != null && <span>{count}/{limit}</span>}</span>
      <input value={value} disabled={disabled} onChange={e => change(e.currentTarget.value)}
        aria-invalid={!!problem} aria-describedby={id}/>
    </label>
    <small id={id} aria-live="polite">{problem || help}</small>
  </div>;
}

type RowProps = {label:string; detail?:string; icon?:Glyph; value?:string; onPress:()=>void; checked?:boolean; disabled?:boolean};
export function SettingRow({label,detail,icon,value,onPress,checked,disabled}:RowProps) {
  return <button className="row setting" onClick={onPress} disabled={disabled}
    role={checked === undefined ? undefined : "switch"} aria-checked={checked}>
    {icon && <Icon name={icon}/>}<span>{label}{detail && <small>{detail}</small>}</span>
    {value && <small>{value}</small>}
    {checked === undefined ? <Icon name="chev-right" size={18}/> : <i className={"sw"+(checked ? " on" : "")}/>}
  </button>;
}
export function EntityRow({kind,title,subtitle,art,action,open}:{
  kind:"person"|"list"; title:string; subtitle:string; art:ReactNode; action?:ReactNode; open():void;
}) {
  return <div className="entity"><button className="row" onClick={open}>
    <span className={kind}>{art}</span><span><b>{title}</b><small>{subtitle}</small></span>
  </button>{action}</div>;
}
export function Bubble({outgoing,text,status}:{outgoing:boolean;text:string;status?:string}) {
  return <div className={outgoing ? "bubble sent" : "bubble"}>{text}{status && <small>{status}</small>}</div>;
}
