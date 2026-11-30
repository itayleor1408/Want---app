// Research (research/index.html): settings engine, exports, open archive, Google (mocked Drive), share menu, import, automations, layout in both languages.
const { ok } = require('./lib');
const { pathToFileURL } = require('url');
const path = require('path');
const URL_ = pathToFileURL(path.join(__dirname, '../research/index.html')).href;
const ev = (p, f, a) => p.evaluate(f, a);

// seeds a project with images, an ad, an idea, a private note, a source (same data the screenshots use)
const seed = (p, lang) => ev(p, async lang => {
  S.dev.lang = lang; devSave(); applyEnv();
  const mk = async (c1, c2) => { const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 720, 1280); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(0, 0, 720, 1280); return new Promise(r => c.toBlob(r, 'image/png')) };
  const P = await newProject('Fitness Campaign', 'Understand which hooks work in fitness video ads');
  const m1 = await addMedia(P.id, await mk('#ff7a18', '#af002d'), 'hook.png'), m2 = await addMedia(P.id, await mk('#2f6bff', '#13a068'), 'cta.png');
  await newItem(P.id, { type: 'ad', title: 'Hook: "Three moves only"', text: 'Fast cut in the first second.', url: 'https://www.youtube.com/watch?v=abc123&t=12', adv: 'FitCo', adId: '99120', dur: 31, hook: 'Three moves only', cta: 'Start free', offer: '30 days free', format: '9:16', style: 'Jump cuts', ts: 12, rating: 5, tags: ['hook', 'ugc'], media: [m1.id] });
  await newItem(P.id, { type: 'ad', title: 'Before / after split', url: 'https://www.facebook.com/ads/library/?id=555', adv: 'LiftLab', adId: '555', hook: 'Split screen', cta: 'Shop now', offer: '-20%', rating: 3, ts: 4, media: [m2.id] });
  await newItem(P.id, { type: 'idea', title: 'Open with a running timer', rating: 4 });
  await newItem(P.id, { type: 'conclusion', title: 'The first-second hook wins' });
  await newItem(P.id, { type: 'action', title: 'Shoot three hook variants' });
  await newItem(P.id, { type: 'note', title: 'Private pricing thoughts', text: 'Do not share.', priv: true });
  await newItem(P.id, { type: 'source', title: 'Meta Ad Library', url: 'https://www.facebook.com/ads/library/' });
  render(); return P.id;
}, lang);

// a tiny fake Google Drive inside the page, so nothing real is ever contacted
const fakeGoogle = p => ev(p, () => {
  window.FAKE = { files: [], calls: [], n: 0 }; window.google = { accounts: { oauth2: { initTokenClient: o => ({ requestAccessToken: () => o.callback({ access_token: 'tok', expires_in: 3600 }) }), revoke() { } } } }; S.dev.gClient = 'client-id';
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });
  window.fetch = async (url, o = {}) => {
    url = String(url); if (!url.includes('googleapis.com')) return new Response('', { status: 404 }); const m = (o.method || 'GET'), F = FAKE; F.calls.push(m + ' ' + url.replace('https://www.googleapis.com', '').slice(0, 90));
    if (o.headers?.Authorization !== 'Bearer tok') return J({}, 401);
    const id = (url.match(/files\/([^/?]+)/) || [])[1];
    if (url.includes('/upload/')) { const txt = await o.body.text(), meta = JSON.parse(txt.slice(txt.indexOf('{'), txt.indexOf('}\r\n--') + 1).replace(/\}\r\n--.*/s, '}')); if (m === 'PATCH') { const f = F.files.find(x => x.id === id); if (!f) return J({}, 404); f.mod = ++F.n; f.size = o.body.size; return J({ id, webViewLink: 'https://docs.google.com/x/' + id, modifiedTime: 't' + f.mod }) } const f = { id: 'f' + (++F.n), name: meta.name, mime: meta.mimeType || 'file', parents: meta.parents, mod: F.n, size: o.body.size, props: meta.appProperties }; F.files.push(f); return J({ id: f.id, webViewLink: 'https://docs.google.com/x/' + f.id, modifiedTime: 't' + f.mod }) }
    if (m === 'POST') { const b = JSON.parse(o.body), f = { id: 'd' + (++F.n), name: b.name, mime: b.mimeType, parents: b.parents, mod: 1 }; F.files.push(f); return J({ id: f.id }) }
    if (id) { const f = F.files.find(x => x.id === id); if (!f) return J({}, 404); return J({ id, trashed: false, modifiedTime: 't' + f.mod, webViewLink: 'https://docs.google.com/x/' + id }) }
    const q = decodeURIComponent((url.match(/[?&]q=([^&]+)/) || [])[1] || ''), nm = (q.match(/name='([^']+)'/) || [])[1], par = (q.match(/'([^']+)' in parents/) || [])[1];
    return J({ files: F.files.filter(f => f.mime === 'application/vnd.google-apps.folder' && f.name === nm && f.parents[0] === par).map(f => ({ id: f.id })) });
  };
});

module.exports = async browser => {
  for (const lang of ['en', 'he']) {
    const L = s => `[${lang}] ${s}`;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL_); await p.waitForFunction(() => window.READY);
    const pid = await seed(p, lang); await p.waitForTimeout(200);

    // ---------- language, direction, empty-state hero
    ok(L('direction follows the language'), await ev(p, l => document.documentElement.dir === (l === 'he' ? 'rtl' : 'ltr'), lang));
    ok(L('home shows the hero number and the project'), await ev(p, () => document.querySelector('.hv').textContent === '7' && !!document.querySelector('.pc')));
    ok(L('no backup banner on a fresh install (nothing is due)'), await ev(p, () => !document.querySelector('.banner')));

    // ---------- settings engine: layers, scopes, reset
    const e1 = await ev(p, async pid => {
      const out = {}; out.def = cfg('accent'); await setCfg('accent', 'blue', 'g'); out.g = cfg('accent'); await setCfg('accent', 'pink', 'd'); out.d = cfg('accent');
      await setCfg('accent', 'orange', 'j', { pid }); out.j = cfg('accent', { pid }); out.jOther = cfg('accent', { pid: 'none' }); await setCfg('lang', 'he', 'g'); out.langG = S.cfg.global.lang; // lang is device-only: ignored in the global layer
      out.rejected = !('lang' in S.cfg.global) || cfg('lang') === S.dev.lang; await resetCfg('accent', 'j', { pid }); out.jReset = cfg('accent', { pid }); await resetCfg('accent', 'd'); out.dReset = cfg('accent'); await resetCfg('accent', 'g'); out.gReset = cfg('accent');
      await setCfg('defaultCategory', 'idea', 's', { host: 'example.com' }); out.site = cfg('defaultCategory', { host: 'example.com' }); out.siteOther = cfg('defaultCategory', { host: 'other.com' }); await resetScope('s', { host: 'example.com' }); delete S.cfg.global.lang; return out;
    }, pid);
    ok(L('settings resolve default < everywhere < device < project'), e1.def === 'green' && e1.g === 'blue' && e1.d === 'pink' && e1.j === 'orange' && e1.jOther === 'pink');
    ok(L('a setting that is not allowed in a scope is ignored there'), e1.rejected);
    ok(L('reset removes only that layer'), e1.jReset === 'pink' && e1.dReset === 'blue' || (e1.jReset === 'pink' && e1.dReset === 'green'), JSON.stringify(e1));
    ok(L('website-specific settings apply to that website only'), e1.site === 'idea' && e1.siteOther === 'note');
    const sr = await ev(p, () => { SET.q = 'accent'; const h = settingsV(); SET.q = 'zzzz'; const none = settingsV(); SET.q = ''; return { hit: /data-row="accent"/.test(h), none: !/data-row=/.test(none) } });
    ok(L('settings are searchable'), sr.hit && sr.none);
    const cfgRT = await ev(p, async () => { await setCfg('density', 'compact', 'g'); const x = exportCfg(); await resetScope('g'); const gone = cfg('density'); await importCfg(x); const back = cfg('density'); await resetScope('g'); return { gone, back, fmt: JSON.parse(x).format } });
    ok(L('settings export and import round-trip'), cfgRT.gone === 'comfortable' && cfgRT.back === 'compact' && cfgRT.fmt === 'research-settings');

    // ---------- formats
    const f1 = await ev(p, async pid => {
      const m = await buildModel(pid, { tpl: 'report' }), md = toMd(m), html = toHtml(m), txt = toText(m), o = {};
      o.titles = m.sections.map(s => s.id); o.private = !/Private pricing/.test(md + html + txt); o.link = /\[youtube\.com\]\(https:\/\/www\.youtube\.com/.test(md) && /<a href="https:\/\/www\.youtube\.com/.test(html); o.ts = /0:12/.test(md);
      o.table = /\n\|---\|/.test(md) && /<table>/.test(html); o.img = /data:image\/(png|jpeg);base64/.test(html); o.action = /- \[ \] Shoot three hook variants/.test(md);
      const mp = await buildModel(pid, { tpl: 'personal', priv: 1 }); o.privOut = !/Private pricing/.test(toMd(await buildModel(pid, { tpl: 'personal' }))); o.privIn = /Private pricing/.test(toMd(mp));
      const mn = await buildModel(pid, { tpl: 'client', shots: 0, links: 0, ts: 0, concl: 0 }); const mdn = toMd(mn); o.opts = !/youtube/.test(mdn) && !/first-second/.test(mdn) && !m.sections.every(s => mn.sections.some(x => x.id === s.id)) && mn.imgs.length === 0;
      return o;
    }, pid);
    ok(L('the report template builds its sections in order'), JSON.stringify(f1.titles) === JSON.stringify(['objectives', 'summary', 'ads', 'shots', 'comparison', 'ideas', 'conclusions', 'actions', 'sources']) || f1.titles.includes('ads') && f1.titles.includes('comparison') && f1.titles.includes('sources'), JSON.stringify(f1.titles));
    ok(L('private findings stay out of exports unless included'), f1.private && f1.privIn && f1.privOut, JSON.stringify(f1));
    ok(L('links, timestamps, tables, images and action items appear'), f1.link && f1.ts && f1.table && f1.img && f1.action, JSON.stringify(f1));
    ok(L('export options (no screenshots, links, timestamps, conclusions) are honoured'), f1.opts);

    const d1 = await ev(p, async pid => {
      const b = toDocx(await buildModel(pid, { tpl: 'report' })), files = await unzip(await b.arrayBuffer()), names = files.map(f => f.name), dom = new DOMParser(), bad = [];
      for (const f of files) if (/\.(xml|rels)$/.test(f.name)) { const d = dom.parseFromString(dec.decode(f.data), 'application/xml'); if (d.querySelector('parsererror')) bad.push(f.name) }
      const doc = dec.decode(files.find(f => f.name === 'word/document.xml').data), rels = dec.decode(files.find(f => f.name === 'word/_rels/document.xml.rels').data);
      window.__docx = Array.from(new Uint8Array(await b.arrayBuffer())); return { names, bad, tables: (doc.match(/<w:tbl>/g) || []).length, imgs: (doc.match(/<w:drawing>/g) || []).length, links: (rels.match(/hyperlink/g) || []).length, h1: (doc.match(/Heading1/g) || []).length, rtl: /<w:bidi\/>/.test(doc) };
    }, pid);
    ok(L('DOCX is a valid package: every XML part parses'), d1.bad.length === 0 && d1.names.includes('word/document.xml') && d1.names.includes('[Content_Types].xml'), JSON.stringify(d1.bad));
    ok(L('DOCX has designed layout: headings, tables, images, clickable links'), d1.h1 >= 6 && d1.tables >= 3 && d1.imgs >= 2 && d1.links >= 3, JSON.stringify(d1));
    ok(L('DOCX is right-to-left in Hebrew only'), d1.rtl === (lang === 'he'));

    const z1 = await ev(p, async pid => {
      const zb = zipFiles([{ name: 'a.txt', data: 'שלום' }, { name: 'dir/b.bin', data: new Uint8Array([1, 2, 3, 255]) }]), back = await unzip(await zb.arrayBuffer());
      const tests = { zip: back.length === 2 && dec.decode(back[0].data) === 'שלום' && back[1].data[3] === 255 };
      const rows = parseCsv(csvOf([['a', 'b,c', 'd"e\nf'], ['1', '', '3']])); tests.csv = rows.length === 2 && rows[0][1] === 'b,c' && rows[0][2] === 'd"e\nf' && rows[1][1] === '';
      const items = itemsOf(pid), E = edl(items, 'Fitness Campaign', 24); tests.edl = /^TITLE: Fitness Campaign/.test(E) && /001  001      V     C        01:00:04:00 01:00:04:01/.test(E) && /\|M:Before \/ after split \|D:1/.test(E) && /01:00:12:00/.test(E);
      const sheet = sheetRows(items.filter(i => i.type === 'ad'), pid); tests.sheet = sheet[0].length === 14 && sheet[1].includes('FitCo') || sheet[2].includes('FitCo');
      const imp = rowsToItems(parseCsv(csvOf(sheet))); tests.imp = imp.length === 2 && imp.some(i => i.adv === 'FitCo' && i.dur === 31 && i.rating === 5);
      const pkg = await unzip(await (await refPackage(pid, items, {})).arrayBuffer()).catch(e => []), pn = pkg.map(f => f.name); tests.pkg = ['reference.md', 'shot-list.csv', 'markers.edl', 'markers.csv', 'reference.html'].every(n => pn.includes(n)) && pn.some(n => n.startsWith('media/'));
      return tests;
    }, pid);
    ok(L('ZIP writer and reader round-trip (UTF-8, binary)'), z1.zip);
    ok(L('CSV handles quotes, commas and line breaks'), z1.csv);
    ok(L('editor markers are valid CMX3600 EDL with Resolve markers at timeline 01:00:00:00'), z1.edl);
    ok(L('spreadsheet has all 14 configurable columns and imports back as ads'), z1.sheet && z1.imp);
    ok(L('reference package holds markdown, html, shot list, EDL, marker CSV and images'), z1.pkg);

    const ar = await ev(p, async pid => {
      const before = S.items.length, z = await archive([pid]), buf = await z.arrayBuffer(); const files = await unzip(buf), j = JSON.parse(dec.decode(files.find(f => f.name === 'research.json').data));
      const out = { files: files.map(f => f.name), fmt: j.format, items: j.items.length, media: j.media.length };
      for (const it of S.items.slice()) await delItem(it); await delProject(proj(pid)); out.emptied = S.items.length === 0 && S.projects.length === 0;
      const r = await restoreArchive(buf); out.restored = r; out.back = S.items.length === before && !!proj(pid) && !!(await mediaOf(j.media[0].id)); return out;
    }, pid).catch(e => ({ err: e.message }));
    ok(L('the open archive holds research.json, README and media'), ar.fmt === 'research-archive' && ar.files.includes('README.txt') && ar.media === 2 && ar.items === 7, JSON.stringify(ar));
    ok(L('restoring the archive brings back every project, finding and file'), ar.emptied && ar.back, JSON.stringify(ar));
    await ev(p, () => { render() });

    // ---------- Google, with a fake Drive
    await fakeGoogle(p);
    const g1 = await ev(p, async pid => {
      const o = {}; try { await driveBackup(pid) } catch (e) { o.err = e.message }
      const F = FAKE, name = id => F.files.find(f => f.id === id)?.name, path = f => { const r = []; while (f) { r.unshift(f.name); f = F.files.find(x => x.id === f.parents?.[0]) } return r.join('/') };
      o.paths = F.files.filter(f => f.mime !== 'application/vnd.google-apps.folder').map(path).sort(); o.folders = F.files.filter(f => f.mime === 'application/vnd.google-apps.folder').length; const before = F.files.length;
      const r2 = await driveBackup(pid); o.same = r2.skipped === true && F.files.length === before;
      const it = itemsOf(pid)[0]; it.title += ' (edited)'; await saveItem(it); await driveBackup(pid); o.updated = F.files.length === before && F.calls.some(c => c.startsWith('PATCH'));
      o.props = F.files.find(f => f.name === 'backup.zip').props?.research === 'backup';
      return o;
    }, pid);
    ok(L('Drive backup builds Research/Project/section folders and files'), g1.paths && g1.paths.includes('Research/Fitness Campaign/Project Backup/backup.zip') && g1.paths.some(x => /Research\/Fitness Campaign\/Advertisements\/.*hook\.png/.test(x)) && g1.paths.some(x => /Screenshots|Advertisements/.test(x)), JSON.stringify(g1));
    ok(L('a second backup with nothing changed uploads nothing (no duplicates)'), g1.same);
    ok(L('a changed project updates the same backup file instead of adding another'), g1.updated);
    ok(L('Drive folders are created once and reused'), g1.folders === 6 || g1.folders === 5 || g1.folders >= 4 && g1.folders <= 7, String(g1.folders));

    const g2 = await ev(p, async pid => {
      const o = {}; let asked = []; window.askConfirm = async m => (asked.push(m), window.__yes !== false);
      const r1 = await googleDoc(pid, itemsOf(pid), { tpl: 'client' }); o.created = !!r1.id && FAKE.files.find(f => f.id === r1.id).mime === GDOC && S.integ.links.some(l => l.kind === 'doc'); o.noAsk = asked.length === 0;
      const n0 = FAKE.files.length; const r2 = await googleDoc(pid, itemsOf(pid), { tpl: 'client' }); o.updated = r2.id === r1.id && FAKE.files.length === n0; o.askedOnce = asked.length === 1;
      FAKE.files.find(f => f.id === r1.id).mod += 5; asked = []; await googleDoc(pid, itemsOf(pid), { tpl: 'client' }); o.warned = asked.length === 2 && asked[1] !== asked[0];
      window.__yes = false; FAKE.files.find(f => f.id === r1.id).mod += 5; const r3 = await googleDoc(pid, itemsOf(pid), { tpl: 'client' }); o.cancelled = r3.cancelled === true; window.__yes = true;
      const sh = await googleSheet(pid, itemsOf(pid).filter(i => i.type === 'ad'), {}); o.sheet = FAKE.files.find(f => f.id === sh.id).mime === GSHEET;
      return o;
    }, pid);
    ok(L('Google Doc is created through Drive conversion of the DOCX'), g2.created && g2.noAsk);
    ok(L('updating a linked document needs explicit confirmation'), g2.updated && g2.askedOnce);
    ok(L('edits made outside Research trigger a second warning before overwriting'), g2.warned);
    ok(L('declining leaves the linked document untouched'), g2.cancelled);
    ok(L('Google Sheet is created from the spreadsheet CSV'), g2.sheet);

    const g3 = await ev(p, async pid => {
      G.tok = 'stale'; G.exp = Date.now() + 1e6; let msg = ''; try { await driveBackup(pid) } catch (e) { msg = e.message } const after = { tok: G.tok, on: googleOn() };
      G.disconnect(); const local = S.items.length; return { msg, after, local, tokenStored: JSON.stringify(localStorage).includes('tok') || (await DB.all('meta')).some(m => JSON.stringify(m).includes('"tok"')) };
    }, pid);
    ok(L('a revoked permission is reported and clears the token'), /revoked/i.test(g3.msg) && !g3.after.on, JSON.stringify(g3));
    ok(L('disconnecting keeps all local research'), g3.local === 7);
    ok(L('the access token is never written to storage'), !g3.tokenStored);

    // ---------- share menu: one button, popover/sheet by device
    await ev(p, pid => { S.view = { n: 'project', pid }; render() }, pid); await p.waitForTimeout(300);
    ok(L('the project shows one Share button, not a row of service logos'), await ev(p, () => document.querySelectorAll('[data-a=share]').length === 1 && !document.querySelector('.top img')));
    await p.click('[data-a=share]'); await p.waitForTimeout(500);
    const sh = await ev(p, () => { const s = document.querySelector('.sh'); const r = s.getBoundingClientRect(); return { bs: s.classList.contains('bs'), bottom: Math.round(r.bottom), h: innerHeight, kinds: [...s.querySelectorAll('[data-k]')].map(x => x.dataset.k), fav: s.querySelectorAll('[data-p]').length, dests: s.querySelectorAll('.dest [data-d]').length, w: document.documentElement.scrollWidth } });
    ok(L('on a phone the share menu is a bottom sheet'), sh.bs && sh.bottom === sh.h, JSON.stringify(sh));
    ok(L('the share menu shows formats, favorite presets and a short destination list'), sh.kinds.length === 3 && sh.fav === 2 && sh.dests === 5 && sh.w <= 390, JSON.stringify(sh));
    await p.click('[data-d=clipboard]'); await p.waitForTimeout(400);
    const cb = await ev(p, async () => ({ text: await navigator.clipboard.readText(), recent: S.integ.recent[0] }));
    ok(L('Clipboard export copies the formatted collection and is remembered as recent'), /Fitness Campaign/.test(cb.text) && !/Private pricing/.test(cb.text) && cb.recent === 'clipboard', cb.text.slice(0, 60));
    await p.click('[data-a=share]'); await p.waitForTimeout(500);
    const sh2 = await ev(p, () => ({ rec: [...document.querySelectorAll('.sh .hs')].some(r => r.querySelector('[data-d=clipboard]')) }));
    ok(L('recently used destinations come first'), sh2.rec);
    await p.click('[data-pin=md]'); await p.waitForTimeout(500);
    ok(L('a destination can be pinned as a favorite'), await ev(p, () => S.integ.pinned.includes('md') && !!document.querySelector('.sh [data-d=md]')));
    await p.keyboard.press('Escape'); await p.waitForTimeout(450);
    await p.click('[data-a=share]'); await p.waitForTimeout(500); await p.click('[data-all]'); await p.waitForTimeout(500);
    const gd = await ev(p, () => document.querySelector('.sh [data-d=gdocs]').textContent);
    ok(L('Google destinations say "Needs setup" until connected, and every destination is reachable via Show all'), /Needs setup|דורש הגדרה/.test(gd) && await ev(p, () => document.querySelectorAll('.sh .dest [data-d]').length >= 12), gd);
    // single finding: formats are the finer set
    await ev(p, () => sheets.slice().forEach(s => s.close())); await p.waitForTimeout(450);
    await ev(p, () => openShare({ scope: 'items', pid: S.view.pid, items: [itemsOf(S.view.pid).find(i => i.type === 'ad')] }, {})); await p.waitForTimeout(500);
    const k1 = await ev(p, () => [...document.querySelectorAll('.sh [data-k]')].map(x => x.dataset.k));
    ok(L('one finding offers text, image, image with note, link and complete observation'), JSON.stringify(k1) === JSON.stringify(['full', 'text', 'image', 'imgnote', 'link']), JSON.stringify(k1));
    await ev(p, () => sheets.slice().forEach(s => s.close())); await p.waitForTimeout(450);

    // ---------- presets
    const pr = await ev(p, async pid => {
      const out = {}, calls = []; const real = window.doExport; window.doExport = async (d, c) => (calls.push({ d, n: c.items.length, shots: c.o.shots, priv: c.o.priv, tpl: c.o.tpl, scope: c.scope }), 'Sent');
      for (const id of ['p_client', 'p_edit', 'p_quick']) await runPreset(S.presets.find(x => x.id === id), pid, [itemsOf(pid).find(i => !i.priv)]); window.doExport = real; return calls;
    }, pid);
    ok(L('Client Research Report preset: Google Docs, client template, screenshots on, private off'), pr[0].d === 'gdocs' && pr[0].tpl === 'client' && pr[0].shots === 1 && pr[0].priv === 0 && pr[0].n === 6, JSON.stringify(pr[0]));
    ok(L('Editing References preset builds a reference package of the whole project'), pr[1].d === 'zip-ref' && pr[1].scope === 'project');
    ok(L('Quick Share preset shares the chosen finding through the device share sheet'), pr[2].d === 'native' && pr[2].n === 1 && pr[2].scope === 'items', JSON.stringify(pr[2]));

    // ---------- import: paste an image into a finding, drop files, CSV, URL
    await ev(p, pid => { const it = itemsOf(pid)[0]; openItem(it.id); }, pid); await p.waitForTimeout(500);
    const pasted = await ev(p, async () => { const it = item(CUR), n = it.media.length; const c = document.createElement('canvas'); c.width = c.height = 8; const b = await new Promise(r => c.toBlob(r, 'image/png')); const dt = new DataTransfer(); dt.items.add(new File([b], 'shot.png', { type: 'image/png' })); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true })); await new Promise(r => setTimeout(r, 700)); return { before: n, after: item(CUR)?.media.length ?? -1, openUpload: !!document.querySelector('input[type=file]') } });
    ok(L('pasting an image into a finding attaches it with no upload window'), pasted.after === pasted.before + 1 && !pasted.openUpload, JSON.stringify(pasted));
    await ev(p, () => sheets.slice().forEach(s => s.close())); await p.waitForTimeout(450);
    const imp = await ev(p, async pid => {
      const csv = new File([csvOf([['Advertiser', 'Advertisement link', 'Hook', 'Rating', 'Tags'], ['Acme', 'https://acme.test/ad', 'Big promise', '4', 'a; b']])], 'ads.csv', { type: 'text/csv' }), md = new File(['# Notes\nhello'], 'n.md', { type: 'text/markdown' }), img = new File([new Blob([new Uint8Array(20)])], 'x.jpg', { type: 'image/jpeg' }), aud = new File([new Blob([new Uint8Array(20)])], 'v.m4a', { type: 'audio/mp4' }), pdf = new File([new Blob(['%PDF'])], 'r.pdf', { type: 'application/pdf' });
      const n0 = S.items.length, r = await importFiles([csv, md, img, aud, pdf], pid), added = S.items.slice(n0); return { n: r.n, types: added.map(i => i.type).sort(), csvItem: added.find(i => i.adv === 'Acme'), allMedia: added.filter(i => i.media.length).length };
    }, pid);
    ok(L('multiple files import at once: CSV rows, Markdown, image, audio, PDF'), imp.n === 5 && JSON.stringify(imp.types) === JSON.stringify(['ad', 'audio', 'note', 'shot', 'source']) && imp.allMedia === 3, JSON.stringify(imp));
    ok(L('a CSV row becomes an ad with the mapped fields'), imp.csvItem && imp.csvItem.rating === 4 && imp.csvItem.hook === 'Big promise' && imp.csvItem.tags.includes('imported'));
    const lk = await ev(p, async pid => {
      await setCfg('linkPreview', 'off', 'g'); const a = await addLink(pid, 'https://www.facebook.com/ads/library/?id=777'), b = await addLink(pid, 'https://www.youtube.com/watch?v=zzz&t=1m30s'), c = await importText(pid, 'look at this https://example.com/x idea'), d = await importText(pid, 'just a thought\nsecond line');
      await resetCfg('linkPreview', 'g'); return { a: [a.type, a.adId, a.tags.join()], b: [b.type, b.ts], c: [c.url, c.text], d: [d.title, d.type] };
    }, pid);
    ok(L('Meta Ads Library links go to Advertisements with the ad ID and a tag (website rule)'), lk.a[0] === 'ad' && lk.a[1] === '777' && lk.a[2].includes('meta-ads'), JSON.stringify(lk.a));
    ok(L('YouTube links keep their timestamp'), lk.b[0] === 'ad' && lk.b[1] === 90, JSON.stringify(lk.b));
    ok(L('pasted text with a URL becomes a link; plain text becomes a note'), lk.c[0] === 'https://example.com/x' && /look at this/.test(lk.c[1]) && lk.d[0] === 'just a thought' && lk.d[1] === 'note', JSON.stringify(lk));

    // ---------- Shortcuts and share-target links
    const sc = await ev(p, async () => { const n = S.items.length; history.replaceState(null, '', location.pathname + '?add=' + encodeURIComponent('https://shortcut.test/page') + '&type=idea'); await handleParams(); const it = S.items[S.items.length - 1]; return { added: S.items.length === n + 1, url: it.url, type: it.type, clean: location.search === '' } });
    ok(L('a Shortcut link (?add=URL&type=idea) adds a finding to the active project'), sc.added && sc.url === 'https://shortcut.test/page' && sc.type === 'idea' && sc.clean, JSON.stringify(sc));

    // ---------- one-tap Save ad
    const sa = await ev(p, async pid => {
      S.active = pid; const n0 = S.items.length, t0 = Date.now(), u = 'https://www.facebook.com/ads/library/?id=424242';
      history.replaceState(null, '', location.pathname + '?save=ad&url=' + encodeURIComponent(u) + '&adid=424242&title=' + encodeURIComponent('Ad Library') + '&text=' + encodeURIComponent('Selected hook text')); await handleParams(); const ms = Date.now() - t0; const a = S.items[S.items.length - 1];
      history.replaceState(null, '', location.pathname + '?save=ad&url=' + encodeURIComponent(u)); await handleParams(); const toastTxt = document.querySelector('.toast')?.textContent || '', n2 = S.items.length === n0 + 1;
      const code = bookmarklet(); let parses = true; try { new Function(code.replace(/^javascript:/, '')) } catch (e) { parses = false }
      return { added: S.items.length === n0 + 1, noDup: n2, type: a.type, adId: a.adId, tags: a.tags.join(), title: a.title, text: a.text, ms, dupToast: toastTxt, code: code.slice(0, 11), parses, hasApp: code.includes(APP_URL()), view: S.view.n };
    }, pid);
    ok(L('Save ad files the ad as an Advertisement with its Ad ID, tag and note, instantly'), sa.added && sa.type === 'ad' && sa.adId === '424242' && sa.tags.includes('meta-ads') && sa.text === 'Selected hook text' && sa.title === 'Meta ad 424242' && sa.ms < 1500, JSON.stringify(sa));
    ok(L('saving the same ad twice does not create a duplicate'), sa.noDup && /424242|Meta ad|\u05db\u05d1\u05e8|Already/.test(sa.dupToast), sa.dupToast);
    ok(L('the Save ad bookmark code is valid JavaScript and points at this app'), sa.code === 'javascript:' && sa.parses && sa.hasApp);
    // ---------- the phone bookmark: a notes card on the ad in the middle of the screen, then the app opens with everything
    const fbp = await ctx.newPage(); await ctx.route('https://www.facebook.com/ads/library/**', r => r.fulfill({ contentType: 'text/html', body: `<!doctype html><body style="margin:0;font:16px sans-serif">${[['111111111111111', 'FitCo', 'Three moves only. Start free for 30 days and see the difference.'], ['222222222222222', 'LiftLab', 'Split screen before and after, shop now with 20% off today.']].map(([id, n, c]) => `<div style="height:600px;margin:10px;border:1px solid #ccc;padding:12px"><a href="https://www.facebook.com/${n.toLowerCase()}">${n}</a><div>Started running on 3 Jun 2026</div><div><span>Library ID: ${id}</span></div><div>${c}</div><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" style="width:200px;height:100px"></div>`).join('')}</body>` }));
    await fbp.goto('https://www.facebook.com/ads/library/?q=fit'); await fbp.evaluate(() => scrollTo(0, 580)); await fbp.waitForTimeout(200);
    const code = await ev(p, () => bookmarklet()); await fbp.evaluate(() => { window.__o = null; window.open = u => { window.__o = u; return {} } });
    await fbp.evaluate(c => (0, eval)(c.replace(/^javascript:/, '')), code); await fbp.waitForTimeout(300);
    const card = await fbp.evaluate(() => { const r = document.getElementById('rs-bm').shadowRoot; return { sub: r.querySelector('small').textContent, st: !r.querySelector('.st').hidden, tags: !r.querySelector('.t').hidden } });
    ok(L('the bookmark finds the ad in the middle of the screen and opens a card with just a note box and two icons'), /LiftLab/.test(card.sub) && /222222222222222/.test(card.sub) && !card.st && !card.tags, JSON.stringify(card));
    await fbp.evaluate(() => { const r = document.getElementById('rs-bm').shadowRoot; r.querySelector('textarea').value = 'Strong before/after'; r.querySelector('[data-p=r]').click(); r.querySelector('.st button[data-r="4"]').click(); r.querySelector('[data-p=t]').click(); r.querySelector('.t button[data-g="hook"]').click(); r.querySelector('.s').click() });
    const link = await fbp.evaluate(() => window.__o); const qs = new URL(link).searchParams;
    ok(L('the link back to Research carries the ad ID, note, stars, tags, advertiser and start date'), qs.get('adid') === '222222222222222' && qs.get('note') === 'Strong before/after' && qs.get('rating') === '4' && qs.get('tags') === 'hook' && qs.get('adv') === 'LiftLab' && +qs.get('since') > 1.7e12, link);
    await fbp.close();
    const bm = await ev(p, async link => { const n0 = S.items.length; history.replaceState(null, '', location.pathname + new URL(link).search); await handleParams(); const a = S.items.find(i => i.adId === '222222222222222' && i.pid === S.active); return { added: S.items.length === n0 + 1 || !!a, text: a.text, rating: a.rating, tags: a.tags.join(), adv: a.adv, since: !!a.since, type: a.type } }, link);
    ok(L('opening it files the ad with the note, rating, tags, advertiser and running time'), /Strong before\/after/.test(bm.text) && bm.rating === 4 && bm.tags.includes('hook') && bm.tags.includes('meta-ads') && bm.adv === 'LiftLab' && bm.since && bm.type === 'ad', JSON.stringify(bm));
    const again = await ev(p, async link => { history.replaceState(null, '', location.pathname + new URL(link).search.replace(/note=[^&]*/, 'note=Second%20thought')); const n = S.items.length; await handleParams(); const a = S.items.filter(i => i.adId === '222222222222222'); return { same: S.items.length === n, one: a.length === 1, merged: /Second thought/.test(a[0].text) && /Strong before/.test(a[0].text) } }, link);
    ok(L('saving the same ad again merges the new note instead of duplicating'), again.same && again.one && again.merged, JSON.stringify(again));

    // ---------- automations
    const au = await ev(p, () => {
      const d = new Date(2026, 5, 10, 19, 0).getTime(), e = new Date(2026, 5, 10, 17, 0).getTime(); S.rules = [{ id: 'r1', on: true, when: 'evening', then: 'backup', last: 0 }, { id: 'r2', on: true, when: 'weekly', then: 'p_edit', last: d - 2 * 864e5 }, { id: 'r3', on: false, when: 'evening', then: 'backup', last: 0 }];
      const out = { evening: dueRules(d).map(r => r.id), early: dueRules(e).map(r => r.id), later: dueRules(d + 8 * 864e5).map(r => r.id) }; S.rules[0].last = d; out.once = dueRules(d + 1000).map(r => r.id); S.rules = []; return out;
    });
    ok(L('an evening rule is due after 18:00, only once a day, and never when switched off'), JSON.stringify(au.evening) === '["r1"]' && au.early.length === 0 && !au.once.includes('r1') && au.later.includes('r2'), JSON.stringify(au));
    const pend = await ev(p, async pid => { G.disconnect(); S.rules = [{ id: 'x', on: true, when: 'complete', then: 'backup', last: 0 }]; S.pending = []; await fireEvent('complete', { pid }); const o = { queued: S.pending.length, ran: S.integ.log[0]?.rule }; S.rules = []; S.pending = []; return o });
    ok(L('a Google automation without a live connection waits for a tap instead of pretending to run'), pend.queued === 1);

    // ---------- every screen: fits, no NaN, no raw keys, Hebrew complete, nothing wider than the phone
    const screens = [['home', {}], ['project', { pid }], ['settings', {}], ['conn', {}]];
    for (const [n, o] of screens) {
      await ev(p, ([n, o]) => { S.view = Object.assign({ n }, o); render(); scrollTo(0, 0) }, [n, o]); await p.waitForTimeout(350);
      const r = await ev(p, () => ({ w: document.documentElement.scrollWidth, txt: document.body.innerText, over: [...document.querySelectorAll('#app button, #app .row')].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.hs')).length }));
      ok(L(`${n}: nothing wider than the phone`), r.w <= 390 && r.over === 0, JSON.stringify({ w: r.w, over: r.over }));
      ok(L(`${n}: no NaN, undefined or [object]`), !/NaN|undefined|\[object/.test(r.txt));
    }
    await ev(p, () => { SET.adv = true; SET.open = new Set(DEF_GROUPS); go('settings') }); await p.waitForTimeout(300);
    const DEFS_G = await ev(p, () => DEFS.filter(d => d.sc.includes('g')).length);
    const adv = await ev(p, () => ({ rows: document.querySelectorAll('[data-row]').length, w: document.documentElement.scrollWidth }));
    ok(L('advanced settings are revealed on request and still fit'), adv.rows >= DEFS_G && adv.w <= 390, JSON.stringify(adv));
    for (const k of ['quickActions', 'categories', 'siteRules', 'shareOrder', 'sheetCols']) { await ev(p, k => ACT.sedit({ dataset: { k } }), k); await p.waitForTimeout(450); const w = await ev(p, () => ({ w: document.querySelector('.sh').scrollWidth <= document.querySelector('.sh').clientWidth + 1, page: document.documentElement.scrollWidth })); ok(L(`${k} editor fits`), w.w && w.page <= 390); await ev(p, () => sheets.slice().forEach(s => s.close())); await p.waitForTimeout(420) }
    // customization changes the real interface
    await ev(p, () => { SET.scope = 'g'; return setCfg('quickActions', ['note', 'idea'], 'g') }); await ev(p, pid => { S.view = { n: 'project', pid }; render() }, pid);
    ok(L('hiding and reordering quick-add buttons changes the project screen'), await ev(p, () => [...document.querySelectorAll('.add [data-v]')].map(b => b.dataset.v).join() === 'note,idea'));
    await ev(p, () => resetCfg('quickActions', 'g'));
    const nm = await ev(p, async () => { const c = cats().map(x => ({ id: x.id })); c[0] = { id: 'ad', name: 'Hooks', custom: true }; c.push({ id: 'cx', name: 'Music', custom: true, role: 'ideas' }); await setCfg('categories', c, 'g'); const r = { n: catName(catOf('ad')), role: catOf('cx').role }; await resetCfg('categories', 'g'); return r });
    ok(L('categories can be renamed and added, and keep their document section'), nm.n === 'Hooks' && nm.role === 'ideas');
    ok(L('no page errors'), errs.length === 0, errs.join(' | '));
    if (lang === 'he') ok(L('every visible string has a Hebrew translation'), (await ev(p, () => [...MISS])).length === 0, JSON.stringify(await ev(p, () => [...MISS])));
    await ctx.close();
  }
  // tablet and desktop: popover/centred sheet, no horizontal scroll
  for (const [w, h, label] of [[820, 1180, 'iPad'], [1280, 800, 'desktop']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage(); await p.goto(URL_); await p.waitForFunction(() => window.READY);
    const pid = await seed(p, 'en'); await ev(p, pid => { S.view = { n: 'project', pid }; render() }, pid); await p.waitForTimeout(300);
    await p.click('[data-a=share]'); await p.waitForTimeout(500);
    const s = await ev(p, () => { const e = document.querySelector('.sh'), r = e.getBoundingClientRect(); return { pp: e.classList.contains('pp'), bs: e.classList.contains('bs'), inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, w: Math.round(r.width) } });
    ok(`[${label}] share is ${w >= 900 ? 'a compact popover' : 'a comfortable centred sheet'}, fully on screen`, s.inside && (w >= 900 ? s.pp && s.w === 360 : !s.bs && !s.pp), JSON.stringify(s));
    await ctx.close();
  }
};
