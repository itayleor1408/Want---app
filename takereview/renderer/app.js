/* TakeReview window.
   Sidebar of videos (and groups of videos). A video is one piece of copy: its lines in order, each
   with every take of it from every recording. Review = pick the take to keep for every line.
   Talks to the local engine over 127.0.0.1 and to the desktop shell through window.desktop. */
const qs = new URLSearchParams(location.search);
const D = window.desktop || null;           // null when opened in a plain browser for development
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = { get(k, d){ try{ const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); }catch(e){ return d; } },
                set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} } };

// ---------- engine connection ----------
const thumbOk = {};
let E = {state:'starting', port:0, token:'', base:'', error:''};
function setEngine(e){
  if (e.port && e.port !== E.port){ for (const k in thumbOk) delete thumbOk[k]; S.media = ''; treeKey = ''; vKey = {}; }
  E = {...E, ...e, base: e.port ? `http://127.0.0.1:${e.port}` : E.base};
  renderTop();
  if (E.state !== 'ready') renderMain();
}
async function api(name, ...args){
  if (E.state !== 'ready') throw new Error('The engine is not running yet.');
  const r = await fetch(`${E.base}/api/${E.token}/${name}`, {method:'POST', body:JSON.stringify(args)});
  const j = await r.json(); if (!r.ok) throw new Error(j.error || r.statusText); return j;
}

// ---------- helpers ----------
const tc = (s, tenth=false) => { s = Math.max(0, s||0); const h=Math.floor(s/3600), m=Math.floor(s%3600/60), x=Math.floor(s%60);
  const base = (h? h+':'+String(m).padStart(2,'0') : m) + ':' + String(x).padStart(2,'0');
  return tenth ? base + '.' + Math.floor(s%1*10) : base; };
const mb = b => b > 1e9 ? (b/1e9).toFixed(1)+' GB' : b > 1e6 ? Math.round(b/1e6)+' MB' : Math.max(1, Math.round(b/1e3))+' KB';
const isHeb = s => /[֐-׿]/.test(s || '');
const dirOf = s => isHeb(s) ? 'rtl' : 'ltr';
const plural = (n, a, b) => `${n} ${n === 1 ? a : (b || a + 's')}`;
const normTok = w => w.toLowerCase().replace(/[֑-ׇ]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const PAD = 0.15, PAD_END = 0.3;
const fmtEtaShort = s => s == null ? '' : s < 60 ? '<1 min left' : s < 3600 ? `${Math.round(s / 60)} min left` : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min left`;
const fmtEta = s => s == null ? '' : s < 45 ? 'less than a minute left' : s < 90 ? 'about a minute left' : s < 3600 ? `about ${Math.round(s / 60)} min left` : `about ${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min left`;
const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];
let rate = store.get('tr.rate', 1);
const fmtRate = x => (x === 1 ? '1' : String(x)) + '×';

// Words of `text` that are not in `ref` (longest common subsequence on normalised words).
function diffHTML(text, ref, fixes){
  const a = text.split(/\s+/).filter(Boolean);
  const fx = new Map((fixes || []).map(f => [f.i, f.from]));
  const word = (w, k, cls) => fx.has(k) ? `<span class="fx ${cls || ''}" title="Heard as “${esc(fx.get(k))}”. Corrected from the other takes of this line.">${esc(w)}</span>` : cls ? `<span class="${cls}">${esc(w)}</span>` : esc(w);
  if (!ref) return a.map((w, k) => word(w, k)).join(' ');
  const A = a.map(normTok), B = ref.split(/\s+/).filter(Boolean).map(normTok);
  const n = A.length, m = B.length, L = Array.from({length:n+1}, () => new Int16Array(m+1));
  for (let i = n-1; i >= 0; i--) for (let j = m-1; j >= 0; j--) L[i][j] = A[i] && A[i] === B[j] ? L[i+1][j+1] + 1 : Math.max(L[i+1][j], L[i][j+1]);
  const same = new Set(); let i = 0, j = 0;
  while (i < n && j < m){ if (A[i] && A[i] === B[j]){ same.add(i); i++; j++; } else if (L[i+1][j] >= L[i][j+1]) i++; else j++; }
  return a.map((w, k) => word(w, k, same.has(k) || !A[k] ? '' : 'd')).join(' ');
}

// ---------- state ----------
let S = {videos:[], groups:[], rev:0, media:'', thumbs:'', prep:null, engine:''};
let V = null;                               // the open video: {video, files, lines}
let cur = {vid: store.get('tr.vid', null), line: null, take: null};
let filter = 'all', showAsides = false, fails = 0, lastRev = -1, renaming = null, filesOpen = false;
let treeKey = '', vKey = {};

async function poll(){
  if (E.state !== 'ready'){ setTimeout(poll, 300); return; }
  try{
    const st = await api('state'); const first = !S.media; S = st;
    if (first){ loadSettings(); if (cur.vid && !S.videos.some(v => v.id === cur.vid)) cur.vid = null; renderMain(); }
    for (const a of st.alerts) showAlert(a);
    $('#prChip').hidden = !(st.premiere && st.premiere.connected);
    if (st.focus){ await poke(); openVideo(st.focus); D && D.focus(); toast('send', 'Clips arrived from Premiere Pro', null, null, 2500); }
    for (const x of st.sent || []) x.ok ? toast('check', `In Premiere: “TakeReview – ${x.title}” is ready${x.message ? ' · ' + x.message : ''}`, null, null, 6000) : null;
    if (st.events.length) eventsToast(st.events);
    renderTop(); renderTree();
    if (cur.vid && !S.videos.some(v => v.id === cur.vid)){ openVideo(null); }
    else if (cur.vid && st.rev !== lastRev){ lastRev = st.rev; await fetchVideo(); }
    else if (!cur.vid) refreshStart();
    fails = 0;
  } catch(e){ console.error(e); if (!D && ++fails === 6) showAlert({kind:'error', title:'Lost contact with the engine', body:'The engine is not answering. Restart it and reload this page.'}); }
  setTimeout(poll, document.hidden ? 1500 : 500);
}
async function fetchVideo(){
  if (!cur.vid) return;
  const v = await api('video', cur.vid); if (!v || v.video.id !== cur.vid) return;
  V = v; updateVideo();
  if (filesOpen) renderFiles();
}

// ---------- top bar ----------
function renderTop(){
  const el = $('#engine'), t = $('#engineText');
  el.classList.remove('busy','bad','idle-empty');
  if (E.state === 'failed'){ el.classList.add('bad'); t.textContent = 'Engine stopped'; return; }
  if (E.state !== 'ready' || !S.media){ el.classList.add('busy'); t.textContent = E.state === 'restarting' ? 'Restarting the engine…' : 'Starting…'; return; }
  const busy = S.engine && S.engine !== 'Idle' || S.importing;
  const ready = S.prep && S.prep.stage === 'ready';
  el.classList.toggle('busy', !!busy);
  const waiting = S.videos.reduce((a, v) => a + Math.max(0, v.working - 1), 0);
  t.textContent = S.importing ? 'Adding files…' : busy ? S.engine + (waiting ? ` · ${waiting} waiting` : '')
    : ready ? `Ready · ${S.prep.device === 'cuda' ? 'GPU' : S.prep.device === 'fake' ? 'Test mode' : 'Processor'}` : 'Ready';
  if (!busy && !ready) el.classList.add('idle-empty');
}

// ---------- sidebar ----------
function ringSVG(p){ const c = 2 * Math.PI * 7; return `<svg class="ring" viewBox="0 0 18 18"><circle class="bg" cx="9" cy="9" r="7"/><circle class="fg" cx="9" cy="9" r="7" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}"/></svg>`; }
function vidStatus(v){
  if (v.working) return {cls:'work', ic:`<svg class="ic spin" viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 1-9 9"/></svg>`, sub:`${Math.round((v.progress || 0) * 100)}%${v.eta != null ? ' · ' + fmtEtaShort(v.eta) : ' · transcribing'}`};
  if (v.failed) return {cls:'bad', ic:icon('alert'), sub:plural(v.failed, 'file') + ' failed'};
  if (!v.files) return {cls:'', ic:ringSVG(0), sub:'No takes yet'};
  if (!v.lines) return {cls:'', ic:ringSVG(0), sub:'No speech found'};
  if (v.questions) return {cls:'warn', ic:icon('help'), sub:`${plural(v.questions, 'question')} · ${v.decided}/${v.lines} lines`};
  if (v.decided >= v.lines) return v.reshoot ? {cls:'warn', ic:icon('camera'), sub:`Done · ${v.reshoot} to re-shoot`} : {cls:'ok', ic:icon('check'), sub:`Done · ${plural(v.lines, 'line')}`};
  return {cls:'', ic:ringSVG(v.decided / v.lines), sub:`${v.decided} of ${plural(v.lines, 'line')} reviewed`};
}
function vidRow(v){
  const s = vidStatus(v);
  const title = renaming && renaming.kind === 'video' && renaming.id === v.id
    ? `<input class="rename" id="renameInput" value="${esc(v.title)}" dir="auto">` : `<span class="t" dir="auto">${esc(v.title)}</span>`;
  const isNew = seenVids && !seenVids.has(v.id); seenVids && seenVids.add(v.id);
  return `<div class="vid ${v.id === cur.vid ? 'sel' : ''} ${isNew ? 'new' : ''}" data-vid="${v.id}" draggable="true" role="button" tabindex="0" title="${esc(v.title)}">
    <span class="st ${s.cls}">${s.ic}</span><span class="tx">${title}<span class="s">${esc(s.sub)}</span></span>
    <button class="more" data-vmenu="${v.id}" title="More">${icon('more')}</button></div>`;
}
let seenVids = null;
function renderTree(force=false){
  const key = JSON.stringify([S.videos, S.groups, cur.vid, renaming]);
  if (!force && key === treeKey) return; treeKey = key;
  if (document.activeElement && document.activeElement.id === 'renameInput') return;   // don't wipe a rename in progress
  const tree = $('#tree');
  if (!S.videos.length && !S.groups.length){
    tree.innerHTML = `<div class="side-empty">Your videos show up here.<br>Start one with <b>New video</b>, or drop recordings anywhere.</div>`; return;
  }
  let h = '';
  for (const g of S.groups){
    const vs = S.videos.filter(v => v.group_id === g.id);
    const nm = renaming && renaming.kind === 'group' && renaming.id === g.id ? `<input class="rename" id="renameInput" value="${esc(g.name)}" dir="auto">` : `<span class="nm" dir="auto">${esc(g.name)}</span>`;
    h += `<div class="grp ${g.collapsed ? '' : 'open'}" data-gid="${g.id}" role="button" tabindex="0">
      <svg class="ic chev" viewBox="0 0 24 24">${ICONS.chevron}</svg>${icon(g.collapsed ? 'folder' : 'stack', 'fold')}${nm}<span class="n">${vs.length || ''}</span>
      <button class="more" data-gmenu="${g.id}" title="More">${icon('more')}</button></div>`;
    if (!g.collapsed) h += `<div class="grp-body">${vs.map(vidRow).join('') || '<div class="grp-empty">Drag videos here</div>'}</div>`;
  }
  const loose = S.videos.filter(v => !v.group_id || !S.groups.some(g => g.id === v.group_id));
  if (loose.length || S.groups.length) h += `<div class="label" data-ungroup="1">Videos</div>`;
  h += loose.map(vidRow).join('');
  tree.innerHTML = h;
  if (!seenVids) seenVids = new Set(S.videos.map(v => v.id));
  const inp = $('#renameInput');
  if (inp){ inp.focus(); inp.select(); }
}
$('#tree').addEventListener('click', e => {
  if (e.target.closest('#renameInput')) return;
  const vm = e.target.closest('[data-vmenu]'), gm = e.target.closest('[data-gmenu]');
  if (vm){ e.stopPropagation(); return videoMenu(+vm.dataset.vmenu, vm); }
  if (gm){ e.stopPropagation(); return groupMenu(+gm.dataset.gmenu, gm); }
  const v = e.target.closest('[data-vid]'); if (v) return openVideo(+v.dataset.vid);
  const g = e.target.closest('[data-gid]');
  if (g){ const gr = S.groups.find(x => x.id === +g.dataset.gid); gr.collapsed = gr.collapsed ? 0 : 1; renderTree(true); api('toggle_group', gr.id, gr.collapsed); }
});
$('#tree').addEventListener('dblclick', e => { const v = e.target.closest('[data-vid]'); if (v) startRename('video', +v.dataset.vid); const g = e.target.closest('[data-gid]'); if (g) startRename('group', +g.dataset.gid); });
$('#tree').addEventListener('keydown', e => {
  if (e.target.id === 'renameInput'){
    if (e.key === 'Enter'){ e.preventDefault(); finishRename(true); }
    if (e.key === 'Escape'){ e.preventDefault(); finishRename(false); }
    e.stopPropagation(); return;
  }
  if (e.key === 'Enter' || e.key === ' '){ const v = e.target.closest('[data-vid]'); if (v){ e.preventDefault(); openVideo(+v.dataset.vid); } }
});
$('#tree').addEventListener('focusout', e => { if (e.target.id === 'renameInput') setTimeout(() => finishRename(true), 0); });
function startRename(kind, id){ renaming = {kind, id}; renderTree(true); }
async function finishRename(save){
  const inp = $('#renameInput'); if (!renaming) return;
  const r = renaming; renaming = null;
  if (save && inp && inp.value.trim()){
    const val = inp.value.trim();
    if (r.kind === 'video'){ const v = S.videos.find(x => x.id === r.id); if (v) v.title = val; await api('rename_video', r.id, val); if (V && V.video.id === r.id){ V.video.title = val; vKey.head = ''; updateVideo(); } }
    else { const g = S.groups.find(x => x.id === r.id); if (g) g.name = val; await api('rename_group', r.id, val); }
  }
  renderTree(true);
}
function videoMenu(id, anchor){
  const v = S.videos.find(x => x.id === id); if (!v) return;
  const items = [{ic:'pencil', label:'Rename', act:() => startRename('video', id)}, 'hr', {head:'Move to group'}];
  for (const g of S.groups) items.push({ic: v.group_id === g.id ? 'check' : 'folder', label:g.name, on: v.group_id === g.id, act:() => api('move_video', id, g.id).then(poke)});
  items.push({ic:'folderPlus', label:'New group…', act: async () => { const g = await api('create_group', 'New group'); await api('move_video', id, g); await poke(); startRename('group', g); }});
  if (v.group_id) items.push({ic:'undo', label:'Remove from group', act:() => api('move_video', id, null).then(poke)});
  items.push('hr', {ic:'trash', label:'Delete video', danger:true, act:() => confirmBox('Delete this video?',
    `“${v.title}” and its review decisions are removed from TakeReview. Your recordings on disk are not touched.`, 'Delete video', async () => { await api('delete_video', id); if (cur.vid === id) openVideo(null); poke(); }, true)});
  openMenu(anchor, items);
}
function groupMenu(id, anchor){
  const g = S.groups.find(x => x.id === id); if (!g) return;
  openMenu(anchor, [
    {ic:'plus', label:'New video in this group', act: async () => { const vid = await api('create_video', null, id); await poke(); openVideo(vid); }},
    {ic:'pencil', label:'Rename', act:() => startRename('group', id)},
    'hr', {ic:'trash', label:'Delete group', danger:true, act:() => confirmBox('Delete this group?', `The group “${g.name}” goes away. Its videos stay and move back to the main list.`, 'Delete group', () => api('delete_group', id).then(poke), true)},
  ]);
}
async function poke(){ try{ S = {...S, ...(await api('state'))}; treeKey = ''; renderTree(); }catch(e){} }

// drag videos onto groups; drop recordings onto a video
$('#tree').addEventListener('dragstart', e => { const v = e.target.closest('[data-vid]'); if (v){ e.dataTransfer.setData('text/tr-video', v.dataset.vid); e.dataTransfer.effectAllowed = 'move'; } });
$('#tree').addEventListener('dragover', e => {
  const types = [...e.dataTransfer.types]; const isVid = types.includes('text/tr-video'), isFiles = types.includes('Files');
  document.querySelectorAll('.drop-ok').forEach(x => x.classList.remove('drop-ok'));
  const t = isVid ? e.target.closest('[data-gid],[data-ungroup]') : isFiles ? e.target.closest('[data-vid]') : null;
  if (t){ e.preventDefault(); t.classList.add('drop-ok'); e.dataTransfer.dropEffect = isVid ? 'move' : 'copy'; }
  else if (isFiles) e.preventDefault();
});
$('#tree').addEventListener('dragleave', e => { if (!e.currentTarget.contains(e.relatedTarget)) document.querySelectorAll('.drop-ok').forEach(x => x.classList.remove('drop-ok')); });
$('#tree').addEventListener('drop', async e => {
  e.preventDefault(); e.stopPropagation(); endDrag();
  document.querySelectorAll('.drop-ok').forEach(x => x.classList.remove('drop-ok'));
  const vid = e.dataTransfer.getData('text/tr-video');
  if (vid){
    const g = e.target.closest('[data-gid]'), u = e.target.closest('[data-ungroup]');
    if (g){ await api('move_video', +vid, +g.dataset.gid); const gr = S.groups.find(x => x.id === +g.dataset.gid); if (gr && gr.collapsed){ gr.collapsed = 0; api('toggle_group', gr.id, 0); } }
    else if (u) await api('move_video', +vid, null);
    return poke();
  }
  if (!D) return noDesk();
  const paths = D.pathsOf(e.dataTransfer.files); const row = e.target.closest('[data-vid]');
  addPaths(row ? +row.dataset.vid : null, paths);
});

$('#newVideo').onclick = () => newVideo();
$('#newGroup').onclick = async () => { const g = await api('create_group', 'New group'); await poke(); startRename('group', g); };
async function newVideo(){
  // An empty "New video" already exists? Reuse it instead of stacking empties, like a chat app.
  const empty = S.videos.find(v => !v.files && v.title === 'New video');
  const id = empty ? empty.id : await api('create_video');
  await poke(); openVideo(id);
}

// ---------- main area ----------
function openVideo(id){
  if (cur.vid === id && V) return;
  stopPlayer(); cur = {vid:id, line:null, take:null}; store.set('tr.vid', id); copyFlow = true; paneLine = null;
  V = null; vKey = {}; lastRev = -1; filter = 'all'; treeKey = ''; renderTree(); renderMain();
  if (id) fetchVideo();
}
function engineCard(){
  if (E.state === 'failed') return `<div class="center"><div class="setup"><div class="top"><span class="badge" style="background:var(--bad-soft);color:var(--bad)">${icon('alert')}</span>
    <div><h1>The engine stopped</h1><p>The part of TakeReview that transcribes could not start. Your videos and decisions are safe.</p></div></div>
    <div class="logbox" style="height:140px;margin-bottom:16px">${esc(E.error || 'No details.')}</div>
    <div class="row"><button class="btn primary" id="eRestart">${icon('retry')}Start it again</button><button class="btn" id="eLogs">${icon('folder')}Open log folder</button></div></div></div>`;
  return `<div class="center"><div class="setup" style="text-align:center"><div class="badge" style="margin:0 auto 14px">${icon('spark')}</div>
    <h1>${E.state === 'restarting' ? 'Restarting the engine…' : 'Starting TakeReview…'}</h1><p style="color:var(--muted);margin-top:6px">This takes a few seconds.</p>
    <div class="bar" style="margin-top:18px"><span class="indet"></span></div></div></div>`;
}
function setupCard(){
  const p = S.prep; if (!p || p.stage !== 'downloading') return '';
  const pct = (a,b) => b ? Math.min(100, a/b*100) : 0;
  const row = (ic, label, a, b) => `<div class="dl ${b && a>=b ? 'ok' : ''}"><b>${icon(b && a>=b ? 'check' : ic)}${label}</b><span class="n">${b && a>=b ? 'Done' : `${(a/1000).toFixed(2)} of ${(b/1000).toFixed(1)} GB`}</span><div class="bar"><span style="width:${pct(a,b)}%"></span></div></div>`;
  return `<div class="setup" id="setupCard"><div class="top"><span class="badge">${icon('download')}</span><div><h1>Getting ready, one time only</h1>
    <p>TakeReview is downloading what it needs to transcribe on this computer. Next time it starts instantly.</p></div></div>
    ${p.model_total_mb ? row('mic', ({'ivrit-turbo':'Hebrew speech model','small':'Light speech model'})[p.model] || 'Speech model', p.model_mb, p.model_total_mb) : ''}
    ${p.gpu_total_mb ? row('spark', 'GPU speed-up (NVIDIA)', p.gpu_mb, p.gpu_total_mb) : ''}
    <p class="foot">${icon('info')}You can already add recordings. They start as soon as this finishes. Nothing is uploaded.</p></div>`;
}
const TYPES = `<div class="types">${['MP4','MOV · iPhone','MKV','WAV','MP3','M4A'].map(t=>`<span>${t}</span>`).join('')}</div>`;
function renderMain(){
  stopPlayer(); vKey = {};
  const m = $('#main');
  if (E.state !== 'ready' || !S.media){
    m.innerHTML = engineCard();
    if ($('#eRestart')) $('#eRestart').onclick = () => D && D.restartEngine();
    if ($('#eLogs')) $('#eLogs').onclick = async () => D && D.openFolder((await D.info()).logDir);
    return;
  }
  if (!cur.vid){
    m.innerHTML = `<div class="center" id="start">${setupCard()}<div class="drop">
      <div class="big">${icon('film')}</div><h1>Start a new video</h1>
      <p>Drop all the raw recordings of one piece of copy: one long take or many clips.<br>TakeReview finds every line, groups the repeats, and lets you keep the best take.</p>
      <div class="row"><button class="btn primary" id="sFiles">${icon('filePlus')}Choose recordings</button><button class="btn" id="sFolder">${icon('folder')}Choose a folder</button></div>${TYPES}</div>
      <div class="steps"><div><b>${icon('download')}Drop takes</b><span>Videos or audio, now or later. Everything stays on this computer.</span></div>
      <div><b>${icon('list')}Read the copy</b><span>Each sentence once, with all its takes side by side.</span></div>
      <div><b>${icon('check')}Keep the best</b><span>One key per line. Mark lines to re-shoot.</span></div></div></div>`;
    $('#sFiles').onclick = () => pickFiles(null); $('#sFolder').onclick = () => pickFolder(null);
    return;
  }
  m.innerHTML = `<div class="vhead" id="vhead"></div><div id="vbody" style="flex:1;min-height:0;display:flex;flex-direction:column"></div>`;
  if (V) updateVideo();
  else $('#vhead').innerHTML = `<div class="vh-row" style="padding-bottom:16px"><div class="skel-ln" style="width:340px"><b></b></div></div>`;
}
function refreshStart(){
  const sc = setupCard(), box = $('#setupCard'), start = $('#start');
  if (!start) return;
  if (box && sc) box.outerHTML = sc; else if (!!box !== !!sc) renderMain();
}

// ---------- the open video ----------
const lineState = l => ({ q: l.takes.some(t => t.ask), st: l.status });
function visibleLines(){
  const L = V.lines.filter(l => l.kind === 'line');
  return L.filter(l => filter === 'all' || (filter === 'open' && l.status === 'open') || (filter === 'kept' && l.status === 'approved')
    || (filter === 'reshoot' && l.status === 'reshoot') || (filter === 'q' && lineState(l).q));
}
function counts(){
  const L = V.lines.filter(l => l.kind === 'line');
  return { all:L.length, open:L.filter(l => l.status === 'open').length, kept:L.filter(l => l.status === 'approved').length,
           reshoot:L.filter(l => l.status === 'reshoot').length, q:L.filter(l => lineState(l).q).length };
}
function updateVideo(){
  if (!V || !$('#vhead')) return;
  // keep a valid selection
  const all = V.lines;
  if (!all.some(l => l.id === cur.line)){
    const firstOpen = V.lines.find(l => l.kind === 'line' && l.status === 'open') || V.lines.find(l => l.kind === 'line');
    cur.line = firstOpen ? firstOpen.id : null; cur.take = null;
  }
  if (filter !== 'all'){
    const vis = visibleLines();
    if (vis.length && !vis.some(l => l.id === cur.line)){ cur.line = vis[0].id; cur.take = null; }
  }
  const line = all.find(l => l.id === cur.line);
  if (line && !line.takes.some(t => t.id === cur.take)) cur.take = defaultTake(line);
  const k = {
    head: JSON.stringify([V.video.title, counts(), (S.videos.find(x => x.id === V.video.id) || {}).eta, (S.videos.find(x => x.id === V.video.id) || {}).progress, V.files.map(f => [f.id, f.status, Math.round(f.progress * 50), f.proxy_status]), filter, S.prep && S.prep.stage, S.prep && [S.prep.model_mb, S.prep.gpu_mb], S.engine]),
    body: !V.files.length ? 'empty' : 'review',
  };
  if (k.head !== vKey.head){ vKey.head = k.head; renderHead(); applyLayout(); }
  if (k.body !== vKey.body){ vKey.body = k.body; vKey.copy = vKey.pane = ''; renderBody(); }
  if (k.body === 'review'){
    const ck = JSON.stringify([V.lines.map(l => [l.id, l.kind, l.text, l.status, l.takes.length, lineState(l).q, l.fresh, !!l.note]), cur.line, filter, showAsides, V.files.map(f => f.status)]);
    if (ck !== vKey.copy){ vKey.copy = ck; renderCopy(); }
    const pk = JSON.stringify([line, cur.take, V.files.map(f => [f.id, f.proxy_status, f.verdict])]);
    if (pk !== vKey.pane){ vKey.pane = pk; renderPane(); }
  }
}
function renderHead(){
  const c = counts(), v = V.video;
  const working = V.files.filter(f => ['queued','loading','transcribing'].includes(f.status));
  const failed = V.files.filter(f => f.status === 'error');
  const decided = c.kept + c.reshoot;
  let strip = '';
  if (S.prep && S.prep.stage === 'downloading' && working.length){
    const p = S.prep, tot = (p.model_total_mb || 0) + (p.gpu_total_mb || 0), got = (p.model_mb || 0) + (p.gpu_mb || 0);
    strip = `<div class="working">${icon('download')}<span>Getting ready, one time only</span><div class="bar"><span style="width:${tot ? got / tot * 100 : 0}%"></span></div><span class="sub">${(got/1000).toFixed(1)} of ${(tot/1000).toFixed(1)} GB</span></div>`;
  } else if (working.length){
    const now = working.find(f => f.status !== 'queued') || working[0];
    const sv = S.videos.find(x => x.id === V.video.id) || {};
    const pct = Math.round((sv.progress || 0) * 100);
    const label = now.status === 'loading' ? 'Loading the speech model' : now.status === 'queued' ? 'Waiting for other videos to finish' : working.length > 1 ? `Transcribing ${working.length} recordings` : `Transcribing ${now.name}`;
    strip = `<div class="working"><svg class="ic spin" viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 1-9 9"/></svg><span dir="auto">${esc(label)}</span><div class="bar"><span style="width:${pct}%"></span></div><span class="sub"><b>${pct}%</b>${sv.eta != null ? ' · ' + fmtEta(sv.eta) : ' · working out the time left…'}</span></div>`;
  } else if (failed.length){
    strip = `<div class="working" style="background:var(--bad-soft);color:var(--bad)">${icon('alert')}<span>${plural(failed.length, 'recording')} could not be transcribed</span><button class="btn small" id="hRetry">${icon('retry')}Try again</button><button class="btn small" id="hFiles2">See files</button></div>`;
  }
  const chip = (id, cls, ic, label, n) => `<button class="chip ${cls} ${filter === id ? 'on' : ''}" data-filter="${id}">${icon(ic)}${label} ${n}</button>`;
  $('#vhead').innerHTML = `<div class="vh-row">
      <button class="icon-btn ghost tgl" id="tCopy">${icon('panelCopy')}</button>
      <div class="vh-title">${renaming && renaming.kind === 'title' ? `<input id="titleInput" value="${esc(v.title)}" dir="auto">` : `<h1 id="vTitle" dir="auto" title="Rename">${esc(v.title)}</h1>`}</div>
      <button class="btn" id="hFiles" title="Recordings in this video">${icon('film')}${plural(V.files.length, 'recording')}</button>
      <button class="btn" id="hPr" title="Make a sequence in Premiere Pro with the kept takes">${icon('send')}Send to Premiere</button>
      <button class="btn primary" id="hAdd" title="Add more takes">${icon('plus')}Add takes</button>
      <button class="icon-btn ghost" id="hMore" title="More">${icon('more')}</button></div>
    <div class="stats">${c.all ? chip('all', '', 'list', 'All', c.all) + chip('open', '', 'ring', 'To review', c.open) + chip('kept', 'ok', 'check', 'Kept', c.kept)
      + (c.reshoot || filter === 'reshoot' ? chip('reshoot', 'warn', 'camera', 'Re-shoot', c.reshoot) : '') + (c.q || filter === 'q' ? chip('q', 'info', 'help', 'Questions', c.q) : '')
      : `<span class="chip">${icon('list')}No lines yet</span>`}
      ${c.all ? `<span class="mute" style="margin-inline-start:auto;font-weight:700;font-size:.88em">${decided} of ${c.all} decided · ${Math.round(decided / c.all * 100)}%</span>` : ''}</div>
    ${strip}<div class="vbar"><span style="width:${c.all ? decided / c.all * 100 : 0}%"></span></div>`;
  $('#vhead').querySelectorAll('[data-filter]').forEach(b => b.onclick = () => { filter = b.dataset.filter; copyFlow = true; vKey.head = ''; updateVideo(); });
  if ($('#vTitle')) $('#vTitle').onclick = () => { renaming = {kind:'title'}; vKey.head = ''; updateVideo(); const i = $('#titleInput'); i.focus(); i.select(); };
  const ti = $('#titleInput');
  if (ti){
    const done = async save => { if (!renaming) return; renaming = null; if (save && ti.value.trim()){ V.video.title = ti.value.trim(); await api('rename_video', V.video.id, V.video.title); poke(); } vKey.head = ''; updateVideo(); };
    ti.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); };
    ti.onblur = () => done(true);
  }
  $('#hAdd').onclick = () => pickFiles(V.video.id);
  $('#hPr').onclick = () => sendToPremiere(V.video.id);
  $('#hFiles').onclick = openFiles; if ($('#hFiles2')) $('#hFiles2').onclick = openFiles;
  if ($('#hRetry')) $('#hRetry').onclick = () => api('retry_failed');
  $('#hMore').onclick = e => openMenu(e.currentTarget, [
    {ic:'check', label:'Keep every line that has one take', act: async () => { const n = await api('keep_singles', V.video.id); toast('check', n ? `Kept ${plural(n, 'single take')}` : 'No lines with a single take to keep'); fetchVideo(); }},
    {ic:'folder', label:'Add a folder of takes', act:() => pickFolder(V.video.id)},
    {ic:'pencil', label:'Rename', act:() => $('#vTitle').click()},
    'hr', {ic:'trash', label:'Delete video', danger:true, act:() => confirmBox('Delete this video?', `“${V.video.title}” and its review decisions are removed from TakeReview. Your recordings on disk are not touched.`, 'Delete video', async () => { await api('delete_video', V.video.id); openVideo(null); poke(); }, true)},
  ]);
}
function renderBody(){
  stopPlayer();
  const b = $('#vbody');
  if (vKey.body === 'empty'){
    b.innerHTML = `<div class="center">${setupCard()}<div class="drop"><div class="big">${icon('download')}</div><h1>Drop the takes for this video</h1>
      <p>One long recording or many clips, in any order. You can add more later:<br>new takes join the same copy, and new sentences are added where they belong.</p>
      <div class="row"><button class="btn primary" id="bFiles">${icon('filePlus')}Choose recordings</button><button class="btn" id="bFolder">${icon('folder')}Choose a folder</button></div>${TYPES}</div></div>`;
    $('#bFiles').onclick = () => pickFiles(V.video.id); $('#bFolder').onclick = () => pickFolder(V.video.id);
    return;
  }
  b.innerHTML = `<div class="review"><div class="copy" id="copy"></div><div class="rz" id="rzCopy" title="Drag to resize"></div><div class="takes" id="pane"><div id="pHead"></div><div id="pbox"></div><div id="pList"></div></div></div>`;
  wireCopyEdge();
}

// ----- the copy (left column) -----
const statusIcon = l => l.status === 'approved' ? icon('check') : l.status === 'reshoot' ? icon('camera') : lineState(l).q ? `<span class="sti q">${icon('help')}</span>` : icon('ring');
function lineRow(l, no){
  const n = l.takes.filter(t => !t.rejected).length;
  const q = lineState(l).q;
  return `<button class="ln ${l.status} ${l.kind === 'aside' ? 'aside' : ''} ${l.id === cur.line ? 'sel' : ''}" data-line="${l.id}">
    <span class="no">${no}</span><span class="tx" dir="${dirOf(l.text)}">${esc(l.text)}</span>
    <span class="meta">${l.fresh ? '<span class="fresh">New take</span>' : ''}${l.note ? `<span class="note-ic" title="${esc(l.note)}">${icon('note')}</span>` : ''}
      <span class="cnt ${l.takes.length > 1 ? 'many' : ''}" title="${plural(l.takes.length, 'take')}">×${l.takes.length}</span>
      <span class="sti ${q && l.status === 'open' ? 'q' : ''}">${q && l.status === 'open' ? icon('help') : statusIcon(l)}</span></span></button>`;
}
function renderCopy(){
  const box = $('#copy'); if (!box) return;
  const scroll = box.scrollTop;
  const lines = V.lines.filter(l => l.kind === 'line'), asides = V.lines.filter(l => l.kind === 'aside');
  const vis = visibleLines(); const no = new Map(lines.map((l, i) => [l.id, i + 1]));
  const working = V.files.some(f => ['queued','loading','transcribing'].includes(f.status));
  let h = vis.map((l, i) => lineRow(l, no.get(l.id)).replace('<button class="ln', `<button style="--i:${i}" class="ln`)).join('');
  if (!lines.length && working) h = `<div class="copy-empty">${icon('wave')}<br>Listening to your recordings…<br>Lines appear here as each recording is transcribed.</div>`;
  else if (!lines.length) h = `<div class="copy-empty">No speech was found in these recordings.</div>`;
  else if (!vis.length) h = `<div class="copy-empty">No lines here. <button class="btn small" data-filter-all>Show all lines</button></div>`;
  if (working) h += Array.from({length: lines.length ? 2 : 4}, (_, i) => `<div class="skel-ln"><b style="width:20px"></b><div class="l"><b style="width:${68 + (i * 23) % 26}%"></b>${i % 2 ? '' : '<b style="width:42%"></b>'}</div></div>`).join('');
  if (asides.length && filter === 'all'){
    h += `<button class="asides-h ${showAsides ? 'open' : ''}" id="asidesH" title="Things said between takes, like “again” or “sorry”. Not part of the copy."><svg class="ic chev" viewBox="0 0 24 24">${ICONS.chevron}</svg>Off-script · ${asides.length}</button>`;
    if (showAsides) h += asides.map(l => lineRow(l, '·')).join('');
  }
  box.innerHTML = h; box.scrollTop = scroll;
  if (copyFlow){ replay(box, 'flow'); copyFlow = false; } else box.classList.remove('flow');
  // Mostly-Hebrew copy reads right to left: numbers on the right, status on the left.
  const rtl = lines.filter(l => isHeb(l.text)).length > lines.length / 2;
  box.dir = rtl ? 'rtl' : 'ltr'; const pane = $('#pane'); if (pane) pane.dir = box.dir;
  const sel = box.querySelector('.ln.sel'); if (sel && keyNav){ sel.scrollIntoView({block:'nearest'}); keyNav = false; }
  if ($('#asidesH')) $('#asidesH').onclick = () => { showAsides = !showAsides; vKey.copy = ''; updateVideo(); };
  const fa = box.querySelector('[data-filter-all]'); if (fa) fa.onclick = () => { filter = 'all'; vKey.head = ''; updateVideo(); };
}
$('#main').addEventListener('click', e => { const ln = e.target.closest('[data-line]'); if (ln) selectLine(+ln.dataset.line); });
let keyNav = false;
let autoplay = store.get('tr.autoplay', true);
function selectLine(id){
  if (cur.line === id) return;
  cur.line = id; const l = V.lines.find(x => x.id === id); cur.take = l ? defaultTake(l) : null;
  updateVideo();
  if (autoplay && P.el && !document.hidden) playTake();
}
function defaultTake(l){
  const k = l.takes.find(t => t.id === l.keep_take_id) || l.takes.find(t => t.ask) || l.takes.find(t => !t.rejected) || l.takes[0];
  return k ? k.id : null;
}

// ----- the takes of one line (right column) -----
const fileOf = id => V.files.find(f => f.id === id) || {};
function hintChips(t){
  const h = t.hints || {}, out = [];
  if (h.false_start) out.push(['w', 'scissors', 'False start']);
  if (h.clipped) out.push(['w', 'scissors', 'Cut off at the end']);
  if (h.stumble) out.push(['w', 'alert', h.stumble > 1 ? `${h.stumble} stumbles` : 'Stumble']);
  if (h.fillers) out.push(['w', 'wave', plural(h.fillers, 'filler word')]);
  if (h.pause) out.push([h.pause >= 1 ? 'w' : '', 'pauseGap', `${h.pause} s pause`]);
  if (h.unsure) out.push(['q', 'help', plural(h.unsure, 'unclear word')]);
  if (h.pace && (h.pace > 3.8 || h.pace < 1.8)) out.push(['', 'gauge', h.pace > 3.8 ? 'Fast' : 'Slow']);
  return out.map(([c, i, l]) => `<span class="hint ${c}">${icon(i)}${esc(l)}</span>`).join('');
}
let paneLine = null, justKept = null, copyFlow = true;
const replay = (el, cls) => { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
function renderPane(){
  const ph = $('#pHead'), pl = $('#pList'); if (!ph) return;
  const changed = paneLine !== cur.line; paneLine = cur.line;
  const l = V.lines.find(x => x.id === cur.line);
  if (!l){
    stopPlayer(); $('#pbox').innerHTML = '';
    const c = counts();
    ph.innerHTML = c.all && !c.open && !c.q ? `<div class="done-card"><div class="big">${icon('check')}</div><h2>Every line is decided</h2>
      <p>${c.kept} kept${c.reshoot ? `, ${c.reshoot} to re-shoot` : ''}. Add more takes any time; new ones show up here.</p></div>`
      : `<div class="done-card"><div class="big" style="background:var(--accent-soft);color:var(--accent)">${icon('list')}</div><h2>Pick a line</h2><p>Its takes show up here.</p></div>`;
    pl.innerHTML = ''; return;
  }
  const lines = V.lines.filter(x => x.kind === 'line'), idx = lines.findIndex(x => x.id === l.id);
  const t = l.takes.find(x => x.id === cur.take) || l.takes[0];
  const pill = l.status === 'approved' ? `<span class="pill ok">${icon('check')}Kept</span>` : l.status === 'reshoot' ? `<span class="pill warn">${icon('camera')}Re-shoot</span>` : `<span class="pill open">${icon('ring')}To review</span>`;
  ph.innerHTML = `<div class="lh"><div class="t"><div class="k">${l.kind === 'aside' ? 'Off-script' : `Line ${idx + 1} of ${lines.length}`} ${pill}</div>
      <h2 dir="${dirOf(l.text)}" class="selectable">${esc(l.text)}</h2></div>
    <div class="acts"><button class="icon-btn" id="lPrev" title="Previous line" ${idx <= 0 ? 'disabled' : ''}>${icon('chevron')}</button><button class="icon-btn" id="lNext" title="Next line">${icon('chevron')}</button></div></div>
    ${t && t.ask ? `<div class="question">${icon('help')}<div class="q"><b>Is take ${l.takes.indexOf(t) + 1} this same line?</b><span>It sounds close but not the same. Tell TakeReview so it groups this right.</span></div>
      <button class="btn small ok" id="qYes">${icon('check')}Same line</button><button class="btn small" id="qNo">${icon('plus')}It's a new line</button></div>` : ''}`;
  $('#lPrev').querySelector('.ic').style.transform = 'rotate(-90deg)'; $('#lNext').querySelector('.ic').style.transform = 'rotate(90deg)';
  $('#lPrev').onclick = () => moveLine(-1); $('#lNext').onclick = () => moveLine(1);
  if ($('#qYes')) $('#qYes').onclick = () => answer(t.id, true);
  if ($('#qNo')) $('#qNo').onclick = () => answer(t.id, false);
  if (t) mountPlayer(t, l); else stopPlayer();
  // reference for highlighting differences: the kept take, else the first usable one
  const keep = l.takes.find(x => x.id === l.keep_take_id);
  const usable = l.takes.filter(x => !x.rejected);
  const refFor = x => { const r = keep && keep.id !== x.id ? keep : usable.find(y => y.id !== x.id); return l.takes.length > 1 && r ? r.text : null; };
  pl.innerHTML = l.takes.map((x, i) => {
    const f = fileOf(x.file_id), kept = x.id === l.keep_take_id;
    return `<div class="take ${x.id === cur.take ? 'focus' : ''} ${kept ? 'kept' : ''} ${x.rejected ? 'rejected' : ''}" data-take="${x.id}">
      <span class="no">${i + 1}</span>
      <div class="body"><div class="src">${icon(f.has_video ? 'film' : 'mic')}<b dir="auto" title="${esc(f.name)}">${esc(f.name)}</b><span>${tc(x.start, true)} – ${tc(x.end, true)}</span><span>· ${(x.end - x.start).toFixed(1)} s</span>${f.verdict === 'bad' ? '<span class="hint w">Bad file</span>' : ''}</div>
        <div class="tt selectable" dir="${dirOf(x.text)}">${diffHTML(x.text, refFor(x), x.fixes)}</div>
        <div class="hints">${x.ask ? `<span class="hint q">${icon('help')}Not sure it's this line</span>` : ''}${x.fixes && x.fixes.length ? `<span class="hint fxh" title="${esc(x.fixes.map(f => `“${f.from}” → “${f.to}”`).join(', '))}">${icon('spark')}${plural(x.fixes.length, 'word')} fixed from other takes</span>` : ''}${hintChips(x)}</div></div>
      <div class="tb">${kept ? `<span class="label-kept">${icon('check')}Kept</span><button class="icon-btn ghost" data-unkeep="${x.id}" title="Undo keep">${icon('undo')}</button>`
        : x.rejected ? `<button class="btn small" data-unreject="${x.id}">${icon('undo')}Undo reject</button>`
        : `<button class="btn small ok" data-keep="${x.id}" title="Keep this take">${icon('check')}Keep</button><button class="icon-btn" data-reject="${x.id}" title="Reject">${icon('x')}</button>`}</div></div>`;
  }).join('') + `<div class="row" style="margin-top:14px">
      <button class="btn ${l.status === 'reshoot' ? '' : ''}" id="lReshoot" title="No good version, needs a re-shoot">${icon('camera')}${l.status === 'reshoot' ? 'Undo re-shoot' : 'Needs re-shoot'}</button>
      <button class="btn" id="lNote" title="Add a note">${icon('note')}${l.note ? 'Edit note' : 'Add note'}</button></div>
    <div class="note" id="noteBox" ${l.note ? '' : 'hidden'}><label>${icon('note')}Note for this line</label><textarea id="noteText" dir="auto" placeholder="For example: more energy, slower on the product name">${esc(l.note || '')}</textarea></div>`;
  if (changed){ replay(ph, 'swap'); replay(pl, 'stagger'); } else pl.classList.remove('stagger');
  if (justKept){ const c = pl.querySelector(`[data-take="${justKept}"]`); if (c) replay(c, 'pop'); justKept = null; }
  $('#lReshoot').onclick = () => reshoot(l);
  $('#lNote').onclick = () => { $('#noteBox').hidden = false; $('#noteText').focus(); };
  const nt = $('#noteText');
  nt.onblur = () => { if ((l.note || '') !== nt.value.trim()) api('note', l.id, nt.value).then(fetchVideo); };
  nt.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') nt.blur(); };
}
$('#main').addEventListener('click', e => {
  const b = e.target.closest('[data-keep],[data-reject],[data-unreject],[data-unkeep]');
  if (b){ e.stopPropagation();
    if (b.dataset.keep) return keepTake(+b.dataset.keep);
    if (b.dataset.reject) return rejectTake(+b.dataset.reject, true);
    if (b.dataset.unreject) return rejectTake(+b.dataset.unreject, false);
    if (b.dataset.unkeep) return api('reopen', cur.line).then(fetchVideo);
  }
  const card = e.target.closest('[data-take]');
  if (card && !e.target.closest('.selectable')){ const id = +card.dataset.take; if (cur.take === id) togglePlay(); else { cur.take = id; vKey.pane = ''; updateVideo(); playTake(); } }
});

// ----- decisions (every one can be undone with Ctrl+Z or the toast) -----
const undoStack = [];
async function remember(lineId, label){ const snap = await api('line_snapshot', lineId); if (snap){ undoStack.push({snap, label, vid:cur.vid}); if (undoStack.length > 100) undoStack.shift(); } }
async function undo(){
  const u = undoStack.pop(); if (!u){ toast('undo', 'Nothing to undo', null, null, 1200); return; }
  await api('restore_line', u.snap);
  if (u.vid !== cur.vid) openVideo(u.vid);
  else { await fetchVideo(); keyNav = true; selectLine(u.snap.id); }
  toast('undo', `Undid: ${u.label}`, null, null, 1500);
}
async function keepTake(id){
  const l = V.lines.find(x => x.id === cur.line); if (!l) return;
  await remember(l.id, 'keep');
  justKept = id; await api('keep', l.id, id); toast('check', 'Kept', 'Undo', undo, 1800);
  await fetchVideo(); nextOpenLine();
}
async function rejectTake(id, on){
  await remember(cur.line, on ? 'reject' : 'undo reject');
  await api('reject', id, on); await fetchVideo();
  const l = V.lines.find(x => x.id === cur.line);
  if (on && l){
    const left = l.takes.filter(t => !t.rejected);
    if (!left.length) toast('camera', 'Every take of this line is rejected', 'Mark for re-shoot', () => reshoot(l), 5000);
    else if (cur.take === id){ cur.take = left[0].id; vKey.pane = ''; updateVideo(); }
  }
}
async function reshoot(l){ await remember(l.id, 're-shoot'); await api('reshoot', l.id, l.status !== 'reshoot'); const was = l.status; await fetchVideo(); if (was !== 'reshoot') nextOpenLine(); }
async function answer(takeId, same){ await api('answer', takeId, same); toast(same ? 'check' : 'plus', same ? 'Grouped with this line' : 'Made it a line of its own', null, null, 1500); fetchVideo(); }
function nextOpenLine(){
  const vis = visibleLines().length ? visibleLines() : V.lines.filter(l => l.kind === 'line');
  const i = vis.findIndex(l => l.id === cur.line);
  const next = vis.slice(i + 1).find(l => l.status === 'open') || vis.find(l => l.status === 'open');
  if (next){ keyNav = true; selectLine(next.id); }
  else { vKey.pane = ''; updateVideo(); }
}
function moveLine(d){
  const vis = visibleLines(); if (!vis.length) return;
  const i = vis.findIndex(l => l.id === cur.line), n = vis[Math.max(0, Math.min(vis.length - 1, i + d))];
  if (n){ keyNav = true; selectLine(n.id); }
}
function moveTake(d){
  const l = V.lines.find(x => x.id === cur.line); if (!l) return;
  const i = l.takes.findIndex(t => t.id === cur.take), n = l.takes[Math.max(0, Math.min(l.takes.length - 1, i + d))];
  if (n && n.id !== cur.take){ cur.take = n.id; vKey.pane = ''; updateVideo(); playTake(); }
}

// ----- clip player -----
// One player per video view. It stays put while takes change (only the source and position move),
// so full screen, speed and play-all survive switching takes and lines.
const P = {el:null, fileId:null, take:null, src:'', line:null, chain:false};
function stopPlayer(){ const v = P.el; if (v){ v.pause(); v.removeAttribute('src'); v.load(); } Object.assign(P, {el:null, fileId:null, take:null, src:'', line:null, chain:false}); }
function buildPlayer(box){
  const bars = Array.from({length:64},(_,i)=>`<i style="height:${14+Math.abs(Math.sin(i*1.7)*Math.cos(i*.33))*46}px;animation-delay:${(i%16)*60}ms"></i>`).join('');
  box.innerHTML = `<div class="pwrap" id="pwrap">
    <div class="player" id="pl"><video id="tp" preload="auto" playsinline></video><div class="wave-art">${bars}</div>
      <div class="tag" id="ptag"></div>
      <div class="overlay" id="pwait" hidden>${icon('film')}<b>Preparing a smooth preview</b><span style="opacity:.75">iPhone HEVC and MKV recordings get a light copy so takes play instantly.</span><div class="bar"><span id="pwaitBar"></span></div></div>
      <button class="big-play" id="bigPlay" title="Play this take">${icon('play')}</button>
      <div class="fs-info" id="fsInfo"></div></div>
    <div class="pctl"><button class="icon-btn" id="pp" title="Play / pause">${icon('play')}</button>
      <button class="icon-btn ghost" id="pAll" title="Play every take of this line, one after another">${icon('stack')}</button>
      <div class="scrub" id="scrub"><span id="scrubFill" style="width:0"></span></div><span class="tc" id="ptc"></span>
      <button class="speed" id="speed" title="Playback speed">${fmtRate(rate)}</button>
      <button class="icon-btn ghost" id="pFs" title="Full screen">${icon('expand')}</button></div></div>`;
  const v = $('#tp'); P.el = v; P.fileId = null; P.src = '';
  v.playbackRate = rate; v.preservesPitch = true;
  v.onloadedmetadata = () => seekStart();
  v.onplay = v.onpause = () => { $('#pl') && $('#pl').classList.toggle('playing', !v.paused); const pp = $('#pp'); if (pp) pp.innerHTML = icon(v.paused ? 'play' : 'pause'); if (v.paused && !P.chaining) P.chain = false; $('#pAll') && $('#pAll').classList.toggle('on', P.chain); };
  v.ontimeupdate = () => {
    const tk = P.take; if (!tk) return;
    const s = Math.max(0, tk.start - PAD), e = tk.end + PAD_END;
    if (!v.paused && v.currentTime >= e){
      if (P.chain && chainNext()) return;
      v.pause(); v.currentTime = s;
    }
    const p = Math.max(0, Math.min(1, (v.currentTime - s) / (e - s)));
    $('#scrubFill') && ($('#scrubFill').style.width = p * 100 + '%');
    $('#ptc') && ($('#ptc').textContent = `${tc(Math.max(0, v.currentTime - s), true)} / ${tc(e - s, true)}`);
  };
  v.onerror = () => { if (v.getAttribute('src')) toast('alert', 'This recording cannot be played here. Turn on smooth previews in Settings.'); };
  v.onclick = togglePlay; v.ondblclick = toggleFs;
  $('#pp').onclick = togglePlay; $('#bigPlay').onclick = togglePlay; $('#pFs').onclick = toggleFs;
  $('#pAll').onclick = () => { P.chain = !P.chain; $('#pAll').classList.toggle('on', P.chain); if (P.chain){ const l = V.lines.find(x => x.id === cur.line); const first = l && l.takes.find(t => !t.rejected); if (first && first.id !== cur.take){ cur.take = first.id; vKey.pane = ''; updateVideo(); } playTake(); } };
  $('#speed').onclick = e => openMenu(e.currentTarget, RATES.map(x => ({ic: x === rate ? 'check' : 'gauge', on: x === rate, label: x === 1 ? 'Normal speed' : fmtRate(x), act: () => setRate(x)})));
  $('#scrub').onclick = e => { const tk = P.take; if (!tk) return; const r = e.currentTarget.getBoundingClientRect(); const s = Math.max(0, tk.start - PAD), en = tk.end + PAD_END; v.currentTime = s + (e.clientX - r.left) / r.width * (en - s); };
}
function chainNext(){
  const l = V && V.lines.find(x => x.id === cur.line); if (!l) return false;
  const usable = l.takes.filter(t => !t.rejected), i = usable.findIndex(t => t.id === cur.take);
  const n = usable[i + 1]; if (!n){ P.chain = false; return false; }
  P.chaining = true; cur.take = n.id; vKey.pane = ''; updateVideo(); playTake(); P.chaining = false;
  return true;
}
function mountPlayer(t, l){
  const box = $('#pbox'); if (!box) return;
  if (!$('#pwrap') || !P.el) buildPlayer(box);
  const f = fileOf(t.file_id), v = P.el;
  const waiting = f.proxy_status === 'queued' || f.proxy_status === 'making';
  const src = S.media + f.id + '?v=' + f.proxy_status;
  P.take = t; P.line = l;
  $('#pl').classList.toggle('audio', !f.has_video);
  $('#pwait').hidden = !waiting; $('#pwaitBar').style.width = (f.proxy_progress || 0) * 100 + '%';
  $('#bigPlay').hidden = waiting; $('#pp').disabled = waiting;
  if (waiting){ if (P.src){ v.pause(); v.removeAttribute('src'); v.load(); P.src = ''; P.fileId = null; } }
  else if (P.src !== src){ P.src = src; P.fileId = f.id; v.src = src; v.playbackRate = rate; }
  else seekStart();
  updTag(l);
}
function setRate(x){ rate = x; store.set('tr.rate', x); if (P.el){ P.el.playbackRate = x; } const b = $('#speed'); if (b) b.textContent = fmtRate(x); toast('gauge', x === 1 ? 'Normal speed' : `Playing at ${fmtRate(x)}`, null, null, 1200); }
function updTag(l){
  const tg = $('#ptag'); const t = P.take; if (!tg || !t) return;
  const i = l.takes.findIndex(x => x.id === t.id), f = fileOf(t.file_id);
  tg.innerHTML = `<span>Take ${i + 1} of ${l.takes.length}</span><span>${tc(t.start, true)}</span>`;
  $('#ptc') && ($('#ptc').textContent = `0:00.0 / ${tc(t.end - t.start + PAD + PAD_END, true)}`);
  const kept = l.keep_take_id === t.id, lines = V.lines.filter(x => x.kind === 'line'), no = lines.findIndex(x => x.id === l.id) + 1;
  $('#fsInfo').innerHTML = `<div class="fs-line" dir="${dirOf(l.text)}"><span class="fs-k">${no ? `Line ${no} of ${lines.length}` : 'Off-script'} · Take ${i + 1} of ${l.takes.length} · ${esc(f.name || '')}</span><b>${esc(t.text)}</b></div>
    <div class="fs-acts">${kept ? `<span class="label-kept">${icon('check')}Kept</span>` : t.rejected ? `<span class="hint">Rejected</span>`
      : `<button class="btn small ok" data-keep="${t.id}">${icon('check')}Keep</button><button class="btn small" data-reject="${t.id}">${icon('x')}Reject</button>`}</div>`;
}
function toggleFs(){ const w = $('#pwrap'); if (!w) return; document.fullscreenElement ? document.exitFullscreen() : w.requestFullscreen().catch(() => {}); }
document.addEventListener('fullscreenchange', () => { const b = $('#pFs'); if (b){ b.innerHTML = icon(document.fullscreenElement ? 'shrink' : 'expand'); b.title = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; } });
// Keep / Reject from the full-screen bar (the bar lives inside the player, outside #main's take list)
document.addEventListener('click', e => { const b = e.target.closest('#fsInfo [data-keep], #fsInfo [data-reject]'); if (!b) return; e.stopPropagation(); b.dataset.keep ? keepTake(+b.dataset.keep) : rejectTake(+b.dataset.reject, true); }, true);
function seekStart(){ const v = P.el, t = P.take; if (!v || !t || v.readyState < 1) return; if (!P.chaining) v.pause(); v.currentTime = Math.max(0, t.start - PAD); }
function playTake(){ const v = P.el, t = P.take; if (!v || !t || !P.src) return; const go = () => { v.currentTime = Math.max(0, t.start - PAD); v.play().catch(() => {}); }; v.readyState >= 1 ? go() : (v.onloadedmetadata = () => { go(); v.onloadedmetadata = () => seekStart(); }); }
function togglePlay(){
  const v = P.el, t = P.take; if (!v || !t || !P.src) return;
  if (!v.paused) return v.pause();
  if (v.currentTime < t.start - PAD - 0.05 || v.currentTime >= t.end + PAD_END - 0.05) v.currentTime = Math.max(0, t.start - PAD);
  v.play().catch(() => {});
}

// ---------- Premiere Pro ----------
async function sendToPremiere(vid){
  let plan; try{ plan = await api('premiere_plan', vid); }catch(e){ return showAlert({kind:'error', title:'Could not prepare the sequence', body:String(e.message || e)}); }
  if (!plan.kept) return showAlert({kind:'info', title:'Nothing kept yet', body:'Keep at least one take (press Keep on a take, or A), then send the video to Premiere.'});
  const go = async () => {
    if (!(S.premiere && S.premiere.connected)) return connectPremiere(vid);
    try{ await api('send_to_premiere', vid); toast('send', 'Sending to Premiere Pro…', null, null, 3000); }
    catch(e){ showAlert({kind:'error', title:'Could not send to Premiere', body:String(e.message || e)}); }
  };
  if (plan.open) confirmBox(`${plural(plan.open, 'line')} not reviewed yet`, `Premiere gets a sequence with the ${plural(plan.kept, 'kept take')}${plan.reshoot ? ` and ${plural(plan.reshoot, 're-shoot marker')}` : ''}. Lines you haven't decided on are left out. You can send again later.`, 'Send anyway', go);
  else go();
}
function connectPremiere(vid){
  openModal(`<div class="m-head"><span class="badge accent">${icon('plug')}</span><h2>Connect Premiere Pro</h2><button class="icon-btn ghost" data-close title="Close">${icon('x')}</button></div>
    <div class="m-body" style="white-space:normal">
      <ol class="steps-ol">
        <li><b>Install the TakeReview panel</b> (one time). Creative Cloud opens and asks to install it; click Install.<br><button class="btn small primary" id="cInstall" style="margin-top:8px">${icon('download')}Install the panel</button></li>
        <li><b>Open it in Premiere:</b> Window → UXP Plugins → TakeReview. Keep it open, docked anywhere.</li>
        <li>The <b>Premiere</b> badge lights up at the top of TakeReview. Send again and the sequence appears in a “TakeReview” bin.</li>
      </ol>
      <p class="mute" style="margin-top:14px">No panel? Save a sequence file instead and import it in Premiere with File → Import.</p></div>
    <div class="m-foot"><button class="btn" id="cSave">${icon('download')}Save sequence file</button><button class="btn primary" data-close>Done</button></div>`);
  $('#cInstall').onclick = async () => { const r = D ? await D.installPremierePanel() : 'Only in the desktop app.'; if (r) toast('alert', r, null, null, 5000); else toast('check', 'Creative Cloud is installing the panel', null, null, 4000); };
  $('#cSave').onclick = async () => {
    try{ const ex = await api('export_premiere', vid); closeModal();
      toast('check', `Saved “${ex.sequence}”. In Premiere: File → Import.`, 'Show file', () => D ? D.show(ex.path) : noDesk(), 8000);
    }catch(e){ showAlert({kind:'error', title:'Could not save the sequence', body:String(e.message || e)}); }
  };
}

// ---------- recordings (files) ----------
function fileChip(f){
  switch (f.status){
    case 'queued': return `<span class="chip">${icon('clock')}Waiting</span>`;
    case 'loading': return `<span class="chip work">${icon('spark')}Loading model</span>`;
    case 'transcribing': return `<span class="chip work">${icon('wave')}Transcribing ${Math.round(f.progress * 100)}%</span>`;
    case 'done': return `<span class="chip ok">${icon('check')}Transcribed</span>`;
    case 'error': return `<span class="chip bad">${icon('alert')}Failed</span>`;
  }
  return '';
}
function openFiles(){ filesOpen = true; openModal(`<div class="m-head"><span class="badge accent">${icon('film')}</span><h2>Recordings in this video</h2>
  <button class="btn small primary" id="fAdd">${icon('plus')}Add takes</button><button class="icon-btn ghost" data-close title="Close">${icon('x')}</button></div><div class="flist" id="flist"></div>`, true, () => { filesOpen = false; });
  $('#fAdd').onclick = () => { closeModal(); pickFiles(V.video.id); }; renderFiles(); }
function renderFiles(){
  const box = $('#flist'); if (!box || !V) return;
  const takesBy = {}; for (const l of V.lines) for (const t of l.takes) takesBy[t.file_id] = (takesBy[t.file_id] || 0) + 1;
  box.innerHTML = V.files.map(f => `<div class="frow ${f.verdict === 'bad' ? 'bad' : ''}">
    <span class="th" ${f.has_video ? `style="background-image:url('${S.thumbs + f.id}')"` : ''}>${f.has_video ? '' : icon('mic')}<span class="dur">${tc(f.duration)}</span></span>
    <div style="min-width:0"><div class="nm" dir="auto" title="${esc(f.path)}">${esc(f.name)}</div>
      <div class="sub">${fileChip(f)}<span>${plural(takesBy[f.id] || 0, 'take')}</span><span>· ${mb(f.size)}</span>${f.vcodec ? `<span>· ${f.vcodec.toUpperCase()}</span>` : ''}${f.verdict === 'bad' ? '<span class="hint w">Marked bad: every take rejected</span>' : ''}</div>
      ${f.status === 'error' ? `<div class="sub" style="color:var(--bad)">${esc(f.error)}</div>` : ''}</div>
    <div class="row">${f.status === 'error' ? `<button class="btn small" data-fretry="${f.id}">${icon('retry')}Retry</button>` : ''}
      <button class="btn small" data-fbad="${f.id}" title="Reject every take from this recording">${f.verdict === 'bad' ? `${icon('undo')}Undo bad` : `${icon('x')}Bad file`}</button>
      <button class="icon-btn ghost" data-fshow="${f.id}" title="Show in folder">${icon('reveal')}</button>
      <button class="icon-btn ghost" data-fdel="${f.id}" title="Remove from this video">${icon('trash')}</button></div></div>`).join('')
    || `<div class="copy-empty">No recordings yet.</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fretry],[data-fbad],[data-fshow],[data-fdel]'); if (!b || !V) return;
  const f = V.files.find(x => x.id === +(b.dataset.fretry || b.dataset.fbad || b.dataset.fshow || b.dataset.fdel)); if (!f) return;
  if (b.dataset.fretry) api('retry', f.id);
  if (b.dataset.fbad) api('file_verdict', f.id, f.verdict === 'bad' ? null : 'bad').then(fetchVideo);
  if (b.dataset.fshow) D ? D.show(f.path) : noDesk();
  if (b.dataset.fdel){ closeModal(); setTimeout(() => confirmBox('Remove this recording?', `“${f.name}” and its takes leave this video. The file on your disk is not touched.`, 'Remove', async () => { await api('remove_file', f.id); fetchVideo(); }, true), 220); }
});

// ---------- adding recordings ----------
const noDesk = () => showAlert({kind:'info', title:'Browser test mode', body:'File pickers and drag-and-drop only work in the desktop app.'});
async function addPaths(vid, paths){
  if (!paths || !paths.length) return;
  const r = await api('add_paths', vid, paths);
  await poke();
  if (r.video_id !== cur.vid) openVideo(r.video_id);
  toast('download', paths.length === 1 ? 'Adding 1 item…' : `Adding ${paths.length} items…`);
}
const pickFiles = async vid => D ? addPaths(vid, await D.pickFiles()) : noDesk();
const pickFolder = async vid => D ? addPaths(vid, await D.pickFolder()) : noDesk();
function eventsToast(evs){
  const mine = evs.filter(e => e.video_id === cur.vid);
  const ev = mine.length ? mine : evs; if (!ev.length) return;
  const sum = k => ev.reduce((a, e) => a + (e[k] || 0), 0);
  const parts = [plural(sum('takes'), 'take')]; if (sum('new_lines')) parts.push(plural(sum('new_lines'), 'new line')); if (sum('questions')) parts.push(plural(sum('questions'), 'question'));
  const name = ev.length === 1 ? ev[0].file : plural(ev.length, 'recording');
  const other = !mine.length && ev[0].video_id !== cur.vid ? S.videos.find(v => v.id === ev[0].video_id) : null;
  toast('stack', `${name}: ${parts.join(' · ')}${other ? ` in “${other.title}”` : ''}`, other ? 'Open' : null, other ? () => openVideo(other.id) : null, 4000);
}
// whole-window drop (the work area): add to the open video, or start a new one
let dragN = 0;
function showDrop(){
  const v = cur.vid && S.videos.find(x => x.id === cur.vid);
  $('#dropOverlay').innerHTML = (v ? `<div class="dz" data-dz="add">${icon('plus')}<h2>Add to this video</h2><p dir="auto">${esc(v.title)}</p></div>` : '')
    + `<div class="dz" data-dz="new">${icon('film')}<h2>New video</h2><p>Start a new piece of copy</p></div>`;
  document.body.classList.add('dragging');
}
function endDrag(){ dragN = 0; document.body.classList.remove('dragging'); }
addEventListener('dragenter', e => { if ([...e.dataTransfer.types].includes('Files') && E.state === 'ready'){ if (++dragN === 1) showDrop(); } });
addEventListener('dragleave', () => { if (--dragN <= 0) endDrag(); });
addEventListener('dragover', e => { e.preventDefault(); document.querySelectorAll('.dz').forEach(z => z.classList.toggle('hot', z.contains(e.target))); });
addEventListener('drop', e => {
  e.preventDefault(); const z = e.target.closest('[data-dz]'); endDrag();
  if (!z || !e.dataTransfer.files.length) return;
  if (!D) return noDesk();
  addPaths(z.dataset.dz === 'add' ? cur.vid : null, D.pathsOf(e.dataTransfer.files)).catch(err => showAlert({kind:'error', title:'Could not add those files', body:String(err.message || err)}));
});
addEventListener('dragend', endDrag);

// ---------- menu ----------
function openMenu(anchor, items){
  const m = $('#menu');
  m.innerHTML = items.map((it, i) => it === 'hr' ? '<hr>' : it.head ? `<div class="mh">${esc(it.head)}</div>` : `<button data-mi="${i}" class="${it.danger ? 'danger' : ''} ${it.on ? 'on' : ''}" dir="auto">${icon(it.ic)}<span>${esc(it.label)}</span></button>`).join('');
  m.querySelectorAll('[data-mi]').forEach(b => b.onclick = () => { closeMenu(); items[+b.dataset.mi].act(); });
  const r = anchor.getBoundingClientRect(); m.classList.add('on');
  const w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = Math.min(innerWidth - w - 8, r.left) + 'px';
  m.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4) + 'px';
  anchor.classList.add('on'); m._anchor = anchor;
}
function closeMenu(){ const m = $('#menu'); m.classList.remove('on'); m._anchor && m._anchor.classList.remove('on'); }
document.addEventListener('mousedown', e => { if (!e.target.closest('#menu') && !e.target.closest('.more,#hMore')) closeMenu(); });

// ---------- modals ----------
const queue = []; let modalOpen = false;
function openModal(html, wide=false, onClose){
  const m = $('#modal'); m.className = 'modal' + (wide ? ' wide' : ''); m.innerHTML = html; $('#modalWrap').classList.add('open'); modalOpen = true;
  m._onClose = onClose; m.querySelectorAll('[data-close]').forEach(b => b.onclick = closeModal);
  setTimeout(() => (m.querySelector('.btn.primary') || m.querySelector('button'))?.focus(), 30);
}
function closeModal(){ $('#modalWrap').classList.remove('open'); modalOpen = false; const cb = $('#modal')._onClose; $('#modal')._onClose = null; cb && cb(); setTimeout(() => { if (queue.length && !modalOpen) queue.shift()(); }, 200); }
$('#modalWrap').addEventListener('mousedown', e => { if (e.target.id === 'modalWrap') closeModal(); });
function showAlert(a){
  const open = () => { openModal(`<div class="m-head"><span class="badge ${a.kind}">${icon(a.kind === 'error' ? 'alert' : 'info')}</span><h2>${esc(a.title)}</h2>
    <button class="icon-btn ghost" data-close title="Close">${icon('x')}</button></div><div class="m-body">${esc(a.body)}</div>
    <div class="m-foot">${a.kind === 'error' ? `<button class="btn" id="mLog">${icon('list')}Open log</button>` : ''}<button class="btn primary" data-close>OK</button></div>`);
    const b = $('#mLog'); if (b) b.onclick = () => { closeModal(); setTimeout(() => openSettings('log'), 220); }; };
  modalOpen ? queue.push(open) : open();
}
function confirmBox(title, body, okLabel, onOk, danger=false){
  openModal(`<div class="m-head"><span class="badge ${danger ? 'error' : 'info'}">${icon(danger ? 'trash' : 'info')}</span><h2>${esc(title)}</h2></div><div class="m-body">${esc(body)}</div>
    <div class="m-foot"><button class="btn" data-close>Cancel</button><button class="btn primary" id="mOk" ${danger ? 'style="background:var(--bad);color:#fff"' : ''}>${esc(okLabel)}</button></div>`);
  $('#mOk').onclick = () => { closeModal(); onOk(); };
}

// ---------- settings ----------
const ACCENTS = {violet:'#8B7CFF', blue:'#5AA9FF', green:'#3DDC97', amber:'#FFB547', rose:'#FF7AA8'};
let settings = null;
const mq = matchMedia('(prefers-color-scheme: dark)');
function applyLook(s){
  const d = document.documentElement; d.dataset.accent = s.accent; d.dataset.size = s.text_size;
  const theme = s.theme === 'system' ? (mq.matches ? 'dark' : 'light') : s.theme;
  d.dataset.theme = theme; D && D.setTheme(theme !== 'light');
}
mq.addEventListener('change', () => settings && settings.theme === 'system' && applyLook(settings));
async function loadSettings(){ try{ settings = await api('get_settings'); applyLook(settings); }catch(e){} }
async function openSettings(tab='look'){
  if (E.state !== 'ready'){ tab = 'app'; settings = settings || {}; } else settings = await api('get_settings');
  openModal(`<div class="m-head"><span class="badge accent">${icon('gear')}</span><h2>Settings</h2><button class="icon-btn ghost" data-close title="Close">${icon('x')}</button></div>
    <div class="settings"><nav class="tabs">
      <button class="tab" data-tab="look">${icon('palette')}Appearance</button>
      <button class="tab" data-tab="speech">${icon('mic')}Review &amp; speech</button>
      <button class="tab" data-tab="premiere">${icon('plug')}Premiere Pro</button>
      <button class="tab" data-tab="app">${icon('spark')}App &amp; updates</button>
      <button class="tab" data-tab="log">${icon('list')}Log</button></nav><div class="pane" id="pane2"></div></div>`, true);
  document.querySelectorAll('.tab').forEach(b => b.onclick = () => showTab(b.dataset.tab));
  showTab(tab);
}
const segCtl = (key, opts) => `<div class="seg-ctl" data-key="${key}">${opts.map(([v, l, ic]) => `<button data-v="${v}" class="${settings[key] === v ? 'on' : ''}">${ic ? icon(ic) : ''}${l}</button>`).join('')}</div>`;
async function showTab(t){
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  const p = $('#pane2');
  if (t === 'look') p.innerHTML = `
    <div class="field"><label class="l">Theme</label><div class="hint-t">Light for bright rooms, Dark or Black for the edit suite.</div>
      ${segCtl('theme', [['light','Light','sun'],['dark','Dark','moon'],['black','Black','moon'],['system','Match Windows','monitor']])}</div>
    <div class="field"><label class="l">Accent color</label><div class="hint-t">Used for selection, progress and the main buttons.</div>
      <div class="swatches" data-key="accent">${Object.entries(ACCENTS).map(([k, c]) => `<button data-v="${k}" title="${k}" class="${settings.accent === k ? 'on' : ''}" style="background:${c}"></button>`).join('')}</div></div>
    <div class="field"><label class="l">Text size</label>${segCtl('text_size', [['s','Small'],['m','Medium'],['l','Large']])}</div>`;
  if (t === 'speech') p.innerHTML = `
    <div class="field"><label class="l">Spoken language</label><div class="hint-t">Hebrew uses the ivrit.ai model, tuned for Hebrew speech. Applies to recordings transcribed from now on.</div>
      ${segCtl('language', [['he','Hebrew'],['en','English'],['auto','Detect']])}</div>
    <div class="field"><label class="l">Speech model</label><div class="hint-t">Now using: <span class="mono">${esc(settings._resolved_model)}</span></div>
      ${segCtl('model', [['auto','Best for language'],['ivrit-turbo','ivrit.ai Hebrew'],['large-v3-turbo','Turbo (fast)'],['large-v3','Large (accurate)'],['small','Small (light)']])}</div>
    <div class="field"><label class="l">Run on</label><div class="hint-t">Auto uses your NVIDIA GPU and falls back to the processor if the GPU is not ready.</div>
      ${segCtl('device', [['auto','Auto'],['cuda','GPU'],['cpu','Processor']])}</div>
    <div class="field"><label class="toggle"><input type="checkbox" id="prev" ${settings.make_previews ? 'checked' : ''}><span><b>Make smooth previews</b><div class="hint-t" style="margin:2px 0 0">Light H.264 copies for iPhone HEVC and MKV recordings, so takes play instantly.</div></span></label></div>
    <div class="field"><label class="toggle"><input type="checkbox" id="fixsp" ${settings.fix_spelling !== false ? 'checked' : ''}><span><b>Fix mis-heard words from the other takes</b><div class="hint-t" style="margin:2px 0 0">When most takes of a line agree on a word and one take heard something that sounds alike, that word is corrected. Words are never added, removed or reordered.</div></span></label></div>
    <div class="field"><label class="toggle"><input type="checkbox" id="autoplay" ${autoplay ? 'checked' : ''}><span><b>Play takes automatically</b><div class="hint-t" style="margin:2px 0 0">Moving to a line plays its first take right away.</div></span></label></div>
    <div class="field"><button class="btn" id="redo">${icon('retry')}Transcribe every recording again</button></div>`;
  if (t === 'premiere'){
    const on = S.premiere && S.premiere.connected;
    p.innerHTML = `<div class="field"><label class="l">TakeReview panel in Premiere Pro</label>
        <div class="upd-line ${on ? 'ok' : ''}">${icon(on ? 'check' : 'plug')}<span>${on ? 'Connected. The panel in Premiere is open.' : 'Not connected. Install the panel, then open it in Premiere: Window → UXP Plugins → TakeReview.'}</span></div>
        <div class="row"><button class="btn primary" id="pInstall">${icon('download')}Install the panel</button></div></div>
      <div class="field"><label class="l">How it works</label><div class="hint-t" style="line-height:1.6">
        <b>From Premiere:</b> select clips or a bin, press <b>Send selected clips</b>. A new video opens here with them.<br>
        <b>Back to Premiere:</b> press <b>Send to Premiere</b> on a video. Premiere gets a sequence “TakeReview – name” in a TakeReview bin: the kept takes in copy order with a marker per line, re-shoot markers with your notes, and recordings you rejected moved to TakeReview › Rejected. Nothing is deleted.</div></div>`;
    $('#pInstall').onclick = async () => { const r = D ? await D.installPremierePanel() : 'Only in the desktop app.'; toast(r ? 'alert' : 'check', r || 'Creative Cloud is installing the panel', null, null, 4000); };
  }
  if (t === 'app'){
    const info = D ? await D.info() : {version:'dev', packaged:false};
    p.innerHTML = `<div class="about"><svg class="logo"><use href="#logo"/></svg>
      <div><h3>TakeReview ${esc(info.version)}</h3><p>Engine ${esc(E.version || S.version || '')} · ${S.prep && S.prep.device === 'cuda' ? 'running on the GPU' : S.prep && S.prep.device === 'cpu' ? 'running on the processor' : S.prep && S.prep.device === 'fake' ? 'test mode' : 'starting'}</p></div></div>
      <div class="field"><label class="l">App updates</label><div class="hint-t">TakeReview checks for updates on its own and installs them when you restart.</div>
        <div class="upd-line" id="updLine"></div><div class="row" id="updBtns"></div></div>
      <div class="field"><label class="l">Your data</label><div class="hint-t">Videos, transcripts, decisions, previews and the speech model live here. Your recordings are never changed, moved or deleted.</div>
        <div class="row"><button class="btn" id="aData">${icon('folder')}Open data folder</button></div></div>`;
    renderUpd();
    $('#aData').onclick = () => D ? D.openFolder(settings._data_dir || info.logDir) : noDesk();
  }
  if (t === 'log'){
    p.innerHTML = `<div class="field"><label class="l">Activity log</label><div class="hint-t">If something goes wrong, this is what to send.</div>
      <div class="seg-ctl logs-tabs" id="logWhich"><button data-v="engine" class="on">Engine</button><button data-v="shell">Window</button></div>
      <div class="logbox" id="logbox">Loading…</div></div>
      <div class="row"><button class="btn" id="lCopy">${icon('copy')}Copy</button><button class="btn" id="lRef">${icon('retry')}Refresh</button><button class="btn" id="lOpen">${icon('folder')}Open folder</button></div>`;
    let which = 'engine';
    const load = async () => { const b = $('#logbox'); let txt = '';
      try{ txt = which === 'engine' ? await api('log_text') : (D ? await D.shellLog() : ''); }catch(e){ txt = String(e.message || e); }
      b.textContent = txt || 'The log is empty.'; b.scrollTop = b.scrollHeight; };
    $('#logWhich').querySelectorAll('button').forEach(b => b.onclick = () => { which = b.dataset.v; $('#logWhich').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); load(); });
    load(); $('#lRef').onclick = load; $('#lOpen').onclick = async () => D ? D.openFolder((await D.info()).logDir) : noDesk();
    $('#lCopy').onclick = async () => { try{ await navigator.clipboard.writeText($('#logbox').textContent); toast('check', 'Log copied'); }catch(e){} };
  }
  p.querySelectorAll('[data-key]:not(#logWhich)').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => save({[g.dataset.key]: b.dataset.v}, t)));
  if ($('#prev')) $('#prev').onchange = e => save({make_previews: e.target.checked}, t);
  if ($('#fixsp')) $('#fixsp').onchange = e => save({fix_spelling: e.target.checked}, t);
  if ($('#autoplay')) $('#autoplay').onchange = e => { autoplay = e.target.checked; store.set('tr.autoplay', autoplay); };
  if ($('#redo')) $('#redo').onclick = () => { closeModal(); setTimeout(() => confirmBox('Transcribe every recording again?', 'Every transcript is rebuilt with the current settings. Your decisions on lines that still match are kept. This can take a while.', 'Transcribe all', () => api('requeue_all')), 220); };
}
async function save(ch, tab){ settings = await api('save_settings', ch); applyLook(settings); showTab(tab); }
$('#openSettings').onclick = () => openSettings();

// ---------- toast ----------
let toastT = null;
function toast(ic, text, action, onAction, ms=2600){
  $('#toastIcon').innerHTML = icon(ic); $('#toastText').textContent = text;
  const b = $('#toastAct'); b.hidden = !action; if (action){ b.textContent = action; b.onclick = () => { hideToast(); onAction(); }; }
  $('#toast').classList.add('on'); clearTimeout(toastT); if (ms) toastT = setTimeout(hideToast, ms);
}
function hideToast(){ $('#toast').classList.remove('on'); }

// ---------- app updates ----------
let U = {s:'idle'};
function renderUpd(){
  $('#updDot').hidden = U.s !== 'ready';
  const line = $('#updLine'), btns = $('#updBtns'); if (!line) return;
  const L = {
    dev: ['info', '', 'Updates are off in the development version.'],
    idle: ['clock', '', 'Waiting to check…'], checking: ['retry', 'work', 'Checking for updates…'],
    none: ['check', 'ok', 'You have the latest version.'], available: ['download', 'work', `Downloading version ${U.v}…`],
    progress: ['download', 'work', `Downloading version ${U.v || ''}… ${U.p || 0}%`], ready: ['check', 'ok', `Version ${U.v} is ready. Restart to finish updating.`],
    error: ['alert', 'bad', `Could not check for updates: ${U.m || 'unknown error'}`],
  }[U.s] || ['info', '', ''];
  line.className = 'upd-line ' + L[1]; line.innerHTML = icon(L[0]) + `<span>${esc(L[2])}</span>`;
  btns.innerHTML = U.s === 'ready' ? `<button class="btn primary" id="uInstall">${icon('retry')}Restart and update</button>`
    : `<button class="btn" id="uCheck" ${['checking','available','progress','dev'].includes(U.s) ? 'disabled' : ''}>${icon('retry')}Check now</button>`;
  if ($('#uInstall')) $('#uInstall').onclick = () => D.installUpdate();
  if ($('#uCheck')) $('#uCheck').onclick = () => D && D.checkUpdate();
}

// ---------- layout: sidebar, copy column, full screen ----------
let layout = store.get('tr.layout', {side:true, copy:true});
function applyLayout(){
  document.body.classList.toggle('no-side', !layout.side);
  document.body.classList.toggle('no-copy', !layout.copy);
  $('#tSide').classList.toggle('on', !layout.side); $('#tSide').title = layout.side ? 'Hide the sidebar' : 'Show the sidebar';
  const c = $('#tCopy'); if (c){ c.classList.toggle('on', !layout.copy); c.title = layout.copy ? 'Hide the copy column' : 'Show the copy column'; }
}
// Panel sizes, dragged like editing-app panels. Double-click an edge to reset it.
let sizes = store.get('tr.sizes', {side:272, copy:440});
function applySizes(){ const d = document.documentElement.style; d.setProperty('--side', sizes.side + 'px'); d.setProperty('--copyw', sizes.copy + 'px'); }
function dragEdge(el, k, measure, min, maxFn, def){
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('drag'); document.body.classList.add('resizing');
    const move = ev => { sizes[k] = Math.round(Math.max(min, Math.min(maxFn(), measure(ev)))); applySizes(); };
    const up = () => { el.classList.remove('drag'); document.body.classList.remove('resizing'); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); store.set('tr.sizes', sizes); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up);
  });
  el.addEventListener('dblclick', () => { sizes[k] = def; applySizes(); store.set('tr.sizes', sizes); });
}
dragEdge($('#rzSide'), 'side', e => e.clientX, 210, () => Math.min(480, innerWidth * .4), 272);
function wireCopyEdge(){
  const el = $('#rzCopy'); if (!el || el._wired) return; el._wired = true;
  dragEdge(el, 'copy', e => e.clientX - $('.review').getBoundingClientRect().left, 260, () => $('.review').getBoundingClientRect().width - 380, 440);
}
function toggleLayout(k){ layout = {...layout, [k]: !layout[k]}; store.set('tr.layout', layout); applyLayout(); }
$('#tSide').onclick = () => toggleLayout('side');
document.addEventListener('click', e => { if (e.target.closest('#tCopy')) toggleLayout('copy'); });

// ---------- keyboard ----------
addEventListener('keydown', e => {
  if (e.key === 'F11'){ e.preventDefault(); return toggleFs(); }
  if (e.ctrlKey && (e.key === 'b' || e.key === 'B')){ e.preventDefault(); return toggleLayout('side'); }
  if (e.ctrlKey && e.key === '\\'){ e.preventDefault(); return toggleLayout('copy'); }
  if (e.key === 'Escape'){ closeMenu(); if (modalOpen) return closeModal(); }
  if (modalOpen || e.target.matches('input,textarea')) return;
  const k = e.key.toLowerCase();
  if (e.ctrlKey && k === 'n'){ e.preventDefault(); return newVideo(); }
  if (e.ctrlKey && k === 'o'){ e.preventDefault(); return pickFiles(cur.vid); }
  if (e.ctrlKey && e.key === ','){ e.preventDefault(); return openSettings(); }
  if (e.ctrlKey && k === 'z'){ e.preventDefault(); return undo(); }
  if (e.ctrlKey || e.altKey || !V || !$('#pane')) return;
  const l = V.lines.find(x => x.id === cur.line), t = l && l.takes.find(x => x.id === cur.take);
  if (e.code === 'Space'){ e.preventDefault(); document.activeElement?.blur?.(); togglePlay(); }
  else if (e.key === 'ArrowDown'){ e.preventDefault(); moveLine(1); }
  else if (e.key === 'ArrowUp'){ e.preventDefault(); moveLine(-1); }
  else if (e.key === 'ArrowRight'){ e.preventDefault(); moveTake(dirOf(l && l.text) === 'rtl' ? -1 : 1); }
  else if (e.key === 'ArrowLeft'){ e.preventDefault(); moveTake(dirOf(l && l.text) === 'rtl' ? 1 : -1); }
  else if ((k === 'a' || e.key === 'Enter') && t && !t.rejected){ e.preventDefault(); keepTake(t.id); }
  else if (k === 'r' && t){ rejectTake(t.id, !t.rejected); }
  else if (k === 's' && l){ reshoot(l); }
  else if (k === 'e' && l){ $('#lNote') && $('#lNote').click(); e.preventDefault(); }
  else if (k === 'y' && t && t.ask){ answer(t.id, true); }
  else if (k === 'f'){ openFiles(); }
  else if (e.key === '>' || e.key === '<'){ const i = RATES.indexOf(rate); const n = RATES[Math.max(0, Math.min(RATES.length - 1, (i < 0 ? 1 : i) + (e.key === '>' ? 1 : -1)))]; setRate(n); }
  else if (/^[1-9]$/.test(e.key) && l && l.takes[+e.key - 1]){ cur.take = l.takes[+e.key - 1].id; vKey.pane = ''; updateVideo(); playTake(); }
});

// ---------- start ----------
hydrateIcons(); applySizes(); applyLayout();
if (D){
  D.engine().then(setEngine); D.on('engine', setEngine);
  D.update().then(u => { U = u; renderUpd(); });
  D.on('upd', u => { const was = U.s; U = u; renderUpd(); if (u.s === 'ready' && was !== 'ready') toast('spark', `TakeReview ${u.v} is ready`, 'Restart now', () => D.installUpdate(), 0); });
} else { const u = new URL(qs.get('engine') || location.origin); setEngine({state:'ready', port:+u.port, token:qs.get('t')}); }
renderMain(); poll();
