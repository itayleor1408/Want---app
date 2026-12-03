'use strict';
// Starts the built app (dist/win-unpacked/TakeReview.exe) with the fake speech model, adds real media
// through the window exactly like a drop does, waits for transcripts, and saves a screenshot.
// node tests/packaged-smoke.cjs <media folder>
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process'), assert = require('assert/strict');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const media = path.resolve(process.argv[2]);
const expected = fs.readdirSync(media).filter(n => /\.(mp4|mov|wav)$/i.test(n) && n !== 'broken.mp4').length;
const exe = path.resolve(__dirname, '../dist/win-unpacked/TakeReview.exe');
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'tr-packaged-'));
let proc, ws, id = 0; const pending = new Map();
const cdp = (method, params = {}) => new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params })); });
async function ev(expression) { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; }
async function wait(expr, label, secs = 60) { for (let i = 0; i < secs * 5; i++) { try { if (await ev(expr)) return; } catch { } await sleep(200); } throw new Error('Timeout: ' + label + '\n' + await ev('JSON.stringify({E, S: {files: S.files, engine: S.engine, prep: S.prep}})').catch(() => '')); }
(async () => {
  try {
    const env = { ...process.env, TAKEREVIEW_FAKE: '1', TAKEREVIEW_USER_DATA: ud }; delete env.ELECTRON_RUN_AS_NODE;
    proc = spawn(exe, ['--remote-debugging-port=19431'], { env, windowsHide: true, stdio: 'ignore' });
    let target;
    for (let i = 0; i < 150 && !target; i++) { try { target = (await (await fetch('http://127.0.0.1:19431/json/list')).json()).find(t => t.type === 'page'); } catch { } if (!target) await sleep(200); }
    assert.ok(target, 'window did not open');
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } };
    await wait('window.desktop && E.state === "ready" && !!S.media', 'bundled engine started', 60);
    const info = await ev('window.desktop.info()');
    assert.ok(fs.existsSync(path.resolve(__dirname, '../dist/win-unpacked/resources/TakeReview-Premiere.ccx')), 'the Premiere panel is not in the installer');
    assert.equal(info.version, require('../package.json').version); assert.equal(info.packaged, true);
    await ev(`addPaths(null, ${JSON.stringify([media])})`);
    await wait(`V && V.files.length === ${expected} && V.files.every(f => f.status === "done") && V.files.every(f => f.proxy_status !== "queued" && f.proxy_status !== "making") && V.lines.length > 0`, 'recordings transcribed into one video', 180);
    const files = await ev('V.files');
    for (const f of files) assert.notEqual(f.proxy_status, 'error', f.name);
    const multi = await ev('V.lines.filter(l => l.takes.length > 1).length');
    assert.ok(multi > 0, 'repeated lines were not grouped');
    await ev('selectLine(V.lines.find(l => l.takes.length > 1).id)'); await sleep(1500);
    const out = await cdp('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(path.resolve(__dirname, 'out'), { recursive: true });
    fs.writeFileSync(path.resolve(__dirname, 'out', 'packaged-app.png'), Buffer.from(out.data, 'base64'));
    console.log(`PACKAGED PASS: v${info.version}, bundled engine, ${files.length} recordings in one video, ${multi} lines with several takes.`);
  } catch (e) { console.error(e); process.exitCode = 1; }
  finally { try { ws && ws.close(); } catch { } if (proc) spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F']); }
})();
