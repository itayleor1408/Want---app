// Drives the real desktop window (dev mode, fake speech engine) and saves screenshots of every state.
// node tests/ui-check.cjs <media folder> <out folder>
const { _electron: electron } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const media = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]);
fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'tr-ui-'));
  const app = await electron.launch({ executablePath: require(path.join(__dirname, '..', 'node_modules', 'electron')), args: [path.join(__dirname, '..')], env: { ...process.env, TAKEREVIEW_FAKE: '1', TAKEREVIEW_FAKE_DOWNLOAD: process.env.FAKE_DL || '10', TAKEREVIEW_USER_DATA: ud } });
  const win = await app.firstWindow();
  await win.setViewportSize({ width: 1366, height: 860 });
  const errs = []; win.on('pageerror', e => errs.push(e.message)); win.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const shot = async n => { await win.screenshot({ path: path.join(out, n + '.png') }); console.log('shot', n); };
  await sleep(400); await shot('0-starting');
  await win.waitForSelector('#setupCard', { timeout: 20000 }); await sleep(1600); await shot('1-first-run');
  await win.evaluate(p => addPaths([p]), media);
  await sleep(1500); await shot('2-added-during-setup');
  await win.keyboard.press('Escape');
  await win.waitForFunction(() => S.prep && S.prep.stage === 'ready', null, { timeout: 30000 });
  await sleep(2500); await shot('3-transcribing');
  await win.waitForFunction(() => S.files.length && S.files.every(f => f.status === 'done' || f.status === 'error'), null, { timeout: 60000 });
  await win.waitForFunction(() => S.files.every(f => ['ready', 'not_needed', 'error'].includes(f.proxy_status)), null, { timeout: 60000 });
  await sleep(1200);
  await win.click('.file >> nth=1'); await sleep(800);
  await win.click('.w >> nth=6'); await sleep(1200); await shot('4-playing');
  await win.click('.file >> nth=0'); await sleep(900); await shot('5-iphone-hevc');
  await win.click('.file >> nth=2'); await sleep(900); await shot('6-audio');
  await win.click('#openSettings'); await sleep(500); await shot('7-settings-look');
  await win.click('[data-tab=speech]'); await sleep(300); await shot('8-settings-speech');
  await win.click('[data-tab=app]'); await sleep(400); await shot('9-settings-app');
  await win.click('[data-tab=log]'); await sleep(600); await shot('10-settings-log');
  await win.keyboard.press('Escape'); await sleep(300);
  // engine crash -> restart
  require('child_process').spawnSync('pkill', ['-f', 'engine/engine.py']);
  await sleep(500); await shot('11-engine-restarting');
  await win.waitForFunction(() => E.state === 'ready' && S.files.length, null, { timeout: 20000 }); await sleep(1200); await shot('12-engine-back');
  console.log('errors', JSON.stringify(errs));
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
