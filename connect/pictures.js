'use strict';
/* Built-in photos by catalog or question family. An ID can mean different things
   in different questions (for example, LEGO games and physical LEGO bricks).
   Every file and its license are listed in pictures/CREDITS.md. */
const PICTURES = {
  devices: 'laptop desktop tablet phone console',
  games: { chessapp: 'chess', minecraft: 'minecraft', roblox: 'roblox', fortnite: 'fortnite' },
  tools: { scratch: 'scratch', godot: 'godot', robloxstudio: 'robloxstudio', unity: 'unity', vscode: 'vscode.png', gdevelop: 'gdevelop.png' },
  mc_rsmade: { farm: 'mc_rsmade-farm' },
  rb_genre: { obby: 'rb_genre-obby', tycoon: 'rb_genre-tycoon' },
  np_do: { sell: 'np_do-sell' },
  genres: { race: 'race', sport: 'football', adventure: 'adventure', puzzle: 'puzzles', strategy: 'chess', survive: 'survive', farm: 'farm' },
  cables: 'hdmi usb eth power wifi audio',
  int: 'robots ai computers coding electronics drones print3d animation web video photo music instr art comics design space planets dinos animals ocean nature weather mountains travel cars trains planes ships build machines science physics math history languages books movies theater fashion garden camping inventions money body puzzles sports football basketball swimming dance martial cooking pets cities chess lego safety',
  dv_do: { play: 'console', make: 'godot', code: 'coding', draw: 'art' },
  dv_watch: { games: 'console', science: 'science', anim: 'animation', music: 'music' },
  in_art: { draw: 'comics', paint: 'art', comic: 'comics', anim: 'animation', photo: 'photo' },
  in_animals: { pets: 'pets', wild: 'wild', sea: 'ocean', dino: 'dinos' },
  in_music: { play: 'instr', make: 'music' },
  in_nature: { plants: 'nature', weather: 'weather', volc: 'volc', hike: 'adventure', garden: 'garden' },
  in_science: { exp: 'science', chem: 'science', body: 'body', num: 'math', inv: 'inventions' },
  in_space: { planets: 'planets', rockets: 'space', astro: 'astro', stars: 'stars', station: 'station', moon: 'moon' },
  in_vehicles: { fast: 'race' },
  in_robots: { factory: 'robots', build: 'solder' },
};
for (const [group, options] of Object.entries(PICTURES)) {
  if (typeof options === 'string') PICTURES[group] = Object.fromEntries(options.split(' ').map(id => [id, id]));
}
PICTURES.int.gamedesign = 'godot';
const pictureOf = (group, id) => {
  const key = PICTURES[group]?.[id];
  return typeof key === 'string' ? 'pictures/' + key + (key.endsWith('.png') ? '' : '.webp') : null;
};
const PICTURE_FILES = [...new Set(Object.entries(PICTURES).flatMap(([group, options]) =>
  Object.keys(options).map(id => pictureOf(group, id))))];

const SCREENSHOT_CREDITS = {
  vscode: { author: 'Microsoft Corporation', source: 'https://github.com/microsoft/vscode-docs-archive/blob/master/docs/getstarted/images/userinterface/hero.png', license: 'CC BY 3.0 US', licenseURL: 'https://creativecommons.org/licenses/by/3.0/us/' },
  gdevelop: { author: 'GDevelop documentation contributors', source: 'https://github.com/GDevelopApp/GDevelop-documentation/blob/main/docs/gdevelop5/interface/Project-Workspace.png', license: 'CC BY-SA 4.0', licenseURL: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  'minecraft': {
    author: "Minecraft Wiki on Fandom",
    source: "https://minecraft.fandom.com/wiki/Gameplay",
  },
  'roblox': {
    author: "MobileMatters",
    source: "https://mobilematters.gg/guides/roblox/roblox-brookhaven-rp-girl-codes",
  },
  'fortnite': {
    author: "CHIP Online",
    source: "https://www.chip.com.tr/haber/2020-oynayabileceginiz-en-iyi-10-bedava-pc-oyunu_89295.html",
  },
  'robloxstudio': {
    author: "Roblox Newsroom",
    source: "https://about.roblox.com/tr/newsroom/2026/07/roblox-studio-fidelity-creator-interviews-twin-atlas-fluorlite-maximillian-ecos",
  },
  'unity': {
    author: "JeffsDevInfo on Medium",
    source: "https://medium.com/%40jeffsdevinfo/more-productive-editor-layout-in-unity-314aba7469e5",
  },
  'mc_rsmade-farm': {
    author: "WIN.gg",
    source: "https://win.gg/news/heres-how-to-build-an-automatic-sugarcane-farm-in-minecraft/",
  },
  'rb_genre-obby': {
    author: "Roblox / Needoh ASMR OBBY",
    source: "https://www.roblox.com/th/games/121996561295842/Needoh-ASMR-OBBY",
  },
  'rb_genre-tycoon': {
    author: "Roblox / Build A Factory Tycoon",
    source: "https://www.roblox.com/games/99882939762109/Build-A-Factory-Tycoon",
  },
  'np_do-sell': {
    author: "PlatPrices / Who Needs a Hero?",
    source: "https://platprices.com/game/145671-who-needs-a-hero",
  },
  godot: {
    author: 'Godot Engine',
    source: 'https://github.com/godotengine/godot-design/blob/master/screenshots/editor_tps_demo_1920x1080.jpg',
    license: 'CC BY 4.0',
    licenseURL: 'https://creativecommons.org/licenses/by/4.0/',
  },
  scratch: {
    author: 'ScodexPerson / Scratch Wiki',
    source: 'https://en.scratch-wiki.info/wiki/File:Scratch_3.0_Program.png',
    license: 'CC BY-SA 4.0',
    licenseURL: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
};

const SCREENSHOT_FILES = new Set(Object.keys(SCREENSHOT_CREDITS).map(key => pictureOf('tools', key) || pictureOf('games', key) || 'pictures/' + key + '.webp'));
