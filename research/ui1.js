// Research: interface part 1. Helpers, sheets, home, project, finding detail, share menu, capture.
const ICO = {
  plus: 'M12 5v14M5 12h14', share: 'M12 3v12M8 7l4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>', back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1', image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.5"/><path d="M21 16l-5-5-8 9"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>', note: 'M6 3h9l4 4v14H6zM9 12h7M9 16h5', idea: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z',
  doc: 'M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6', sheet: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M10 4v16"/>', cloud: 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 10a4 4 0 0 1 0 8z', check: 'M5 12.5l4.5 4.5L19 7.5',
  star: 'M12 3l2.6 5.6 6 .7-4.4 4.1 1.2 6L12 16.5 6.6 19.4l1.2-6L3.4 9.3l6-.7z', pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v8', up: 'M6 14l6-6 6 6', down: 'M6 10l6 6 6-6', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', chev: 'M9 6l6 6-6 6', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', flag: 'M5 21V4M5 4h11l-2 4 2 4H5', bolt: 'M13 2L5 14h6l-1 8 8-12h-6z',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>', clip: '<rect x="6" y="5" width="12" height="16" rx="2"/><path d="M9 5V4h6v1M9 11h6M9 15h4"/>', pencil: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', chat: 'M4 5h16v11H9l-5 4z', play: 'M8 5l11 7-11 7z', stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>', dots: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', open: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
};
const ic = (n, s = 22) => `<svg class="${n === 'back' || n === 'chev' ? 'fl' : ''}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(ICO[n] || ICO.note).startsWith('<') ? ICO[n] || ICO.note : `<path d="${ICO[n] || ICO.note}"/>`}</svg>`;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e };

/* ---------- file-type icons: the familiar colours (Word blue, Excel green, PDF red, ZIP yellow) so a file is recognised at a glance ---------- */
const FIC = { pdf: ['#E5252A', 'PDF'], docx: ['#185ABD', 'W'], xlsx: ['#107C41', 'X'], csv: ['#107C41', 'CSV'], pptx: ['#C43E1C', 'P'], md: ['#4B5563', 'MD'], html: ['#E8750F', '</>'], zip: ['#E3A008', 'ZIP'], json: ['#6B7280', '{ }'], edl: ['#7A4DFF', 'EDL'], txt: ['#6B7280', 'TXT'], img: ['#0E9BB5', ''], audio: ['#B04BD8', ''], video: ['#D6336C', ''], gdoc: ['#4285F4', ''], gsheet: ['#0F9D58', ''], gdrive: ['#F2A900', ''], file: ['#8A8A91', ''] };
function fileIcon(k, s = 40) {
  const [c, lab] = FIC[k] || FIC.file;
  const glyph = k === 'img' ? '<circle cx="14.5" cy="19" r="2.2" fill="#fff"/><path d="M9 29l5.5-6 4 4 3-3 5.5 5z" fill="#fff"/>' : k === 'audio' ? '<path d="M17 28V16l9-2v12" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="14.5" cy="28" r="2.6" fill="#fff"/><circle cx="23.5" cy="26" r="2.6" fill="#fff"/>' : k === 'video' ? '<rect x="9" y="17" width="14" height="12" rx="2.5" fill="#fff"/><path d="M25 21l6-3v11l-6-3z" fill="#fff"/>' : k === 'gdoc' ? '<path d="M12 19h16M12 24h16M12 29h10" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>' : k === 'gsheet' ? '<rect x="11" y="18" width="18" height="14" rx="1.5" fill="none" stroke="#fff" stroke-width="2"/><path d="M11 23h18M11 28h18M18 18v14" stroke="#fff" stroke-width="2"/>' : k === 'gdrive' ? '<path d="M16 15h8l8 14h-8zM16 15l-8 14 4 7M12 36h20l4-7" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" transform="translate(0 -3)"/>' : k === 'zip' ? '<path d="M18 4v5M22 7v5M18 10v5M22 13v5" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".9"/><rect x="16" y="20" width="8" height="8" rx="2" fill="#fff"/><text x="20" y="35" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="7" fill="#fff">ZIP</text>' : `<text x="20" y="${lab.length > 2 ? 31 : 32}" text-anchor="middle" font-family="-apple-system,Segoe UI,Arial,sans-serif" font-weight="800" font-size="${lab.length > 3 ? 9 : lab.length > 2 ? 10.5 : lab.length > 1 ? 11 : 17}" fill="#fff">${esc(lab)}</text>`;
  return `<svg width="${s}" height="${s}" viewBox="0 0 40 40" aria-hidden="true" style="display:block"><path d="M8 3h16l9 9v23a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z" fill="${c}"/><path d="M24 3l9 9h-6a3 3 0 0 1-3-3z" fill="#000" opacity=".22"/>${glyph}</svg>`;
}
const extKind = (name, mime = '') => { const e = (String(name).split('.').pop() || '').toLowerCase(); return /^image/.test(mime) ? 'img' : /^audio/.test(mime) ? 'audio' : /^video/.test(mime) ? 'video' : ({ pdf: 'pdf', doc: 'docx', docx: 'docx', xls: 'xlsx', xlsx: 'xlsx', csv: 'csv', ppt: 'pptx', pptx: 'pptx', md: 'md', html: 'html', zip: 'zip', json: 'json', edl: 'edl', txt: 'txt', png: 'img', jpg: 'img', jpeg: 'img', heic: 'img', mp3: 'audio', m4a: 'audio', wav: 'audio', mp4: 'video', mov: 'video' })[e] || 'file' };
const DEST_FI = { md: 'md', html: 'html', docx: 'docx', pdf: 'pdf', zip: 'zip', 'zip-ref': 'zip', notion: 'zip', csv: 'csv', shots: 'csv', markers: 'csv', edl: 'edl', mood: 'html', json: 'zip', gdocs: 'gdoc', gsheets: 'gsheet', gdrive: 'gdrive' };
const ACT = {}; S.view = { n: 'home' };

/* scrolling areas fade where there is more; segmented highlights follow the real button */
function fadeOne(e) { if (e.matches('.hs')) { const max = e.scrollWidth - e.clientWidth, sl = Math.abs(e.scrollLeft), rtl = getComputedStyle(e).direction === 'rtl'; const atStart = sl < 4, atEnd = sl > max - 4; const hasMore = max > 4; e.dataset.l = hasMore && !atStart ? (rtl ? 0 : 1) : 0; e.dataset.r = hasMore && !atEnd ? (rtl ? 0 : 1) : 0; if (rtl) { e.dataset.r = 0; e.dataset.l = 0; if (hasMore && !atEnd) e.dataset.l = 1; if (hasMore && !atStart) e.dataset.r = 1 } } else { const max = e.scrollHeight - e.clientHeight; e.dataset.t = max > 4 && e.scrollTop > 4 ? 1 : 0; e.dataset.b = max > 4 && e.scrollTop < max - 4 ? 1 : 0 } }
function fadeAll(root = document) { $$('.hs,.vs', root).forEach(e => { if (!e._f) { e._f = 1; e.addEventListener('scroll', () => fadeOne(e), { passive: true }) } fadeOne(e) }) }
function segFix(root = document) { $$('.seg', root).forEach(s => { const b = s.querySelector('button.on'), i = s.querySelector('i'); if (b && i) { i.style.transition = 'none'; i.style.left = b.offsetLeft + 'px'; i.style.width = b.offsetWidth + 'px'; requestAnimationFrame(() => i.style.transition = '') } }) }
const seg = (opts, val, attr) => `<div class="seg" role="radiogroup"><i></i>${opts.map(([v, l]) => `<button role="radio" aria-checked="${v == val}" class="${v == val ? 'on' : ''}" ${attr} data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
const tog = (on, attr, label) => `<button class="tg ${on ? 'on' : ''}" role="switch" aria-checked="${!!on}" aria-label="${esc(label || '')}" ${attr}></button>`;

/* sheets: centred (phone, default), bottom sheet (share on phone), popover (share on desktop) */
const sheets = []; let CUR = null;
function sheet(html, o = {}) {
  const ov = el('div', 'ov'), sh = el('div', 'sh ' + (o.cls || '')); sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', o.label || '');
  sh.innerHTML = (o.cls === 'bs' ? '<div class="grab"></div>' : '') + `<button class="xb" data-close aria-label="${t('Close')}">${ic('close', 16)}</button>` + html; document.body.append(ov, sh);
  if (o.anchor && o.cls === 'pp') { const r = o.anchor.getBoundingClientRect(), rtl = document.dir === 'rtl'; sh.style.top = Math.min(r.bottom + 8, innerHeight - 200) + 'px'; sh.style.left = Math.max(12, Math.min(innerWidth - 372, r.right - 360)) + 'px' }
  const api = { el: sh, close() { if (api.gone) return; api.gone = 1; sheets.splice(sheets.indexOf(api), 1); ov.classList.remove('o'); sh.classList.remove('o'); setTimeout(() => { ov.remove(); sh.remove() }, 380); o.onclose && o.onclose() } };
  ov.onclick = api.close; sh.querySelector('[data-close]').onclick = api.close; sheets.push(api);
  requestAnimationFrame(() => { ov.classList.add('o'); sh.classList.add('o'); fadeAll(sh); segFix(sh) }); setTimeout(() => { fadeAll(sh); segFix(sh) }, 60);
  return api;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheets.length) sheets[sheets.length - 1].close() });
function askConfirm(msg, okLabel) { return new Promise(res => { let v = false; const s = sheet(`<div class="shd" style="margin-top:14px">${esc(msg)}</div><div class="trio"><button class="ib" data-n aria-label="${t('Cancel')}">${ic('close')}</button><button class="ib p" data-y aria-label="${esc(okLabel || t('Done'))}">${ic('check')}</button></div>${okLabel ? `<p class="sub" style="text-align:center">${esc(okLabel)}</p>` : ''}`, { onclose: () => res(v) }); s.el.querySelector('[data-y]').onclick = () => { v = true; s.close() }; s.el.querySelector('[data-n]').onclick = () => s.close() }) }
let toastT;
function toast(msg, undo) { $('.toast')?.remove(); const e = el('div', 'toast', `<span>${esc(LANG === 'he' && HE[msg] ? HE[msg] : msg)}</span>${undo ? `<button>${t('Undo')}</button>` : ''}`); e.setAttribute('role', 'status'); document.body.append(e); requestAnimationFrame(() => e.classList.add('o')); if (undo) e.querySelector('button').onclick = () => { undo(); e.remove() }; clearTimeout(toastT); toastT = setTimeout(() => { e.classList.remove('o'); setTimeout(() => e.remove(), 320) }, undo ? 5000 : 2600) }
async function guard(f) { try { return await f() } catch (e) { toast(t(e.message) === e.message && /^Google|Server|Wrong/.test(e.message) ? e.message : e.message); if (/revoked|Connect Google|client ID|API key/.test(e.message)) setTimeout(() => go('conn'), 400) } }

/* ---------- navigation and render ---------- */
function go(n, o = {}) { S.view = Object.assign({ n }, o); render(); scrollTo(0, 0) }
const activeP = () => proj(S.active) || S.projects.find(p => p.status === 'active') || S.projects[0];
function nav() { const v = S.view.n === 'project' ? 'home' : S.view.n; return `<nav aria-label="Research">${[['home', 'Projects', 'folder'], ['conn', 'Connections', 'cloud'], ['settings', 'Settings', 'gear']].map(([k, l, i]) => `<button data-a="go" data-v="${k}" class="${v === k ? 'on' : ''}" ${v === k ? 'aria-current="page"' : ''}>${ic(i)}<span>${t(l)}</span></button>`).join('')}</nav>` }
async function hydrate() { for (const e of $$('[data-m]')) { const m = await mediaOf(e.dataset.m); if (!m) continue; if (/^image\//.test(m.type)) { const u = await mediaURL(m.id); e.style.backgroundImage = `url("${u}")` } else { e.style.background = 'none'; e.innerHTML = fileIcon(extKind(m.name, m.type), e.dataset.nm ? 44 : 40) + (e.dataset.nm ? `<span class="fn">${esc(m.name)}</span>` : '') } } }
function render() {
  applyEnv(); const v = S.view; let h = '';
  h = v.n === 'home' ? homeV() : v.n === 'project' ? projectV() : v.n === 'settings' ? settingsV() : connV();
  $('#app').innerHTML = `<main class="va">${h}</main>` + nav(); segFix(); fadeAll(); hydrate(); if (typeof svcPaint === 'function') svcPaint();
}
const monday = () => Date.now() - 7 * 864e5;
const proW = p => itemsOf(p.id).length;
function homeV() {
  const secs = cfg('home'), act = S.projects.filter(p => p.status === 'active'), done = S.projects.filter(p => p.status === 'done'), week = S.items.filter(i => i.created > monday()).length;
  const card = (p, k) => `<button class="pc" data-a="open" data-id="${p.id}" style="animation-delay:${Math.min(k, 4) * .05}s"><b>${esc(p.name)}</b><span class="sub">${proW(p)} ${t(proW(p) === 1 ? 'capture' : 'captures')}${p.id === S.active ? ' · <span class="pos">' + t('Active') + '</span>' : ''}${p.status === 'done' ? ' · ' + ic('check', 13) : ''}</span>${p.objective ? `<span class="ob">${esc(p.objective)}</span>` : ''}</button>`;
  let h = `<div class="top"><h1>Research.</h1><button class="ib p" data-a="newproj" aria-label="${t('New project')}">${ic('plus')}</button></div>`;
  h += banners();
  for (const s of secs) {
    if (s === 'hero') h += `<div class="hero"><div class="hv" aria-live="polite">${week}</div><div class="sub">${t('captures')} · ${t('this week')}</div></div>`;
    if (s === 'projects') h += act.length ? `<div class="sec">${t('Projects')}</div>` + act.map(card).join('') : `<div class="empty">${t('Start a project, then add your first finding.')}</div>`;
    if (s === 'recent') { const r = S.items.slice().sort((a, b) => b.created - a.created).slice(0, 5); if (r.length) h += `<div class="sec">${t('Latest findings')}</div>` + r.map(itemRow).join('') }
  }
  if (done.length) h += `<div class="sec">${t('Completed')}</div>` + done.map(card).join('');
  return h;
}
function banners() {
  let h = ''; for (const b of (S.banner || [])) h += `<div class="banner"><span>${esc(t(b.msg))}</span><button data-a="${b.a}">${t(b.btn)}</button></div>`; return h;
}
const stars = n => n ? `<span class="stars" aria-label="${n}">${'★'.repeat(n)}</span>` : '';
function itemRow(i, k = 0, sel) {
  const c = catOf(i.type), th = i.media.find(id => true), isImg = i.media.length && true;
  const thumb = isImg ? `<div class="th" data-m="${i.media[0]}">${''}</div>` : i.thumb ? `<div class="th" style="background-image:url('${esc(i.thumb)}')"></div>` : `<div class="th">${ic(({ ad: 'play', shot: 'image', audio: 'mic', idea: 'idea', source: 'link', action: 'check', conclusion: 'flag' })[i.type] || 'note', 22)}</div>`;
  return `<button class="it ${sel ? 'sel' : ''}" data-a="item" data-id="${i.id}" style="animation-delay:${Math.min(k, 6) * .03}s">${thumb}<span class="tt"><b>${esc(titleOf(i) || catName(c))}</b><span class="sub">${esc(catName(c))}${i.ts != null ? ' · <span class="ts">' + fmtT(i.ts) + '</span>' : ''}${i.since ? ' · ' + Math.max(0, Math.round((Date.now() - i.since) / 864e5)) + ' ' + t('days') : ''}${i.priv ? ' · ' + t('Private') : ''}${i.ready ? ' · ✓' : ''}</span></span>${cfg('ratings', { pid: i.pid }) ? stars(i.rating) : ''}</button>`;
}
function projectV() {
  const v = S.view, p = proj(v.pid); if (!p) return (S.view = { n: 'home' }, homeV());
  const all = itemsOf(p.id), usedC = cats().filter(c => all.some(i => i.type === c.id)), list = v.cat && v.cat !== 'all' ? all.filter(i => i.type === v.cat) : all, sel = v.sel;
  const qa = cfg('quickActions', { pid: p.id }), QA = { note: ['note', 'Note'], link: ['link', 'Link'], photo: ['image', 'Photo'], voice: ['mic', 'Voice'], paste: ['clip', 'Paste'], sketch: ['pencil', 'Sketch'], idea: ['idea', 'Idea'] };
  return `<div class="top"><button class="ib" data-a="go" data-v="home" aria-label="${t('Back')}">${ic('back')}</button><h1 data-a="editproj">${esc(p.name)}</h1><button class="ib p" data-a="share" data-s="${sel ? 'sel' : 'project'}" aria-label="${t('Share or export')}">${ic('share')}</button><button class="ib" data-a="projmenu" aria-label="${t('More')}">${ic('dots')}</button></div>`
    + (p.status === 'done' ? `<div class="sub" style="margin:0 4px 8px">✓ ${t('Completed')}</div>` : '') + (sel ? `<div class="banner"><span>${t('Selected')}: ${sel.size}</span><button data-a="endsel">${t('Done')}</button></div>` : '')
    + `<div class="hrow hs add" role="toolbar" aria-label="${t('Add')}">${qa.map(k => `<button class="pill" data-a="add" data-v="${k}">${ic(QA[k][0], 17)}${t(QA[k][1])}</button>`).join('')}</div>`
    + (usedC.length > 1 ? `<div class="hrow hs" role="tablist">${[{ id: 'all', n: t('All') }, ...usedC.map(c => ({ id: c.id, n: catName(c) }))].map(c => `<button class="pill ${(v.cat || 'all') === c.id ? 'on' : ''}" role="tab" data-a="cat" data-v="${c.id}">${esc(c.n)}</button>`).join('')}</div>` : '')
    + `<div style="margin-top:12px">${list.length ? list.map((i, k) => itemRow(i, k, sel && sel.has(i.id))).join('') : `<div class="empty">${t(all.length ? 'Nothing here yet' : 'Add a finding with +')}</div>`}</div>`;
}

/* ---------- actions: home and project ---------- */
ACT.go = e => { go(e.dataset.v) };
ACT.open = e => { S.active = e.dataset.id; saveMeta('active', S.active); go('project', { pid: e.dataset.id }) };
ACT.cat = e => { S.view.cat = e.dataset.v; render() };
ACT.endsel = () => { S.view.sel = null; render() };
ACT.item = e => { const v = S.view; if (v.sel) { v.sel.has(e.dataset.id) ? v.sel.delete(e.dataset.id) : v.sel.add(e.dataset.id); render() } else openItem(e.dataset.id) };
ACT.newproj = () => {
  const s = sheet(`<div class="shd">${t('New project')}</div><input class="f" id="pn" placeholder="${t('Project name')}" aria-label="${t('Project name')}" autocomplete="off"><div id="more"></div><div class="trio"><button class="ib p" data-ok aria-label="${t('Create')}">${ic('check')}</button></div><p class="sub" style="text-align:center;margin:10px 0 0">${t('Everything is saved on this device')}</p>`);
  const go2 = async () => { const p = await newProject($('#pn', s.el).value); s.close(); S.view = { n: 'project', pid: p.id }; render() }; s.el.querySelector('[data-ok]').onclick = go2; $('#pn', s.el).onkeydown = e => { if (e.key === 'Enter') go2() }; setTimeout(() => $('#pn', s.el).focus(), 380);
};
ACT.editproj = () => {
  const p = proj(S.view.pid), s = sheet(`<div class="shd">${t('Project name')}</div><input class="f" id="pn" value="${esc(p.name)}" aria-label="${t('Project name')}"><label class="gl" for="po">${t('Objective')}</label><textarea class="f" id="po" placeholder="${t('What are you trying to find out?')}">${esc(p.objective)}</textarea><div class="trio"><button class="ib p" data-ok aria-label="${t('Save')}">${ic('check')}</button></div>`);
  s.el.querySelector('[data-ok]').onclick = async () => { p.name = $('#pn', s.el).value.trim() || p.name; p.objective = $('#po', s.el).value; await saveProject(p); s.close(); render() };
};
ACT.projmenu = () => {
  const p = proj(S.view.pid), row = (a, i, l, x = '') => `<button class="row" data-a2="${a}">${`<span class="chip">${ic(i, 20)}</span>`}<span class="gt">${t(l)}${x}</span></button>`;
  const s = sheet(`<div class="shd">${esc(p.name)}</div>${row('select', 'check', 'Select')}${row('active', 'star', 'Make active')}${row('presets', 'bolt', 'Presets')}${row('backup', 'cloud', 'Back up this project')}${row('done', 'flag', p.status === 'done' ? 'Reopen' : 'Mark completed')}${row('del', 'trash', 'Delete project')}`);
  s.el.onclick = async e => {
    const b = e.target.closest('[data-a2]'); if (!b) return; const a = b.dataset.a2; s.close();
    if (a === 'select') { S.view.sel = new Set(); render() }
    if (a === 'active') { S.active = p.id; saveMeta('active', p.id); toast('Active project') }
    if (a === 'presets') openPresets(p.id)
    if (a === 'backup') guard(async () => { await driveBackup(p.id); toast('Backed up') })
    if (a === 'done') { p.status = p.status === 'done' ? 'active' : 'done'; await saveProject(p); render(); if (p.status === 'done') fireEvent('complete', { pid: p.id }) }
    if (a === 'del') { if (await askConfirm(t('Delete this project and its files from this device? Backups you made stay where they are.'), t('Delete'))) { await delProject(p); go('home'); toast('Deleted') } }
  };
};

/* ---------- a finding ---------- */
function openItem(id, o = {}) {
  const it = item(id); if (!it) return; CUR = id; const pid = it.pid, rolesAd = () => catOf(it.type).role === 'ads', fields = () => cfg('fields', { pid }), FL = { adv: ['Advertiser', 'adv'], adId: ['Ad ID', 'adId'], dur: ['Duration', 'dur'], hook: ['Hook', 'hook'], cta: ['CTA', 'cta'], offer: ['Offer', 'offer'], format: ['Format', 'format'], style: ['Editing style', 'style'] };
  const trio = `<div class="trio"><button class="ib" data-del aria-label="${t('Delete')}">${ic('trash')}</button><button class="ib" data-sh aria-label="${t('Share or export')}">${ic('share')}</button><button class="ib p" data-done aria-label="${t('Done')}">${ic('check')}</button></div>`;
  const body = () => `<div class="hrow hs" role="tablist">${cats().sort((a, b) => (b.id === it.type) - (a.id === it.type)).map(c => `<button class="pill ${c.id === it.type ? 'on' : ''}" data-c="${c.id}">${esc(catName(c))}</button>`).join('')}</div>
  <input class="f" data-f="title" value="${esc(it.title)}" placeholder="${t('Title')}" aria-label="${t('Title')}"><div class="nb"><textarea class="f" data-f="text" placeholder="${t('Notes')}" aria-label="${t('Notes')}">${esc(it.text)}</textarea>${SR ? `<button class="mic" data-mic aria-label="${t('Dictate')}" aria-pressed="false">${ic('mic', 20)}</button>` : ''}</div>
  <input class="f" data-f="url" inputmode="url" value="${esc(it.url)}" placeholder="https://" aria-label="${t('Source link')}">
  ${it.url ? `<div style="display:flex;gap:10px;align-items:center;margin:-2px 0 10px"><input class="f" style="margin:0;max-width:130px" data-f="ts" value="${it.ts != null ? fmtT(it.ts) : ''}" placeholder="0:00" inputmode="numeric" aria-label="${t('Timestamp')}"><a class="pill" href="${esc(it.url)}" target="_blank" rel="noopener">${ic('open', 16)}${esc(hostOf(it.url))}</a></div>` : ''}
  <div class="gl" style="margin-top:6px">${t('Attachments')}</div><div class="hrow hs" id="att">${it.media.map(m => `<div class="th" style="width:64px;height:64px" data-m="${m}" data-nm="1"></div>`).join('')}<button class="pill" data-addf>${ic('plus', 16)}${t('Files')}</button>${googleOn() && S.dev.gKey ? `<button class="pill" data-drv>${ic('cloud', 16)}Drive</button>` : ''}</div>
  <div class="grp c" id="mg"><button class="gl gh" data-mg aria-expanded="false"><span>${t('More details')}</span><span class="gch">${ic('down', 16)}</span></button><div class="gcw"><div class="gc"><div style="padding:12px">
    ${rolesAd() ? fields().map(k => `<input class="f" data-f="${FL[k][1]}" value="${esc(FL[k][1] === 'dur' ? (it.dur ? fmtT(it.dur) : '') : it[FL[k][1]])}" placeholder="${t(FL[k][0])}" aria-label="${t(FL[k][0])}">`).join('') : ''}
    <input class="f" data-f="tags" value="${esc(it.tags.join(', '))}" placeholder="${t('Tags')}" aria-label="${t('Tags')}">
    ${cfg('ratings', { pid }) ? `<div class="row" style="padding:4px 0"><span class="gt">${t('Rating')}</span><span id="st">${[1, 2, 3, 4, 5].map(n => `<button class="sm" data-r="${n}" aria-label="${n}" style="display:inline-grid;color:${n <= it.rating ? '#f5a623' : 'var(--s)'}">${ic('star', 20).replace('fill="none"', n <= it.rating ? 'fill="currentColor"' : 'fill="none"')}</button>`).join('')}</span></div>` : ''}
    ${seg([['new', t('new')], ['reviewing', t('reviewing')], ['done', t('done')]], it.status, 'data-st')}
    <div class="tw"><div class="row" style="padding:2px 0"><span class="gt">${t('Private')}</span>${tipBtn()}${tog(it.priv, 'data-pv', t('Private'))}</div><div class="gx"><div><div class="gi" style="padding:0 0 8px">${t('Private notes stay out of exports.')}</div></div></div></div>
    <div class="row" style="padding:2px 0"><span class="gt">${t('Ready for presentation')}</span>${tog(it.ready, 'data-rd', t('Ready for presentation'))}</div>
  </div></div></div></div>
`;
  const s = sheet(`<div class="shd">${esc(catName(catOf(it.type)))}</div><div class="shb vs" id="ib">${body()}</div>${trio}`, { label: t('Details'), onclose: () => { CUR = null; render() } }), R = s.el; let tm;
  const save = () => { clearTimeout(tm); tm = setTimeout(() => saveItem(it), 250) };
  const redo = () => { const sc = $('#ib', R).scrollTop, open = $('#mg', R).classList.contains('c'); $('#ib', R).innerHTML = body(); if (!open) $('#mg', R).classList.remove('c'); $('#ib', R).scrollTop = sc; segFix(R); fadeAll(R); hydrate() };
  R.addEventListener('input', e => { const f = e.target.dataset.f; if (!f) return; let v = e.target.value; if (f === 'tags') v = splitTags(v); if (f === 'ts') { const x = v.trim() ? parseT(v) : null; it.ts = x; save(); return } if (f === 'dur') v = parseT(v) || 0; it[f] = v; save(); if (f === 'url' && !$('[data-f=ts]', R) === !!v) { /* show or hide the timestamp row once */ clearTimeout(R._u); R._u = setTimeout(redo, 700) } });
  R.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.c) { it.type = b.dataset.c; await saveItem(it); $('.shd', R).textContent = catName(catOf(it.type)); redo() }
    else if (b.dataset.mg !== undefined) { const g = $('#mg', R); g.classList.toggle('c'); b.setAttribute('aria-expanded', !g.classList.contains('c')) }
    else if (b.dataset.r) { const n = +b.dataset.r; it.rating = it.rating === n ? 0 : n; await saveItem(it); redo() }
    else if (b.dataset.st) { it.status = b.dataset.v; await saveItem(it); $$('[data-st]', R).forEach(x => x.classList.toggle('on', x === b)); segFix(R) }
    else if (b.dataset.pv !== undefined) { it.priv = !it.priv; b.classList.toggle('on', it.priv); b.setAttribute('aria-checked', it.priv); await saveItem(it) }
    else if (b.dataset.rd !== undefined) { it.ready = !it.ready; b.classList.toggle('on', it.ready); b.setAttribute('aria-checked', it.ready); await saveItem(it); if (it.ready) fireEvent('ready', { pid, items: [it] }) }
    else if (b.dataset.mic !== undefined) dictate(b, $('[data-f=text]', R))
    else if (b.dataset.addf !== undefined) pickFiles(async fs => { const m = []; for (const f of fs) m.push((await addMedia(pid, f, f.name)).id); it.media.push(...m); await saveItem(it); redo() }, 'image/*,audio/*,video/*,application/pdf,.docx,.md,.txt')
    else if (b.dataset.drv !== undefined) guard(async () => { const d = await drivePick(); if (d.length) { it.url = it.url || d[0].url; it.driveId = d[0].id; await saveItem(it); redo(); toast('Link added') } })
    else if (b.dataset.sh !== undefined) openShare({ scope: 'items', pid, items: [it], anchor: b })
    else if (b.dataset.del !== undefined) { const copy = Object.assign({}, it); s.close(); await delItem(it); render(); toast('Deleted', async () => { S.items.push(copy); await DB.put('items', copy); render() }) }
    else if (b.dataset.done !== undefined) { await saveItem(it); s.close() }
  });
  hydrate(); if (o.focus) setTimeout(() => $(`[data-f=${o.focus}]`, R)?.focus(), 420);
}
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function dictate(btn, ta) { // one tap to talk, one tap to stop. The browser's own speech service does the typing.
  if (btn._rec) { btn._rec.stop(); return }
  const r = new SR(); r.lang = LANG === 'he' ? 'he-IL' : 'en-US'; r.continuous = true; r.interimResults = false;
  r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) { ta.value = (ta.value && !/\s$/.test(ta.value) ? ta.value + ' ' : ta.value) + e.results[i][0].transcript.trim(); ta.dispatchEvent(new Event('input', { bubbles: true })) } };
  r.onend = () => { btn.classList.remove('rec'); btn.setAttribute('aria-pressed', 'false'); btn._rec = null }; r.onerror = () => toast('Microphone not available');
  btn.classList.add('rec'); btn.setAttribute('aria-pressed', 'true'); btn._rec = r; try { r.start() } catch (e) { btn._rec = null }
}
function pickFiles(cb, accept = '*/*') { const i = el('input'); i.type = 'file'; i.multiple = true; i.accept = accept; i.style.display = 'none'; document.body.append(i); i.onchange = () => { cb([...i.files]); i.remove() }; i.click() }

/* ---------- capture: every way in ---------- */
const needProj = () => { const p = S.view.n === 'project' ? proj(S.view.pid) : activeP(); return p };
async function captured(it) { if (S.view.n !== 'project' && it) { S.view = { n: 'project', pid: it.pid } } render(); if (it) openItem(it.id) }
ACT.add = async e => {
  const p = needProj(); if (!p) return ACT.newproj(); const k = e.dataset.v;
  if (k === 'note' || k === 'idea') { const it = await newItem(p.id, { type: k === 'idea' ? 'idea' : cfg('defaultCategory', { pid: p.id }) }); render(); openItem(it.id, { focus: 'text' }) }
  else if (k === 'link') linkSheet(p)
  else if (k === 'photo') pickFiles(async fs => { const r = await importFiles(fs, p.id); render(); toast(t('Added') + ' ' + r.n) }, 'image/*,video/*')
  else if (k === 'voice') recordSheet(p)
  else if (k === 'paste') pasteClip(p)
  else if (k === 'sketch') sketchSheet(p)
};
function linkSheet(p) {
  const s = sheet(`<div class="shd">${t('Link')}</div><input class="f" id="lu" inputmode="url" placeholder="https://" aria-label="${t('Source link')}"><div class="trio"><button class="ib" data-pa aria-label="${t('Paste')}">${ic('clip')}</button><button class="ib p" data-ok aria-label="${t('Add')}">${ic('check')}</button></div>`);
  const ok = async () => { const u = $('#lu', s.el).value.trim(); if (!isUrl(u)) return $('#lu', s.el).focus(); s.close(); toast('Link added'); const it = await addLink(p.id, u); captured(it) };
  s.el.querySelector('[data-ok]').onclick = ok; $('#lu', s.el).onkeydown = e => { if (e.key === 'Enter') ok() };
  s.el.querySelector('[data-pa]').onclick = async () => { try { $('#lu', s.el).value = (await navigator.clipboard.readText()).trim(); ok() } catch (e) { toast('Clipboard is empty or not allowed') } }; setTimeout(() => $('#lu', s.el).focus(), 380);
}
async function pasteClip(p) {
  try {
    const items = await navigator.clipboard.read(); let n = 0, last;
    for (const c of items) { const img = c.types.find(x => x.startsWith('image/')); if (img) { const b = await c.getType(img), m = await addMedia(p.id, b, 'pasted-' + day() + '.' + img.split('/')[1]); last = await newItem(p.id, { type: 'shot', title: '', media: [m.id] }); n++ } else if (c.types.includes('text/plain')) { last = await importText(p.id, await (await c.getType('text/plain')).text()); if (last) n++ } }
    if (!n) throw 0; captured(n === 1 ? last : null); if (n > 1) toast(t('Added') + ' ' + n);
  } catch (e) { try { const x = await importText(p.id, await navigator.clipboard.readText()); if (x) return captured(x) } catch (e2) { } toast('Clipboard is empty or not allowed') }
}
function recordSheet(p) {
  let rec, chunks = [], t0, tick; const s = sheet(`<div class="shd">${t('Voice')}</div><div style="text-align:center;margin:10px 0"><div class="hv" id="tm" style="font-size:56px">0:00</div><div class="sub"><span class="rec" style="display:inline-block;vertical-align:middle;margin-inline-end:6px"></span>${t('Recording…')}</div></div><div class="trio"><button class="ib p" data-stop aria-label="${t('Stop')}">${ic('stop')}</button></div><p class="sub" style="text-align:center">${t('Pencil: the sketch tool draws with Apple Pencil. Dictation: use the keyboard microphone in any field.')}</p>`, { onclose: () => { clearInterval(tick); rec && rec.state !== 'inactive' && (rec.onstop = null, rec.stop(), rec.stream.getTracks().forEach(x => x.stop())) } });
  navigator.mediaDevices?.getUserMedia({ audio: true }).then(st => {
    const mt = ['audio/mp4', 'audio/webm'].find(x => window.MediaRecorder && MediaRecorder.isTypeSupported(x)); rec = new MediaRecorder(st, mt ? { mimeType: mt } : {}); rec.ondataavailable = e => chunks.push(e.data); t0 = Date.now(); tick = setInterval(() => { $('#tm', s.el).textContent = fmtT((Date.now() - t0) / 1000) }, 500);
    rec.onstop = async () => { st.getTracks().forEach(x => x.stop()); const b = new Blob(chunks, { type: rec.mimeType || 'audio/webm' }), m = await addMedia(p.id, b, 'voice-' + day() + '.' + (b.type.includes('mp4') ? 'm4a' : 'webm')); const it = await newItem(p.id, { type: 'audio', title: t('Voice') + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), media: [m.id] }); rec = null; s.close(); captured(it) }; rec.start();
  }).catch(() => { s.close(); toast('Microphone not available') });
  s.el.querySelector('[data-stop]').onclick = () => rec && rec.stop();
}
function sketchSheet(p) {
  const s = sheet(`<div class="shd">${t('Sketch')}</div><canvas id="cv" width="680" height="800" aria-label="${t('Draw with finger or Apple Pencil')}"></canvas><p class="sub" style="text-align:center;margin:8px 0 0">${t('Draw with finger or Apple Pencil')}</p><div class="trio"><button class="ib" data-clr aria-label="${t('Clear')}">${ic('trash')}</button><button class="ib p" data-ok aria-label="${t('Save')}">${ic('check')}</button></div>`), c = $('#cv', s.el), x = c.getContext('2d');
  const clr = () => { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = '#111'; x.lineCap = x.lineJoin = 'round' }; clr(); let last, drew = 0;
  const pt = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height] };
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); last = pt(e) }; c.onpointerup = c.onpointercancel = () => { last = null };
  c.onpointermove = e => { if (!last) return; const q = pt(e); x.lineWidth = e.pointerType === 'pen' ? 2 + e.pressure * 9 : 4; x.beginPath(); x.moveTo(...last); x.lineTo(...q); x.stroke(); last = q; drew = 1 };
  s.el.querySelector('[data-clr]').onclick = () => { clr(); drew = 0 };
  s.el.querySelector('[data-ok]').onclick = async () => { if (!drew) return s.close(); const b = await new Promise(r => c.toBlob(r, 'image/png')), m = await addMedia(p.id, b, 'sketch-' + day() + '.png'); const it = await newItem(p.id, { type: 'shot', title: t('Sketch'), media: [m.id] }); s.close(); captured(it) };
}

/* ---------- the one Share / Export button ---------- */
function openShare(ctx, o = {}) {
  ctx = Object.assign({ kind: 'full' }, ctx); const pid = ctx.pid || S.view.pid;
  if (ctx.scope === 'project' || !ctx.items) { ctx.pid = pid; ctx.scope = 'project'; ctx.items = itemsOf(pid).filter(i => !i.priv) } else if (ctx.scope === 'sel') { ctx.items = [...S.view.sel].map(item).filter(Boolean); ctx.scope = 'items' }
  ctx.pid = pid; const single = ctx.scope !== 'project' && ctx.items.length === 1, its = ctx.items;
  const kinds = single ? [['full', 'Complete observation'], ['text', 'Text only'], ['image', 'Image only'], ['imgnote', 'Image with note'], ['link', 'Source link only']] : [['full', ctx.scope === 'project' ? 'Entire collection' : 'Selected findings'], ['text', 'Text only'], ['link', 'Source links']];
  const okKind = k => k === 'full' || k === 'text' && its.some(i => i.title || i.text) || k === 'link' && its.some(i => i.url) || (k === 'image' || k === 'imgnote') && its.some(i => i.media.length);
  const phone = innerWidth < 600, desk = innerWidth >= 900 && !!o.anchor;
  const order = cfg('shareOrder', { pid }).filter(d => destState(d) !== 'hidden'), rec = S.integ.recent.filter(d => order.includes(d)).slice(0, 4), favP = S.presets.filter(p => p.fav && (p.scope !== 'item' || ctx.scope !== 'project')), pinned = S.integ.pinned.filter(d => order.includes(d));
  const rest = order.filter(d => !rec.includes(d)), show = ctx.all ? rest : rest.slice(0, 5);
  const dest = d => `<div class="dest"><button class="dest" style="flex:1;padding:0" data-d="${d}">${destIcon(d)}<span class="gt">${destLabel(d)}</span>${destState(d) === 'setup' ? `<span class="mut">${t('Needs setup')}</span>` : ''}</button><button class="pn ${pinned.includes(d) ? 'on' : ''}" data-pin="${d}" aria-label="${t(pinned.includes(d) ? 'Unpin' : 'Pin')}" aria-pressed="${pinned.includes(d)}">${ic('star', 20).replace('fill="none"', pinned.includes(d) ? 'fill="currentColor"' : 'fill="none"')}</button></div>`;
  const destIcon = d => DEST_FI[d] ? `<span class="chip fi">${fileIcon(DEST_FI[d], 30)}</span>` : `<span class="chip ${destState(d) === 'ready' ? 'a' : ''}">${ic(DEST[d].ic, 20)}</span>`;
  const chip = (d, cls) => `<button class="pill ${cls || ''}" data-d="${d}">${DEST_FI[d] ? fileIcon(DEST_FI[d], 20) : ic(DEST[d].ic, 16)}${destLabel(d)}</button>`;
  const html = `<div class="shd" style="margin-bottom:10px">${t('Share or export')}</div><div class="sub" style="text-align:center;margin:-8px 0 12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(single ? its[0].title || hostOf(its[0].url) : (proj(pid)?.name || '') + ' · ' + its.length + ' ' + t('items'))}</div><div class="shb vs">
    <div class="gl">${t('What to send')}</div><div class="hrow hs">${kinds.filter(k => okKind(k[0])).map(k => `<button class="pill ${ctx.kind === k[0] ? 'on' : ''}" data-k="${k[0]}">${t(k[1])}</button>`).join('')}</div>
    ${favP.length || pinned.length ? `<div class="gl" style="margin-top:12px">${t('Favorite presets')}</div><div class="hrow hs">${favP.map(p => `<button class="pill" data-p="${p.id}">${ic('bolt', 16)}${esc(t(p.name))}</button>`).join('')}${pinned.map(d => chip(d)).join('')}</div>` : ''}
    ${rec.length ? `<div class="gl" style="margin-top:12px">${t('Recently used')}</div><div class="hrow hs">${rec.map(d => chip(d)).join('')}</div>` : ''}
    <div class="gl" style="margin-top:12px">${t('Other destinations')}</div>${show.map(dest).join('')}${rest.length > 5 && !ctx.all ? `<button class="pill" data-all style="margin-top:6px">${t('Show all')} (${rest.length - 5})</button>` : ''}</div>`;
  const s = sheet(html, { cls: phone ? 'bs' : desk ? 'pp' : '', anchor: o.anchor || ctx.anchor, label: t('Share or export') });
  s.el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k) { ctx.kind = b.dataset.k; s.close(); openShare(Object.assign(ctx, { all: ctx.all }), o) }
    else if (b.dataset.all !== undefined) { ctx.all = true; s.close(); openShare(ctx, o) }
    else if (b.dataset.pin) { togglePin(b.dataset.pin); s.close(); openShare(ctx, o) }
    else if (b.dataset.d || b.dataset.p) {
      const d = b.dataset.d, pr = b.dataset.p && S.presets.find(x => x.id === b.dataset.p);
      if (d && destState(d) === 'setup') { s.close(); toast(googleOn() || !DEST[d].kind.startsWith('google') ? 'Needs setup' : 'Connect Google first'); return go('conn') }
      b.style.opacity = .5; await guard(async () => { const m = pr ? await runPreset(pr, pid, ctx.scope === 'project' ? null : its) : await doExport(d, ctx); if (m !== 'Cancel') { s.close(); toast(m); if (ctx.link) setTimeout(() => window.open(ctx.link, '_blank'), 300) } }); b.style.opacity = '';
    }
  });
}
ACT.share = e => { const sc = e.dataset.s; openShare({ scope: sc === 'sel' ? 'sel' : 'project', pid: S.view.pid, anchor: e }, { anchor: e }) };
