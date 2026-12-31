import type { ReactNode } from 'react';

/**
 * Eigene Icons im BeerReal-Stil: Strichgrafiken, 24×24, Farbe = Textfarbe.
 * Daten (Verlauf, Einblendungen, Karten) speichern weiterhin ein Emoji als Kürzel –
 * angezeigt wird immer die passende Grafik.
 */
const P: Record<string, ReactNode> = {
  beer: (
    <>
      <path d="M5 8h10v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" />
      <path d="M15 11h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2" />
      <path d="M5 8c0-2 1.5-3.5 3.5-3.5.6-1 1.8-1.5 3-1.2 1.6.3 2.5 1.6 2.5 3 0 .6 0 1.1-.5 1.7" />
      <path d="M9 12v5M12 12v5" />
    </>
  ),
  cheers: (
    <>
      <path d="M3 9h7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="M14 9h7v9a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2z" />
      <path d="M3 9c0-1.5 1-2.5 2.5-2.5S8 5 10 6.5M14 9c0-1.5 1-2.5 2.5-2.5S19 5 21 6.5" />
      <path d="M11 4l1-2 1 2" />
    </>
  ),
  glass: (
    <>
      <path d="M6 3h12l-1.5 17a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1z" />
      <path d="M6.8 11h10.4" />
    </>
  ),
  megaphone: (
    <>
      <path d="M3 10v4a1 1 0 0 0 1 1h2l9 5V4L6 9H4a1 1 0 0 0-1 1z" />
      <path d="M6 15l1.5 5h2.5l-1-4.5" />
      <path d="M18.5 8.5a5 5 0 0 1 0 7" />
    </>
  ),
  warning: (
    <>
      <path d="M12 3 2 20h20z" />
      <path d="M12 10v4M12 17h.01" />
    </>
  ),
  secret: (
    <>
      <path d="M3 3l18 18" />
      <path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4 9.5 6a13 13 0 0 1-2.7 3.4M6.6 6.6C4.4 8 3 10 2.5 12c1 2 4.5 6 9.5 6 1.7 0 3.2-.5 4.5-1.2" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.5 2.8 2.8L16.5 9.5" />
    </>
  ),
  spy: (
    <>
      <path d="M3 11h18" />
      <path d="M6 11l1.5-6.5a1 1 0 0 1 1.2-.7L12 5l3.3-1.2a1 1 0 0 1 1.2.7L18 11" />
      <circle cx="8" cy="16.5" r="2.5" />
      <circle cx="16" cy="16.5" r="2.5" />
      <path d="M10.5 16.5h3" />
    </>
  ),
  alarm: (
    <>
      <circle cx="12" cy="13" r="7" />
      <path d="M12 10v3.5l2 1.5M4 5l3-2M20 5l-3-2" />
    </>
  ),
  stopwatch: (
    <>
      <circle cx="12" cy="14" r="7" />
      <path d="M12 14v-3.5M10 3h4M12 3v4M18 7.5 19.5 6" />
    </>
  ),
  flask: (
    <>
      <path d="M9 3h6M10 3v6l-5.5 9.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3" />
      <path d="M7 15h10" />
    </>
  ),
  horse: (
    <>
      <path d="M7 21v-5c0-2 1-3.5 2.5-4.5L8 9.5 9.5 4l3 2.5H14a5 5 0 0 1 4.5 3l1 2-2 1.5-2.5-1-1 1.5V21" />
      <path d="M14 9h.01" />
    </>
  ),
  scroll: (
    <>
      <path d="M6 4h10a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2z" />
      <path d="M6 4a2 2 0 0 0-2 2v1h2M10 9h5M10 13h5" />
    </>
  ),
  flag: (
    <>
      <path d="M5 21V4" />
      <path d="M5 4h11l-2 4 2 4H5" />
    </>
  ),
  pause: <path d="M9 5v14M15 5v14" />,
  play: <path d="M7 4.5v15l12-7.5z" />,
  music: (
    <>
      <path d="M9 18V5l11-2v13" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </>
  ),
  handshake: (
    <>
      <path d="M2 11l4-4 4 2 3-2 4 1 5 3" />
      <path d="M6 7v7l5 5a1.4 1.4 0 0 0 2-2" />
      <path d="M11 14l3 3a1.4 1.4 0 0 0 2-2l-3-3M14 12l3 3a1.4 1.4 0 0 0 2-2l-2-2" />
    </>
  ),
  robot: (
    <>
      <rect x="5" y="8" width="14" height="11" rx="3" />
      <path d="M12 8V4M10 4h4M10 16.5h4M3 12v3M21 12v3M9.5 13h.01M14.5 13h.01" />
    </>
  ),
  gift: (
    <>
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M5 12v8h14v-8M12 8v12" />
      <path d="M12 8C10 4 7 4 7 6s3 2 5 2c2 0 5 0 5-2s-3-2-5 2" />
    </>
  ),
  trend: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  chicken: (
    <>
      <path d="M8 20h8a5 5 0 0 0 5-5c0-2-1.5-3-3-3h-3V8a4 4 0 0 0-8 0v2L4 11l3 1v3" />
      <path d="M10 4.5 11 3l1 1.5M10 8h.01M9 20v1.5M15 20v1.5" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <path d="M12 12h.01" />
    </>
  ),
  hourglass: <path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9" />,
  bell: <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16ZM10 20.5a2 2 0 0 0 4 0" />,
  share: <path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />,
  camera: <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1ZM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />,
  image: <path d="M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM3 16l5-5 5 5M13 14l3-3 5 5M15.5 8.5h.01" />,
  scale: <path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0L5 7ZM19 7l-3 7a3 3 0 0 0 6 0l-3-7Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  pen: <path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4" />,
  trophy: <path d="M8 4h8v6a4 4 0 0 1-8 0V4ZM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8M9 18h6v3H9z" />,
  qr: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2zM16 16h2v2h-2z" />,
  note: <path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM14 3v5h5M8 12h8M8 16h6" />,
  skull: (
    <>
      <path d="M12 3a8 8 0 0 0-8 8c0 2.6 1.2 4.4 3 5.5V20a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-3.5c1.8-1.1 3-2.9 3-5.5a8 8 0 0 0-8-8z" />
      <circle cx="9" cy="12" r="1.6" />
      <circle cx="15" cy="12" r="1.6" />
      <path d="M10 21v-2M14 21v-2" />
    </>
  ),
  door: <path d="M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M3 21h18M15 12h.01" />,
  ballot: (
    <>
      <path d="M4 12h16v8H4z" />
      <path d="M8 12V5h8v7M10 8.5l1.5 1.5 2.5-3" />
    </>
  ),
  dice: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="M8.5 8.5h.01M15.5 15.5h.01M12 12h.01M15.5 8.5h.01M8.5 15.5h.01" />
    </>
  ),
  abc: (
    <>
      <path d="M2.5 17l3-9 3 9M3.5 14h4" />
      <path d="M11 8v9h2.5a2.2 2.2 0 0 0 0-4.5H11h2a2 2 0 0 0 0-4.5z" />
      <path d="M21.5 9.5a3 3 0 0 0-5 2.5v1a3 3 0 0 0 5 2.5" />
    </>
  ),
  bulb: (
    <>
      <path d="M9 18h6M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />
    </>
  ),
  phone: (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2" />
      <path d="M11 18.5h2" />
    </>
  ),
  noPhone: (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2" />
      <path d="M3 3l18 18" />
    </>
  ),
  envelope: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),
  turtle: <path d="M4 15a8 6 0 0 1 16 0zM20 13l2-.5M6 15l-1 3M18 15l1 3M2 15h20" />,
  walk: (
    <>
      <circle cx="13" cy="4.5" r="1.5" />
      <path d="M10 21l2-6 2 2v4M11 9l-3 3M12 8l2 4 3 1M12 8l-1 7" />
    </>
  ),
  bolt: <path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  userPlus: (
    <>
      <circle cx="10" cy="8" r="4" />
      <path d="M3 21a7 7 0 0 1 14 0M19 8v6M16 11h6" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  forward: <path d="M3 6l8 6-8 6zM12 6l8 6-8 6z" />,
  eye: (
    <>
      <path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />,
  fire: <path d="M12 21c4 0 7-2.7 7-6.5 0-3.5-2.5-5.5-3.5-8.5-1 2-2 3-3.5 3.5C12 6 11 4 9 3c.3 3-3 5.5-3 10 0 4 2.5 8 6 8z" />,
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
  chili: (
    <>
      <path d="M5 19c6 2 13-3 14-10l-3-1c-1 5-5 8-11 8z" />
      <path d="M17 8c0-2 1-3 3-4" />
    </>
  ),
  siren: (
    <>
      <path d="M6 18v-6a6 6 0 0 1 12 0v6" />
      <path d="M4 18h16v3H4zM12 2v2M4.5 5.5 6 7M19.5 5.5 18 7" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4" />
      <path d="M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4" />
    </>
  ),
  mask: (
    <>
      <path d="M4 4h16v6a8 8 0 0 1-16 0z" />
      <path d="M8 9h2M14 9h2M9 14a4 4 0 0 0 6 0" />
    </>
  ),
  left: <path d="M20 12H6M11 6l-6 6 6 6" />,
  right: <path d="M4 12h14M13 6l6 6-6 6" />,
  upRight: <path d="M7 17 17 7M8 7h9v9" />,
  speaker: (
    <>
      <path d="M4 9v6h4l5 4V5L8 9z" />
      <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  confused: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 10h.01M15 10h.01M9 16l6-1.5" />
    </>
  ),
  coins: (
    <>
      <circle cx="9" cy="9" r="6" />
      <path d="M15.5 9.3a6 6 0 1 1-6.2 6.2" />
      <path d="M9 6.5v5M10.5 7.5H8.5a1 1 0 0 0 0 2h1a1 1 0 0 1 0 2H7.5" />
    </>
  ),
  cards: (
    <>
      <rect x="4" y="5" width="12" height="16" rx="2" />
      <path d="M9 3.5 18 2a2 2 0 0 1 2.3 1.6l2 12a2 2 0 0 1-1.6 2.3L19 18.2" />
    </>
  ),
  wind: <path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8" />,
  heart: <path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.3 12 20 12 20z" />,
  noSpeak: (
    <>
      <path d="M4 5h16v11H9l-5 4z" />
      <path d="M10 8.5l4 4M14 8.5l-4 4" />
    </>
  ),
  brain: (
    <>
      <path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a2 2 0 0 0-3-1z" />
      <path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1" />
    </>
  ),
  swords: <path d="M4 4l10 10M4 4h4M4 4v4M20 4 10 14M20 4h-4M20 4v4M7 17l-3 3M17 17l3 3M6 15l3 3M18 15l-3 3" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>
  ),
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  pizza: (
    <>
      <path d="M12 21 3 6a14 14 0 0 1 18 0z" />
      <path d="M4.5 8.5a12 12 0 0 1 15 0M10 10h.01M14 12h.01M12 16h.01" />
    </>
  ),
  fish: (
    <>
      <path d="M3 12c3-5 9-6 13-2l5-3v10l-5-3c-4 4-10 3-13-2z" />
      <path d="M8 11h.01" />
    </>
  ),
  ball: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7l4 3-1.5 4.5h-5L8 10z" />
      <path d="M12 7V3M16 10l4-1M14.5 14.5l2.5 3.5M9.5 14.5 7 18M8 10 4 9" />
    </>
  ),
  film: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" />
    </>
  ),
  guitar: (
    <>
      <path d="M14 10l6-6M18 3l3 3" />
      <path d="M11.5 8.5a3.5 3.5 0 0 0-3 1.5c-1 1.3-.5 2-2 2.5-2.5.8-3 3.5-1.2 5.3 1.8 1.8 4.5 1.3 5.3-1.2.5-1.5 1.2-1 2.5-2a3.5 3.5 0 0 0-1.6-6.1z" />
      <path d="M9.5 14.5h.01" />
    </>
  ),
  tag: <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9zM7.5 7.5h.01" />,
  building: <path d="M3 21h18M4 9h16M12 3 3 8h18zM6 9v9M10 9v9M14 9v9M18 9v9M4 18h16" />,
  cap: (
    <>
      <path d="M2 9l10-5 10 5-10 5z" />
      <path d="M6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6" />
    </>
  ),
  dot: <circle cx="12" cy="12" r="5" />,
  store: (
    <>
      <path d="M4 10v10h16V10" />
      <path d="M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z" />
      <path d="M10 20v-5h4v5" />
    </>
  ),
};

export type IconName = keyof typeof P;

/** Welches Emoji-Kürzel welche Grafik bekommt. */
const EMOJI: Record<string, IconName> = {
  '🍺': 'beer',
  '🍻': 'cheers',
  '🥛': 'glass',
  '📣': 'megaphone',
  '⚠️': 'warning',
  '🤫': 'secret',
  '✅': 'check',
  '🕵️': 'spy',
  '⏰': 'alarm',
  '⏱': 'stopwatch',
  '🧪': 'flask',
  '🏇': 'horse',
  '📜': 'scroll',
  '🏳️': 'flag',
  '⏸': 'pause',
  '▶️': 'play',
  '🎵': 'music',
  '🤝': 'handshake',
  '🤖': 'robot',
  '🎁': 'gift',
  '📈': 'trend',
  '🐔': 'chicken',
  '🎯': 'target',
  '🚪': 'door',
  '💀': 'skull',
  '📝': 'note',
  '🏆': 'trophy',
  '🔳': 'qr',
  '✏️': 'pen',
  '➕': 'plus',
  '⚖️': 'scale',
  '📷': 'camera',
  '📸': 'camera',
  '🖼️': 'image',
  '📤': 'share',
  '⏳': 'hourglass',
  '🔔': 'bell',
  '🗳️': 'ballot',
  '🎲': 'dice',
  '🔤': 'abc',
  '💡': 'bulb',
  '📱': 'phone',
  '📵': 'noPhone',
  '📩': 'envelope',
  '🐢': 'turtle',
  '🚶': 'walk',
  '⚡': 'bolt',
  '👤': 'user',
  '👋': 'userPlus',
  '✕': 'close',
  '⏩': 'forward',
  '👁️': 'eye',
  '☰': 'menu',
  '😌': 'moon',
  '🔥': 'fire',
  '🔗': 'link',
  '🌶️': 'chili',
  '🚨': 'siren',
  '🔄': 'refresh',
  '🎭': 'mask',
  '⬅️': 'left',
  '➡️': 'right',
  '👉': 'right',
  '↗': 'upRight',
  '🔊': 'speaker',
  '😕': 'confused',
  '🤑': 'coins',
  '🃏': 'cards',
  '💨': 'wind',
  '💋': 'heart',
  '🙊': 'noSpeak',
  '🧠': 'brain',
  '⚔️': 'swords',
  '🌍': 'globe',
  '📊': 'chart',
  '🍕': 'pizza',
  '🐟': 'fish',
  '⚽': 'ball',
  '🎬': 'film',
  '🎸': 'guitar',
  '🏷️': 'tag',
  '🏛️': 'building',
  '🎓': 'cap',
  '🏪': 'store',
  '🟢': 'dot',
  '🟡': 'dot',
  '🔴': 'dot',
};

const norm = (e: string) => e.replace(/\uFE0F/g, '');
const EMOJI_NORM: Record<string, IconName> = Object.fromEntries(Object.entries(EMOJI).map(([k, v]) => [norm(k), v]));

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg className={`icon icon-${name} ${className ?? ''}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {P[name]}
    </svg>
  );
}

/** Zeigt ein Emoji-Kürzel als eigene Grafik (unbekannte bleiben, wie sie sind). */
export function Ico({ e, className }: { e: string | undefined; className?: string }) {
  if (!e) return null;
  const name = EMOJI_NORM[norm(e)];
  return name ? <Icon name={name} className={className} /> : <>{e}</>;
}

const EMOJI_RE = new RegExp(
  `(${Object.keys(EMOJI)
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')})\uFE0F?`,
  'gu',
);

/** Text, in dem Emojis durch die eigenen Grafiken ersetzt werden. */
export function IconText({ text }: { text: string | undefined | null }) {
  if (!text) return null;
  const parts = text.split(EMOJI_RE);
  return (
    <>
      {parts.map((part, i) => (i % 2 === 1 ? <Ico key={i} e={part} /> : part))}
    </>
  );
}
