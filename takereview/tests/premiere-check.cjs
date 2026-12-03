// Round trip with Premiere, with this script playing the Premiere panel's part over the same local bridge.
// node tests/premiere-check.cjs <media folder> <out folder>
const { _electron: electron } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const media = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]); fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'tr-pr-'));
  const app = await electron.launch({ executablePath: require(path.join(__dirname, '..', 'node_modules', 'electron')), args: [path.join(__dirname, '..')], env: { ...process.env, TAKEREVIEW_FAKE: '1', TAKEREVIEW_USER_DATA: ud } });
  const win = await app.firstWindow(); await win.setViewportSize({ width: 1366, height: 860 });
  const errs = []; win.on('pageerror', e => errs.push(e.message));
  const shot = async n => { await sleep(400); await win.screenshot({ path: path.join(out, n + '.png') }); console.log('shot', n); };
  await win.waitForFunction(() => E.state === 'ready' && S.media, null, { timeout: 30000 });
  let base = null;
  for (const p of [47821, 47822, 47823, 47824, 47825]) { try { const j = await (await fetch(`http://127.0.0.1:${p}/bridge`)).json(); if (j.app === 'TakeReview') { base = `http://127.0.0.1:${p}`; break; } } catch (e) { } }
  if (!base) throw new Error('bridge not found');
  const post = async (r, b) => (await fetch(base + r, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).json();
  // the "panel" keeps polling like the real one
  let polling = true, imported = [];
  (async () => { while (polling) { try { const st = await (await fetch(base + '/bridge')).json();
      for (const p of st.pending) { const ex = await post('/bridge/export', { video_id: p.id }); imported.push(ex); await post('/bridge/done', { video_id: p.id, ok: true, message: `${ex.reshoot} re-shoot marker` }); } } catch (e) { } await sleep(1000); } })();
  // 1. clips selected in a Premiere bin arrive as a new video, and the window comes to the front
  const files = fs.readdirSync(media).filter(n => /\.(mp4|mov|wav)$/i.test(n) && !/broken/.test(n)).map(n => path.join(media, n));
  await post('/bridge/send', { name: 'Spring promo · bin A', paths: files });
  await win.waitForFunction(() => V && V.video.title === 'Spring promo · bin A', null, { timeout: 15000 });
  await shot('20-arrived-from-premiere');
  await win.waitForFunction(n => V && V.files.length === n && V.files.every(f => f.status === 'done'), files.length, { timeout: 120000 });
  await sleep(1500);
  for (let i = 0; i < 3; i++) { await win.keyboard.press('a'); await sleep(500); }
  await win.keyboard.press('s'); await sleep(500);
  await shot('21-premiere-badge');
  // 2. send back: some lines are still open, so it asks first
  await win.click('#hPr'); await sleep(500); await shot('22-send-confirm');
  await win.click('#mOk');
  await win.waitForFunction(() => document.querySelector('#toastText').textContent.startsWith('In Premiere'), null, { timeout: 15000 });
  await shot('23-in-premiere');
  if (!imported.length || !fs.existsSync(imported[0].path)) throw new Error('the panel got no sequence file');
  console.log('sequence', imported[0].sequence, imported[0].kept, 'kept', imported[0].reshoot, 'reshoot');
  // 3. without the panel: the connect dialog
  polling = false; await sleep(7000);
  await win.click('#hPr'); await sleep(400); if (await win.$('#mOk')) { await win.click('#mOk'); } await sleep(600); await shot('24-connect-premiere');
  await win.keyboard.press('Escape'); await sleep(300);
  await win.click('#openSettings'); await win.click('[data-tab=premiere]'); await sleep(400); await shot('25-settings-premiere');
  console.log('errors', JSON.stringify(errs));
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
