'use strict';
/* CONNECT content, part 1: icons, catalogs, topics, communication cards.
   Everything here is data. Questions are in bank2.js, challenges and lessons in chal.js.
   Text pairs are [Hebrew, English]; a plain string is shared by both languages (names of products). */
const P = d => `<path d="${d}"/>`;
const ICO = {
  robot: '<rect x="5" y="8" width="14" height="11" rx="3"/>' + P('M12 8V5M12 4.2h.01M9 13h.01M15 13h.01M9.5 16.5h5M3 12v3M21 12v3'),
  chip: '<rect x="7" y="7" width="10" height="10" rx="2"/>' + P('M10 3.5v3.5M14 3.5v3.5M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5'),
  laptop: '<rect x="5" y="5" width="14" height="10" rx="2"/>' + P('M3 19h18'),
  desktop: '<rect x="3.5" y="4" width="17" height="12" rx="2"/>' + P('M9 20h6M12 16v4'),
  tablet: '<rect x="6" y="3.5" width="12" height="17" rx="2.5"/>' + P('M11 17.5h2'),
  phone: '<rect x="8" y="3" width="8" height="18" rx="2.2"/>' + P('M11 18h2'),
  gamepad: P('M7 8h10a4 4 0 014 4v1a3 3 0 01-5.5 1.7L14 13h-4l-1.5 1.7A3 3 0 013 13v-1a4 4 0 014-4zM8 10.5v3M6.5 12h3M15.5 11.5h.01M17.5 13h.01'),
  code: P('M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5.5l-3 13'),
  cube: P('M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9'),
  drone: '<circle cx="12" cy="12" r="2.2"/><circle cx="5" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/>' + P('M10.4 10.4L6.5 6.5M13.6 10.4l3.9-3.9M10.4 13.6l-3.9 3.9M13.6 13.6l3.9 3.9'),
  bolt: P('M13 3L5 14h6l-1 7 8-11h-6z'),
  film: P('M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4'),
  camera: P('M4 8h3l2-3h6l2 3h3v11H4z') + '<circle cx="12" cy="13" r="3.5"/>',
  music: P('M9 18V6l10-2v12') + '<circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  piano: '<rect x="3.5" y="6" width="17" height="12" rx="2"/>' + P('M8 6v12M12 6v12M16 6v12'),
  palette: P('M12 3.5a8.5 8.5 0 100 17c1.2 0 1.8-.8 1.4-1.8-.5-1.3.2-2.7 1.7-2.7H17a3.5 3.5 0 003.5-3.5C20.5 6.6 16.8 3.5 12 3.5zM7.5 11h.01M9.5 7.5h.01M14 7h.01'),
  ball: '<circle cx="12" cy="12" r="8.5"/>' + P('M12 3.5v17M3.5 12h17M6 6c3 3 3 9 0 12M18 6c-3 3-3 9 0 12'),
  soccer: '<circle cx="12" cy="12" r="8.5"/>' + P('M12 9l2.8 2-1 3.3h-3.6l-1-3.3zM12 9V3.6M14.8 11l4.6-1.4M13.8 14.3l2.8 3.7M10.2 14.3L7.4 18M9.2 11L4.6 9.6'),
  pan: P('M4 12h12v3a4 4 0 01-4 4H8a4 4 0 01-4-4zM16 13h4.5M7 8c0-1 1-1.5 1-2.5M11 8c0-1 1-1.5 1-2.5'),
  rocket: P('M12 3c3 2 4.5 5.5 4.5 9l-2 3h-5l-2-3c0-3.5 1.5-7 4.5-9zM9.5 15L7 19l3-1M14.5 15l2.5 4-3-1') + '<circle cx="12" cy="10" r="1.6"/>',
  planet: '<circle cx="12" cy="12" r="4.5"/><ellipse cx="12" cy="12" rx="10" ry="3.5" transform="rotate(-22 12 12)"/>',
  paw: '<circle cx="8" cy="7.5" r="1.8"/><circle cx="16" cy="7.5" r="1.8"/><circle cx="4.8" cy="12.5" r="1.6"/><circle cx="19.2" cy="12.5" r="1.6"/>' + P('M12 12c-3 0-5 3.5-5 5.5 0 1.5 1.5 2 2.5 2s1.5-.7 2.5-.7 1.5.7 2.5.7 2.5-.5 2.5-2c0-2-2-5.500-5-5.500z'),
  fish: P('M3 12c3-4.5 8-5.5 12-3l3.500-2.500v11L15 15c-4 2.500-9 1.500-12-3zM7 11.500h.01'),
  leaf: P('M5 19c0-8 4-13 14-14 0 9-4.500 14-12.500 14zM5 19c3-4 6-6.500 9-8'),
  cloud: P('M7 18a4 4 0 01-.5-8 5.500 5.500 0 0110.500 1.500A3.300 3.300 0 0117 18z'),
  mountain: P('M3 19l6-10 4 6 2.500-4L21 19zM9 9l1.800 3'),
  globe: '<circle cx="12" cy="12" r="8.5"/>' + P('M3.500 12h17M12 3.500c2.500 2.300 3.500 5.200 3.500 8.500s-1 6.200-3.500 8.500M12 3.500C9.500 5.800 8.500 8.700 8.500 12s1 6.200 3.500 8.500'),
  car: P('M4 14l1.500-5a2 2 0 011.900-1.500h9.200A2 2 0 0118.500 9L20 14M3.500 14h17v4h-17zM7 18v1.500M17 18v1.500M7.500 16h.01M16.500 16h.01'),
  train: '<rect x="6" y="3.500" width="12" height="13" rx="3"/>' + P('M6 11h12M9 20l1.500-3.500M15 20l-1.500-3.500M9.500 14h.01M14.500 14h.01'),
  plane: P('M10.5 3.5h2l3 7.5h4.500a1.500 1.500 0 010 3H15.500l-3 7.500h-2l1.500-7.500H8l-2 2H4l1-3.500-1-3.500h2l2 2h4z'),
  ship: P('M3 15h18l-2.500 4.500h-13zM6 15V9l6-2 6 2v6M12 7V4'),
  building: '<rect x="5" y="3.500" width="10" height="17" rx="1"/>' + P('M15 9h4v11.500h-4M8.500 7.500h3M8.500 11h3M8.500 14.500h3'),
  gear: '<circle cx="12" cy="12" r="3"/>' + P('M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100'),
  flask: P('M9.500 3.500h5M10.500 3.500v5.500L5 19a1.500 1.500 0 001.300 2h11.400A1.500 1.500 0 0019 19l-5.500-10V3.500M8 15h8'),
  atom: '<circle cx="12" cy="12" r="1.500"/><ellipse cx="12" cy="12" rx="9" ry="3.500"/><ellipse cx="12" cy="12" rx="9" ry="3.500" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.500" transform="rotate(120 12 12)"/>',
  calc: '<rect x="5" y="3.500" width="14" height="17" rx="2.500"/>' + P('M8.500 7.500h7M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01'),
  scroll: P('M7 4h11v13a3 3 0 01-3 3H6a3 3 0 003-3V6a2 2 0 00-2-2zM10 8h5M10 12h5'),
  chat: P('M4 5h16v11H11l-4.500 4v-4H4zM8 9.500h8M8 12.500h5'),
  book: P('M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19V5M9 7h6'),
  bulb: P('M9 18h6M10 21h4M12 3a6 6 0 00-3.500 10.900c.6.5 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0012 3z'),
  coin: '<circle cx="12" cy="12" r="8.500"/>' + P('M12 7.500v9M9.500 9.800c0-1.200 1.100-2 2.500-2s2.500.8 2.500 2-1.200 1.700-2.500 2-2.500.8-2.500 2 1.100 2 2.500 2 2.500-.8 2.500-2'),
  heart: P('M12 20s-7.500-4.500-7.500-10A4.300 4.300 0 0112 7.500 4.300 4.300 0 0119.500 10c0 5.500-7.500 10-7.500 10z'),
  puzzle: P('M9 4.500a2 2 0 014 0V7h4v4h-2a2 2 0 100 4h2v4H5v-4h2a2 2 0 100-4H5V7h4z'),
  trophy: P('M8 4h8v5a4 4 0 01-8 0zM8 6H4.500v1.500A3.500 3.500 0 008 11M16 6h3.500v1.500A3.500 3.500 0 0116 11M12 13v4M8.500 20h7M10 17h4'),
  star: P('M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.800L12 16.800l-5.200 2.800 1-5.800-4.300-4.100 5.900-.8z'),
  sparkle: P('M11 3l1.800 5.200L18 10l-5.200 1.800L11 17l-1.800-5.200L4 10l5.200-1.800zM18.500 15.500l.7 1.800 1.800.7-1.800.7-.7 1.800-.7-1.800-1.800-.7 1.800-.7z'),
  shirt: P('M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 01-8 0z'),
  plant: P('M12 21v-8M12 13c0-4 3-7 7-7 0 4-3 7-7 7zM12 15c0-3-2.500-5.500-6-5.500 0 3 2.500 5.500 6 5.500z'),
  tent: P('M3 19L12 5l9 14zM12 5v14M9 19l3-5 3 5'),
  waves: P('M3 9c3 2 6-2 9 0s6 2 9 0M3 14c3 2 6-2 9 0s6 2 9 0M3 19c3 2 6-2 9 0s6 2 9 0'),
  bone: P('M7 7a2 2 0 11-1.500-3.300A2 2 0 018.500 6l7 7a2 2 0 013.300 1.500A2 2 0 1117 18.500a2 2 0 01-3.300-1.500l-7-7A2 2 0 017 7z'),
  lock: '<rect x="5" y="10.500" width="14" height="10" rx="2.500"/>' + P('M8 10.500V8a4 4 0 018 0v2.500'),
  user: '<circle cx="12" cy="8.500" r="3.500"/>' + P('M5 20a7 7 0 0114 0'),
  users: '<circle cx="9" cy="8.500" r="3"/><circle cx="17" cy="9.500" r="2.300"/>' + P('M3 19a6 6 0 0112 0M15.500 15.200A4.500 4.500 0 0121 19'),
  wifi: P('M3 9a13 13 0 0118 0M6 12.500a8.500 8.500 0 0112 0M9 16a4 4 0 016 0M12 19.500h.01'),
  plug: P('M9 3v5M15 3v5M6.500 8h11v3a5.500 5.500 0 01-11 0zM12 16.500V21'),
  server: '<rect x="4" y="4" width="16" height="6" rx="2"/><rect x="4" y="14" width="16" height="6" rx="2"/>' + P('M8 7h.01M8 17h.01'),
  keyboard: '<rect x="3" y="7" width="18" height="10" rx="2"/>' + P('M7 10.500h.01M10.500 10.500h.01M14 10.500h.01M17.500 10.500h.01M8 14h8'),
  printer: P('M7 9V4h10v5M7 17H5a1.500 1.500 0 01-1.500-1.500v-5A1.500 1.500 0 015 9h14a1.500 1.500 0 011.500 1.500v5A1.500 1.500 0 0119 17h-2M7 14h10v6H7z'),
  upload: P('M12 15V4M8 8l4-4 4 4M5 14v5h14v-5'),
  screens: '<rect x="2.500" y="5.500" width="10" height="8" rx="1.500"/><rect x="11.500" y="9.500" width="10" height="8" rx="1.500"/>',
  eye: P('M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z') + '<circle cx="12" cy="12" r="2.800"/>',
  question: '<circle cx="12" cy="12" r="9"/>' + P('M9.500 9.500a2.500 2.500 0 115 .5c0 1.500-2.500 2-2.500 3.500M12 17h.01'),
  check: P('M5 12l5 5 9-10'),
  x: P('M6 6l12 12M18 6L6 18'),
  plus: P('M12 5v14M5 12h14'),
  minus: P('M5 12h14'),
  play: P('M8 5l11 7-11 7z'),
  pause: P('M8 5v14M16 5v14'),
  back: P('M15 5l-7 7 7 7'),
  fwd: P('M9 5l7 7-7 7'),
  down: P('M5 9l7 7 7-7'),
  up: P('M5 15l7-7 7 7'),
  right: P('M5 12h14M13 6l6 6-6 6'),
  left: P('M19 12H5M11 6l-6 6 6 6'),
  more: '<circle cx="5.500" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="18.500" cy="12" r="1.200"/>',
  settings: '<circle cx="12" cy="12" r="3"/>' + P('M19.400 15a1.700 1.700 0 00.3 1.800l.1.1a2 2 0 11-2.800 2.800l-.1-.1a1.700 1.700 0 00-1.800-.3 1.700 1.700 0 00-1 1.500V21a2 2 0 11-4 0v-.1a1.700 1.700 0 00-1.100-1.500 1.700 1.700 0 00-1.800.3l-.1.1a2 2 0 11-2.800-2.800l.1-.1a1.700 1.700 0 00.3-1.800 1.700 1.700 0 00-1.500-1H3a2 2 0 110-4h.1a1.700 1.700 0 001.500-1.100 1.700 1.700 0 00-.3-1.800l-.1-.1a2 2 0 112.800-2.800l.1.1a1.700 1.700 0 001.800.3H9a1.700 1.700 0 001-1.500V3a2 2 0 114 0v.1a1.700 1.700 0 001 1.500 1.700 1.700 0 001.800-.3l.1-.1a2 2 0 112.800 2.800l-.1.1a1.700 1.700 0 00-.3 1.800V9a1.700 1.700 0 001.500 1H21a2 2 0 110 4h-.1a1.700 1.700 0 00-1.500 1z'),
  history: P('M3.500 12a8.500 8.500 0 102.600-6.100L3.500 8.500M3.500 4v4.500H8M12 8v4.500l3 1.500'),
  calendar: '<rect x="3.500" y="5" width="17" height="15" rx="3"/>' + P('M3.500 10h17M8 3v4M16 3v4'),
  edit: P('M4 20h4L19 9l-4-4L4 16z'),
  trash: P('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13'),
  undo: P('M9 8H4V3M4 8a8 8 0 11-1 5'),
  download: P('M12 4v11M8 11l4 4 4-4M5 19h14'),
  share: P('M12 3v12M8 7l4-4 4 4M6 12v8h12v-8'),
  speaker: P('M4 10v4h3.500l5 4V6l-5 4zM16 9a4 4 0 010 6M18.500 6.500a8 8 0 010 11'),
  image: '<rect x="3.500" y="4.500" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.800"/>' + P('M4 17l5-4.500 3.500 3 3-2.500 4.500 4'),
  imgoff: '<rect x="3.500" y="4.500" width="17" height="15" rx="3"/>' + P('M3.500 3.500l17 17'),
  hand: P('M8 12V6a1.500 1.500 0 013 0v5M11 11V4.500a1.500 1.500 0 013 0V11M14 11V6a1.500 1.500 0 013 0v7a6 6 0 01-6 6h-1a5 5 0 01-4-2l-2.500-3.500a1.500 1.500 0 012.500-1.500l1 1.200'),
  type: P('M4 6V4h16v2M12 4v16M9 20h6'),
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/>',
  list: P('M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01'),
  info: '<circle cx="12" cy="12" r="9"/>' + P('M12 11v5M12 7.600h.01'),
  home: P('M4 11l8-7 8 7v9H4zM10 20v-6h4v6'),
  flag: P('M5 21V4M5 4h11l-2 4 2 4H5'),
  target: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/><circle cx="12" cy="12" r=".6"/>',
  shield: P('M12 3l8 3v6c0 4.500-3.500 7.500-8 9-4.500-1.500-8-4.500-8-9V6z'),
  cursor: P('M5 4l14 6-6 2-2 6z'),
  mic: '<rect x="9" y="3.500" width="6" height="11" rx="3"/>' + P('M5.500 11.500a6.500 6.500 0 0013 0M12 18v3'),
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.500"/>' + P('M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2'),
  mask: P('M4 5h16v6c0 5-3.500 8-8 8s-8-3-8-8zM8.500 10h.01M15.500 10h.01M9 14.500c1.700 1.300 4.300 1.300 6 0'),
};
const ic = (n, s = 24, w = 1.9) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n] || ICO.sparkle}</svg>`;

/* compact option rows: "id|he|en|icon"  (empty en = same as he) */
const O = (...rows) => rows.map(r => { const p = r.split('|'); return { id: p[0], n: p[2] ? [p[1], p[2]] : p[1], ic: p[3] || 'sparkle', b: p[4] === 'b' ? 1 : 0, code: p[5] || '' } });

/* ---------- catalogs (ordered: most common first) ---------- */
const CAT = {};
CAT.games = O('minecraft|Minecraft||cube|b', 'roblox|Roblox||gamepad|b', 'fortnite|Fortnite||target|b', 'geometrydash|Geometry Dash||play|b', 'eafc|EA FC||soccer|b', 'rocketleague|Rocket League||car|b',
  'brawlstars|Brawl Stars||star|b', 'amongus|Among Us||users|b', 'mario|Super Mario||flag|b', 'mariokart|Mario Kart||car|b', 'subway|Subway Surfers||train|b', 'clash|Clash Royale||shield|b',
  'pokemon|Pokémon||sparkle|b', 'zelda|Zelda||shield|b', 'fallguys|Fall Guys||users|b', 'stumble|Stumble Guys||users|b', 'tetris|Tetris||grid|b', 'candy|Candy Crush||sparkle|b',
  'terraria|Terraria||cube|b', 'stardew|Stardew Valley||plant|b', 'lego|LEGO||cube|b', 'angry|Angry Birds||target|b', 'pvz|Plants vs. Zombies||plant|b', 'hillclimb|Hill Climb Racing||car|b',
  'templerun|Temple Run||mountain|b', 'smash|Super Smash Bros||trophy|b', 'splatoon|Splatoon||palette|b', 'animalcrossing|Animal Crossing||paw|b', 'sonic|Sonic||bolt|b', 'pacman|Pac-Man||play|b',
  'wordle|Wordle||type|b', 'chessapp|שחמט|Chess|puzzle');
CAT.genres = O('build|בנייה|Building|cube', 'race|מרוצים|Racing|car', 'sport|כדורגל וספורט|Football & sports|soccer', 'adventure|הרפתקאות|Adventure|mountain', 'puzzle|חידות|Puzzles|puzzle', 'sim|סימולציה|Simulation|gear',
  'strategy|אסטרטגיה|Strategy|chess', 'fight|לחימה|Fighting|trophy', 'rpg|משחקי תפקידים|Role-playing|mask', 'platform|קפיצות ומכשולים|Jumping & obstacles|flag', 'survive|הישרדות|Survival|tent', 'farm|חווה וניהול|Farm & management|plant');
CAT.enjoy = O('build|לבנות|Build|cube', 'explore|לחקור|Explore|eye', 'compete|להתחרות|Compete|trophy', 'solve|לפתור חידות|Solve puzzles|puzzle', 'invent|להמציא דברים|Invent things|bulb', 'levels|לעבור שלבים|Finish levels|flag',
  'friends|לשחק עם חברים|Play with friends|users', 'story|סיפור|A story|book', 'collect|לאסוף|Collect things|coin', 'custom|לעצב דמות|Customize a character|palette');
CAT.devices = O('laptop|מחשב נייד|Laptop|laptop', 'desktop|מחשב נייח|Desktop computer|desktop', 'tablet|טאבלט|Tablet|tablet', 'phone|טלפון|Phone|phone', 'console|קונסולה|Game console|gamepad');
CAT.tools = O('scratch|Scratch||puzzle|b', 'robloxstudio|Roblox Studio||gamepad|b', 'unity|Unity||cube|b', 'godot|Godot||gamepad|b', 'vscode|VS Code||code|b', 'gdevelop|GDevelop||gamepad|b', 'construct|Construct||gamepad|b', 'gamemaker|GameMaker||gamepad|b',
  'unreal|Unreal Engine||cube|b', 'replit|Replit||code|b', 'cursor|Cursor||code|b', 'chatgpt|ChatGPT||chat|b', 'claude|Claude||chat|b');
CAT.langs = O('python|Python||code||print("Hello")', 'js|JavaScript||code||console.log("Hello")', 'html|HTML||code||<button>Play</button>', 'css|CSS||palette||button { color: red; }', 'csharp|C#||code||Debug.Log("Hello");', 'luau|Luau||code||part.Anchored = true', 'blocks|' + 'בלוקים' + '|Blocks|puzzle||when ▶ clicked → move 10');
CAT.ai = O('chatgpt|ChatGPT||chat|b', 'claude|Claude||chat|b', 'gemini|Gemini||sparkle|b', 'copilot|Copilot||chat|b', 'other|אחר|Another one|sparkle');
CAT.snip = O('s1|תנועה|Moving|right||player.move_right()', 's2|חזרה|Repeating|repeat||for i in range(4):\n    move_right()', 's3|תנאי|A condition|question||if score >= 10:\n    win()', 's4|שינוי ערך|Changing a number|minus||health = health - 10', 's5|פונקציה|A function|gear||def add_points(score):\n    return score + 5', 's6|לולאה עד|Loop until|repeat||while not at_goal:\n    step()');
CAT.cables = O('hdmi|HDMI (מסך)|HDMI (screen)|screens', 'usb|USB|USB|plug', 'eth|כבל רשת|Network cable|plug', 'power|כבל חשמל|Power cable|bolt', 'wifi|Wi-Fi|Wi-Fi|wifi', 'audio|שקע אוזניות|Headphone jack|speaker');
CAT.int = [
  ['robots', 'רובוטים', 'Robots', 'robot'], ['ai', 'בינה מלאכותית', 'Artificial intelligence', 'chip'], ['computers', 'מחשבים', 'Computers', 'laptop'], ['coding', 'תכנות', 'Coding', 'code'], ['gamedesign', 'יצירת משחקים', 'Making games', 'gamepad'],
  ['electronics', 'אלקטרוניקה', 'Electronics', 'bolt'], ['drones', 'רחפנים', 'Drones', 'drone'], ['print3d', 'הדפסת תלת־ממד', '3D printing', 'cube'], ['animation', 'אנימציה', 'Animation', 'film'], ['web', 'אתרים ואפליקציות', 'Websites & apps', 'globe'],
  ['video', 'עריכת וידאו', 'Video editing', 'film'], ['photo', 'צילום', 'Photography', 'camera'], ['music', 'מוזיקה', 'Music', 'music'], ['instr', 'נגינה', 'Playing an instrument', 'piano'], ['art', 'ציור', 'Drawing', 'palette'],
  ['comics', 'קומיקס', 'Comics', 'chat'], ['design', 'עיצוב', 'Design', 'palette'], ['space', 'חלל', 'Space', 'rocket'], ['planets', 'כוכבי לכת', 'Planets', 'planet'], ['dinos', 'דינוזאורים', 'Dinosaurs', 'bone'],
  ['animals', 'בעלי חיים', 'Animals', 'paw'], ['ocean', 'ים וחיות ים', 'The ocean', 'fish'], ['nature', 'טבע', 'Nature', 'leaf'], ['weather', 'מזג אוויר', 'Weather', 'cloud'], ['mountains', 'הרים והרי געש', 'Mountains & volcanoes', 'mountain'],
  ['travel', 'מדינות וטיולים', 'Countries & travel', 'globe'], ['cars', 'מכוניות', 'Cars', 'car'], ['trains', 'רכבות', 'Trains', 'train'], ['planes', 'מטוסים', 'Planes', 'plane'], ['ships', 'ספינות', 'Ships', 'ship'],
  ['build', 'בנייה והנדסה', 'Building & engineering', 'building'], ['machines', 'מכונות', 'Machines', 'gear'], ['science', 'מדע', 'Science', 'flask'], ['physics', 'פיזיקה', 'Physics', 'atom'], ['math', 'מתמטיקה', 'Math', 'calc'],
  ['history', 'היסטוריה', 'History', 'scroll'], ['languages', 'שפות', 'Languages', 'chat'], ['books', 'ספרים וסיפורים', 'Books & stories', 'book'], ['movies', 'סרטים', 'Movies', 'film'], ['theater', 'תיאטרון וקסמים', 'Theater & magic', 'sparkle'],
  ['fashion', 'אופנה', 'Fashion', 'shirt'], ['garden', 'גינון', 'Gardening', 'plant'], ['camping', 'טיולים וקמפינג', 'Camping', 'tent'], ['inventions', 'המצאות', 'Inventions', 'bulb'], ['money', 'כסף ועסקים', 'Money & business', 'coin'],
  ['body', 'גוף האדם', 'The human body', 'heart'], ['puzzles', 'חידות ותצפיות', 'Puzzles', 'puzzle'], ['sports', 'ספורט', 'Sports', 'ball'], ['football', 'כדורגל', 'Football', 'soccer'], ['basketball', 'כדורסל', 'Basketball', 'ball'],
  ['swimming', 'שחייה', 'Swimming', 'waves'], ['dance', 'ריקוד', 'Dance', 'music'], ['martial', 'אומנויות לחימה', 'Martial arts', 'trophy'], ['cooking', 'בישול ואפייה', 'Cooking & baking', 'pan'], ['pets', 'חיות מחמד', 'Pets', 'paw'],
  ['cities', 'ערים ומבנים', 'Cities & buildings', 'building'], ['chess', 'שחמט ומשחקי לוח', 'Chess & board games', 'puzzle'], ['lego', 'לגו', 'LEGO', 'cube'], ['safety', 'בטיחות ברשת', 'Online safety', 'lock']
].map(r => ({ id: r[0], n: [r[1], r[2]], ic: r[3], b: 0, code: '' }));

/* the topics a mentor can pick (chips), with the icon used everywhere */
const TOPICS = [['games', 'משחקים', 'Games', 'gamepad'], ['making', 'יצירת משחקים', 'Making games', 'cube'], ['coding', 'תכנות', 'Coding', 'code'], ['devices', 'מחשבים ומכשירים', 'Computers & devices', 'laptop'], ['network', 'רשתות', 'Networks', 'wifi'],
  ['ai', 'AI', 'AI', 'chip'], ['robots', 'רובוטיקה', 'Robotics', 'robot'], ['hobbies', 'תחביבים', 'Hobbies', 'star'], ['learning', 'למידה', 'Learning', 'book'], ['personal', 'היכרות אישית', 'Getting to know you', 'user']];
/* conversation types: each question belongs to one or more of them */
const THEMES = [['e', 'ניסיון קודם', 'Past experience'], ['k', 'ידע והבנה', 'Knowledge'], ['i', 'תחומי עניין', 'Interests'], ['d', 'גילוי', 'Discovery'], ['l', 'למידה', 'Learning'], ['f', 'רעיונות לעתיד', 'Ideas for later']];
const ACTS = [['q', 'שאלות', 'Questions', 'question'], ['ch', 'חידות ואתגרים', 'Puzzles & challenges', 'puzzle'], ['mk', 'יצירה משותפת', 'Making together', 'sparkle']];
const SECT = { games: ['games', 'משחקים', 'Games'], making: ['made', 'מה יצר', 'What I made'], coding: ['code', 'קוד וכלים', 'Code & tools'], devices: ['tech', 'מחשבים ורשתות', 'Computers & networks'], network: ['tech', 'מחשבים ורשתות', 'Computers & networks'],
  ai: ['ai', 'בינה מלאכותית', 'AI'], robots: ['int', 'תחומי עניין', 'Interests'], hobbies: ['int', 'תחומי עניין', 'Interests'], learning: ['learn', 'למידה ורצונות', 'Learning & wishes'], personal: ['me', 'עליי', 'About me'] };
const SECT_ORDER = ['games', 'int', 'made', 'code', 'ai', 'tech', 'learn', 'me'];
/* a short note for the mentor, per topic: what to look for and how to ask (shown behind the "For the mentor" button) */
const TOPIC_HINT = {
  games: ['מחפשים מה הילד באמת עושה במשחק, לא רק שמות. אפשר לבקש שיראה. אל תתקנו, תתעניינו.', 'Look for what the student actually does in a game, not just names. They can show you. Do not correct, be curious.'],
  making: ['המטרה היא להבין מה נוצר בפועל. שאלו "איך עשית את זה?" ואל תניחו שהקוד נכתב על ידו.', 'The goal is to learn what was really made. Ask "how did you do it?" and do not assume they wrote the code.'],
  coding: ['לא בוחנים. "לא מכיר" היא תשובה מצוינת ומקבלת את אותו כבוד כמו "כן".', 'This is not a test. "I do not know it" is a great answer and gets the same respect as "yes".'],
  devices: ['שאלות על חומרה ומכשירים. תמונות עוזרות; אין צורך במונחים מקצועיים.', 'Questions about hardware and devices. Pictures help; no technical words needed.'],
  network: ['מכינים את הקרקע לשיעור על חיבור מכשירים. אל תבקשו כתובות, סיסמאות או פרטי רשת אמיתיים.', 'This prepares a lesson on connecting devices. Never ask for addresses, passwords or real network details.'],
  ai: ['מבררים אם ואיך משתמשים בכלי AI. לא שופטים. אל תבקשו פרטים אישיים או סיסמאות.', 'Find out if and how AI tools are used. No judging. Never ask for personal details or passwords.'],
  robots: ['מגלים אם רובוטים מעניינים ומה בהם. כל תשובה מכוונת שיעור עתידי.', 'Finding out if robots interest them and what about them. Every answer shapes a later lesson.'],
  hobbies: ['מה מעניין. אין תשובה לא נכונה. אפשר לדלג על כל שאלה.', 'What interests them. No wrong answer. Any question can be skipped.'],
  learning: ['איך הילד אוהב ללמוד ומה הוא רוצה ללמוד. התשובות מכוונות את תכנון השיעור.', 'How the student likes to learn and what they want to learn. The answers steer lesson planning.'],
  personal: ['שאלות אישיות, רשות בלבד. אין חובה לענות, ואין לשאול על פרטים רגישים.', 'Personal questions, optional only. No pressure to answer, and never ask for sensitive details.']
};
/* quick communication board (always one tap away). kind: say | pause | end | rephrase | easier | harder | again | other */
const COMM = [['yes', 'כן', 'Yes', 'check'], ['no', 'לא', 'No', 'x'], ['idk', 'לא יודע', 'I do not know', 'question'], ['nu', 'לא הבנתי', 'I did not understand', 'info', 'rephrase'], ['again', 'שוב', 'Again', 'undo', 'again'], ['wait', 'רגע', 'Wait', 'pause'],
  ['help', 'עזרה', 'Help', 'hand'], ['hard', 'קשה לי', 'It is hard', 'down', 'easier'], ['easy', 'קל לי', 'It is easy', 'up', 'harder'], ['idea', 'יש לי רעיון', 'I have an idea', 'bulb'], ['ask', 'אני רוצה לשאול', 'I want to ask', 'chat'], ['show', 'אני רוצה להראות לך', 'I want to show you', 'eye'],
  ['more', 'עוד', 'More', 'plus'], ['enough', 'די', 'Enough', 'minus'], ['break', 'הפסקה', 'A break', 'pause', 'pause'], ['water', 'לשתות', 'A drink', 'waves'], ['wc', 'שירותים', 'Restroom', 'home'], ['dontwant', 'לא רוצה', 'I do not want to', 'x'],
  ['want', 'אני רוצה', 'I want', 'star'], ['like', 'אני אוהב', 'I like', 'heart'], ['dislike', 'לא אוהב', 'I do not like', 'minus'], ['nomem', 'לא זוכר', 'I do not remember', 'question'], ['done', 'סיום', 'I am done', 'flag', 'end'], ['other', 'משהו אחר', 'Something else', 'edit', 'other']];
/* words for the answer board (sentence builder). Grouped; question options are added on top automatically. */
const BOARD = [['people', 'אנשים', 'People', ['אני|I', 'חבר|a friend', 'אבא|Dad', 'אמא|Mum', 'מדריך|a guide', 'אחי|my brother']], ['do', 'פעולות', 'Actions', ['אוהב|like', 'לא אוהב|do not like', 'רוצה|want', 'יודע|know', 'לא יודע|do not know', 'משחק|play', 'בונה|build', 'יוצר|make', 'צופה|watch', 'מנסה|try', 'מחפש|look for']],
  ['things', 'דברים', 'Things', ['משחקים|games', 'קוד|code', 'רובוטים|robots', 'מחשב|a computer', 'סרטונים|videos', 'חלל|space', 'מכוניות|cars', 'בעלי חיים|animals', 'מוזיקה|music', 'ציור|drawing']], ['links', 'מילים', 'Words', ['עם|with', 'לבד|alone', 'ו|and', 'לא|not', 'הרבה|a lot', 'קצת|a little', 'עוד|more', 'מאוד|very']]];
const MKCOL = ['#13a068', '#3a7bd5', '#e0663a', '#8e5cd9', '#d6477a', '#0f9fb0', '#c79a12', '#5d7ad9'];
