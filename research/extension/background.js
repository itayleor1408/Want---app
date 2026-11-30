// Research. Save: keeps an inbox of saved ads and pages. Research (the web app) pulls the inbox when it opens, then clears it.
// Nothing leaves this browser: the inbox lives in chrome.storage.local and is only readable by the extension and by the Research page you allow in manifest.json.
let queue = Promise.resolve();
const lock = f => (queue = queue.then(f, f));
const read = async () => (await chrome.storage.local.get({ inbox: [] })).inbox;
const write = async inbox => { await chrome.storage.local.set({ inbox }); chrome.action.setBadgeBackgroundColor({ color: '#13a068' }); chrome.action.setBadgeText({ text: inbox.length ? String(inbox.length) : '' }) };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const adIdOf = u => { try { return new URL(u).searchParams.get('id') || '' } catch (e) { return '' } };

const save = item => lock(async () => { // one entry per ad: saving the same ad again updates it instead of adding another
  const box = await read(), dup = box.find(x => (item.adId && x.adId === item.adId) || (x.url && x.url === item.url));
  if (dup) { Object.assign(dup, Object.fromEntries(Object.entries(item).filter(([k, v]) => v && !['id', 'created', 'note', 'tags', 'rating'].includes(k)))); await write(box); return { id: dup.id, dup: true, item: dup } }
  const it = Object.assign({ id: uid(), created: Date.now(), note: '', tags: [], rating: 0, ts: null }, item); box.push(it); await write(box); return { id: it.id, dup: false, item: it };
});
const update = (id, patch) => lock(async () => { const box = await read(), it = box.find(x => x.id === id); if (!it) return { ok: false }; Object.assign(it, patch); await write(box); return { ok: true, item: it } });
const ack = ids => lock(async () => { const box = (await read()).filter(x => !ids.includes(x.id)); await write(box); return { ok: true, left: box.length } });
async function fetchImg(url) { // the ad's own picture (narrow host access to Meta's image servers), shrunk to 1100px
  const blob = await (await fetch(url)).blob(), bmp = await createImageBitmap(blob), sc = Math.min(1, 1100 / Math.max(bmp.width, bmp.height)), c = new OffscreenCanvas(Math.max(1, Math.round(bmp.width * sc)), Math.max(1, Math.round(bmp.height * sc))), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  const out = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: .85 })).arrayBuffer()); let s = ''; for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode.apply(null, out.subarray(i, i + 8192)); return 'data:image/jpeg;base64,' + btoa(s);
}
const shot = tab => chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });

async function saveTab(tab, extra = {}) { // the current page, its selected text and a screenshot
  let sel = ''; try { sel = (await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => String(getSelection()) }))[0].result.trim() } catch (e) { }
  let s = ''; try { s = await shot(tab) } catch (e) { }
  const url = extra.url || tab.url, id = adIdOf(url);
  return save({ url, adId: /facebook\.com\/ads\/library/.test(url) ? id : '', title: tab.title || '', text: extra.text ?? sel, note: '', shot: s, page: tab.url });
}
const PREFS = { tools: ['pen', 'highlighter', 'arrow', 'box'], colors: ['#ff3b30', '#ffcc00', '#13a068', '#ffffff'], size: 4, card: ['rate', 'tags', 'moment', 'draw'], tags: 'hook, cta, offer, ugc, strong open', appUrl: '' };
const getPrefs = async () => Object.assign({}, PREFS, (await chrome.storage.local.get({ prefs: {} })).prefs, await chrome.storage.local.get({ tags: PREFS.tags, appUrl: '' }));
async function captureDraw(tab) { // a screenshot of the visible page, drawn on in place, then saved
  const s = await shot(tab); await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['editor.js'] });
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: (src, p) => window.__researchEditor(src, p), args: [s, await getPrefs()] });
  if (!result) return { cancelled: true }; const url = tab.url, id = adIdOf(url);
  return save({ url, adId: /facebook\.com\/ads\/library/.test(url) ? id : '', title: tab.title || '', text: '', note: '', shot: result.drawn ? '' : s, drawn: result.drawn || '', page: tab.url });
}
async function flash(ok) { chrome.action.setBadgeText({ text: ok ? '✓' : '!' }); setTimeout(async () => write(await read()), 1400) }

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  (async () => {
    if (m.op === 'save') return save(m.item);
    if (m.op === 'update') return update(m.id, m.patch);
    if (m.op === 'list') return { items: await read() };
    if (m.op === 'ack') return ack(m.ids || []);
    if (m.op === 'img') { try { return { shot: await fetchImg(m.url) } } catch (e) { return { shot: '' } } }
    if (m.op === 'saveTab') { const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }); const r = await saveTab(tab); flash(true); return r }
    if (m.ext && m.op === 'ping') return { ok: true, version: chrome.runtime.getManifest().version, waiting: (await read()).length };
    if (m.ext && m.op === 'appUrl') { if (m.url) await chrome.storage.local.set({ appUrl: m.url }); return { ok: true } }
    if (m.op === 'options') return getPrefs();
    if (m.op === 'captureDraw') { const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }); const r = await captureDraw(tab); if (!r.cancelled) flash(true); return r }
  })().then(reply, e => reply({ error: String(e) })); return true;
});
// Research (the web app) asks for the inbox. Only the pages listed in manifest.json can reach this.
chrome.runtime.onMessageExternal.addListener((m, sender, reply) => {
  (async () => {
    if (m.op === 'ping') return { ok: true, version: chrome.runtime.getManifest().version, waiting: (await read()).length };
    if (m.op === 'list') return { items: await read() };
    if (m.op === 'ack') return ack(m.ids || []);
    if (m.op === 'appUrl') { if (m.url) await chrome.storage.local.set({ appUrl: m.url }); return { ok: true } }
  })().then(reply, e => reply({ error: String(e) })); return true;
});
chrome.commands.onCommand.addListener(async cmd => { const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }); if (!tab) return; if (cmd === 'save-page') { await saveTab(tab); flash(true) } if (cmd === 'capture-draw') { const r = await captureDraw(tab); if (!r.cancelled) flash(true) } });
chrome.runtime.onInstalled.addListener(async () => { chrome.contextMenus.create({ id: 'save', title: 'Save to Research', contexts: ['page', 'selection', 'link', 'image'] }); chrome.contextMenus.create({ id: 'draw', title: 'Capture and draw', contexts: ['page'] }); write(await read()) });
chrome.runtime.onStartup.addListener(async () => write(await read()));
chrome.contextMenus.onClicked.addListener(async (info, tab) => { if (info.menuItemId === 'draw') { const r = await captureDraw(tab); if (!r.cancelled) flash(true); return } await saveTab(tab, { url: info.linkUrl || info.srcUrl || info.pageUrl, text: info.selectionText || '' }); flash(true) });
