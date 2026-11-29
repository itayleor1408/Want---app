'use strict';
/* CONNECT ui part 1: shell, sheets, home, the question screen, menus, summary. */
const A = {}, I = {}, VIEWS = {};
let V = { name: 'home' }, SHEET = null, UNLOCK = 0, _toast = 0, TIMER = 0;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h };
const initials = n => { const w = String(n).replace(/[^\p{L}\p{N} ]/gu, '').trim().split(/\s+/); return ((w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)) || '?').toUpperCase() };
const topicOf = id => TOPICS.find(t => t[0] === id), tName = id => { const t = topicOf(id); return t ? L(t.slice(1, 3)) : id }, tIc = id => { const t = topicOf(id); return t ? t[3] : 'sparkle' };
const fx = n => `<span class="fl">${ic(n)}</span>`;
const pill = (cls, attrs, inner) => `<button class="pill ${cls}" ${attrs}>${inner}</button>`;

/* ---------- shell ---------- */
function applyEnv() {
  const h = document.documentElement; h.lang = LANG; h.dir = LANG === 'he' ? 'rtl' : 'ltr';
  if (CFG.theme === 'auto') h.removeAttribute('data-theme'); else h.dataset.theme = CFG.theme;
  h.classList.toggle('nomo', !CFG.motion);
  const m = $('meta[name=theme-color]'); if (m) m.content = getComputedStyle(h).getPropertyValue('--bg').trim() || '#f4f4f6';
}
function go(name, p = {}) { V = Object.assign({ name }, p); render(); scrollTo(0, 0) }
function render(quiet) {
  closeSheet(true); const el = $('#app'); el.className = (V.name === 'q' || V.name === 'edit' ? 'ses-on' : '') + (quiet ? ' noan' : '');
  el.innerHTML = (VIEWS[V.name] || VIEWS.home)(); post();
}
function post() { fixSegs(); fadeAll(); setTimeout(fadeAll, 60) }
const guard = (name, p) => { if (!CFG.pin || now() < UNLOCK) { go(name, p); return } pinSheet(() => go(name, p)) };

/* segmented control: the highlight takes its place from the real button */
const seg = (items, val, a, extra = '') => `<div class="seg ${extra}" data-seg role="tablist"><i></i>${items.map(([v, l]) => `<button class="${v === val ? 'on' : ''}" role="tab" aria-selected="${v === val}" data-a="${a}" data-v="${esc(v)}">${l}</button>`).join('')}</div>`;
let _segInit = new WeakSet();
function fixSegs(root) {
  $$('.seg[data-seg]').forEach(s => { const on = s.querySelector('button.on'), i = s.querySelector('i'); if (!on || !i) return; const first = !_segInit.has(s); if (first) i.style.transition = 'none'; i.style.left = on.offsetLeft + 'px'; i.style.width = on.offsetWidth + 'px'; if (first) { _segInit.add(s); void i.offsetWidth; requestAnimationFrame(() => i.style.transition = '') } });
}
/* anything that scrolls fades at the edge where there is more */
function fade(el) {
  if (el.classList.contains('hs')) { const max = el.scrollWidth - el.clientWidth; if (max < 4) { el.classList.remove('fl-l', 'fl-r'); return } const rtl = document.documentElement.dir === 'rtl', hl = rtl ? max + el.scrollLeft : el.scrollLeft; el.classList.toggle('fl-l', hl > 4); el.classList.toggle('fl-r', max - hl > 4) }
  else { const max = el.scrollHeight - el.clientHeight; el.classList.toggle('fl-t', max > 4 && el.scrollTop > 4); el.classList.toggle('fl-b', max > 4 && max - el.scrollTop > 4) }
}
const fadeAll = () => $$('.hs,.vs,.shb').forEach(fade);
addEventListener('resize', () => { fadeAll(); fixSegs() });
document.addEventListener('scroll', e => { const t = e.target; if (t && t.classList && (t.classList.contains('hs') || t.classList.contains('vs') || t.classList.contains('shb'))) fade(t) }, true);

/* ---------- sheets and toast ---------- */
function sheet(html, o = {}) {
  closeSheet(true); const ov = document.createElement('div'), sh = document.createElement('div'); ov.className = 'ov'; ov.onclick = () => closeSheet(); sh.className = 'sh'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
  sh.innerHTML = `<button class="ib ibs sx" data-a="sclose" aria-label="${T('סגירה', 'Close')}">${ic('x', 20)}</button>${o.title ? `<div class="shd">${esc(o.title)}</div>` : '<div style="height:18px"></div>'}<div class="shb">${html}</div>`;
  $('#layer').append(ov, sh); requestAnimationFrame(() => { ov.classList.add('o'); sh.classList.add('o'); fixSegs(); fadeAll() }); SHEET = { ov, sh, id: o.id, onclose: o.onclose };
}
function closeSheet(instant) { if (!SHEET) return; const { ov, sh, onclose } = SHEET; SHEET = null; if (instant) { ov.remove(); sh.remove(); return } ov.classList.remove('o'); sh.classList.remove('o'); setTimeout(() => { ov.remove(); sh.remove() }, 380); if (onclose) onclose() }
const shb = html => { if (!SHEET) return; const b = SHEET.sh.querySelector('.shb'); b.innerHTML = html; fixSegs(); fadeAll() };
A.sclose = () => closeSheet();
function toast(msg, o = {}) { let t = $('.toast'); if (t) t.remove(); t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.innerHTML = `<span>${esc(msg)}</span>${o.undo ? `<button data-a="toastundo">${T('ביטול', 'Undo')}</button>` : ''}`; document.body.append(t); t._u = o.undo; requestAnimationFrame(() => t.classList.add('o')); clearTimeout(_toast); _toast = setTimeout(() => { t.classList.remove('o'); setTimeout(() => t.remove(), 300) }, o.ms || 3200) }
A.toastundo = () => { const t = $('.toast'); if (t && t._u) t._u(); if (t) t.remove() };
window.addEventListener('storefail', () => toast(T('האחסון מלא. מומלץ לייצא גיבוי', 'Storage is full. Please export a backup'), { ms: 6000 }));

/* ---------- home ---------- */
const PRESETS = () => [{ id: 'reg', n: [T('רגיל', 'Regular'), 0], m: { themes: [], topics: [], acts: ['q', 'ch'] } }, { id: 'games', n: [T('רק משחקים', 'Games only'), 0], m: { themes: [], topics: ['games'], acts: ['q'] } }, { id: 'puz', n: [T('רק חידות', 'Puzzles only'), 0], m: { themes: [], topics: [], acts: ['ch'] } },
  { id: 'know', n: [T('הכרות', 'Getting to know'), 0], m: { themes: ['d', 'i'], topics: [], acts: ['q'] } }, { id: 'code', n: [T('קוד', 'Code'), 0], m: { themes: [], topics: ['coding', 'making'], acts: ['q', 'ch'] } }].concat((CFG.presets || []).map(p => ({ id: p.id, n: [p.name, 0], m: p.m, mine: 1 })));
function modeLabel(m) {
  const t = m.themes.map(x => L(THEMES.find(y => y[0] === x).slice(1))), p = m.topics.map(tName), a = (m.acts.length === 2 && m.acts.includes('q') && m.acts.includes('ch')) ? [] : m.acts.map(x => L(ACTS.find(y => y[0] === x).slice(1, 3)));
  const parts = [].concat(t, p, a); let s = parts.length ? parts.join(' · ') : T('רגיל · הכול', 'Regular · everything'); if (m.lang !== 'auto') s += ' · ' + (m.lang === 'simple' ? T('שפה פשוטה', 'simple words') : T('שפה מקצועית', 'technical words')); return s;
}
VIEWS.home = () => {
  const s = openSes(), hasP = PR.sessions.some(x => answeredCount(x) > 0);
  return `<div class="va"><div class="row" style="margin-top:4px"><div class="logo">connect<b>.</b></div><div class="sp"></div><button class="pill" data-a="lang" aria-label="language">${LANG === 'he' ? 'EN' : 'עב'}</button></div>
  <div class="hero"><p>${T('מתחילים שיחה: משחקים, קוד, רעיונות וכל מה שמעניין.', 'Start a conversation: games, code, ideas and anything of interest.')}</p></div>
  ${s ? `<div class="resume"><div class="icc">${ic('play', 20)}</div><div class="sp"><b>${s.status === 'paused' ? T('מפגש מושהה', 'Paused session') : T('מפגש פתוח', 'Open session')}</b><small>${T(`${answeredCount(s)} תשובות · ${fmtDT(s.start)}`, `${answeredCount(s)} answers · ${fmtDT(s.start)}`)}</small></div><button class="pill on" data-a="resume">${T('המשך', 'Continue')}</button></div>` : ''}
  <button class="btn big g" data-a="start">${ic('play', 22)} ${s ? T('מפגש חדש', 'New session') : T('התחלת מפגש', 'Start a session')}</button>
  <button class="mpill" data-a="qset" aria-label="${T('הגדרות מהירות', 'Quick settings')}">${ic('settings', 17)}<span>${esc(modeLabel(CFG.mode))}</span></button>
  <div class="hcs"><button class="hc" data-a="nav" data-v="prof"><div class="icc">${ic('user', 22)}</div><div><b>${T('פרופיל', 'Profile')}</b><span>${hasP ? T('מה שלמדנו עליו', 'What we learned') : T('ימולא מהתשובות', 'Fills from answers')}</span></div></button>
  <button class="hc" data-a="nav" data-v="hist"><div class="icc">${ic('history', 22)}</div><div><b>${T('היסטוריה', 'History')}</b><span>${PR.sessions.length ? T(PR.sessions.length + ' מפגשים', PR.sessions.length + ' sessions') : T('מפגשים קודמים', 'Past sessions')}</span></div></button>
  <button class="hc" data-a="nav" data-v="plan"><div class="icc">${ic('calendar', 22)}</div><div><b>${T('תכנון שיעורים', 'Lesson planning')}</b><span>${T('מפגש הבא', 'The next meeting')}</span></div></button>
  <button class="hc" data-a="nav" data-v="set"><div class="icc">${ic('settings', 22)}</div><div><b>${T('הגדרות', 'Settings')}</b><span>${T('שפה, תמונות, נתונים', 'Language, pictures, data')}</span></div></button></div>
  ${STORE_OK ? '' : `<div class="cd" style="margin-top:16px"><b>${T('האחסון בדפדפן אינו זמין', 'Browser storage is not available')}</b><div class="mut">${T('המידע לא יישמר אחרי סגירת האפליקציה.', 'Nothing will be kept after the app closes.')}</div></div>`}</div>`;
};
A.lang = () => { LANG = LANG === 'he' ? 'en' : 'he'; CFG.lang = LANG; save('cfg'); applyEnv(); render() };
A.nav = d => guard(d.v);
A.start = () => {
  const old = openSes(); const run = () => { const s = newSession(), c = pickNext(s); if (!c) { PR.sessions.pop(); save(); toast(T('אין שאלות שמתאימות להגדרות. אפשר להרחיב אותן.', 'No questions match these settings. Try widening them.'), { ms: 4500 }); return } s.log.push(mkAct(c, s)); save(); go('q') };
  if (old) { old.status = 'paused'; save() } run();
};
A.resume = () => { const s = openSes(); if (!s) return; s.status = 'open'; if (!s.log.length) { const c = pickNext(s); if (c) s.log.push(mkAct(c, s)) } save(); go('q') };

/* ---------- the question screen ---------- */
const gateText = a => { const ready = a.kind === 'q' ? hasAns(a) : a.status !== 'open'; return ready ? '' : (a.kind === 'ch' ? T('נסו את האתגר או דלגו', 'Try the challenge or skip') : T('בחרו תשובה או דלגו', 'Pick an answer or skip')) };
const qCtx = () => { if (V.name === 'edit') { const s = sesById(V.sid); return { ses: s, act: s && s.log.find(a => a.id === V.aid), edit: 1 } } const s = openSes(); return { ses: s, act: s && s.log[s.idx], edit: 0 } };
const MODES = () => [['img', T('תמונות', 'Pictures'), 'image'], ['type', T('הקלדה', 'Typing'), 'type'], ['board', T('לוח', 'Board'), 'list'], ['demo', T('הדגמה', 'Show me'), 'eye']];
const modesFor = q => MODES().filter(m => CFG.rmodes[m[0]] && !((m[0] === 'img' || m[0] === 'board') && q && q.k === 't'));
const perPage = ses => ses.per || CFG.per, colsN = () => CFG.cols, tileH = () => ({ 2: 128, 3: 112, 4: 100 })[CFG.cols] || 116, iconS = () => ({ s: 48, m: 64, l: 80 })[CFG.size] * (CFG.cols === 4 ? .75 : CFG.cols === 3 ? .88 : 1);
VIEWS.edit = VIEWS.q = () => {
  const { ses, act, edit } = qCtx(); if (!ses || !act) { setTimeout(() => go('home')); return '' }
  if (act.kind === 'ch') return chView(ses, act, edit);
  const q = qById(act.fam); const ms = modesFor(q); if (!ms.find(m => m[0] === act.draft.mode)) act.draft.mode = ms[0][0];
  const idx = ses.idx, top = `<div class="tb"><button class="ib ibs" data-a="${edit ? 'editcancel' : 'menu'}" aria-label="${edit ? T('סגירה', 'Close') : T('תפריט', 'Menu')}">${ic(edit ? 'x' : 'more', 22)}</button><div class="tbt">${ic(tIc(act.topic), 16)}<span>${esc(tName(act.topic))}</span></div><button class="ib ibs" data-a="comm" aria-label="${T('לוח תקשורת', 'Communication board')}">${ic('chat', 22)}</button></div>`;
  return `<div class="ses va">${top}<div id="qhead">${qHead(act, q)}</div>
  ${ms.length > 1 ? seg(ms.map(m => [m[0], `${ic(m[2], 17)}<span>${m[1]}</span>`]), act.draft.mode, 'rmode', 'mseg') : ''}
  <div id="qbody" class="grow vs" style="display:flex;flex-direction:column">${qBody(ses, act, q)}</div>
  <div class="gm" id="gm">${esc(gateText(act))}</div><div class="bb" id="bb">${qBar(ses, act, edit)}</div></div>`;
};
function qHead(a, q) {
  const multi = q && q.k === 'm', n = a.draft.sel.length;
  return `<div class="qline"><div class="qq${a.text.length > 70 ? ' sm' : ''}">${esc(a.text)}</div>${CFG.tts ? `<button class="ib ibs" data-a="speak" aria-label="${T('הקראה', 'Read aloud')}">${ic('speaker', 20)}</button>` : ''}</div>${a.code ? `<pre class="code">${esc(a.code)}</pre>` : ''}<div class="sub1" id="sub1">${multi ? (n ? T('נבחרו ' + n, n + ' picked') : T('אפשר לבחור כמה', 'You can pick several')) : ''}</div>`;
}
function qBar(ses, a, edit) {
  const ok = hasAns(a); return `<button class="ib" data-a="${edit ? 'editcancel' : 'back'}" aria-label="${T('חזרה', 'Back')}" ${!edit && ses.idx === 0 ? 'disabled' : ''}>${fx('back')}</button>
  ${edit ? '' : `<button class="skip" data-a="skip" ${ok ? 'style="visibility:hidden"' : ''}>${T('דלג', 'Skip')}</button>`}<button class="btn g ${ok ? '' : 'off'}" data-a="next" id="nx">${edit ? T('שמירת תיקון', 'Save the correction') : T('הבא', 'Next')} ${edit ? '' : fx('fwd')}</button>`;
}
function qBody(ses, a, q) {
  const d = a.draft; if (d.mode === 'type') return typeBody(a, q); if (d.mode === 'board') return boardBody(a, q); if (d.mode === 'demo') return demoBody(a);
  const per = perPage(ses), list = a.opts, pages = Math.max(1, Math.ceil(list.length / per)), pg = a.page % pages, show = list.length > per ? list.slice(pg * per, pg * per + per) : list;
  const th = tileH(); const multi = q.k === 'm';
  const xr = [];
  if (pages > 1) xr.push(pill('', 'data-a="more"', `${T('עוד אפשרויות', 'More options')} ${pg + 1}/${pages} ${fx('fwd')}`));
  if (multi && q.none) xr.push(pill('st' + (d.status === 'none' ? ' on' : ''), 'data-a="st" data-v="none"', T('אף אחד מאלה', 'None of these')));
  if (!(q.k === 'y' && list.some(o => o.id === 'unsure')) && !(list.some(o => o.id === 'unsure'))) xr.push(pill('st' + (d.status === 'unsure' ? ' on' : ''), 'data-a="st" data-v="unsure"', T('לא יודע', 'I do not know')));
  xr.push(pill('', 'data-a="rmode" data-v="type"', ic('edit', 16) + T('משהו אחר', 'Something else')));
  xr.push(pill('st' + (d.status === 'nointerest' ? ' on' : ''), 'data-a="st" data-v="nointerest"', T('לא מעניין', 'Not interested')), pill('st' + (d.status === 'declined' ? ' on' : ''), 'data-a="st" data-v="declined"', T('לא רוצה לענות', 'I would rather not answer')));
  return `<div class="qmid"><div class="og" style="--cols:${colsN()};--th:${th}px;--is:${iconS()}px">${show.map(o => tile(o, d.sel.includes(o.id), typeof q.o === 'string' ? q.o : q.id)).join('')}</div>${list.length ? '' : `<div class="empty">${T('אין אפשרויות להצגה. אפשר להקליד תשובה.', 'No options to show. You can type an answer.')}</div>`}<div class="xr hs hrow">${xr.join('')}</div></div>`;
}
function tile(o, on, group) {
  const col = MKCOL[hash(o.id) % MKCOL.length], lbl = L(o.l);
  const uploaded = o.b && imgOf(o.id), img = uploaded || pictureOf(group, o.id); let vis;
  if (o.code && !o.b) vis = `<div class="ocode">${esc(o.code)}</div>`;
  else if (img) vis = `<div class="oi pic"><img${uploaded || SCREENSHOT_FILES.has(img) ? ' class="screen"' : ''} src="${esc(img)}" alt="${esc(uploaded ? AS[o.id].alt || '' : '')}" loading="lazy"></div>`;
  else if (o.b) vis = `<div class="oi ph" aria-hidden="true">${esc(initials(lbl))}<span class="nopic" title="${T('אין תמונה', 'No picture')}">${ic('imgoff', 14, 2)}</span></div>`;
  else if (/^\d+$/.test(lbl)) vis = `<div class="oi num">${lbl}</div>`;
  else vis = `<div class="oi">${ic(o.ic, 32)}</div>`;
  return `<button class="ot${on ? ' on' : ''}" style="--tc:${col}" data-a="opt" data-id="${esc(o.id)}" aria-pressed="${on}">${vis}<span class="ol">${esc(lbl)}</span><i class="ck">${ic('check', 14, 2.8)}</i></button>`;
}
const trayHTML = a => { const lb = actLabels({ revs: [{ sel: a.draft.sel, status: 'answered' }], opts: a.opts }); return lb.length ? `<div class="tray">${a.draft.sel.map((id, i) => `<span class="vch">${esc(lb[i])}<button data-a="unsel" data-id="${esc(id)}" aria-label="${T('הסרה', 'Remove')}">${ic('x', 14, 2.4)}</button></span>`).join('')}</div>` : '' };
function typeBody(a, q) { return `${trayHTML(a)}<textarea class="ta" data-i="txt" placeholder="${a.opts.length ? T('אפשר לכתוב כאן במקום לבחור או בנוסף', 'Type here instead of choosing, or as well') : T('כותבים כאן', 'Type here')}" aria-label="${T('תשובה', 'Answer')}">${esc(a.draft.text)}</textarea><div class="sub1">${T('אפשר גם לעבור לתמונות ולבחור.', 'You can also switch to pictures and pick.')}</div>` }
function boardBody(a, q) {
  const d = a.draft, tab = V.btab || 'opt', groups = [['opt', T('אפשרויות', 'Choices'), a.opts.map(o => L(o.l))]].concat(BOARD.map(g => [g[0], LANG === 'he' ? g[1] : g[2], g[3].map(w => w.split('|')[LANG === 'he' ? 0 : 1])]));
  const cur2 = groups.find(g => g[0] === tab) || groups[0];
  return `<div class="bs" aria-live="polite">${d.board.length ? d.board.map((w, i) => `<button class="wc w2" data-a="bdel" data-i="${i}">${esc(w)}</button>`).join('') : `<span class="ph2">${T('מרכיבים משפט מהמילים', 'Build a sentence from the words')}</span>`}${d.board.length ? `<button class="ib ibs" data-a="bclr" aria-label="${T('ניקוי', 'Clear')}">${ic('undo', 18)}</button>` : ''}</div>
  <div class="hs hrow" style="margin-bottom:8px">${groups.map(g => pill(g[0] === cur2[0] ? 'on' : '', `data-a="btab" data-v="${g[0]}"`, esc(g[1]))).join('')}</div><div class="wg">${cur2[2].map(w => `<button class="wc" data-a="bw" data-w="${esc(w)}">${esc(w)}</button>`).join('')}</div>`;
}
function demoBody(a) { return `<div class="demo"><div class="icc">${ic('eye', 32)}</div><b>${T('אני רוצה להראות', 'I want to show you')}</b><p>${T('במקום לענות, מראים. אחרי שהוא מראה, המנחה כותב מה ראה:', 'Instead of answering, they show it. After, the mentor writes what they saw:')}</p><textarea class="ta" style="min-height:110px;font-size:17px" data-i="txt" placeholder="${T('הערת מנחה: מה הוצג?', 'Mentor note: what was shown?')}">${esc(a.draft.text)}</textarea></div>` }
function paintSel() {
  const { ses, act } = qCtx(); if (!act || act.kind !== 'q') return; const q = qById(act.fam), d = act.draft;
  $$('#qbody .ot').forEach(t => { const on = d.sel.includes(t.dataset.id); t.classList.toggle('on', on); t.setAttribute('aria-pressed', on) });
  $$('#qbody .pill.st').forEach(p => p.classList.toggle('on', d.status === p.dataset.v));
  const sub = $('#sub1'); if (sub && q.k === 'm') sub.textContent = d.sel.length ? T('נבחרו ' + d.sel.length, d.sel.length + ' picked') : T('אפשר לבחור כמה', 'You can pick several');
  paintBar();
}
function paintBar() { const { ses, act, edit } = qCtx(); if (!act) return; if (act.kind === 'q') { const bb = $('#bb'); if (bb) bb.innerHTML = qBar(ses, act, edit) } else { const bb = $('#bb'); if (bb) bb.innerHTML = chBar(ses, act, edit) } const g = $('#gm'); if (g) g.textContent = gateText(act) }
function repaintBody() { const { ses, act } = qCtx(), q = qById(act.fam); $('#qbody').innerHTML = qBody(ses, act, q); $('#qhead').innerHTML = qHead(act, q); paintBar(); fadeAll(); if (act.draft.mode === 'type') { const t = $('#qbody textarea'); if (t && !t.value) t.focus() } }
A.opt = d => { const { act } = qCtx(), q = qById(act.fam), dr = act.draft; const i = dr.sel.indexOf(d.id); if (q.k === 'm') { if (i >= 0) dr.sel.splice(i, 1); else dr.sel.push(d.id) } else dr.sel = i >= 0 ? [] : [d.id]; dr.status = ''; paintSel(); save() };
A.unsel = d => { const { act } = qCtx(); act.draft.sel = act.draft.sel.filter(x => x !== d.id); repaintBody(); save() };
A.st = d => { const { act } = qCtx(), dr = act.draft; if (dr.status === d.v) dr.status = ''; else { dr.status = d.v; dr.sel = []; dr.board = [] } paintSel(); save() };
A.more = () => { const { act } = qCtx(); act.page++; repaintBody(); save() };
A.rmode = d => { const { act } = qCtx(); act.draft.mode = d.v; if (V.name === 'q' || V.name === 'edit') { $$('.mseg button').forEach(b => { b.classList.toggle('on', b.dataset.v === d.v); b.setAttribute('aria-selected', b.dataset.v === d.v) }); fixSegs(); repaintBody() } save() };
I.txt = v => { const { act } = qCtx(); act.draft.text = v; if (v.trim()) act.draft.status = ''; const nx = $('#nx'); if (nx) nx.classList.toggle('off', !hasAns(act)); const gm = $('#gm'); if (gm) gm.textContent = gateText(act); const sk = $('.skip'); if (sk) sk.style.visibility = hasAns(act) ? 'hidden' : ''; save() };
A.btab = d => { V.btab = d.v; repaintBody() };
A.bw = d => { const { act } = qCtx(); act.draft.board.push(d.w); act.draft.status = ''; repaintBody(); save() };
A.bdel = d => { const { act } = qCtx(); act.draft.board.splice(+d.i, 1); repaintBody(); save() };
A.bclr = () => { const { act } = qCtx(); act.draft.board = []; repaintBody(); save() };
A.speak = () => { const { act } = qCtx(); say(act.text) };

function gateFail() { const g = $('#gm'); if (!g) return; const { act } = qCtx(); g.textContent = gateText(act) || g.textContent; g.classList.remove('sh2'); void g.offsetWidth; g.classList.add('sh2'); const t = $('#qbody textarea'); if (t) t.focus() }
function finalize(a) { if (a.kind === 'q') { if (a.draft.mode === 'board' && a.draft.board.length && !a.draft.text) a.draft.text = a.draft.board.join(' '); commit(a) } }
A.next = () => {
  const { ses, act, edit } = qCtx(); if (!act) return; const ready = act.kind === 'q' ? hasAns(act) : act.status !== 'open'; if (!ready) { gateFail(); return }
  finalize(act); if (act.kind === 'q' && act.draft.mode === 'board') { act.draft.text = '' }
  if (edit) { commit(act, 'mentor'); save(); toast(T('התיקון נשמר. התשובה הישנה נשמרת בהיסטוריה.', 'Correction saved. The old answer stays in history.')); go('hsess', { sid: ses.id }); return }
  save(); const last = ses.idx >= ses.log.length - 1; if (!last) { ses.idx++; const n = ses.log[ses.idx]; if (n.kind === 'q' && cur(n)) loadDraft(n); save(); render(true); return }
  const c = pickNext(ses); if (!c) { endSes(); return } ses.log.push(mkAct(c, ses)); ses.idx = ses.log.length - 1; save(); render()
};
A.skip = () => { const { ses, act } = qCtx(); if (!act) return; if (act.kind === 'q') { act.draft = { sel: [], text: '', status: 'skipped', mode: act.draft.mode, board: [] }; commit(act) } else { if (act.status === 'open') act.status = 'skipped' } save(); A.next2() };
A.next2 = () => { const { ses } = qCtx(); const last = ses.idx >= ses.log.length - 1; if (!last) { ses.idx++; const n = ses.log[ses.idx]; if (n.kind === 'q' && cur(n)) loadDraft(n); save(); render(true); return } const c = pickNext(ses); if (!c) { endSes(); return } ses.log.push(mkAct(c, ses)); ses.idx = ses.log.length - 1; save(); render() };
A.back = () => { const { ses, act } = qCtx(); if (!ses || ses.idx === 0) return; if (act.kind === 'q' && hasAns(act)) { finalize(act); act.draft.text = act.draft.mode === 'board' ? '' : act.draft.text } ses.idx--; const p = ses.log[ses.idx]; if (p.kind === 'q' && cur(p)) loadDraft(p); save(); render(true) };
A.editcancel = () => go('hsess', { sid: V.sid });
function endSes() { const s = openSes(); if (!s) return; s.status = 'done'; s.end = now(); save(); go('sum', { sid: s.id }) }

/* ---------- menu, notes, hints, communication, topic change ---------- */
A.menu = () => {
  const { act } = qCtx(); const q = act && act.kind === 'q' ? qById(act.fam) : null;
  const row = (a, i, t, sm, d = '') => `<button class="sl" data-a="${a}" ${d}><span class="icc">${ic(i, 18)}</span><span class="sp">${t}${sm ? `<small>${sm}</small>` : ''}</span></button>`;
  sheet(row('pauseses', 'pause', T('השהיה וחזרה למסך הבית', 'Pause and go home'), T('אפשר להמשיך אחר כך', 'You can continue later')) + row('finish', 'flag', T('סיום וסיכום', 'Finish and summary')) + row('qset', 'settings', T('הגדרות מהירות', 'Quick settings'), T('סוג שיחה, נושא, קושי', 'Conversation type, topic, difficulty')) + row('mhint', 'info', T('למנחה', 'For the mentor'), T('הסבר, ניסוח ופתרון', 'Explanation, wording, solution'))
    + (q && q.s ? row('simple', 'type', act.vid === 's' ? T('ניסוח רגיל', 'Normal wording') : T('ניסוח פשוט יותר', 'Simpler wording')) : '') + row('cands', 'repeat', T('להחליף נושא', 'Change the subject'), T('כמה הצעות', 'A few suggestions')) + row('note', 'edit', T('הערת מנחה', 'Mentor note'), act && act.note ? esc(act.note.slice(0, 40)) : '') + (q ? row('nomore', 'x', T('לא לשאול שוב שאלה כזו', 'Do not ask this again')) : ''), { title: T('תפריט', 'Menu') });
};
A.pauseses = () => { const s = openSes(); if (s) { const a = s.log[s.idx]; if (a && a.kind === 'q' && hasAns(a)) finalize(a); s.status = 'paused'; save() } closeSheet(true); go('home') };
A.finish = () => { const s = openSes(); if (!s) return; const a = s.log[s.idx]; if (a && a.kind === 'q' && hasAns(a)) finalize(a); closeSheet(true); endSes() };
A.simple = () => { const { ses, act } = qCtx(), q = qById(act.fam), F = factsOf(PR); const to = act.vid === 't'; act.vid = to ? 's' : 't'; act.text = fillT(to ? q.s : q.t, F); save(); closeSheet(true); repaintBody() };
A.note = () => { const { act } = qCtx(); sheet(`<textarea class="f" id="ntx" style="min-height:120px" placeholder="${T('מה שמתי לב, מה נאמר, מה כדאי לזכור', 'What I noticed, what was said, what to remember')}">${esc(act.note || '')}</textarea><button class="btn g" data-a="notesave">${T('שמירה', 'Save')}</button>`, { title: T('הערת מנחה', 'Mentor note') }); setTimeout(() => $('#ntx') && $('#ntx').focus(), 350) };
A.notesave = () => { const { ses, act } = qCtx(); act.note = $('#ntx').value.trim(); if (act.note) ses.notes.push({ ts: now(), aid: act.id, text: act.note }); save(); closeSheet(); toast(T('ההערה נשמרה', 'Note saved')) };
A.nomore = () => { const { act } = qCtx(); const id = act.fam; (CFG.disabled = CFG.disabled || []).push(id); save('cfg'); closeSheet(true); toast(T('השאלה לא תופיע שוב', 'This question will not appear again'), { undo: () => { CFG.disabled = CFG.disabled.filter(x => x !== id); save('cfg') } }); A.skip() };
A.mhint = () => {
  const { act } = qCtx(); let h = '';
  if (act.kind === 'q') { const q = qById(act.fam), th = TOPIC_HINT[q.tp];
    h = `<div class="cd"><h3>${T('מה שואלים', 'What we ask')}</h3><div>${esc(act.text)}</div></div>${q.s ? `<div class="cd"><h3>${T('אפשר גם לומר', 'You can also say')}</h3><div>${esc(fillT(q.s, factsOf(PR)))}</div></div>` : ''}<div class="cd"><h3>${T('למה שואלים', 'Why we ask')}</h3><div>${esc(L(q.w || (th || ['', '']))) }</div></div>`
      + `<div class="cd"><h3>${T('איך זה נרשם', 'How it is recorded')}</h3><div>${T('הבחירה נשמרת כפי שנבחרה. "לא יודע" נרשם כ"לא בטוח", לא כ"לא". אף תשובה אינה נחשבת טעות.', 'A choice is saved as chosen. "I do not know" is recorded as "not sure", not as "no". No answer counts as a mistake.')}</div></div><div class="cd"><h3>${T('למה השאלה הזו עכשיו', 'Why this question now')}</h3><div>${esc((act.why || []).join(' · '))}</div></div>` }
  else { const d = CHBYID[act.cid], g = d.eng === 'pick' ? d.gen(rng(act.seed)) : null; h = `<div class="cd"><h3>${T('מטרה', 'Goal')}</h3><div>${esc(L(d.goal))}</div></div><div class="cd"><h3>${T('מדריך פתרון (למנחה)', 'Solution guide (mentor)')}</h3><div>${esc(L(g ? g.sol : d.sol))}</div></div><div class="cd"><h3>${T('שימו לב', 'Note')}</h3><div>${T('אין ציון ואין שעון. שגיאה היא חלק מהלמידה.', 'No score and no clock. A mistake is part of learning.')}</div></div>` }
  sheet(h, { title: T('למנחה', 'For the mentor') });
};
A.comm = () => {
  const cards = COMM.map(c => ({ id: c[0], l: [c[1], c[2]], ic: c[3], k: c[4] || 'say' })).concat((CFG.commCustom || []).map((t, i) => ({ id: 'cu' + i, l: t, ic: 'chat', k: 'say' })));
  V.comm = V.comm || null;
  sheet(`<div id="cm-said" class="said" ${V.comm ? '' : 'hidden'}><small>${T('נאמר', 'Said')}</small><b>${V.comm ? esc(L(V.comm.l)) : ''}</b></div><div id="cm-use"></div><div class="cg">${cards.map(c => `<button class="cc" data-a="cc" data-id="${c.id}">${ic(c.ic, 26)}<span>${esc(L(c.l))}</span></button>`).join('')}</div>`, { title: T('לוח תקשורת', 'Communication board') });
};
A.cc = d => {
  const cards = COMM.map(c => ({ id: c[0], l: [c[1], c[2]], k: c[4] || 'say' })).concat((CFG.commCustom || []).map((t, i) => ({ id: 'cu' + i, l: t, k: 'say' }))), c = cards.find(x => x.id === d.id); if (!c) return;
  const { ses, act } = qCtx(); if (ses) ses.comm.push({ ts: now(), card: d.id, aid: act ? act.id : '' }); save(); say(L(c.l)); V.comm = c;
  const sd = $('#cm-said'); sd.hidden = false; sd.querySelector('b').textContent = L(c.l); const use = $('#cm-use'); use.innerHTML = '';
  if (act && act.kind === 'q' && ['yes', 'no'].includes(c.id) && act.opts.some(o => o.id === c.id)) use.innerHTML = `<button class="btn" style="height:46px;margin-bottom:10px" data-a="cuse" data-id="${c.id}">${T('להשתמש כתשובה לשאלה', 'Use as the answer')}</button>`;
  if (c.k === 'rephrase') { const q = act && act.kind === 'q' ? qById(act.fam) : null; if (q && q.s && act.vid !== 's') { closeSheet(true); A.simple(); toast(T('ניסוח פשוט יותר', 'Simpler wording')); return } }
  if (c.k === 'pause') { A.pauseses(); return } if (c.k === 'end') { use.innerHTML = `<button class="btn" style="height:46px;margin-bottom:10px" data-a="finish">${T('לסיים את המפגש', 'Finish the session')}</button>`; return }
  if (c.k === 'easier') { use.innerHTML = `<button class="btn" style="height:46px;margin-bottom:10px" data-a="easier">${T('משהו קל יותר', 'Something easier')}</button>` } if (c.k === 'harder') { use.innerHTML = `<button class="btn" style="height:46px;margin-bottom:10px" data-a="harder">${T('משהו קשה יותר', 'Something harder')}</button>` }
  if (c.k === 'other') { closeSheet(true); A.rmode({ v: 'type' }) }
};
A.cuse = d => { const { act } = qCtx(); act.draft.sel = [d.id]; act.draft.status = ''; closeSheet(true); repaintBody(); save() };
A.easier = () => { const { ses, act } = qCtx(); closeSheet(true); if (act.kind === 'ch') { const e = CHBYID[act.cid].easier; if (e) { A.swapch({ id: e }); return } } if (ses.mode.diff !== 'easy') { ses.mode.diff = 'easy'; CFG.mode.diff = 'easy'; save(); toast(T('הקושי הורד', 'Difficulty lowered')) } };
A.harder = () => { const { ses, act } = qCtx(); closeSheet(true); if (act.kind === 'ch') { const h = CHBYID[act.cid].harder; if (h) { A.swapch({ id: h }); return } } ses.mode.diff = 'auto'; CFG.mode.diff = 'auto'; save(); toast(T('הקושי הוחזר לאוטומטי', 'Difficulty back to automatic')) };
A.cands = () => {
  const { ses } = qCtx(); const cs = tops(ses, 4); V._c = cs; const F = factsOf(PR);
  sheet(cs.length ? cs.map((c, i) => `<button class="cand" data-a="takec" data-i="${i}"><span class="icc">${ic(c.kind === 'q' ? tIc(qById(c.fam).tp) : 'puzzle', 20)}</span><span><b>${esc(c.kind === 'q' ? fillT(qById(c.fam).t, F) : L(CHBYID[c.cid].t))}</b><small>${esc(c.kind === 'q' ? tName(qById(c.fam).tp) + ' · ' : T('אתגר · ', 'Challenge · '))}${esc(c.why.join(' · '))}</small></span></button>`).join('') : `<div class="empty">${T('אין עוד הצעות שמתאימות להגדרות.', 'No more suggestions fit the settings.')}</div>`, { title: T('לבחור נושא', 'Pick what is next') });
};
A.takec = d => { const { ses, act } = qCtx(), c = V._c[+d.i]; if (!c) return; const na = mkAct(c, ses); const open = act.kind === 'q' ? !hasAns(act) && !isDone(act) : act.status === 'open'; if (open) ses.log[ses.idx] = na; else { ses.log.splice(ses.idx + 1, 0, na); ses.idx++ } save(); closeSheet(true); render() };

/* quick settings: what kind of conversation, now */
A.qset = () => qsSheet();
function qsSheet() {
  const ses = openSes(), m = ses && V.name === 'q' ? ses.mode : CFG.mode; const ps = PRESETS();
  const chips = (k, list, sel, lab) => `<div class="lab">${lab}</div><div class="hs hrow">${pill(sel.length ? '' : 'on', `data-a="mq" data-k="${k}" data-v="*"`, T('הכול', 'All'))}${list.map(x => pill(sel.includes(x[0]) ? 'on' : '', `data-a="mq" data-k="${k}" data-v="${x[0]}"`, (x[3] ? ic(x[3], 15) : '') + esc(L(x.slice(1, 3))))).join('')}</div>`;
  const per = ses && V.name === 'q' ? ses.per : CFG.per;
  shb2(`<div class="lab">${T('תבניות', 'Presets')}</div><div class="hs hrow">${ps.map(p => pill('', `data-a="mpre" data-v="${p.id}"`, esc(L(p.n)))).join('')}</div>`
    + chips('themes', THEMES, m.themes, T('סוג שיחה', 'Conversation type')) + chips('topics', TOPICS, m.topics, T('נושא', 'Topic')) + chips('acts', ACTS.map(a => [a[0], a[1], a[2], a[3]]), m.acts.length === 2 && m.acts.includes('q') && m.acts.includes('ch') ? [] : m.acts, T('סוג פעילות', 'Activity type'))
    + `<div class="lab">${T('ניסוח', 'Wording')}</div>${seg([['auto', T('אוטומטי', 'Auto')], ['simple', T('פשוטה', 'Simple')], ['pro', T('מקצועית', 'Technical')]], m.lang, 'mset', '')}`
    + `<div class="lab">${T('קושי האתגרים', 'Challenge difficulty')}</div>${seg([['auto', T('אוטומטי', 'Auto')], ['easy', T('קל', 'Easy')], ['mid', T('בינוני', 'Medium')], ['hard', T('קשה', 'Hard')]], m.diff, 'mdiff', '')}`
    + `<div class="lab">${T('כמה תמונות במסך', 'Pictures per screen')}</div>${seg([[2, '2'], [4, '4'], [6, '6'], [8, '8']].map(x => [String(x[0]), x[1]]), String(per), 'mper', '')}`
    + `<div class="row" style="margin-top:14px"><button class="pill" data-a="mpsave">${ic('plus', 15)} ${T('לשמור כתבנית', 'Save as preset')}</button><div class="sp"></div><button class="pill" data-a="nav" data-v="set">${T('עוד הגדרות', 'More settings')} ${fx('fwd')}</button></div>`);
}
function shb2(html) { if (SHEET && SHEET.id === 'qs') { shb(html); return } sheet(html, { title: T('הגדרות מהירות', 'Quick settings'), id: 'qs' }) }
const modeRef = () => { const ses = openSes(); return ses && V.name === 'q' ? [ses.mode, CFG.mode] : [CFG.mode] };
A.mq = d => { modeRef().forEach(m => { const arr = m[d.k]; if (d.v === '*') arr.length = 0; else { const i = arr.indexOf(d.v); if (i >= 0) arr.splice(i, 1); else arr.push(d.v) } if (d.k === 'acts' && !arr.length) { arr.push('q', 'ch') } }); save(); refreshMode() };
A.mset = d => { modeRef().forEach(m => m.lang = d.v); save(); refreshMode() };
A.mdiff = d => { modeRef().forEach(m => m.diff = d.v); save(); refreshMode() };
A.mper = d => { const ses = openSes(); if (ses && V.name === 'q') ses.per = +d.v; CFG.per = +d.v; save(); refreshMode(); if (V.name === 'q') repaintBody() };
A.mpre = d => { const p = PRESETS().find(x => x.id === d.v); if (!p) return; modeRef().forEach(m => { m.themes = p.m.themes.slice(); m.topics = p.m.topics.slice(); m.acts = p.m.acts.slice() }); save(); refreshMode() };
A.mpsave = () => { sheet(`<input class="f" id="pname" placeholder="${T('שם התבנית', 'Preset name')}" maxlength="30"><button class="btn g" data-a="mpsave2">${T('שמירה', 'Save')}</button>`, { title: T('שמירה כתבנית', 'Save as preset') }); setTimeout(() => $('#pname') && $('#pname').focus(), 350) };
A.mpsave2 = () => { const n = $('#pname').value.trim(); if (!n) return; CFG.presets.push({ id: 'u' + uid(), name: n, m: { themes: CFG.mode.themes.slice(), topics: CFG.mode.topics.slice(), acts: CFG.mode.acts.slice() } }); save('cfg'); toast(T('התבנית נשמרה', 'Preset saved')); qsSheet() };
function refreshMode() { if (SHEET && SHEET.id === 'qs') qsSheet(); const mp = $('.mpill span'); if (mp) mp.textContent = modeLabel(CFG.mode) }

/* ---------- summary ---------- */
VIEWS.sum = () => {
  const s = sesById(V.sid); if (!s) return VIEWS.home(); const st = sessionStats(s), F = factsOf(PR), sec = profileItems(PR);
  const mine = s.log.filter(a => a.kind === 'q' && isDone(a)).map(a => ({ a, r: cur(a) }));
  const interests = mine.filter(x => qById(x.a.fam) && qById(x.a.fam).th.includes('i') && x.r.status === 'answered');
  const rl = rankLessons(F).filter(x => x.ev.length).slice(0, 2), cands = tops(Object.assign({}, s, { log: s.log, mode: s.mode }), 2);
  return `<div class="va"><div class="hd"><h1>${T('סיכום המפגש', 'Session summary')}</h1></div>
  <div class="cd"><div class="row" style="justify-content:space-around;text-align:center"><div><div class="hv num" style="font-size:52px">${st.q}</div><div class="mut">${T('שאלות', 'questions')}</div></div><div><div class="hv num" style="font-size:52px">${st.ch}</div><div class="mut">${T('אתגרים', 'challenges')}</div></div><div><div class="hv num" style="font-size:52px">${st.mins}</div><div class="mut">${T('דקות', 'minutes')}</div></div></div></div>
  <div class="sech">${T('מה גילינו', 'What we found out')}</div>${mine.length ? mine.map(x => { const q = qById(x.a.fam); const lb = actLabels(x.a); return `<div class="cd"><b>${esc(L(q.pl || q.t))}</b><div class="vals">${x.r.status === 'answered' ? lb.map(l => `<span class="vch">${esc(l)}</span>`).join('') + (x.r.text ? `<span class="vch">${esc(x.r.text)}</span>` : '') : `<span class="vch">${({ none: T('אף אחד מאלה', 'None of these'), unsure: T('לא בטוח', 'Not sure'), nointerest: T('לא מעניין', 'Not interested'), declined: T('לא רצה לענות', 'Did not want to answer') })[x.r.status]}</span>`}</div></div>` }).join('') : `<div class="empty">${T('עוד לא נענו שאלות במפגש הזה.', 'No questions were answered in this session.')}</div>`}
  ${s.notes.length ? `<div class="sech">${T('הערות', 'Notes')}</div>${s.notes.map(n => `<div class="cd">${esc(n.text)}</div>`).join('')}` : ''}
  <div class="sech">${T('הצעות לפעם הבאה', 'Ideas for next time')}</div>
  ${rl.map(x => `<button class="cd tap" data-a="nav" data-v="plan"><div class="row"><span class="icc">${ic('calendar', 20)}</span><div class="sp"><b>${esc(L(x.ls.t))}</b><div class="mut" style="font-size:13px">${T('בגלל: ', 'Because: ')}${x.ev.slice(0, 2).map(e => esc(e.l)).join(', ')}</div></div></div></button>`).join('')}
  ${cands.map(c => `<div class="cd"><div class="row"><span class="icc">${ic(c.kind === 'q' ? tIc(qById(c.fam).tp) : 'puzzle', 20)}</span><div class="sp"><b>${esc(c.kind === 'q' ? fillT(qById(c.fam).t, F) : L(CHBYID[c.cid].t))}</b><div class="mut" style="font-size:13px">${T('שאלה להמשך · ', 'To ask next time · ')}${esc(c.why.join(' · '))}</div></div></div></div>`).join('') || (rl.length ? '' : `<div class="empty">${T('עוד אין מספיק מידע להצעות. כל מפגש מוסיף.', 'Not enough information for ideas yet. Every session adds some.')}</div>`)}
  <div class="row" style="margin-top:16px;gap:8px;flex-wrap:wrap"><button class="pill" data-a="copysum" data-id="${s.id}">${ic('copy', 15)} ${T('העתקה', 'Copy')}</button><button class="pill" data-a="sharesum" data-id="${s.id}">${ic('share', 15)} ${T('שיתוף', 'Share')}</button><button class="pill" data-a="print">${ic('printer', 15)} ${T('הדפסה', 'Print')}</button><button class="pill" data-a="reopen" data-id="${s.id}">${ic('play', 15)} ${T('להמשיך', 'Continue')}</button></div>
  <button class="btn big" data-a="home">${T('חזרה לבית', 'Back home')}</button></div>`;
};
A.home = () => go('home'); A.print = () => print();
A.copysum = d => { const s = sesById(d.id); navigator.clipboard && navigator.clipboard.writeText(summaryText(s)).then(() => toast(T('הסיכום הועתק', 'Summary copied')), () => toast(T('אי אפשר להעתיק כאן', 'Cannot copy here'))) };
A.sharesum = d => { const s = sesById(d.id), t = summaryText(s); if (navigator.share) navigator.share({ title: 'Connect', text: t }).catch(() => { }); else A.copysum(d) };
A.reopen = d => { const s = sesById(d.id); if (!s) return; PR.sessions.filter(x => x.status !== 'done' && x !== s).forEach(x => x.status = 'done'); s.status = 'open'; s.end = 0; save(); go('q') };

function pinSheet(ok) {
  let buf = ''; V.pinOk = ok; const draw = () => { const d = $('.dots'); if (d) d.innerHTML = [0, 1, 2, 3].map(i => `<i class="${i < buf.length ? 'on' : ''}"></i>`).join('') };
  sheet(`<div class="dots"></div><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-a="pk" data-v="${n}">${n}</button>`).join('')}<span></span><button data-a="pk" data-v="0">0</button><button data-a="pk" data-v="x">${ic('back', 22)}</button></div>`, { title: T('קוד נעילה', 'Lock code') }); draw();
  A.pk = async d => { if (d.v === 'x') buf = buf.slice(0, -1); else if (buf.length < 4) buf += d.v; draw(); if (buf.length === 4) { const h = await hashPin(buf, CFG.salt); if (h === CFG.pin) { UNLOCK = now() + 10 * 6e4; closeSheet(true); ok() } else { buf = ''; draw(); toast(T('הקוד אינו נכון', 'Wrong code')) } } };
}
