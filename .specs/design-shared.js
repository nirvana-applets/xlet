/* design-shared.js — X applet rebuild design files.
   1. Injects the inline SVG icon sprite (outline glyphs; add class "f" to fill, "b" to bold).
   2. Adds the document bar with the theme switch (Light / Dim / Lights out / System),
     the "Dark theme for System" choice (default Lights out)
      and the Hacklet menu-corner overlay toggle. The theme is set on <html data-theme>,
      so every frame in the file re-themes at once. Frames that carry their own
      data-theme attribute keep it (used for side-by-side theme comparisons). */
(function () {
  "use strict";

  // 24×24 glyphs drawn as strokes. A path with its own fill/stroke attributes keeps them.
  var ICONS = {
    "home": '<path d="M4 10.2 12 4l8 6.2V20h-5.4v-5.8H9.4V20H4z"/>',
    "search": '<path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.4 15.4 20 20"/>',
    "grok": '<path d="M16.7 6.4A7.5 7.5 0 0 1 7.3 17.6M14.6 4.9A7.5 7.5 0 0 0 5.3 15M3.8 20.2 20.2 3.8"/>',
    "bell": '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 1.8H4.4zM10 21h4"/>',
    "bell-plus": '<path d="M6 16.5V11a6 6 0 0 1 9.3-5M18 11v5.5l1.6 1.8H4.4L6 16.5M10 21h4M18.5 3v5M16 5.5h5"/>',
    "bell-off": '<path d="M8.2 6.2A6 6 0 0 1 18 11v4M6 11v5.5l-1.6 1.8h12.8M10 21h4M4 4l16 16"/>',
    "chat": '<path d="M12 4c4.6 0 8 3 8 7s-3.4 7-8 7c-1 0-2-.1-2.9-.4L5 19.4l1.1-3.5C4.8 14.6 4 12.9 4 11c0-4 3.4-7 8-7z"/>',
    "chat-plus": '<path d="M19.6 11.6c-.3 3.7-3.5 6.4-7.6 6.4-1 0-2-.1-2.9-.4L5 19.4l1.1-3.5C4.8 14.6 4 12.9 4 11c0-4 3.4-7 8-7M18 2.5v6M15 5.5h6"/>',
    "mail": '<path d="M3.5 6h17v12h-17zM3.8 6.5 12 13l8.2-6.5"/>',
    "reply": '<path d="M9 5h6a5.5 5.5 0 0 1 0 11h-2.5L8 19.5V16a5.5 5.5 0 0 1 1-11z"/>',
    "repost": '<path d="M4.5 8.5 7.5 5.5l3 3M7.5 6v9a2.5 2.5 0 0 0 2.5 2.5h4M19.5 15.5l-3 3-3-3M16.5 18V9a2.5 2.5 0 0 0-2.5-2.5h-4"/>',
    "quote": '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
    "like": '<path d="M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/>',
    "views": '<path d="M5 19v-6M10 19V5M15 19v-9M19.5 19v-4"/>',
    "bookmark": '<path d="M6.5 4h11v16l-5.5-4-5.5 4z"/>',
    "share": '<path d="M18 3.2a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4zM6 9.8a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4zM18 16.4a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4zM8 11l8-4.4M8 13l8 4.4"/>',
    "more-v": '<path stroke-width="3.2" d="M12 5h.01M12 12h.01M12 19h.01"/>',
    "more-h": '<path stroke-width="3.2" d="M5 12h.01M12 12h.01M19 12h.01"/>',
    "back": '<path d="M20 12H5M11 5l-7 7 7 7"/>',
    "close": '<path d="M6 6l12 12M18 6 6 18"/>',
    "plus": '<path d="M12 5v14M5 12h14"/>',
    "plus-circle": '<path d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 8v8M8 12h8"/>',
    "person": '<path d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5z"/>',
    "person-plus": '<path d="M10 4a3.6 3.6 0 1 1 0 7.2A3.6 3.6 0 0 1 10 4zM3.5 19.5c.7-3.3 3.3-5 6.5-5 1.6 0 3 .4 4.1 1.2M18 13v7M14.5 16.5h7"/>',
    "person-check": '<path d="M10 4a3.6 3.6 0 1 1 0 7.2A3.6 3.6 0 0 1 10 4zM3.5 19.5c.7-3.3 3.3-5 6.5-5 1.6 0 3 .4 4.1 1.2M14.5 17l2 2 4-4.5"/>',
    "people": '<path d="M8.5 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM16 6a2.6 2.6 0 1 1 0 5.2A2.6 2.6 0 0 1 16 6zM3 19c.5-3 2.8-4.8 5.5-4.8S13.5 16 14 19zM14.8 14.4c.4-.1.8-.2 1.2-.2 2.4 0 4.4 1.6 5 4.8h-5"/>',
    "list": '<path d="M6 4h12a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.5 9h7M8.5 13h7M8.5 17h4"/>',
    "list-plus": '<path d="M13 20H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v7M8.5 9h7M8.5 13h5M18.5 15v6M15.5 18h6"/>',
    "spaces": '<path d="M12 3.5a8.5 8.5 0 0 1 6 14.5M6 18A8.5 8.5 0 0 1 12 3.5M10 8v4M12 7v6M14 8v4M7.5 19.5c2.6 1.3 6.4 1.3 9 0"/>',
    "verified-o": '<path d="M12 2.8l2.3 1.7 2.9-.2.9 2.8 2.4 1.6-.9 2.7.9 2.7-2.4 1.6-.9 2.8-2.9-.2L12 21.2l-2.3-1.7-2.9.2-.9-2.8-2.4-1.6.9-2.7-.9-2.7 2.4-1.6.9-2.8 2.9.2zM8.6 12.2l2.3 2.3 4.6-4.9"/>',
    "verified": '<path stroke="none" fill="currentColor" d="M12 1.8l2.5 1.9 3.1-.2 1 3 2.6 1.7-1 2.9 1 2.9-2.6 1.7-1 3-3.1-.2L12 22.2l-2.5-1.9-3.1.2-1-3-2.6-1.7 1-2.9-1-2.9 2.6-1.7 1-3 3.1.2z"/><path fill="none" stroke="#fff" stroke-width="2.2" d="M8.3 12.2l2.5 2.5 4.9-5.1"/>',
    "gear": '<path d="M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 2.8l1.6 2.4 2.8-.6.6 2.8 2.4 1.6L18.2 12l1.2 3-2.4 1.6-.6 2.8-2.8-.6L12 21.2l-1.6-2.4-2.8.6-.6-2.8L4.6 15l1.2-3-1.2-3 2.4-1.6.6-2.8 2.8.6z"/>',
    "help": '<path d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.7M12 16.8h.01"/>',
    "info": '<path d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 11v5.5M12 7.6h.01"/>',
    "alert": '<path d="M12 4 21 19.5H3zM12 10v4.5M12 17.2h.01"/>',
    "sun": '<path d="M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    "moon": '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
    "lock": '<path d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3M5.5 11h13v9.5h-13zM12 14.5v2.5"/>',
    "shield": '<path d="M12 3.5 19 6v5.5c0 4.4-3 7.7-7 9-4-1.3-7-4.6-7-9V6zM9 12l2.2 2.2L15.5 10"/>',
    "image": '<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 8.5h.01"/>',
    "camera": '<path d="M4 8h3.5l1.5-2.5h6L16.5 8H20v11H4zM12 10.5a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4z"/>',
    "gif": '<path d="M3.5 5.5h17v13h-17z"/><text x="12" y="15" text-anchor="middle" font-size="7.2" font-weight="800" fill="currentColor" stroke="none" font-family="Arial, sans-serif">GIF</text>',
    "poll": '<path d="M5 6.5h8M5 12h14M5 17.5h10"/>',
    "emoji": '<path d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM8.5 14c.9 1.4 2.1 2 3.5 2s2.6-.6 3.5-2M9 9.5h.01M15 9.5h.01"/>',
    "location": '<path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11zM12 7.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/>',
    "schedule": '<path d="M4 6h16v14H4zM4 10h16M8 3.5v4M16 3.5v4M12 12.5v3.5l2.2 1.4"/>',
    "calendar": '<path d="M4 6h16v14H4zM4 10h16M8 3.5v4M16 3.5v4"/>',
    "clock": '<path d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5V12l3 2"/>',
    "sparkle": '<path d="M12 3c.7 4.6 2.4 6.3 7 7-4.6.7-6.3 2.4-7 7-.7-4.6-2.4-6.3-7-7 4.6-.7 6.3-2.4 7-7zM18.5 15.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z"/>',
    "globe": '<path d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5z"/>',
    "pin": '<path d="M9 3.5h6l-1 5.5 3 3H7l3-3zM12 12v8.5"/>',
    "link": '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    "balloon": '<path d="M12 3a5 5 0 0 1 5 5c0 3.6-2.5 6.5-5 6.5S7 11.6 7 8a5 5 0 0 1 5-5zM12 14.5l-1 1.8h2zM12 16.3c0 2-2 2.6-2 4.7"/>',
    "briefcase": '<path d="M4 8h16v11H4zM9 8V5.5h6V8M4 13h16"/>',
    "check": '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    "check-circle": '<path d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM8 12.3l2.7 2.7L16 9.6"/>',
    "chev-right": '<path d="M9 5l7 7-7 7"/>',
    "chev-left": '<path d="M15 5l-7 7 7 7"/>',
    "chev-down": '<path d="M6 9l6 6 6-6"/>',
    "external": '<path d="M8 16 16 8M9.5 8H16v6.5M19 13v6H5V5h6"/>',
    "clear": '<path stroke="none" fill="currentColor" d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z"/><path style="stroke:var(--canvas)" stroke-width="2" d="M9 9l6 6M15 9l-6 6"/>',
    "sliders": '<path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4"/>',
    "mute": '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9.5l5 5M20.5 9.5l-5 5"/>',
    "volume": '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    "block": '<path d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM6 6l12 12"/>',
    "flag": '<path d="M5.5 21V4M5.5 4.5h11.5l-2.2 4 2.2 4H5.5"/>',
    "eye-off": '<path d="M3 12s3.3-6 9-6c1.6 0 3 .5 4.2 1.1M21 12s-3.3 6-9 6c-1.6 0-3-.5-4.2-1.1M9.9 14.1a3 3 0 0 1 4.2-4.2M4 4l16 16"/>',
    "eye": '<path d="M3 12s3.3-6 9-6 9 6 9 6-3.3 6-9 6-9-6-9-6zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/>',
    "frown": '<path d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM8.5 16c.9-1.3 2.1-2 3.5-2s2.6.7 3.5 2M9 9.5h.01M15 9.5h.01"/>',
    "edit": '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
    "trash": '<path d="M5 7h14M10 7V4.5h4V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
    "download": '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
    "copy": '<path d="M8 8h11v12H8zM5 16V4h11"/>',
    "play": '<path stroke="none" fill="currentColor" d="M8 5.2v13.6L19 12z"/>',
    "pause": '<path stroke-width="2.6" d="M8.5 5.5v13M15.5 5.5v13"/>',
    "fullscreen": '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
    "refresh": '<path d="M19 12a7 7 0 1 1-2.1-5M19 4.5V8h-3.5"/>',
    "wifi-off": '<path d="M2.5 9A14 14 0 0 1 8 5.8M21.5 9a14 14 0 0 0-9.5-4M5.5 12.3a9.5 9.5 0 0 1 3.6-2.2M18.5 12.3a9.5 9.5 0 0 0-2-1.4M8.7 15.6a5 5 0 0 1 6.6 0M12 19h.01M4 4l16 16"/>',
    "arrow-up": '<path d="M12 19V5M6 11l6-6 6 6"/>',
    "arrow-ul": '<path d="M17 17 7 7M7 14V7h7"/>',
    "at": '<path d="M16 12a4 4 0 1 1-1.2-2.9M16 8.5V13a2.5 2.5 0 0 0 5 0v-1a9 9 0 1 0-3.5 7.1"/>',
    "x": '<path stroke-width="2" d="M5 4.5h3.6L19 19.5h-3.6zM18.6 4.5 13.4 10.4M10.6 13.6 5.4 19.5"/>',
    "undo": '<path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    "redo": '<path d="M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    "mic": '<path d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    "video": '<path d="M3.5 6.5h12v11h-12zM15.5 10.5l5-3v9l-5-3"/>',
    "phone": '<path d="M5 4h3.5l1.5 4.5-2 1.3a11 11 0 0 0 6.2 6.2l1.3-2 4.5 1.5V19a1.5 1.5 0 0 1-1.6 1.5C11 20 4 13 3.5 5.6A1.5 1.5 0 0 1 5 4z"/>',
    "key": '<path d="M8 10.5a4.5 4.5 0 1 1 3.9 4.4L10 17H8v2H6v2H3.5v-3.2l4.6-4.6A4.5 4.5 0 0 1 8 10.5zM15.5 8h.01"/>',
    "devices": '<path d="M7 3.5h10v17H7zM11 17.5h2"/>',
    "data": '<path d="M3 12h4l2.5-6 5 12 2.5-6h4"/>',
    "filter": '<path d="M4 5h16l-6 7.5V19l-4-2v-4.5z"/>',
    "hash": '<path d="M9.5 4 8 20M16 4l-1.5 16M4.5 9h15M4 15h15"/>',
    "trending": '<path d="M3.5 17l6-6 4 4 7-7.5M15 7.5h5.5V13"/>',
    "news": '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12.5h7M7 16h4"/>',
    "trophy": '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.5 4.5 3.7 4.7M16 6h3.5c0 3-1.5 4.5-3.7 4.7M12 13v4M8.5 20.5h7l-.8-3.5H9.3z"/>',
    "film": '<path d="M4 4.5h16v15H4zM8 4.5v15M16 4.5v15M4 9.5h4M4 14.5h4M16 9.5h4M16 14.5h4"/>',
    "access": '<path d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 6.8h.01M7.5 9.5 12 10.5l4.5-1M12 10.5v3l-2.2 4.2M12 13.5l2.2 4.2"/>',
    "appearance": '<path d="M4 7h4M12 7h8M4 17h10M18 17h2M10 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM16 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/>',
    "timeline": '<path d="M4.5 7.5h15v12h-15zM6.5 4.5h11M8 12h8M8 15.5h5"/>',
    "drafts": '<path d="M5 4h14v16H5zM8.5 15.5h2l5-5-2-2-5 5z"/>',
    "rocket": '<path d="M14 4.5c3-1 5.5-1 5.5-1s0 2.5-1 5.5c-1 3-4.5 6-7 7.5l-3-3c1.5-2.5 4.5-6 5.5-9zM9.5 11.5 6 11l-2.5 2.5 4 1M12.5 14.5l.5 3.5-2.5 2.5-1-4M5.5 18.5l1.5-1.5"/>',
    "community": '<path d="M7 6a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM17 6a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM2.5 18c.4-2.6 2.2-4.2 4.5-4.2s4.1 1.6 4.5 4.2zM12.5 18c.4-2.6 2.2-4.2 4.5-4.2s4.1 1.6 4.5 4.2z"/>',
    "sort": '<path d="M7 4v16M3.5 7.5 7 4l3.5 3.5M17 20V4M13.5 16.5 17 20l3.5-3.5"/>',
    "translate": '<path d="M4 6h9M8.5 4v2c0 4-2 7-4.5 8.5M6 10c1.2 2 3 3.5 5 4.5M13 20l4-9 4 9M14.5 17h5"/>',
    "grid": '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
    "card": '<path d="M3.5 6h17v12h-17zM3.5 10h17"/>',
    "tag": '<path d="M4 4h7.5l8.5 8.5-7.5 7.5L4 11.5zM8 8h.01"/>',
    "send": '<path d="M4 12 20 4l-5 16-3.5-6.5zM11.5 13.5 20 4"/>',
    "attach": '<path d="M19 11.5 12 18.5a4.5 4.5 0 0 1-6.4-6.4l7.4-7.4a3 3 0 0 1 4.2 4.2l-7.4 7.4a1.5 1.5 0 0 1-2.1-2.1l6.7-6.7"/>',
    "logout": '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
    "swap": '<path d="M7 4v14M3.5 14.5 7 18l3.5-3.5M17 20V6M13.5 9.5 17 6l3.5 3.5"/>',
    "dot-circle": '<path d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z"/>',
    "seen": '<path d="M2.5 12.5l4 4 9-9M11 15l1.5 1.5 9-9"/>',
    "reaction": '<path d="M11 3.6a8.5 8.5 0 1 0 9.4 9.4M8.5 14c.9 1.4 2.1 2 3.5 2s2.6-.6 3.5-2M9 9.5h.01M14.5 9.5h.01M19 2.5v6M16 5.5h6"/>',
    "upload": '<path d="M12 16V4M7 8.5l5-5 5 5M5 20h14"/>',
    "ask": '<path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-7l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5zM12 8.2c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z"/>',
    "folder": '<path d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4.2l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.3A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18z"/>',
    "folder-plus": '<path d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4.2l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.3A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18zM12 10.5v6M9 13.5h6"/>',
    "stop": '<path d="M7 7h10v10H7z"/>',
    "note": '<path d="M5 4h14v11l-5 5H5zM14 20v-5h5M8 9h8M8 12.5h5"/>',
    "palette": '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.7-.8 1.7-1.6 0-1.2-1-1.5-1-2.5 0-.9.7-1.6 1.6-1.6h2.2a4 4 0 0 0 4-4C20.5 6.6 16.7 3.5 12 3.5zM7.5 12.5h.01M9 8.5h.01M13.5 7.5h.01M17 10.5h.01"/>',
    "archive": '<path d="M3.5 5h17v4h-17zM5 9v10h14V9M10 13h4"/>',
    "file": '<path d="M6 3.5h8l4.5 4.5v12.5H6zM14 3.5V8h4.5M9 13h6M9 16.5h6"/>',
    "scan": '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M7.5 10h9M7.5 14h6"/>',
    "select": '<path d="M5 4.5h14a.5.5 0 0 1 .5.5v14a.5.5 0 0 1-.5.5H5a.5.5 0 0 1-.5-.5V5a.5.5 0 0 1 .5-.5zM8.5 12l2.5 2.5 4.5-5"/>',
    "brief": '<path d="M5 5h14M5 9.5h14M5 14h9M5 18.5h6M17 15.5c.3 1.4.8 1.9 2.2 2.2-1.4.3-1.9.8-2.2 2.2-.3-1.4-.8-1.9-2.2-2.2 1.4-.3 1.9-.8 2.2-2.2z"/>',
    "chart": '<path d="M4 20h16M7 16.5V11M12 16.5V6M17 16.5v-8"/>',
    "shield-check": '<path d="M12 3.5 19 6v5.5c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6zM8.8 12l2.2 2.2 4.2-4.4"/>',
    "cloud": '<path d="M7.5 18.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.4 3.3 3.3 0 0 1-.4 6.6z"/>',
    "film-off": '<path d="M4 5.5h16v13H4zM8 5.5v13M16 5.5v13M4 9.5h4M4 14.5h4M16 9.5h4M16 14.5h4M3 3l18 18"/>'
  };

  function sprite() {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>';
    for (var k in ICONS) s += '<symbol id="i-' + k + '" viewBox="0 0 24 24">' + ICONS[k] + '</symbol>';
    s += '<marker id="arw" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="currentColor" stroke="none"/></marker>';
    s += '</defs></svg>';
    var d = document.createElement("div");
    d.innerHTML = s;
    document.body.insertBefore(d.firstChild, document.body.firstChild);
  }

  var THEMES = [["light", "Light"], ["dim", "Dim"], ["lightsout", "Lights out"], ["system", "System"]];
  function resolve(t) {
    if (t !== "system") return t;
    // System follows the phone; a dark phone uses the dark theme the reader chose under
    // "Dark theme for System" (Dim or Lights out, default Lights out; decision-0002, THEME-1).
    var dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    return dark ? (store("xlet-design-system-dark") || "lightsout") : "light";
  }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function apply(t) {
    document.documentElement.setAttribute("data-theme", resolve(t));
    document.documentElement.setAttribute("data-theme-choice", t);
    var bs = document.querySelectorAll(".doc-bar .seg button");
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute("aria-pressed", String(bs[i].getAttribute("data-t") === t));
    store("xlet-design-theme", t);
  }

  function bar() {
    var title = document.body.getAttribute("data-doc-title") || document.title;
    var b = document.createElement("div");
    b.className = "doc-bar";
    var html = '<div class="doc-title">' + title + '<small>X applet rebuild · official parity + AI-native layer</small></div>';
    html += '<div class="seg" role="group" aria-label="Theme">';
    for (var i = 0; i < THEMES.length; i++) html += '<button type="button" data-t="' + THEMES[i][0] + '">' + THEMES[i][1] + '</button>';
    html += '</div><label>Dark theme for System <select id="sys-dark"><option value="lightsout">Lights out</option><option value="dim">Dim</option></select></label>';
    html += '<label><input type="checkbox" id="hk-toggle" checked> Hacklet menu corner</label>';
    if (!/design-index\.html$/.test(location.pathname)) html += '<a href="design-index.html">All design files</a>';
    b.innerHTML = html;
    document.body.insertBefore(b, document.body.firstChild);
    b.querySelector(".seg").addEventListener("click", function (e) {
      var t = e.target.getAttribute && e.target.getAttribute("data-t");
      if (t) apply(t);
    });
    var sd = b.querySelector("#sys-dark");
    sd.value = store("xlet-design-system-dark") || "lightsout";
    sd.addEventListener("change", function () { store("xlet-design-system-dark", sd.value); apply(store("xlet-design-theme") || "light"); });
    var hk = b.querySelector("#hk-toggle");
    hk.addEventListener("change", function () { document.body.classList.toggle("no-hk", !hk.checked); });
    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      var on = function () { if ((store("xlet-design-theme") || "light") === "system") apply("system"); };
      if (mq.addEventListener) mq.addEventListener("change", on);
    }
  }

  function init() {
    sprite();
    bar();
    apply(store("xlet-design-theme") || "light");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
  window.XLET_ICONS = Object.keys(ICONS);
})();
