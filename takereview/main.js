'use strict';
// TakeReview desktop shell: owns the window, starts the local engine, native dialogs, and app updates.
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path'), fs = require('fs'), { spawn, spawnSync } = require('child_process'), readline = require('readline');

if (process.env.TAKEREVIEW_USER_DATA) app.setPath('userData', process.env.TAKEREVIEW_USER_DATA);
const UD = () => app.getPath('userData');
const LOG = () => path.join(UD(), 'logs', 'shell.log');
function log(...a) {
  const line = new Date().toISOString() + ' ' + a.map(x => x && x.stack ? x.stack : String(x)).join(' ') + '\n';
  try { fs.mkdirSync(path.dirname(LOG()), { recursive: true }); fs.appendFileSync(LOG(), line); } catch { }
  if (process.env.TAKEREVIEW_LOG_STDOUT) process.stdout.write(line);
}
process.on('uncaughtException', e => log('uncaught', e));
process.on('unhandledRejection', e => log('unhandled', e));
log('start', app.getVersion(), process.platform, 'electron', process.versions.electron);
if (!app.requestSingleInstanceLock()) { app.quit(); }

// If the graphics driver crashed the window last time, start without hardware acceleration.
const SHELL_SETTINGS = () => path.join(UD(), 'shell.json');
const readShell = () => { try { return JSON.parse(fs.readFileSync(SHELL_SETTINGS(), 'utf8')); } catch { return {}; } };
const writeShell = p => { try { fs.mkdirSync(UD(), { recursive: true }); fs.writeFileSync(SHELL_SETTINGS(), JSON.stringify({ ...readShell(), ...p })); } catch (e) { log(e); } };
if (readShell().noGpu) app.disableHardwareAcceleration();
app.on('child-process-gone', (_e, d) => {
  log('child gone', d.type, d.reason, d.exitCode);
  if (d.type === 'GPU' && d.reason !== 'clean-exit' && !readShell().noGpu) { writeShell({ noGpu: true }); app.relaunch(); app.exit(0); }
});

let win = null, updater = null, quitting = false;
const send = (ch, data) => { if (win && !win.isDestroyed()) win.webContents.send(ch, data); };

/* ---------- engine ---------- */
const engine = { proc: null, port: 0, token: '', state: 'starting', error: '', tail: [], restarts: 0, version: '' };
function engineCommand() {
  if (app.isPackaged) {
    const exe = path.join(process.resourcesPath, 'engine', process.platform === 'win32' ? 'takereview-engine.exe' : 'takereview-engine');
    return [exe, []];
  }
  const py = process.env.TAKEREVIEW_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  return [py, [path.join(__dirname, 'engine', 'engine.py')]];
}
function setEngine(state, extra = {}) { Object.assign(engine, { state }, extra); send('engine', publicEngine()); }
const publicEngine = () => ({ state: engine.state, port: engine.port, token: engine.token, error: engine.error, version: engine.version });

function startEngine() {
  const [cmd, args] = engineCommand();
  log('engine start', cmd, args.join(' '));
  setEngine('starting', { error: '' });
  let proc;
  try {
    proc = spawn(cmd, args, {
      windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, TAKEREVIEW_HOME: UD(), TAKEREVIEW_PARENT_PID: String(process.pid), PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1' }
    });
  } catch (e) { return engineFailed(String(e.message || e)); }
  engine.proc = proc; engine.tail = [];
  readline.createInterface({ input: proc.stdout }).on('line', line => {
    try {
      const m = JSON.parse(line);
      if (m.ready) { engine.restarts = 0; setEngine('ready', { port: m.port, token: m.token, version: m.version }); log('engine ready on', m.port); }
    } catch { }
  });
  readline.createInterface({ input: proc.stderr }).on('line', line => { engine.tail.push(line); if (engine.tail.length > 40) engine.tail.shift(); });
  proc.on('error', e => { log('engine error', e); engineFailed(e.code === 'ENOENT' ? 'The engine files are missing. Reinstall TakeReview.' : String(e.message || e)); });
  proc.on('exit', (code, sig) => {
    log('engine exit', code, sig, '\n' + engine.tail.slice(-15).join('\n'));
    if (engine.proc !== proc) return;
    engine.proc = null;
    if (quitting) return;
    if (engine.restarts < 3) { engine.restarts++; setEngine('restarting'); setTimeout(startEngine, 800 * engine.restarts); }
    else engineFailed(engine.tail.slice(-8).join('\n') || `The engine stopped (code ${code}).`);
  });
}
function engineFailed(msg) { setEngine('failed', { error: msg }); }
function stopEngine() {
  const p = engine.proc; engine.proc = null;
  if (!p) return;
  // Kill the whole tree so no ffmpeg is left running, and the installer can replace the files on update.
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true });
  else { try { p.kill('SIGTERM'); } catch { } }
}

/* ---------- window ---------- */
const OVERLAY = dark => ({ color: '#00000000', symbolColor: dark ? '#A3A9B8' : '#4B5262', height: 44 });
function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 980, minHeight: 640, backgroundColor: '#0E0F13', show: false,
    title: 'TakeReview', icon: path.join(__dirname, 'build', 'icon.png'),
    titleBarStyle: 'hidden', titleBarOverlay: OVERLAY(true),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false }
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  const reveal = () => { if (win && !win.isDestroyed() && !win.isVisible()) { win.show(); win.focus(); } };
  win.once('ready-to-show', reveal);
  setTimeout(reveal, 2500);
  win.on('maximize', () => send('win', { max: true })); win.on('unmaximize', () => send('win', { max: false }));
  win.webContents.on('render-process-gone', (_e, d) => { log('renderer gone', d.reason); if (d.reason !== 'clean-exit' && win && !win.isDestroyed()) win.reload(); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', e => e.preventDefault());
  // Ctrl+R / F5 reload and Ctrl+Shift+I stay off in the installed app; zoom stays on (Ctrl +/-).
  win.webContents.on('before-input-event', (e, i) => {
    if (!app.isPackaged) return;
    const k = (i.key || '').toLowerCase();
    if ((i.control && (k === 'r' || (i.shift && k === 'i'))) || k === 'f5') e.preventDefault();
  });
}

app.on('second-instance', () => { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.whenReady().then(() => { startEngine(); createWindow(); setupUpdater(); });
app.on('before-quit', () => { quitting = true; stopEngine(); });
app.on('window-all-closed', () => app.quit());

/* ---------- bridge for the window ---------- */
const MEDIA = ['mp4', 'mov', 'mkv', 'm4v', 'avi', 'webm', 'mts', 'wav', 'mp3', 'm4a', 'aac', 'flac', 'ogg', 'opus'];
ipcMain.handle('engine:get', () => publicEngine());
ipcMain.handle('engine:restart', () => { engine.restarts = 0; stopEngine(); startEngine(); });
ipcMain.handle('pick:files', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Add recordings', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Video and audio', extensions: MEDIA }, { name: 'All files', extensions: ['*'] }] });
  return r.canceled ? [] : r.filePaths;
});
ipcMain.handle('pick:folder', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Add a folder of recordings', properties: ['openDirectory', 'multiSelections'] });
  return r.canceled ? [] : r.filePaths;
});
ipcMain.handle('file:show', (_e, p) => { if (typeof p === 'string' && path.isAbsolute(p)) shell.showItemInFolder(p); });
ipcMain.handle('folder:open', (_e, p) => { if (typeof p === 'string' && path.isAbsolute(p)) return shell.openPath(p); });
ipcMain.handle('app:info', () => ({ version: app.getVersion(), packaged: app.isPackaged, platform: process.platform, logDir: path.join(UD(), 'logs') }));
ipcMain.handle('theme:set', (_e, dark) => { try { win.setTitleBarOverlay(OVERLAY(dark)); } catch { } });
// Premiere Pro panel: Creative Cloud installs a .ccx when it is opened.
const panelFile = () => app.isPackaged ? path.join(process.resourcesPath, 'TakeReview-Premiere.ccx') : path.join(__dirname, 'dist-panel', 'TakeReview-Premiere.ccx');
ipcMain.handle('premiere:install', async () => {
  const f = panelFile();
  if (!fs.existsSync(f)) return 'The Premiere panel file is missing. Reinstall TakeReview.';
  return shell.openPath(f);      // '' on success, else the reason
});
ipcMain.handle('win:focus', () => {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  // Windows only lets a background app take focus briefly: flash on top, then back to normal.
  win.setAlwaysOnTop(true); win.show(); win.focus(); setTimeout(() => { try { win.setAlwaysOnTop(false); } catch { } }, 400);
});
ipcMain.handle('shell:log', () => { try { return fs.readFileSync(LOG(), 'utf8').split('\n').slice(-120).join('\n'); } catch { return ''; } });

/* ---------- updates (same flow as PC Cleanup) ---------- */
let updState = { s: 'idle' };
const upd = s => { updState = s; send('upd', s); };
function setupUpdater() {
  if (!app.isPackaged) { upd({ s: 'dev' }); return; }
  try {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.logger = { info: m => log('upd', m), warn: m => log('upd warn', m), error: m => log('upd error', m), debug() { } };
    autoUpdater.autoDownload = true; autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on('checking-for-update', () => upd({ s: 'checking' }));
    autoUpdater.on('update-available', i => upd({ s: 'available', v: i.version }));
    autoUpdater.on('download-progress', p => upd({ s: 'progress', p: Math.round(p.percent), v: updState.v }));
    autoUpdater.on('update-downloaded', i => upd({ s: 'ready', v: i.version }));
    autoUpdater.on('update-not-available', () => upd({ s: 'none', at: Date.now() }));
    autoUpdater.on('error', e => upd({ s: 'error', m: String(e && e.message || e).split('\n')[0] }));
    updater = autoUpdater;
    setTimeout(() => autoUpdater.checkForUpdates().catch(() => { }), 4000);
    setInterval(() => autoUpdater.checkForUpdates().catch(() => { }), 4 * 3600 * 1000);
  } catch (e) { log('updater', e); }
}
ipcMain.handle('upd:get', () => updState);
ipcMain.handle('upd:check', async () => { if (!updater) { upd({ s: 'dev' }); return; } try { await updater.checkForUpdates(); } catch (e) { upd({ s: 'error', m: String(e.message || e) }); } });
ipcMain.handle('upd:install', () => { if (!updater) return; quitting = true; stopEngine(); setImmediate(() => updater.quitAndInstall(true, true)); });
