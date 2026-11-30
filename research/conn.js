// Research: connections. Destinations, the export engine, Google (Drive, Docs, Sheets), WebDAV, Apple share and Shortcuts, import, presets, automations.
// Every provider is optional. The app never needs an account. Tokens live in memory only.

/* ---------- destinations: one registry; the Share menu, presets and automations all read it ---------- */
const DEST = {
  native: { l: 'Share…', ic: 'share', kind: 'device' }, clipboard: { l: 'Clipboard', ic: 'clip', kind: 'text' }, md: { l: 'Markdown', ic: 'doc', kind: 'file' }, html: { l: 'HTML page', ic: 'doc', kind: 'file' }, docx: { l: 'Word (DOCX)', ic: 'doc', kind: 'file' },
  pdf: { l: 'PDF (print)', ic: 'doc', kind: 'file' }, zip: { l: 'ZIP package', ic: 'folder', kind: 'file' }, gdocs: { l: 'Google Docs', ic: 'doc', kind: 'google' }, gdrive: { l: 'Google Drive', ic: 'cloud', kind: 'google' }, gsheets: { l: 'Google Sheets', ic: 'sheet', kind: 'google' },
  notion: { l: 'Notion (import file)', ic: 'doc', kind: 'file' }, email: { l: 'Email', ic: 'mail', kind: 'text' }, whatsapp: { l: 'WhatsApp', ic: 'chat', kind: 'text' }, csv: { l: 'Spreadsheet (CSV)', ic: 'sheet', kind: 'file' },
  edl: { l: 'Editor markers (EDL)', ic: 'flag', kind: 'file' }, markers: { l: 'Marker list (CSV)', ic: 'flag', kind: 'file' }, shots: { l: 'Shot list (CSV)', ic: 'sheet', kind: 'file' }, mood: { l: 'Moodboard', ic: 'image', kind: 'file' }, 'zip-ref': { l: 'Visual reference package', ic: 'folder', kind: 'file' },
  json: { l: 'Open archive (ZIP)', ic: 'folder', kind: 'file' }, webdav: { l: 'WebDAV storage', ic: 'cloud', kind: 'dav' }, shortcut: { l: 'Apple Shortcut', ic: 'bolt', kind: 'device' },
};
const destLabel = id => t(DEST[id]?.l || id);
const hasShare = () => typeof navigator.share === 'function';
const googleOn = () => !!(G.tok && G.exp > Date.now());
function destState(id) { // 'ready' | 'setup' (needs a connection first) | 'hidden'
  const k = DEST[id]?.kind; if (id === 'native') return hasShare() ? 'ready' : 'hidden'; if (id === 'shortcut') return S.dev.shortcut ? 'ready' : 'hidden';
  if (k === 'google') return googleOn() ? 'ready' : 'setup'; if (k === 'dav') return S.dev.dav?.url && DAV.pw ? 'ready' : 'setup'; return 'ready';
}
function noteUse(id) { const r = S.integ.recent.filter(x => x !== id); r.unshift(id); S.integ.recent = r.slice(0, 6); saveMeta('integ', S.integ) }
const togglePin = id => { const p = S.integ.pinned, i = p.indexOf(id); if (i >= 0) p.splice(i, 1); else p.push(id); saveMeta('integ', S.integ) };

/* ---------- delivering files and text ---------- */
async function deliver(blob, name) {
  const f = new File([blob], name, { type: blob.type || 'application/octet-stream' });
  if (matchMedia('(pointer:coarse)').matches && hasShare() && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: name }); return 'Saved to Files' } catch (e) { if (e.name === 'AbortError') return 'Cancel' } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return 'Saved to Files';
}
function printHtml(html) { const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;opacity:0'; document.body.appendChild(f); f.srcdoc = html; f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000) } }
async function imageFiles(items, max = 8) { const out = []; for (const i of items) for (const id of i.media) { if (out.length >= max) return out; const m = await mediaOf(id); if (m && /^image\//.test(m.type)) out.push(new File([m.blob], m.name, { type: m.type })) } return out }
const itemText = i => [i.title, i.text].filter(Boolean).join('\n');
async function pack(ctx) { // what the "What to send" choice means in text and files
  const its = ctx.items, kind = ctx.kind || 'full'; const links = its.map(i => i.url).filter(Boolean);
  if (kind === 'link') return { text: links.join('\n'), url: links[0] };
  if (kind === 'text') return { text: its.map(itemText).filter(Boolean).join('\n\n') };
  if (kind === 'image') return { files: await imageFiles(its) };
  if (kind === 'imgnote') return { files: await imageFiles(its), text: its.map(i => [itemText(i), i.url].filter(Boolean).join('\n')).join('\n\n') };
  const m = await buildModel(ctx.pid, Object.assign({}, ctx.o, { items: its, shots: 0 })); return { text: toText(m), files: ctx.o?.shots === 0 ? [] : await imageFiles(its, 6), title: m.title };
}
async function nativeShare(ctx) {
  const p = await pack(ctx), title = p.title || (ctx.items.length === 1 ? ctx.items[0].title : proj(ctx.pid)?.name) || 'Research'; const d = { title };
  if (p.text) d.text = p.text; if (p.files && p.files.length && navigator.canShare && navigator.canShare({ files: p.files })) d.files = p.files; if (p.url) d.url = p.url;
  if (!p.text && !d.files && !d.url) return 'Nothing to send in this format.';
  try { await navigator.share(d); return 'Sent' } catch (e) { if (e.name === 'AbortError') return 'Cancel'; throw e }
}

/* ---------- Google: Drive folders, Docs and Sheets through Drive's own conversion (one narrow permission: drive.file) ---------- */
const G = { tok: null, exp: 0, SCOPE: 'https://www.googleapis.com/auth/drive.file' };
const loadScript = src => new Promise((res, rej) => { if ($(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s) });
G.connect = async () => {
  if (!S.dev.gClient) throw new Error('Add a client ID in Connections first');
  if (!window.google?.accounts?.oauth2) await loadScript('https://accounts.google.com/gsi/client');
  return new Promise((res, rej) => { const c = google.accounts.oauth2.initTokenClient({ client_id: S.dev.gClient, scope: G.SCOPE, callback: r => { if (r.error) return rej(new Error(r.error)); G.tok = r.access_token; G.exp = Date.now() + (r.expires_in || 3600) * 1000 - 30000; res() }, error_callback: e => rej(new Error(e.type || 'cancelled')) }); c.requestAccessToken({ prompt: G.tok ? '' : 'consent' }) });
};
G.disconnect = () => { const t0 = G.tok; G.tok = null; G.exp = 0; try { if (t0 && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(t0) } catch (e) { } };
async function gf(url, o = {}) {
  if (!googleOn()) { try { await G.connect() } catch (e) { throw new Error(e.message === 'Add a client ID in Connections first' ? e.message : 'Connect Google first') } }
  const r = await fetch(url, Object.assign({}, o, { headers: Object.assign({ Authorization: 'Bearer ' + G.tok }, o.headers || {}) }));
  if (r.status === 401 || r.status === 403 && /insufficient|invalid_grant/i.test(await r.clone().text())) { G.tok = null; G.exp = 0; throw new Error('Permission was revoked. Connect again to continue.') }
  return r;
}
const gj = async (url, o) => { const r = await gf(url, o); if (!r.ok) { const e = new Error('Google ' + r.status); e.status = r.status; throw e } return r.json() };
const API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
async function driveFolder(path) { // Research/Project/Section, created once, found again by name; cached ids are checked, never duplicated
  let parent = 'root', key = '';
  for (const n of path) {
    key += '/' + n; let id = S.integ.folders[key];
    if (id) { const r = await gf(`${API}/${id}?fields=id,trashed`); if (!r.ok || (await r.json()).trashed) id = null }
    if (!id) { const q = encodeURIComponent(`name='${n.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and '${parent}' in parents and trashed=false`); const f = (await gj(`${API}?q=${q}&fields=files(id)&spaces=drive`)).files; id = f[0]?.id; if (!id) id = (await gj(`${API}?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: n, mimeType: 'application/vnd.google-apps.folder', parents: [parent] }) })).id; S.integ.folders[key] = id }
    parent = id;
  }
  await saveMeta('integ', S.integ); return parent;
}
function multipart(meta, blob) { const b = 'rb' + uid(); return { type: 'multipart/related; boundary=' + b, body: new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${blob.type || 'application/octet-stream'}\r\n\r\n`, blob, `\r\n--${b}--`]) } }
async function driveUpsert(key, folder, name, blob, o = {}) { // one file per key: unchanged content is skipped, changed content updates the same file
  const hash = await sha(await blobBuf(blob)), rec = S.integ.files[key];
  if (rec && rec.hash === hash && !o.force) return { id: rec.id, skipped: true, link: rec.link };
  const meta = { name }; if (o.mime) meta.mimeType = o.mime; if (o.props) meta.appProperties = o.props;
  if (rec) { const m = multipart(meta, blob), r = await gf(`${UP}/${rec.id}?uploadType=multipart&fields=id,webViewLink,modifiedTime`, { method: 'PATCH', headers: { 'Content-Type': m.type }, body: m.body }); if (r.ok) { const j = await r.json(); S.integ.files[key] = { id: j.id, hash, link: j.webViewLink, mod: j.modifiedTime }; await saveMeta('integ', S.integ); return { id: j.id, link: j.webViewLink, mod: j.modifiedTime } } if (r.status !== 404) throw new Error('Google ' + r.status) }
  meta.parents = [folder]; const m = multipart(meta, blob), j = await gj(`${UP}?uploadType=multipart&fields=id,webViewLink,modifiedTime`, { method: 'POST', headers: { 'Content-Type': m.type }, body: m.body });
  S.integ.files[key] = { id: j.id, hash, link: j.webViewLink, mod: j.modifiedTime }; await saveMeta('integ', S.integ); return { id: j.id, link: j.webViewLink, mod: j.modifiedTime };
}
const SECT = { ads: 'Advertisements', shots: 'Screenshots', audio: 'Audio Notes', ideas: 'Creative Ideas', sources: 'Sources' };
const rootPath = pid => [cfg('driveRoot') || 'Research', slug(proj(pid)?.name)];
async function driveMedia(pid, items, log) { // images and recordings go in their section folder, once each
  const n = { up: 0, same: 0 };
  for (const it of items) for (const id of it.media) { const m = await mediaOf(id); if (!m) continue; const role = catOf(it.type).role, sec = SECT[role] || (/^audio/.test(m.type) ? 'Audio Notes' : 'Screenshots'); const f = await driveFolder([...rootPath(pid), sec]); const r = await driveUpsert('media/' + id, f, id.slice(-5) + '-' + m.name, m.blob); r.skipped ? n.same++ : n.up++ }
  return n;
}
async function driveBackup(pid) { // BACKUP: a full-fidelity copy you can restore from. One backup.zip per project, plus files in section folders.
  const P = proj(pid), items = itemsOf(pid).filter(i => cfg('backupPriv') || !i.priv), media = await driveMedia(pid, items);
  const z = await archive([pid], { priv: cfg('backupPriv'), stable: 1 }), f = await driveFolder([...rootPath(pid), 'Project Backup']);
  const r = await driveUpsert('backup/' + pid, f, 'backup.zip', z, { props: { research: 'backup', pid, pname: P.name } });
  S.integ.last[pid] = Date.now(); await saveMeta('integ', S.integ); return Object.assign({ media }, r);
}
async function driveExportProject(pid, o = {}) { // EXPORT: readable files for other people. Report as a Google Doc, ads as a Google Sheet, ideas and sources as text.
  const P = proj(pid), its = itemsOf(pid).filter(i => o.priv || !i.priv), out = {};
  out.doc = await googleDoc(pid, its, o, { folder: ['Research Report'] }); out.sheet = await googleSheet(pid, its.filter(i => catOf(i.type).role === 'ads'), o, { folder: ['Advertisements'] }); out.media = await driveMedia(pid, its);
  for (const [role, sec, fn] of [['ideas', 'Creative Ideas', 'Ideas.md'], ['sources', 'Sources', 'Sources.md']]) { const m = await buildModel(pid, Object.assign({}, o, { items: its, roles: [role], shots: 0, tpl: 'report' })); if (m.sections.length) await driveUpsert('export/' + pid + '/' + fn, await driveFolder([...rootPath(pid), sec]), fn, new Blob([toMd(m)], { type: 'text/markdown' })) }
  return out;
}
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', GDOC = 'application/vnd.google-apps.document', GSHEET = 'application/vnd.google-apps.spreadsheet';
async function linkedUpdate(kind, pid, blob, name, mime, o) { // update the same document, but only after explicit confirmation, and warn about edits made outside
  const L = S.integ.links.find(l => l.pid === pid && l.kind === kind); if (!L || o.fresh) return null;
  const r = await gf(`${API}/${L.id}?fields=id,name,trashed,modifiedTime,webViewLink`); if (!r.ok || (await r.json()).trashed) return null;
  const cur = await (await gf(`${API}/${L.id}?fields=modifiedTime,webViewLink`)).json();
  if (!(await askConfirm(t('Overwrite the linked document with this version?'), t('Update the linked document')))) return { cancelled: true };
  if (L.mod && cur.modifiedTime !== L.mod && !(await askConfirm(t('The document was edited outside Research since the last export. Overwrite those edits?'), t('Update the linked document')))) return { cancelled: true };
  const m = multipart({ name }, blob), u = await gj(`${UP}/${L.id}?uploadType=multipart&fields=id,webViewLink,modifiedTime`, { method: 'PATCH', headers: { 'Content-Type': m.type }, body: m.body });
  L.mod = u.modifiedTime; await saveMeta('integ', S.integ); return { id: u.id, link: u.webViewLink };
}
async function convertUpload(kind, pid, blob, name, folderPath, targetMime, o) {
  const up = await linkedUpdate(kind, pid, blob, name, targetMime, o); if (up) return up;
  const f = await driveFolder(o.folderPath || [...rootPath(pid), ...folderPath]); const m = multipart({ name, mimeType: targetMime, parents: [f] }, blob);
  const j = await gj(`${UP}?uploadType=multipart&fields=id,webViewLink,modifiedTime`, { method: 'POST', headers: { 'Content-Type': m.type }, body: m.body });
  S.integ.links = S.integ.links.filter(l => !(l.pid === pid && l.kind === kind)); S.integ.links.push({ pid, kind, id: j.id, mod: j.modifiedTime, name }); await saveMeta('integ', S.integ); return { id: j.id, link: j.webViewLink };
}
async function googleDoc(pid, items, o, x = {}) { const m = await buildModel(pid, Object.assign({}, o, { items })); return convertUpload('doc', pid, toDocx(m), m.title, x.folder || ['Research Report'], GDOC, Object.assign({ folderPath: o.folder ? o.folder.split('/').filter(Boolean) : null }, o)) }
async function googleSheet(pid, items, o, x = {}) { const b = new Blob([csvOf(sheetRows(items, pid))], { type: 'text/csv' }); return convertUpload('sheet', pid, b, (proj(pid)?.name || 'Research') + ' – ads', x.folder || ['Advertisements'], GSHEET, Object.assign({ folderPath: o.folder ? o.folder.split('/').filter(Boolean) : null }, o)) }
async function driveBackups() { const q = encodeURIComponent("appProperties has { key='research' and value='backup' } and trashed=false"); return (await gj(`${API}?q=${q}&fields=files(id,name,modifiedTime,appProperties)&orderBy=modifiedTime desc`)).files }
async function driveRestore(id) { const r = await gf(`${API}/${id}?alt=media`); if (!r.ok) throw new Error('Google ' + r.status); return restoreArchive(await r.arrayBuffer()) }
async function drivePick() { // Google's own picker: the app only ever sees the files you choose
  if (!S.dev.gKey) throw new Error('Add an API key in Connections first'); await gf(`${API}?pageSize=1&fields=files(id)`);
  await loadScript('https://apis.google.com/js/api.js'); await new Promise(r => gapi.load('picker', r));
  return new Promise(res => { const v = new google.picker.DocsView().setIncludeFolders(false); new google.picker.PickerBuilder().addView(v).setOAuthToken(G.tok).setDeveloperKey(S.dev.gKey).enableFeature(google.picker.Feature.MULTISELECT_ENABLED).setCallback(d => { if (d.action === 'picked') res(d.docs); else if (d.action === 'cancel') res([]) }).build().setVisible(true) });
}
async function driveImport(docs, pid) { // files become media; sheets become ads; docs become notes; every item keeps its Drive link
  let n = 0;
  for (const d of docs) {
    const g = /google-apps/.test(d.mimeType), ex = d.mimeType === GSHEET ? 'text/csv' : 'text/plain'; const r = await gf(g ? `${API}/${d.id}/export?mimeType=${encodeURIComponent(ex)}` : `${API}/${d.id}?alt=media`); if (!r.ok) continue;
    if (d.mimeType === GSHEET) { for (const o of rowsToItems(parseCsv(await r.text()))) { await newItem(pid, Object.assign(o, { driveId: d.id })); n++ } }
    else if (d.mimeType === GDOC) { await newItem(pid, { type: 'note', title: d.name, text: (await r.text()).slice(0, 20000), url: d.url || '', driveId: d.id }); n++ }
    else { const b = await r.blob(); const m = await addMedia(pid, b, d.name); await newItem(pid, { type: /^image/.test(b.type) ? 'shot' : /^audio/.test(b.type) ? 'audio' : 'source', title: d.name, media: [m.id], url: d.url || '', driveId: d.id }); n++ }
  }
  return n;
}

/* ---------- WebDAV (Nextcloud, ownCloud, a NAS, any server that allows CORS) ---------- */
const DAV = { pw: '' };
const davHead = () => ({ Authorization: 'Basic ' + btoa(unescape(encodeURIComponent((S.dev.dav?.user || '') + ':' + DAV.pw))) });
const davUrl = p => S.dev.dav.url.replace(/\/+$/, '') + '/' + p.map(encodeURIComponent).join('/');
async function davTest() { const r = await fetch(S.dev.dav.url, { method: 'PROPFIND', headers: Object.assign({ Depth: '0' }, davHead()) }); if (r.status === 401) throw new Error('Wrong user name or password'); if (!r.ok && r.status !== 207) throw new Error('Server answered ' + r.status); return true }
async function davPut(path, blob) { for (let i = 1; i < path.length; i++) { const r = await fetch(davUrl(path.slice(0, i)), { method: 'MKCOL', headers: davHead() }); if (r.status === 401) throw new Error('Wrong user name or password') } const r = await fetch(davUrl(path), { method: 'PUT', headers: davHead(), body: blob }); if (!r.ok) throw new Error('Server answered ' + r.status); return true }
async function davBackup(pid) { await davPut([cfg('driveRoot') || 'Research', slug(proj(pid).name), 'backup.zip'], await archive([pid], { priv: cfg('backupPriv') })); return true }
async function davRestore(name) { const r = await fetch(davUrl([cfg('driveRoot') || 'Research', slug(name), 'backup.zip']), { headers: davHead() }); if (!r.ok) throw new Error('Server answered ' + r.status); return restoreArchive(await r.arrayBuffer()) }

/* ---------- Apple: share sheet, Shortcuts in both directions ---------- */
const APP_URL = () => location.origin + location.pathname.replace(/[^/]*$/, '');
const SHORTCUTS = [
  ['Add clipboard to Research', '?paste=1', 'Shortcuts: Get Clipboard, then Open URL with this link. The app asks you to tap Paste, because iOS only lets an app read the clipboard after a tap.'],
  ['Save current webpage', '?add={URL}', 'Shortcuts: Receive URLs from the Share Sheet, URL Encode, then Open URL with this link ({URL} is the encoded address).'],
  ['Create a voice note', '?voice=1', 'Open URL with this link. Recording starts after one tap (the microphone needs a tap).'],
  ['Import the latest screenshot', '?paste=1', 'Shortcuts: Get Latest Screenshots, Copy to Clipboard, then Open URL with this link.'],
  ['Add a screenshot to the active project', '?paste=1', 'Same as above. The active project is chosen in the app.'],
  ['Open my current project', '?open=active', 'Open URL with this link.'],
  ['Start a research session', '?session=1', 'Open URL with this link. Opens the active project with the add buttons ready.'],
  ['Create a quick idea', '?add={TEXT}&type=idea', 'Shortcuts: Ask for Input, URL Encode, Open URL ({TEXT} is the encoded text).'],
  ["Export today's research", '?export=today', 'Open URL with this link. The app prepares the day and asks you to tap Share.'],
];
function runShortcut(text) { const n = S.dev.shortcut; if (!n) throw new Error('Shortcut name'); location.href = 'shortcuts://run-shortcut?name=' + encodeURIComponent(n) + '&input=text&text=' + encodeURIComponent(text) }

/* ---------- the export engine ---------- */
const MIME = { md: 'text/markdown', html: 'text/html', csv: 'text/csv', edl: 'text/plain' };
async function doExport(dest, ctx) {
  const o = ctx.o || {}, pid = ctx.pid, items = ctx.items || itemsOf(pid).filter(i => o.priv || !i.priv), P = proj(pid);
  const name = slug(items.length === 1 && ctx.scope !== 'project' ? (items[0].title || P?.name) : P?.name) + '-' + day(), M = () => buildModel(pid, Object.assign({}, o, { items, title: items.length === 1 && ctx.scope !== 'project' ? items[0].title : undefined })), fps = +cfg('fps', { pid }) || 24;
  if (!items.length && ctx.scope !== 'project') return 'Nothing to send in this format.';
  let msg = 'Saved to Files';
  switch (dest) {
    case 'native': msg = await nativeShare(Object.assign({}, ctx, { items })); break;
    case 'clipboard': { const p = await pack(Object.assign({}, ctx, { items })); await navigator.clipboard.writeText(p.text || p.url || ''); msg = 'Copied'; break }
    case 'email': { const p = await pack(Object.assign({}, ctx, { items })); location.href = 'mailto:?subject=' + encodeURIComponent(proj(pid)?.name || 'Research') + '&body=' + encodeURIComponent((p.text || p.url || '').slice(0, 1800)); msg = 'Sent'; break }
    case 'whatsapp': { const p = await pack(Object.assign({}, ctx, { items })); window.open('https://wa.me/?text=' + encodeURIComponent((p.text || p.url || '').slice(0, 3000)), '_blank'); msg = 'Sent'; break }
    case 'md': { const m = await M(); msg = m.imgs.length ? await deliver(zipFiles([{ name: name + '.md', data: toMd(m, { paths: 1 }) }, ...m.imgs.map(im => ({ name: imgName(im), data: im.bytes }))]), name + '.zip') : await deliver(new Blob([toMd(m)], { type: MIME.md }), name + '.md'); break }
    case 'html': msg = await deliver(new Blob([toHtml(await M())], { type: MIME.html }), name + '.html'); break;
    case 'docx': msg = await deliver(toDocx(await M()), name + '.docx'); break;
    case 'pdf': printHtml(toHtml(await M())); msg = 'Sent'; break;
    case 'zip': case 'notion': { const m = await M(), f = [{ name: name + '.md', data: toMd(m, { paths: 1 }) }, ...m.imgs.map(im => ({ name: imgName(im), data: im.bytes }))]; f.push({ name: 'data.csv', data: csvOf(sheetRows(items, pid)) }); if (dest === 'zip') f.push({ name: name + '.html', data: toHtml(m, { paths: 1 }) }, { name: name + '.docx', data: new Uint8Array(await blobBuf(toDocx(m))) }); msg = await deliver(zipFiles(f), (dest === 'notion' ? 'notion-import-' : '') + name + '.zip'); break }
    case 'json': msg = await deliver(await archive([pid], { priv: !!o.priv }), name + '.research.zip'); break;
    case 'csv': msg = await deliver(new Blob([csvOf(sheetRows(items, pid))], { type: MIME.csv }), name + '.csv'); break;
    case 'edl': if (!items.some(i => i.ts != null)) return 'Nothing to send in this format.'; msg = await deliver(new Blob([edl(items, P?.name, fps)], { type: MIME.edl }), name + '.edl'); break;
    case 'markers': if (!items.some(i => i.ts != null)) return 'Nothing to send in this format.'; msg = await deliver(new Blob([csvOf(markerRows(items, fps))], { type: MIME.csv }), name + '-markers.csv'); break;
    case 'shots': msg = await deliver(new Blob([csvOf(shotRows(items))], { type: MIME.csv }), name + '-shots.csv'); break;
    case 'mood': msg = await deliver(new Blob([moodHtml(await buildModel(pid, Object.assign({}, o, { items, tpl: 'mood' })))], { type: MIME.html }), name + '-moodboard.html'); break;
    case 'zip-ref': msg = await deliver(await refPackage(pid, items, o), name + '-reference.zip'); break;
    case 'gdocs': { const r = await googleDoc(pid, items, o); if (r.cancelled) return 'Cancel'; msg = 'Opened in Google'; ctx.link = r.link; break }
    case 'gsheets': { const r = await googleSheet(pid, items, o); if (r.cancelled) return 'Cancel'; msg = 'Opened in Google'; ctx.link = r.link; break }
    case 'gdrive': { const r = ctx.scope === 'project' ? await driveExportProject(pid, o) : await driveBackup(pid); ctx.link = (r.doc || r).link; msg = 'Sent'; break }
    case 'webdav': await davPut([cfg('driveRoot') || 'Research', slug(P?.name), name + '.zip'], await refPackage(pid, items, o)); msg = 'Sent'; break;
    case 'shortcut': runShortcut((await pack(Object.assign({}, ctx, { items }))).text || ''); msg = 'Sent'; break;
    default: throw new Error('Unknown destination');
  }
  if (msg !== 'Cancel') noteUse(dest); return msg;
}

/* ---------- presets: a saved workflow that runs in one tap ---------- */
function presetCtx(p, pid, items) {
  const o = { tpl: p.tpl, shots: p.shots ? 1 : 0, links: p.links ? 1 : 0, concl: p.concl ? 1 : 0, priv: p.priv ? 1 : 0, ts: p.ts ? 1 : 0, folder: p.folder, roles: p.roles };
  const scope = p.scope === 'item' && items?.length ? 'items' : 'project'; return { pid, scope, items: scope === 'project' ? itemsOf(pid).filter(i => p.priv || !i.priv) : items.filter(i => p.priv || !i.priv), kind: 'full', o };
}
async function runPreset(p, pid, items) { const msg = await doExport(p.dest, presetCtx(p, pid, items)); return msg }

/* ---------- link previews (only where the page allows it, or where you opted into noembed.com) ---------- */
const YT = u => { try { const x = new URL(u); const t0 = x.searchParams.get('t') || x.hash.match(/t=(\d+)/)?.[1]; if (t0 != null) { const m = String(t0).match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : null } } catch (e) { } return null };
async function fetchMeta(url) {
  const h = hostOf(url), out = { title: h, text: '', thumb: '' }, mode = cfg('linkPreview', { host: h }); const ts = YT(url); if (ts != null) out.ts = ts;
  try { const x = new URL(url); if (/facebook\.com$/.test(h) && /ads\/library/.test(x.pathname) && x.searchParams.get('id')) out.adId = x.searchParams.get('id') } catch (e) { }
  if (mode === 'off') return out;
  const tm = async f => { const c = new AbortController(), k = setTimeout(() => c.abort(), 5000); try { return await f(c.signal) } finally { clearTimeout(k) } };
  try {
    if (mode === 'oembed') { const j = await tm(async s => (await fetch('https://noembed.com/embed?url=' + encodeURIComponent(url), { signal: s })).json()); if (j.title) out.title = j.title; if (j.author_name) out.adv = j.author_name; if (j.thumbnail_url) out.thumb = j.thumbnail_url }
    else { const html = await tm(async s => (await fetch(url, { signal: s })).text()), d = new DOMParser().parseFromString(html, 'text/html'), mt = n => d.querySelector(`meta[property="${n}"],meta[name="${n}"]`)?.content || ''; out.title = mt('og:title') || d.title || h; out.text = mt('og:description') || mt('description'); out.thumb = mt('og:image'); if (mt('og:site_name')) out.site = mt('og:site_name') }
  } catch (e) { /* blocked by the site: the host name stays as the title */ }
  return out;
}
function siteRule(url) { const h = hostOf(url); try { const p = new URL(url).pathname; return cfg('siteRules').find(r => r.host && (h === r.host || h.endsWith('.' + r.host)) && (!r.match || p.includes(r.match))) } catch (e) { } }

/* ---------- universal import: everything that can be dropped, pasted, shared or picked ---------- */
const isUrl = s => /^https?:\/\/\S+$/i.test(String(s).trim());
async function addLink(pid, url, extra = {}) {
  url = url.trim(); const rule = siteRule(url), meta = await fetchMeta(url), tags = [...splitTags(cfg('defaultTags', { pid, host: hostOf(url) })), ...splitTags(rule?.tags)];
  const it = await newItem(pid, Object.assign({ type: rule?.cat || (YT(url) != null ? 'ad' : cfg('defaultCategory', { pid, host: hostOf(url) }) === 'note' ? 'source' : cfg('defaultCategory', { pid, host: hostOf(url) })), title: meta.title, text: meta.text, url, thumb: meta.thumb, adv: meta.adv || '', adId: meta.adId || '', ts: meta.ts ?? null, tags: [...new Set(tags)] }, extra)); return it;
}
async function docxText(buf) { const f = (await unzip(buf)).find(x => x.name === 'word/document.xml'); if (!f) return ''; return dec.decode(f.data).replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim() }
async function importFiles(files, pid) {
  const r = { n: 0, what: [] };
  for (const f of files) {
    const nm = f.name || 'file', ty = f.type || '', ext = (nm.split('.').pop() || '').toLowerCase();
    if (ext === 'zip' || ext === 'json' && /research/.test(nm)) { try { if (ext === 'zip') { const x = await restoreArchive(await f.arrayBuffer()); r.n += x.items; r.what.push('archive'); continue } } catch (e) { /* not an archive: keep as a file */ } }
    if (ext === 'json') { const tx = await f.text(); try { const j = JSON.parse(tx); if (j.format === 'research-settings') { await importCfg(tx); r.what.push('settings'); continue } } catch (e) { } await newItem(pid, { type: 'note', title: nm, text: tx.slice(0, 20000) }); r.n++; continue }
    if (ext === 'csv') { const rows = parseCsv(await f.text()); if (rows.length > 1) for (const o of rowsToItems(rows)) { await newItem(pid, Object.assign(o, { tags: [...o.tags, 'imported'] })); r.n++ } continue }
    if (ext === 'md' || ext === 'txt') { await newItem(pid, { type: 'note', title: nm.replace(/\.\w+$/, ''), text: (await f.text()).slice(0, 50000) }); r.n++; continue }
    if (ext === 'docx') { const m = await addMedia(pid, f, nm); await newItem(pid, { type: 'source', title: nm.replace(/\.\w+$/, ''), text: (await docxText(await f.arrayBuffer())).slice(0, 50000), media: [m.id] }); r.n++; continue }
    const m = await addMedia(pid, f, nm); const type = /^image/.test(ty) ? 'shot' : /^audio/.test(ty) ? 'audio' : /^video/.test(ty) ? 'ad' : 'source';
    await newItem(pid, { type, title: nm.replace(/\.\w+$/, ''), media: [m.id] }); r.n++;
  }
  return r;
}
async function importText(pid, tx) { tx = String(tx || '').trim(); if (!tx) return null; if (isUrl(tx)) return addLink(pid, tx); const urls = tx.match(/https?:\/\/\S+/g); if (urls && urls.length === 1 && tx.length < urls[0].length + 200) return addLink(pid, urls[0], { text: tx.replace(urls[0], '').trim() }); return newItem(pid, { type: cfg('defaultCategory', { pid }), title: tx.split('\n')[0].slice(0, 80), text: tx }) }

/* ---------- one-tap "Save ad": a bookmark button that runs on the Meta Ads Library page and hands the ad to Research ---------- */
async function saveAd(o) { // o: {url, adId, title, text, note, rating, tags, adv, since, ts}; instant (no page fetch), and never saves the same ad twice
  const p = activeP() || await newProject(t('New project')); let id = o.adId || ''; try { id = id || new URL(o.url).searchParams.get('id') || '' } catch (e) { }
  const tags = splitTags(o.tags), rating = Math.max(0, Math.min(5, +o.rating || 0)), since = +o.since || null, ts = o.ts === '' || o.ts == null ? null : +o.ts;
  const dup = S.items.find(i => i.pid === p.id && ((i.url && i.url === o.url) || (id && i.adId === id)));
  if (dup) { if (o.note && !(dup.text || '').includes(o.note)) dup.text = (dup.text ? dup.text + '\n\n' : '') + o.note; if (rating) dup.rating = rating; dup.tags = [...new Set([...dup.tags, ...tags])]; if (ts != null) dup.ts = ts; if (since) dup.since = since; await saveItem(dup); return { item: dup, dup: true, p } }
  const rule = siteRule(o.url), generic = !o.title || /^(meta )?ad library|^facebook$/i.test(o.title.trim()), copy = (o.text || '').slice(0, 2000);
  const it = await newItem(p.id, { type: rule?.cat || 'ad', title: generic ? 'Meta ad ' + (id || hostOf(o.url)) : o.title.slice(0, 120), text: o.note ? o.note + (copy ? '\n\n— ' + t('Ad copy') + ' —\n' + copy : '') : copy, url: o.url, adId: id, adv: (o.adv || '').slice(0, 80), rating, ts, since, tags: [...new Set([...splitTags(cfg('defaultTags', { pid: p.id })), ...splitTags(rule?.tags), ...tags])] });
  return { item: it, dup: false, p };
}
const BM_TAGS = 'hook, cta, offer, ugc, strong open';
function bookmarklet() { // runs on the ad page itself: finds the ad in the middle of your screen, shows a small notes card, then opens Research with the result
  const app = APP_URL(), tags = JSON.stringify(splitTags(S.dev.bmTags || BM_TAGS));
  const f = function () {
    var APP = '__APP__', TAGS = __TAGS__, a = encodeURIComponent, RE = /(?:Library ID|מזהה ספרייה|ID ספרייה|ID de la biblioteca|Bibliotheks-ID)[^0-9]{0,14}(\d{10,})/i;
    if (document.getElementById('rs-bm')) return;
    var u = location.href, urlId = (u.match(/[?&]id=(\d+)/) || [])[1] || '', id = urlId, el = null, best = 1e9, w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n, m;
    while ((n = w.nextNode())) { m = RE.exec(n.nodeValue); if (m && n.parentElement) { var r = n.parentElement.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - innerHeight / 2); if (d < best) { best = d; el = n.parentElement; if (!urlId) id = m[1] } } }
    var card = el, k = 0; while (card && card.parentElement && k++ < 14) { card = card.parentElement; if (card.getBoundingClientRect().height > 220 && card.querySelector('img,video')) break }
    var lines = (card || document.body).innerText.split('\n').map(function (x) { return x.trim() }).filter(Boolean), skip = /^(active|inactive|platforms?|see ad details|see summary details|library id|started running|sponsored|open dropdown|ad library|categories)/i;
    var copy = lines.filter(function (l) { return l.length > 18 && !skip.test(l) && !RE.test(l) }).sort(function (x, y) { return y.length - x.length })[0] || '', since = (lines.filter(function (l) { return /started running/i.test(l) })[0] || '').replace(/^.*?on\s+/i, ''), sinceMs = Date.parse(since) || '';
    var pg = card ? [].slice.call(card.querySelectorAll('a[href]')).filter(function (x) { return /facebook\.com\/(?!ads)/.test(x.href) && x.textContent.trim() })[0] : null, adv = pg ? pg.textContent.trim().slice(0, 80) : '';
    var vid = card ? card.querySelector('video') : null, ts = vid && vid.currentTime > 1 ? Math.floor(vid.currentTime) : '';
    var host = document.createElement('div'); host.id = 'rs-bm'; host.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483647'; var root = host.attachShadow({ mode: 'open' }), rating = 0, tg = [];
    root.innerHTML = '<style>*{box-sizing:border-box;font:600 15px/1.3 -apple-system,Segoe UI,Roboto,sans-serif}.c{max-width:440px;margin:0 auto 10px;background:#fff;color:#111;border-radius:22px;padding:14px;box-shadow:0 -6px 40px rgba(0,0,0,.3);margin-inline:10px}@media(min-width:480px){.c{margin:0 auto 14px}}textarea{width:100%;min-height:76px;border:0;border-radius:14px;background:#f1f1f4;padding:12px;font-size:16px;color:#111;resize:none;outline:0}.r{display:flex;gap:8px;align-items:center;margin-top:10px}button{border:0;border-radius:50%;width:44px;height:44px;background:#f1f1f4;color:#333;font-size:20px;cursor:pointer;padding:0}button.on{background:#111;color:#fff}.s{flex:1;border-radius:16px;background:#13a068;color:#fff;font-weight:800;font-size:16px;height:44px}.t{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.t button,.st button{width:auto;height:auto;border-radius:14px;padding:8px 12px;font-size:14px}.st{display:flex;gap:4px;margin-top:10px}.st button{background:none;font-size:28px;color:#c9c9cf;padding:0 4px}.st button.on{color:#f5a623}.h{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-weight:800}.h small{font-weight:600;color:#777;display:block}.x{width:32px;height:32px;font-size:15px}[hidden]{display:none!important}</style><div class="c"><div class="h"><span>Save ad<small></small></span><button class="x" aria-label="Close">✕</button></div><textarea placeholder="Note" aria-label="Note"></textarea><div class="r"><button data-p="r" aria-label="Rate">★</button><button data-p="t" aria-label="Tags">#</button><button class="s">Save to Research</button></div><div class="st" hidden></div><div class="t" hidden></div></div>';
    document.body.appendChild(host); var q = function (s) { return root.querySelector(s) }, ta = q('textarea'), st = q('.st'), tgs = q('.t');
    q('small').textContent = (adv ? adv + ' · ' : '') + (id ? 'ID ' + id : 'This page'); ta.focus();
    var paintR = function () { [].slice.call(st.children).forEach(function (b, i) { b.className = i < rating ? 'on' : '' }); q('[data-p=r]').className = rating ? 'on' : '' };
    st.innerHTML = [1, 2, 3, 4, 5].map(function (i) { return '<button data-r="' + i + '" aria-label="' + i + '">★</button>' }).join(''); [].slice.call(st.children).forEach(function (b, i) { b.onclick = function () { rating = rating === i + 1 ? 0 : i + 1; paintR() } });
    tgs.innerHTML = TAGS.map(function (x) { return '<button data-g="' + x + '">' + x + '</button>' }).join(''); [].slice.call(tgs.children).forEach(function (b) { b.onclick = function () { var x = b.dataset.g, i = tg.indexOf(x); if (i < 0) tg.push(x); else tg.splice(i, 1); b.className = i < 0 ? 'on' : ''; q('[data-p=t]').className = tg.length ? 'on' : '' } });
    q('[data-p=r]').onclick = function () { st.hidden = !st.hidden; tgs.hidden = true }; q('[data-p=t]').onclick = function () { tgs.hidden = !tgs.hidden; st.hidden = true };
    q('.x').onclick = function () { host.remove() };
    q('.s').onclick = function () {
      var url = id ? 'https://www.facebook.com/ads/library/?id=' + id : u, link = APP + '?save=ad&url=' + a(url) + (id ? '&adid=' + id : '') + '&title=' + a(adv ? adv + ' · ' + (id || '').slice(-6) : document.title) + '&text=' + a(copy.slice(0, 1200)) + '&note=' + a(ta.value) + '&rating=' + rating + '&tags=' + a(tg.join(',')) + '&adv=' + a(adv) + '&since=' + sinceMs + '&ts=' + ts;
      var win = window.open(link, '_blank'); if (win) host.remove(); else { q('.s').outerHTML = '<a class="s" style="display:grid;place-items:center;text-decoration:none" href="' + link + '" target="_blank">Open Research</a>' }
    };
  };
  return 'javascript:(' + f.toString().replace('__APP__', app).replace('__TAGS__', tags).replace(/\s+/g, ' ') + ')()';
}

/* ---------- the Chrome extension: it keeps an inbox, this app pulls it when open ---------- */
const EXT_ID = 'jjpejkbjgegicnkfdjfmdmanoninfbkp';
const extBridge = msg => new Promise(res => { const id = uid(), on = e => { if (e.source === window && e.data && e.data.research === 'res' && e.data.id === id) { removeEventListener('message', on); clearTimeout(tm); res(e.data.res && !e.data.res.error ? e.data.res : null) } }, tm = setTimeout(() => { removeEventListener('message', on); res(null) }, 900); addEventListener('message', on); window.postMessage({ research: 'req', id, msg }, '*') });
const extCall = msg => extDirect(msg).then(r => r || extBridge(msg));
const extDirect = msg => new Promise(res => { try { if (window.__noDirect) return res(null); if (!(window.chrome && chrome.runtime && chrome.runtime.sendMessage)) return res(null); chrome.runtime.sendMessage(EXT_ID, msg, r => { void chrome.runtime.lastError; res(r || null) }) } catch (e) { res(null) } });
async function extStatus() { const r = await extCall({ op: 'ping' }); S.ext = r && r.ok ? r : null; if (S.ext) extCall({ op: 'appUrl', url: APP_URL() }); return S.ext }
let pulling = false;
async function importInbox() { // saved ads become findings in the active project; the same ad is merged, never doubled; the inbox is cleared only after saving
  if (pulling) return null; pulling = true;
  try {
    const r = await extCall({ op: 'list' }); if (!r || !r.items || !r.items.length) return null;
    const p = activeP() || await newProject(t('New project')); let n = 0; const ids = [];
    for (const x of r.items) {
      const dup = S.items.find(i => i.pid === p.id && ((x.adId && i.adId === x.adId) || (x.url && i.url === x.url)));
      const mids = []; const addImg = async (src, nm) => { const b = await (await fetch(src)).blob(); mids.push((await addMedia(p.id, b, nm + '.' + (b.type.includes('png') ? 'png' : 'jpg'))).id) }; if (x.drawn) await addImg(x.drawn, 'annotated-' + (x.adId || 'page')); if (x.shot && !(dup && dup.media.length)) await addImg(x.shot, x.adId || 'page');
      if (dup) { if (x.note && !(dup.text || '').includes(x.note)) dup.text = (dup.text ? dup.text + '\n\n' : '') + x.note; if (x.rating) dup.rating = x.rating; dup.tags = [...new Set([...dup.tags, ...(x.tags || [])])]; if (x.ts != null) dup.ts = x.ts; if (x.sinceTs) dup.since = x.sinceTs; if (mids.length) dup.media.unshift(...(x.drawn ? mids.slice(0, 1) : [])), dup.media.push(...(x.drawn ? mids.slice(1) : mids)); await saveItem(dup) }
      else { const rule = siteRule(x.url), body = [x.note, x.text && '— ' + t('Ad copy') + ' —\n' + x.text].filter(Boolean).join('\n\n'); await newItem(p.id, { type: rule?.cat || (x.adId ? 'ad' : 'source'), title: x.title || hostOf(x.url), text: body, url: x.url, adId: x.adId || '', adv: x.adv || '', tags: [...new Set([...(x.tags || []), ...splitTags(rule?.tags)])], rating: x.rating || 0, ts: x.ts ?? null, since: x.sinceTs || null, media: mids, created: x.created || Date.now() }); n++ }
      ids.push(x.id);
    }
    await extCall({ op: 'ack', ids }); return { n, total: ids.length, p };
  } finally { pulling = false }
}

/* ---------- automations: run only while the app is open; never pretend otherwise ---------- */
const WHEN = { evening: 'Every evening (after 18:00)', weekly: 'Every week', complete: 'A project is completed', ready: 'A finding is marked ready' };
const logRun = (r, ok, msg) => { S.integ.log.unshift({ t: Date.now(), rule: r.name || r.when, ok, msg }); S.integ.log = S.integ.log.slice(0, 30); saveMeta('integ', S.integ) };
async function runRule(r, ctx = {}) {
  try {
    const pids = ctx.pid ? [ctx.pid] : S.projects.filter(p => p.status === 'active').map(p => p.id);
    if (r.then === 'backup') { for (const pid of pids) await driveBackup(pid); logRun(r, 1, pids.length + ' ' + t('Backed up')) }
    else { const p = S.presets.find(x => x.id === r.then); if (!p) throw new Error('Preset'); for (const pid of pids) await runPreset(p, pid, ctx.items); logRun(r, 1, p.name) }
    r.last = Date.now(); await saveMeta('rules', S.rules); return true;
  } catch (e) { logRun(r, 0, e.message); return false }
}
const needsGoogle = r => r.then === 'backup' || DEST[S.presets.find(x => x.id === r.then)?.dest]?.kind === 'google';
function dueRules(now = Date.now()) { // evening and weekly rules that are due; the caller runs them (or shows a banner if Google needs a tap)
  const d = new Date(now), todayEvening = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 18).getTime();
  return S.rules.filter(r => r.on && ((r.when === 'evening' && now >= todayEvening && (r.last || 0) < todayEvening) || (r.when === 'weekly' && now - (r.last || 0) > 6.5 * 864e5)));
}
async function fireEvent(when, ctx) { for (const r of S.rules.filter(x => x.on && x.when === when)) { if (needsGoogle(r) && !googleOn()) { S.pending = S.pending || []; S.pending.push({ r, ctx }); continue } await runRule(r, ctx) } }
function backupDue() { const ev = cfg('backupEvery'); if (ev === 'never') return false; const gap = ev === 'daily' ? 864e5 : 6.5 * 864e5; return S.projects.some(p => p.status === 'active' && Date.now() - (S.integ.last[p.id] || 0) > gap) }
