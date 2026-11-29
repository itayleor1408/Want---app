'use strict';
/* CONNECT core: language, storage, facts, question engine, profile, lessons, export. No DOM here (except file helpers). */
const BUILD = '__BUILD__'; /* stamped by the Pages workflow */
let LANG = 'he', CFG = null, PR = null, AS = {}, STORE_OK = true;
const L = x => Array.isArray(x) ? (LANG === 'he' ? x[0] : (x[1] !== undefined ? x[1] : x[0])) : x;
const T = (he, en) => LANG === 'he' ? he : en;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const now = () => Date.now();
const loc = () => LANG === 'he' ? 'he-IL' : 'en-GB';
const fmtD = ts => new Date(ts).toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
const fmtT = ts => new Date(ts).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
const fmtDT = ts => fmtD(ts) + ' · ' + fmtT(ts);
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- storage: IndexedDB key/value, with an in-memory copy; saves are debounced ---------- */
const DB = {
  db: null, mem: {},
  open() { return new Promise(res => { try { const r = indexedDB.open('connect', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { DB.db = r.result; res(true) }; r.onerror = () => { STORE_OK = false; res(false) } } catch (e) { STORE_OK = false; res(false) } }) },
  all() { return new Promise(res => { if (!DB.db) return res({}); const out = {}, tx = DB.db.transaction('kv'), st = tx.objectStore('kv'), rq = st.openCursor(); rq.onsuccess = () => { const c = rq.result; if (c) { out[c.key] = c.value; c.continue() } else res(out) }; rq.onerror = () => res(out) }) },
  set(k, v) { DB.mem[k] = v; return new Promise(res => { if (!DB.db) return res(false); try { const tx = DB.db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(true); tx.onerror = tx.onabort = () => { STORE_OK = false; window.dispatchEvent(new Event('storefail')); res(false) } } catch (e) { STORE_OK = false; res(false) } }) },
  del(k) { delete DB.mem[k]; return new Promise(res => { if (!DB.db) return res(); try { const tx = DB.db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(k); tx.oncomplete = tx.onerror = () => res() } catch (e) { res() } }) }
};
let _sv = 0, _dirty = new Set();
const save = (...what) => { (what.length ? what : ['cfg', 'prof']).forEach(w => _dirty.add(w)); clearTimeout(_sv); _sv = setTimeout(flush, 220) };
const flush = () => { clearTimeout(_sv); if (_dirty.has('cfg')) DB.set('cfg', clone(CFG)); if (_dirty.has('prof') && PR) DB.set('prof:' + PR.id, clone(PR)); _dirty.clear() };
addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.hidden) flush() });

const defCfg = () => ({
  v: 1, lang: (navigator.language || 'he').toLowerCase().startsWith('en') ? 'en' : 'he', theme: 'auto', per: 4, cols: 2, size: 'm', tts: 0, pin: '', salt: '', cur: 'p1', profs: ['p1'], hints: 1, motion: 1,
  mode: { themes: [], topics: [], acts: ['q', 'ch'], lang: 'auto', diff: 'auto' }, presets: [], custom: [], disabled: [], rmodes: { img: 1, type: 1, board: 1, demo: 1 }, commCustom: [], seen: 0
});
const defProf = id => ({ id, nick: '', created: now(), sessions: [], obs: [], reask: [], hidden: [], lessons: [] });
async function boot() {
  await DB.open(); const all = await DB.all();
  CFG = Object.assign(defCfg(), all.cfg || {}); CFG.mode = Object.assign(defCfg().mode, CFG.mode || {}); CFG.rmodes = Object.assign(defCfg().rmodes, CFG.rmodes || {});
  LANG = CFG.lang;
  for (const k in all) if (k.startsWith('asset:')) AS[k.slice(6)] = all[k];
  PR = Object.assign(defProf(CFG.cur), all['prof:' + CFG.cur] || {});
  if (!CFG.profs.includes(CFG.cur)) CFG.profs.push(CFG.cur);
}
async function switchProf(id) { flush(); const all = DB.db ? await new Promise(r => { const q = DB.db.transaction('kv').objectStore('kv').get('prof:' + id); q.onsuccess = () => r(q.result); q.onerror = () => r(null) }) : DB.mem['prof:' + id]; CFG.cur = id; if (!CFG.profs.includes(id)) CFG.profs.push(id); PR = Object.assign(defProf(id), all || {}); save('cfg', 'prof') }
async function profMeta() { const out = []; for (const id of CFG.profs) { if (id === PR.id) { out.push({ id, nick: PR.nick, n: PR.sessions.length }); continue } const p = DB.db ? await new Promise(r => { const q = DB.db.transaction('kv').objectStore('kv').get('prof:' + id); q.onsuccess = () => r(q.result); q.onerror = () => r(null) }) : null; out.push({ id, nick: p ? p.nick : '', n: p ? p.sessions.length : 0 }) } return out }

/* ---------- questions ---------- */
const allQ = () => QS.concat(CFG.custom || []);
const qById = id => QBYID[id] || (CFG.custom || []).find(q => q.id === id);
const optsOf = (q, F) => { let l = typeof q.o === 'string' ? CAT[q.o] : (q.o || []); if (q.k === 'y' && !q.o) l = YN; if (q.from) l = l.filter(o => { const f = F[q.from + ':' + o.id]; return f && f.v === 'yes' }); return l };
const optSnap = o => ({ id: o.id, l: o.n, ic: o.ic, b: o.b, code: o.code });
const catLabel = (cat, id) => { const o = (CAT[cat] || []).find(x => x.id === id); return o ? L(o.n) : id };
const fillT = (txt, F) => { let s = L(txt); if (s.includes('{fav}')) { const f = F.fav_game; s = s.replace(/\{fav\}/g, f ? catLabel('games', f.v) : T('המשחק', 'the game')) } return s };
const cur = a => a && a.revs && a.revs.length ? a.revs[a.revs.length - 1] : null;
const ANSWERED = ['answered', 'none', 'nointerest', 'declined'];
const isDone = a => { const r = cur(a); return !!r && ANSWERED.includes(r.status) };
const actLabels = a => { const r = cur(a); if (!r) return []; return (r.sel || []).map(id => { const o = (a.opts || []).find(x => x.id === id); return o ? L(o.l) : id }) };

/* facts: "what we know", rebuilt from the newest answer of each question family */
function latestActs(pr) { const L2 = {}; const list = []; pr.sessions.forEach(s => s.log.forEach(a => { if (a.kind === 'q' && cur(a)) list.push(a) })); list.sort((a, b) => cur(a).ts - cur(b).ts); list.forEach(a => { L2[a.fam] = a }); return L2 }
function factsOf(pr) {
  const F = {}, la = latestActs(pr);
  Object.values(la).forEach(a => {
    if (pr.hidden.includes(a.id)) return; const q = qById(a.fam), r = cur(a); if (!q) return; const meta = { qid: a.fam, ts: r.ts, aid: a.id };
    const ns = q.ns || q.key, put = (k, v) => { F[k] = Object.assign({ v }, meta) };
    if (r.status === 'answered') {
      if (q.k === 'm') (r.sel || []).forEach(id => put(ns + ':' + id, 'yes'));
      else if (q.k === 's' || q.k === 'y') { if (r.sel && r.sel[0]) put(q.key, r.sel[0]); else if (r.text) put(q.key, 'text') }
      else if (q.k === 't') put(q.key, 'text');
    } else if (r.status === 'none') put(ns + ':_none', 'yes');
    else if (['unsure', 'nointerest', 'declined'].includes(r.status)) { if (q.k === 'm') put(ns + ':_' + r.status, 'yes'); else put(q.key, r.status) }
  });
  return F;
}
function has(F, tok) {
  let neg = false; if (tok[0] === '!') { neg = true; tok = tok.slice(1) } let r;
  if (tok.endsWith(':*')) { const p = tok.slice(0, -1); r = Object.keys(F).some(k => k.startsWith(p) && !k.startsWith(p + '_') && F[k].v === 'yes') }
  else if (tok.includes('=')) { const i = tok.indexOf('='), k = tok.slice(0, i), v = tok.slice(i + 1), f = F[k]; r = v === '*' ? !!f && !['unsure', 'nointerest', 'declined', 'no'].includes(f.v) : !!f && f.v === v }
  else r = !!F[tok] && F[tok].v === 'yes';
  return neg ? !r : r;
}
const cond = (F, list) => !list || list.every(t => t.split('|').some(x => has(F, x)));
const keysOf = (q, r) => { const ns = q.ns || q.key; if (q.k === 'm') return (r.sel || []).map(id => ns + ':' + id).concat([ns + ':_none']); return [q.key] };
const touches = (tok, keys) => tok.split('|').some(t => { t = t.replace(/^!/, ''); if (t.endsWith(':*')) return keys.some(k => k.startsWith(t.slice(0, -1))); const b = t.split('=')[0]; return keys.includes(b) || keys.some(k => k === t) });

/* level estimate (1 to 5): only evidence that was given, never a test */
function levelEst(F, pr) {
  let n = 1; const ev = [];
  if (has(F, 'snip:*') || has(F, 'langseen:*')) { n++; ev.push(T('מכיר קוד שראה', 'Recognises code')) }
  if (has(F, 'langused:*') || has(F, 'toolused:*')) { n++; ev.push(T('השתמש בתוכנה או בשפה', 'Used a tool or language')) }
  const ok = ['p1', 'p2', 'p3'].filter(k => { const q = qById('cd_' + k); return F[k] && q && F[k].v === q.c }).length; if (ok) { n += Math.min(ok, 2); ev.push(T(ok + ' תשובות נכונות על קוד', ok + ' right answers about code')) }
  const sol = pr.sessions.reduce((c, s) => c + s.log.filter(a => a.kind === 'ch' && a.status === 'solved').length, 0); if (sol >= 2) { n++; ev.push(T(sol + ' אתגרים שהושלמו', sol + ' challenges completed')) }
  return { n: Math.min(5, n), ev };
}

/* ---------- sessions ---------- */
const openSes = () => { for (let i = PR.sessions.length - 1; i >= 0; i--) if (PR.sessions[i].status !== 'done') return PR.sessions[i]; return null };
const sesById = id => PR.sessions.find(s => s.id === id);
function newSession() { const s = { id: uid(), start: now(), end: 0, status: 'open', mode: clone(CFG.mode), per: CFG.per, log: [], notes: [], comm: [], idx: 0, simple: 0 }; PR.sessions.push(s); save(); return s }
const answeredCount = s => s.log.filter(a => a.kind === 'q' ? isDone(a) : a.status === 'solved' || a.status === 'tried').length;

/* which question next. Returns {kind, ...} with the reasons, or null when nothing fits. */
function rank(ses, opts = {}) {
  const F = factsOf(PR), M = ses.mode, doneFam = new Set(), topicN = {}, usedFam = new Set(ses.log.map(a => a.fam || a.cid));
  Object.values(latestActs(PR)).forEach(a => { if (isDone(a) && !PR.reask.includes(a.fam)) { doneFam.add(a.fam); const q = qById(a.fam); if (q) topicN[q.tp] = (topicN[q.tp] || 0) + 1 } });
  const lastQ = [...ses.log].reverse().find(a => a.kind === 'q' && cur(a)), lastKeys = lastQ && qById(lastQ.fam) ? keysOf(qById(lastQ.fam), cur(lastQ)) : [];
  const recent = ses.log.slice(-3).map(a => a.topic), out = [];
  const qs = allQ(); const doQ = M.acts.includes('q') || !M.acts.length;
  if (doQ) qs.forEach((q, i) => {
    if ((CFG.disabled || []).includes(q.id) || usedFam.has(q.id) || doneFam.has(q.id)) return;
    if (!cond(F, q.if)) return; if (q.not && q.not.some(t => has(F, t))) return;
    if (M.topics.length && !M.topics.includes(q.tp)) return; if (M.themes.length && !q.th.split('').some(c => M.themes.includes(c))) return;
    if (q.sens && !M.topics.includes('personal') && Object.keys(topicN).length < 3) return;
    if (q.k !== 't' && !optsOf(q, F).length && q.k !== 'y') return;
    let sc = 100 - i * .12; const why = [], n = topicN[q.tp] || 0;
    const fu = q.if && lastKeys.length && q.if.some(t => touches(t, lastKeys)); if (fu) { sc += 70; why.push(T('המשך לתשובה הקודמת', 'Follows the last answer')) }
    if (n === 0) { sc += 35 - 25 * (q.d - 1); why.push(T('נושא חדש', 'A new topic')) } else if (q.d <= n + 1) sc += 18; else if (!fu) sc -= 20 * (q.d - n - 1);
    if (q.if && q.if.length && !fu) { sc += 14; why.push(T('מתאים למה שכבר ידוע', 'Fits what is already known')) }
    if (q.th.includes('i') && q.if && q.if.some(t => t.startsWith('int:'))) { sc += 18; why.push(T('תחום עניין שנבחר', 'An interest that was chosen')) }
    sc -= 12 * recent.filter(t => t === q.tp).length; if (q.sens) sc -= 40;
    if (M.themes.length && q.th.split('').some(c => M.themes.includes(c))) sc += 20;
    if (!why.length) why.push(T('שאלה פתיחה', 'An opening question'));
    out.push({ kind: 'q', fam: q.id, sc, why });
  });
  const doCh = (M.acts.includes('ch') || M.acts.includes('mk')) && CH.length; const lv = levelEst(F, PR).n;
  const sinceCh = (() => { let c = 0; for (let i = ses.log.length - 1; i >= 0 && ses.log[i].kind === 'q'; i--) c++; return c })();
  if (doCh && (!doQ || sinceCh >= 3 || out.length === 0)) {
    const maxL = M.diff === 'easy' ? 2 : M.diff === 'mid' ? 3 : M.diff === 'hard' ? 5 : Math.min(5, lv + 1);
    CH.forEach(c => { if (usedFam.has(c.id)) return; if (c.tp === 'making' ? !M.acts.includes('mk') : !M.acts.includes('ch')) return; if (M.topics.length && !M.topics.includes(c.tp)) return; if (c.lvl > maxL && !opts.any) return;
      const solved = PR.sessions.some(s => s.log.some(a => a.cid === c.id && a.status === 'solved')); let sc = 60 - Math.abs(c.lvl - Math.min(lv, 4)) * 8 - (solved ? 25 : 0); const why = [T('אתגר מתאים לרמה', 'A challenge that fits the level')];
      if (F['int:' + c.tp] || (c.tp === 'robots' && F['int:robots'])) { sc += 20; why.push(T('מתאים לתחום עניין', 'Matches an interest')) } if (!doQ) sc += 60; out.push({ kind: 'ch', cid: c.id, sc, why }) });
  }
  return out.sort((a, b) => b.sc - a.sc);
}
const pickNext = ses => rank(ses)[0] || null;
const tops = (ses, n = 4) => { const seen = new Set(), res = []; for (const c of rank(ses)) { const k = c.kind === 'q' ? qById(c.fam).tp : 'ch'; if (seen.has(k)) continue; seen.add(k); res.push(c); if (res.length >= n) break } return res };

function mkAct(c, ses) {
  const F = factsOf(PR);
  if (c.kind === 'ch') { const d = CHBYID[c.cid], seed = Math.floor(Math.random() * 1e6); return { id: uid(), kind: 'ch', cid: c.cid, seed, topic: d.tp, fam: null, t0: now(), status: 'open', att: [], hints: 0, why: c.why, note: '', cs: {} } }
  const q = qById(c.fam), simple = ses.simple || (ses.mode.lang === 'simple') || false, text = fillT(simple && q.s ? q.s : q.t, F);
  return { id: uid(), kind: 'q', fam: q.id, topic: q.tp, vid: simple && q.s ? 's' : 't', text, code: q.code || '', opts: optsOf(q, F).map(optSnap), t0: now(), revs: [], why: c.why, note: '', draft: { sel: [], text: '', status: '', mode: 'img', board: [] }, page: 0, lang: LANG };
}
function commit(a, src = 'student') {
  const d = a.draft; let status = d.status || ((d.sel.length || d.text.trim() || d.board.length) ? 'answered' : 'skipped');
  if (d.status && (d.sel.length || d.text.trim())) status = 'answered';
  const r = { ts: now(), sel: d.sel.slice(), text: d.text.trim(), board: d.board.slice(), mode: d.mode, status, src, demo: d.mode === 'demo' ? 1 : 0 };
  const l = cur(a); if (l && l.status === r.status && l.text === r.text && l.mode === r.mode && JSON.stringify(l.sel) === JSON.stringify(r.sel) && JSON.stringify(l.board) === JSON.stringify(r.board)) return; a.revs.push(r); a.t1 = r.ts;
}
const loadDraft = a => { const r = cur(a); if (r) a.draft = { sel: r.sel.slice(), text: r.text, status: ['answered', 'skipped'].includes(r.status) ? '' : r.status, mode: r.mode, board: (r.board || []).slice() } };
const hasAns = a => { const d = a.draft; return !!(d.sel.length || d.text.trim() || d.status || d.board.length) };

/* ---------- profile (computed from answers; every item can be traced to its question) ---------- */
function profileItems(pr) {
  const F = factsOf(pr), la = latestActs(pr), secs = {};
  Object.values(la).forEach(a => {
    const q = qById(a.fam), r = cur(a); if (!q || !r || r.status === 'declined' || r.status === 'skipped') return;
    const [sid] = SECT[q.tp] || ['me']; let vals = [];
    if (r.status === 'answered') vals = (r.sel || []).map(id => { const o = a.opts.find(x => x.id === id); return { id, l: o ? L(o.l) : id, ic: o ? o.ic : 'sparkle', b: o ? o.b : 0 } });
    if (r.text) vals.push({ id: '_t', l: r.text, ic: 'type', txt: 1 });
    if (r.status === 'none') vals = [{ id: '_n', l: T('אף אחד מאלה', 'None of these'), ic: 'minus' }];
    if (r.status === 'unsure') vals = [{ id: '_u', l: T('לא בטוח', 'Not sure'), ic: 'question' }];
    if (r.status === 'nointerest') vals = [{ id: '_i', l: T('לא מעניין', 'Not interested'), ic: 'x' }];
    if (r.demo) vals.unshift({ id: '_d', l: T('רצה להראות', 'Wanted to show'), ic: 'eye' });
    if (!vals.length) return;
    (secs[sid] = secs[sid] || []).push({ kind: 'a', aid: a.id, fam: q.id, label: L(q.pl || q.t), vals, ts: r.ts, st: r.status, src: r.src === 'mentor' ? 'mentor' : 'student', hidden: pr.hidden.includes(a.id), note: a.note || '', mode: r.mode });
  });
  (pr.obs || []).forEach(o => { (secs[o.sec] = secs[o.sec] || []).push({ kind: 'o', oid: o.id, label: o.text, vals: [], ts: o.ts, st: 'mentor', src: 'mentor', hidden: false, note: o.note || '' }) });
  Object.values(secs).forEach(l => l.sort((a, b) => b.ts - a.ts));
  return secs;
}

/* ---------- summaries ---------- */
function sessionStats(s) { const q = s.log.filter(a => a.kind === 'q'), ch = s.log.filter(a => a.kind === 'ch'); return { q: q.filter(isDone).length, ch: ch.filter(a => a.status === 'solved' || a.status === 'tried').length, skipped: q.filter(a => cur(a) && cur(a).status === 'skipped').length, unsure: q.filter(a => cur(a) && cur(a).status === 'unsure').length, topics: [...new Set(s.log.map(a => a.topic))], mins: Math.max(1, Math.round(((s.end || (s.log.length ? (cur(s.log[s.log.length - 1]) || {}).ts || s.start : s.start)) - s.start) / 6e4)) } }
function summaryText(s) {
  const st = sessionStats(s), lines = [];
  lines.push(`CONNECT · ${fmtDT(s.start)}${PR.nick ? ' · ' + PR.nick : ''}`); lines.push(T(`${st.q} שאלות נענו, ${st.ch} אתגרים, כ־${st.mins} דקות`, `${st.q} questions answered, ${st.ch} challenges, about ${st.mins} minutes`)); lines.push('');
  s.log.forEach(a => {
    if (a.kind === 'q') { const r = cur(a); if (!r || r.status === 'skipped') return; const lb = actLabels(a), q = qById(a.fam); lines.push('• ' + a.text); lines.push('   → ' + (r.status === 'answered' ? lb.concat(r.text ? ['"' + r.text + '"'] : []).join(', ') : ({ none: T('אף אחד מאלה', 'None of these'), unsure: T('לא בטוח', 'Not sure'), nointerest: T('לא מעניין', 'Not interested'), declined: T('לא רצה לענות', 'Did not want to answer') })[r.status]) + (r.demo ? ' ' + T('(רצה להראות)', '(wanted to show)') : '')); if (a.note) lines.push('   ✎ ' + a.note) }
    else lines.push('• ' + L(CHBYID[a.cid].t) + ' → ' + ({ solved: T('הושלם', 'completed'), tried: T('ניסה', 'tried'), skipped: T('דולג', 'skipped'), open: T('לא הושלם', 'not finished') })[a.status]);
  });
  (s.notes || []).forEach(n => lines.push('✎ ' + n.text)); return lines.join('\n');
}
const csvCell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
function exportCSV() {
  const rows = [['session', 'date', 'time', 'kind', 'topic', 'question', 'answer', 'free_text', 'status', 'mode', 'source', 'mentor_note', 'revisions']];
  PR.sessions.forEach(s => s.log.forEach(a => { const r = cur(a); if (a.kind === 'q') rows.push([s.id, new Date(r ? r.ts : a.t0).toISOString().slice(0, 10), r ? fmtT(r.ts) : '', 'question', a.topic, a.text, actLabels(a).join('; '), r ? r.text : '', r ? r.status : 'open', r ? r.mode : '', r ? r.src : '', a.note, a.revs.length]); else rows.push([s.id, new Date(a.t0).toISOString().slice(0, 10), fmtT(a.t0), 'challenge', a.topic, L(CHBYID[a.cid].t), '', '', a.status, '', 'student', a.note, a.att.length]) }));
  return '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\n');
}
function exportJSON() { const assets = Object.values(AS); return JSON.stringify({ app: 'connect', v: 1, exported: now(), build: BUILD, profile: PR, cfg: { custom: CFG.custom, disabled: CFG.disabled, presets: CFG.presets, mode: CFG.mode }, assets }, null, 1) }
function importJSON(txt) {
  const d = JSON.parse(txt); if (d.app !== 'connect' || !d.profile || !Array.isArray(d.profile.sessions)) throw new Error('bad file');
  const id = 'p' + uid(), p = Object.assign(defProf(id), d.profile, { id }); CFG.profs.push(id); DB.set('prof:' + id, p);
  (d.assets || []).forEach(a => { if (!AS[a.id]) { AS[a.id] = a; DB.set('asset:' + a.id, a) } });
  (d.cfg && d.cfg.custom || []).forEach(q => { if (!CFG.custom.find(x => x.id === q.id)) CFG.custom.push(q) }); save('cfg'); return id;
}
function download(name, text, type) { const b = new Blob([text], { type: type || 'text/plain' }), u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000) }

/* ---------- lessons ---------- */
const factLabel = (F, tok) => { const k = tok.split('|')[0].replace(/^!/, '').split('=')[0], base = k.replace(/:\*$/, ''); const hit = Object.keys(F).find(x => x === k || x.startsWith(base + ':') || x === base); const f = hit && F[hit]; if (!f) return null; const q = qById(f.qid); return q ? { l: L(q.pl || q.t), ts: f.ts, qid: f.qid } : null };
function rankLessons(F) {
  const lv = levelEst(F, PR).n;
  return LS.map(ls => { const ev = [], seen = new Set(); ls.fit.forEach(t => { if (cond(F, [t])) { const fl = factLabel(F, t); if (fl && !seen.has(fl.qid)) { seen.add(fl.qid); ev.push(fl) } } }); return { ls, ev, sc: ev.length * 10 - Math.abs(ls.lvl - lv) * 3 } }).sort((a, b) => b.sc - a.sc);
}
function buildPlan(ls, min, ev) {
  const W = ls.stages.reduce((s, x) => s + x[0], 0); let mins = ls.stages.map(x => Math.max(2, Math.round(min * x[0] / W))), diff = min - mins.reduce((a, b) => a + b, 0), i = 0;
  while (diff !== 0 && i < 200) { const j = i % mins.length; if (diff > 0) { mins[j]++; diff-- } else if (mins[j] > 2) { mins[j]--; diff++ } i++ }
  return { id: uid(), lid: ls.id, title: L(ls.t), goal: L(ls.goal), minutes: min, created: now(), stages: ls.stages.map((x, k) => ({ id: uid(), kind: x[1], t: L(x[2]), g: L(x[3]), min: mins[k] })), ch: ls.ch.slice(), ev: ev.map(e => ({ l: e.l, ts: e.ts })), notes: '' };
}
const planText = p => `${p.title} · ${p.minutes} ${T('דקות', 'min')}\n${p.goal}\n\n` + p.stages.map((s, i) => `${i + 1}. ${s.t} (${s.min} ${T('דק׳', 'min')})\n   ${s.g}`).join('\n') + (p.ev.length ? '\n\n' + T('מבוסס על: ', 'Based on: ') + p.ev.map(e => `${e.l} (${fmtD(e.ts)})`).join(', ') : '') + (p.notes ? '\n\n' + p.notes : '');

/* ---------- images ---------- */
const brandItems = () => { const m = {}; ['games', 'tools', 'ai'].forEach(c => CAT[c].forEach(o => { if (o.b) m[o.id] = m[o.id] || { id: o.id, n: o.n, cat: c } })); return Object.values(m) };
const imgOf = id => AS[id] && AS[id].data ? AS[id].data : null;
const brandPicture = x => imgOf(x.id) || pictureOf(x.cat, x.id);
function fileToAsset(file, id) {
  return new Promise((res, rej) => { const fr = new FileReader(); fr.onerror = rej; fr.onload = () => { const im = new Image(); im.onerror = rej; im.onload = () => { const mx = 640, k = Math.min(1, mx / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); const prev = AS[id] || {}; const rec = Object.assign({ id, alt: '', src: '', lic: '', ver: 0 }, prev, { data: c.toDataURL('image/jpeg', .85), ts: now(), ver: (prev.ver || 0) + 1 }); AS[id] = rec; DB.set('asset:' + id, rec); res(rec) }; im.src = fr.result }; fr.readAsDataURL(file) });
}
/* ---------- PIN ---------- */
async function hashPin(pin, salt) { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') } catch (e) { return 'x' + btoa(salt + pin) } }
const say = txt => { if (!CFG.tts || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = LANG === 'he' ? 'he-IL' : 'en-US'; speechSynthesis.speak(u) } catch (e) { } };
