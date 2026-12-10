/** The applet's icon set: 24px outline paths at a 1.75 stroke, filled for selected tabs and confirmed toggles. */
const PATHS = {
  home: "M3.5 10 12 3.5l8.5 6.5v9.5a1 1 0 0 1-1 1H15v-6.2H9v6.2H4.5a1 1 0 0 1-1-1z",
  search: "M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4zM16 16l4.6 4.6",
  bell: "M5.5 17V11a6.5 6.5 0 0 1 13 0v6l1.6 1.6H3.9zM9.6 20.8a2.6 2.6 0 0 0 4.8 0",
  bookmark: "M6 3.5h12a.5.5 0 0 1 .5.5v16.6L12 16.2l-6.5 4.4V4a.5.5 0 0 1 .5-.5z",
  person: "M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.2 20.5c.7-3.9 3.9-6.3 7.8-6.3s7.1 2.4 7.8 6.3",
  reply: "M4 11.5a7.2 7.2 0 0 1 7.2-7.2h1.6a7.2 7.2 0 0 1 0 14.4H11l-4.8 3v-3.6A7.2 7.2 0 0 1 4 11.5z",
  repost: "M7 4.5 4 7.5l3 3M4 7.5h11.5a3 3 0 0 1 3 3v2M17 19.5l3-3-3-3M20 16.5H8.5a3 3 0 0 1-3-3v-2",
  heart: "M12 20.2s-8.2-4.7-8.2-10.6a4.6 4.6 0 0 1 8.2-2.9 4.6 4.6 0 0 1 8.2 2.9c0 5.9-8.2 10.6-8.2 10.6z",
  views: "M5 20V13M10 20V7M15 20v-9M20 20V4",
  folder: "M3.5 6.5a1.5 1.5 0 0 1 1.5-1.5h4.2l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.8A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5z",
  share: "M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5v6.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6.5",
  download: "M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14",
  back: "M19.5 12h-15M10.5 5.5 4 12l6.5 6.5",
  up: "M12 19.5v-15M5.5 10.5 12 4l6.5 6.5",
  close: "M6 6l12 12M18 6 6 18",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  check: "M5 12.5 10 17.5 19 7",
  photo: "M4.5 4.5h15a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM3.5 16l5-5 4.2 4.2 2.3-2.3 5.5 5.5M15.5 9h.01",
  feather: "M5 19 15.5 8.5M19.6 4.4C13 4.4 7 8.5 7 15.5V17h1.5c7 0 11.1-6 11.1-12.6zM5 21v-2",
  refresh: "M20 11.5a8 8 0 1 0-2.3 5.7M20 4.5v7h-7",
  plus: "M12 5v14M5 12h14",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  trash: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13",
  play: "M8 5.5v13l10.5-6.5z",
  pause: "M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z",
  sound: "M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11",
  muted: "M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9.5l5 5M20.5 9.5l-5 5",
  pin: "M9 4h6l-1 6 3 3H7l3-3zM12 13v7",
  copy: "M9 8.5h10a.5.5 0 0 1 .5.5v10.5a.5.5 0 0 1-.5.5H9a.5.5 0 0 1-.5-.5V9a.5.5 0 0 1 .5-.5zM15.5 8.5V5a.5.5 0 0 0-.5-.5H5a.5.5 0 0 0-.5.5v10a.5.5 0 0 0 .5.5h3.5",
  send: "M4 12 20 4l-6 16-2.5-6.5zM11.5 13.5 20 4",
  /** A speech bubble with a spark: asking an AI model. Its spark is a hole when filled. */
  sparkle: "M12 3.2l1.9 5.4 5.4 1.9-5.4 1.9-1.9 5.4-1.9-5.4-5.4-1.9 5.4-1.9zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z",
  ask: "M4 11.5a7.2 7.2 0 0 1 7.2-7.2h1.6a7.2 7.2 0 0 1 0 14.4H11l-4.8 3v-3.6A7.2 7.2 0 0 1 4 11.5zM12 7.6l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z",
  shield: "M12 3.5 19 6v5.6c0 4.3-2.9 7.6-7 8.9-4.1-1.3-7-4.6-7-8.9V6zM9 12l2.2 2.2 3.8-4",
  settings: "M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4",
  lock: "M6.5 10.5h11a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3M12 14.5v2.5",
  chart: "M4 20h16M7 16.5V12M12 16.5V6M17 16.5V9.5",
  filter: "M4 5.5h16l-6.2 7.3V19l-3.6 1.5v-7.7z",
  cloud: "M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.6A3.8 3.8 0 0 1 17.5 18.5z",
  info: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 11v5.5M12 7.5h.01",
  link: "M10 14a4.2 4.2 0 0 0 6 0l3-3a4.2 4.2 0 0 0-6-6l-1.2 1.2M14 10a4.2 4.2 0 0 0-6 0l-3 3a4.2 4.2 0 0 0 6 6l1.2-1.2",
  braces: "M8.5 4H8a2 2 0 0 0-2 2v3.5L4.5 12 6 14.5V18a2 2 0 0 0 2 2h.5M15.5 4h.5a2 2 0 0 1 2 2v3.5l1.5 2.5-1.5 2.5V18a2 2 0 0 1-2 2h-.5",
  table: "M4.5 4.5h15a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM3.5 9.5h17M3.5 14.5h17M9.5 9.5v10",
  document: "M6.5 3.5h7l4 4v12a1 1 0 0 1-1 1h-10a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1zM13.5 3.5v4h4M8.5 12.5h7M8.5 16h5",
  key: "M8.5 15.5a4 4 0 1 1 3.4-6.1L20.5 9.4v3.2h-2.2v2.2h-2.6v-2.2h-3.8a4 4 0 0 1-3.4 2.9zM7.5 11.5h.01",
  logo: "M17.8 3h3.1l-6.8 7.8 8 10.2h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.3L1.9 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.5z",
};
export type IconName = keyof typeof PATHS;

/** Icons whose filled shape reads as something else (a filled lens is a dot): selected, they draw bolder. */
const BOLD = new Set<IconName>(["search"]);

export function Icon({ name, filled = false, className }: { name: IconName; filled?: boolean; className?: string }) {
  const state = filled ? BOLD.has(name) ? " bold" : " filled" : "";
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={`icon${state}${className ? ` ${className}` : ""}`}>
    <path d={PATHS[name]} fillRule={name === "ask" ? "evenodd" : undefined} />
  </svg>;
}

/** X's verified badge. */
export function Verified() {
  return <svg viewBox="0 0 24 24" className="verified" role="img" aria-label="Verified account">
    <path d="M12 2.4l2.5 1.8 3-.1 1 2.9 2.5 1.8-.9 2.9.9 2.9-2.5 1.8-1 2.9-3-.1L12 21.6l-2.5-1.8-3 .1-1-2.9-2.5-1.8.9-2.9-.9-2.9 2.5-1.8 1-2.9 3 .1z" />
    <path d="M8.2 12.2l2.5 2.5 5.1-5.3" className="tick" />
  </svg>;
}
