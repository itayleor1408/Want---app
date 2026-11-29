'use strict';
/* Built-in photos by catalog or question family. An ID can mean different things
   in different questions (for example, LEGO games and physical LEGO bricks).
   Every file and its license are listed in pictures/CREDITS.md. */
const PICTURES = {
  devices: 'laptop desktop tablet phone console',
  games: { chessapp: 'chess' },
  tools: { scratch: 'scratch', godot: 'godot', vscode: 'vscode.png', gdevelop: 'gdevelop.png' },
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

const SCREENSHOT_FILES = new Set(Object.keys(SCREENSHOT_CREDITS).map(id => pictureOf('tools', id)));
