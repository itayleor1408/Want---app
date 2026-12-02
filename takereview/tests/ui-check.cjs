// Drives the real desktop window (dev mode, fake speech engine) through a full review session and
// saves screenshots of every state, in the dark and light themes.
// node tests/ui-check.cjs <media folder> <out folder>
const { _electron: electron } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const media = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]);
fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'tr-ui-'));
  const app = await electron.launch({ executablePath: require(path.join(__dirname, '..', 'node_modules', 'electron')), args: [path.join(__dirname, '..')],
    env: { ...process.env, TAKEREVIEW_FAKE: '1', TAKEREVIEW_FAKE_DOWNLOAD: process.env.FAKE_DL || '8', TAKEREVIEW_USER_DATA: ud } });
  const win = await app.firstWindow();
  await win.setViewportSize({ width: 1366, height: 860 });
  const errs = []; win.on('pageerror', e => errs.push(e.message)); win.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const shot = async n => { await sleep(350); await win.screenshot({ path: path.join(out, n + '.png') }); console.log('shot', n); };
  const files = fs.readdirSync(media).filter(n => /\.(mp4|mov|wav)$/i.test(n) && !/broken/.test(n)).sort();
  const until = (fn, arg, t = 60000) => win.waitForFunction(fn, arg, { timeout: t });

  await win.waitForSelector('#setupCard', { timeout: 20000 }); await sleep(1500); await shot('01-start-first-run');
  await win.evaluate(p => addPaths(null, [p]), path.join(media, files[0]));
  await sleep(1500); await shot('02-new-video-listening');
  await until(() => V && V.files.length === 1 && V.files[0].status === 'done' && V.lines.length);
  await sleep(800); await shot('03-first-recording-done');
  await win.evaluate(p => addPaths(cur.vid, [p]), media);
  await sleep(1200); await win.keyboard.press('Escape');
  await until(() => S.videos.some(v => v.working && v.eta != null), null, 20000).catch(() => {}); await shot('04-adding-more');
  await until(n => V && V.files.length === n && V.files.every(f => f.status === 'done' && f.proxy_status !== 'queued' && f.proxy_status !== 'making'), files.length, 120000);
  await sleep(1500); await win.keyboard.press('Escape');
  // the line with the most takes
  await win.evaluate(() => { const l = [...V.lines].filter(x => x.kind === 'line').sort((a, b) => b.takes.length - a.takes.length)[0]; selectLine(l.id); });
  await sleep(600); await shot('05-review-many-takes');
  await win.keyboard.press('ArrowRight'); await sleep(1200); await shot('06-second-take-playing');
  await win.keyboard.press('a'); await sleep(900); await shot('07-after-keep-next-line');
  const before = await win.evaluate(() => counts().kept);
  await win.keyboard.press('Control+z'); await sleep(900);
  if (await win.evaluate(() => counts().kept) !== before - 1) throw new Error('undo did not restore the line');
  await win.keyboard.press('a'); await sleep(700);
  if (await win.evaluate(() => counts().q)){ await win.click('[data-filter=q]'); await sleep(600); await shot('08-question'); await win.click('[data-filter=all]'); }
  await win.keyboard.press('s'); await sleep(700);
  await win.click('#asidesH').catch(() => {}); await sleep(400); await shot('09-reshoot-and-asides');
  await win.click('#hFiles'); await sleep(600); await shot('10-recordings'); await win.keyboard.press('Escape');
  // organise: group + a second, empty video
  await win.evaluate(async () => { const g = await api('create_group', 'Client: Spring campaign'); await api('move_video', cur.vid, g); await poke(); });
  await win.click('#newVideo'); await sleep(800); await shot('11-sidebar-group-and-empty-video');
  await win.evaluate(() => openVideo(S.videos.find(v => v.files).id)); await sleep(1000);
  await win.click('#speed'); await sleep(300); await shot('12-speed-menu'); await win.keyboard.press('Escape');
  await win.click('#tCopy'); await win.click('#tSide'); await sleep(150); await shot('13a-collapsing-mid-animation'); await sleep(500); await shot('13-focus-mode');
  await win.click('#tCopy'); await win.click('#tSide'); await sleep(600);
  // drag the panel edges like an editing app
  const drag = async (sel, dx) => { const b = await win.locator(sel).boundingBox(); await win.mouse.move(b.x + b.width / 2, b.y + 200); await win.mouse.down(); await win.mouse.move(b.x + b.width / 2 + dx, b.y + 200, { steps: 8 }); await win.mouse.up(); };
  await drag('#rzSide', 60); await drag('#rzCopy', -110); await sleep(300); await shot('13b-resized-panels');
  await win.click('#pFs'); await sleep(900); await shot('13c-video-full-screen');
  await win.keyboard.press('ArrowRight'); await sleep(600); await shot('13d-full-screen-next-take');
  await win.evaluate(() => document.exitFullscreen()); await sleep(500);
  // light theme
  await win.evaluate(async () => { settings = await api('save_settings', { theme: 'light' }); applyLook(settings); });
  await sleep(600); await shot('14-light-review');
  await win.click('#openSettings'); await sleep(500); await shot('15-light-settings');
  await win.keyboard.press('Escape');
  await win.evaluate(() => openVideo(null)); await sleep(700); await shot('16-light-start');
  await win.evaluate(async () => { settings = await api('save_settings', { theme: 'dark' }); applyLook(settings); });
  console.log('errors', JSON.stringify(errs));
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
