import type { JSX } from "react";
import { VERDICT_LABELS, type Verdict } from "../lens";

/**
 * Lens's verdict marks. Each verdict has its own shape as well as its color, so a verdict reads
 * without color: a check, a half-filled circle, an "i", an X, a question mark, a clock and a quote.
 */
const MARKS: Record<Verdict, JSX.Element> = {
  supported: <path d="M8 12.3l2.7 2.7L16.2 9.5" />,
  mixed: <path d="M12 3.8a8.2 8.2 0 0 1 0 16.4z" className="fill" />,
  context: <path d="M12 11v5.2M12 7.8h.01" />,
  false: <path d="M9 9l6 6M15 9l-6 6" />,
  unverified: <path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.4M12 16.8h.01" />,
  developing: <path d="M12 7.5V12l3 2" />,
  opinion: <path d="M9 10.2h2.2v3.2c0 1-.6 1.8-1.6 2.1M13 10.2h2.2v3.2c0 1-.6 1.8-1.6 2.1" />,
};

export function VerdictIcon({ verdict, size = 20 }: { verdict: Verdict; size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={`verdict-icon v-${verdict}`}>
    <circle cx="12" cy="12" r="8.2" />
    {MARKS[verdict]}
  </svg>;
}

/** The verdict as icon and word, colored by verdict. */
export function VerdictBadge({ verdict, size = "small" }: { verdict: Verdict; size?: "small" | "large" }) {
  return <span className={`verdict-badge ${size} v-${verdict}`}>
    <VerdictIcon verdict={verdict} size={size === "large" ? 26 : 16} />
    <span>{VERDICT_LABELS[verdict]}</span>
  </span>;
}
