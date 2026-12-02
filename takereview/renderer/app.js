/* TakeReview window. Talks to the local engine over 127.0.0.1 and to the desktop shell through window.desktop. */
const qs = new URLSearchParams(location.search);
const D = window.desktop || null;           // null when opened in a plain browser for development
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const thumbOk = {};
// ---------- engine connection ----------
let E = {state:'starting', port:0, token:'', base:'', error:''};
function setEngine(e){
  if (e.port && e.port !== E.port){ for (const k in thumbOk) delete thumbOk[k]; S.media = ''; lastListKey = ''; }
  E = {...E, ...e, base: e.port ? `http://127.0.0.1:${e.port}` : E.base};
  renderTop();
  if (E.state !== 'ready') renderMain();
}
if (D){ D.engine().then(setEngine); D.on('engine', setEngine); }
else { const u = new URL(qs.get('engine') || location.origin); setEngine({state:'ready', port:+u.port, token:qs.get('t')}); }

async function api(name, ...args){
  if (E.state !== 'ready') throw new Error('The engine is not running yet.');
  const r = await fetch(`${E.base}/api/${E.token}/${name}`, {method:'POST', body:JSON.stringify(args)});
  const j = await r.json(); if (!r.ok) throw new Error(j.error || r.statusText); return j;
}

// ---------- helpers ----------
const tc = (s, ms=false) => { s = Math.max(0, s||0); const h=Math.floor(s/3600), m=Math.floor(s%3600/60), x=Math.floor(s%60);
  const base = (h? h+':'+String(m).padStart(2,'0') : m) + ':' + String(x).padStart(2,'0');
  return ms ? base + '.' + String(Math.floor(s%1*10)) : base; };
const mb = b => b > 1e9 ? (b/1e9).toFixed(1)+' GB' : b > 1e6 ? Math.round(b/1e6)+' MB' : Math.max(1, Math.round(b/1e3))+' KB';
const isHeb = s => /[֐-׿]/.test(s);
const LANG = {he:'Hebrew', en:'English'};

function chip(f){
  switch (f.status){
    case 'queued': return `<span class="chip queued">${icon('clock')}Waiting</span>`;
    case 'loading': return `<span class="chip work">${icon('spark')}${/Downloading/.test(S.engine) ? 'Downloading model' : 'Loading model'}</span>`;
    case 'transcribing': return `<span class="chip work">${icon('wave')}Transcribing ${Math.round(f.progress*100)}%</span>`;
    case 'done': return `<span class="chip done">${icon('check')}Transcribed</span>`;
    case 'error': return `<span class="chip error">${icon('alert')}Failed</span>`;
  }
  return '';
}

// ---------- state ----------
let S = {files:[], engine:'', media:'', thumbs:'', prep:null}, sel = null, settings = null, pollStarted = false;
let tr = {fid:null, segs:[], count:-1, status:null};
let lastListKey = '', fails = 0; const seenIds = new Set();

async function poll(){
  if (E.state !== 'ready'){ setTimeout(poll, 300); return; }
  try{
    const st = await api('state'); const first = !S.media; S = st;
    if (first){ renderMain(); loadSettings(); }
    for (const a of st.alerts) showAlert(a);
    renderTop(); loadThumbs(); renderList();
    if (sel == null && st.files.length) select(st.files[0].id);
    else if (sel != null && !st.files.find(f => f.id === sel)) { sel = null; st.files.length ? select(st.files[0].id) : renderMain(); }
    else refreshMain();
    fails = 0;
  } catch(e){ console.error(e); if (!D && ++fails === 6) showAlert({kind:'error', title:'Lost contact with the engine', body:'The engine is not answering. Restart it and reload this page.'}); }
  setTimeout(poll, document.hidden ? 1500 : 450);
}

function renderTop(){
  const el = $('#engine'), t = $('#engineText');
  el.classList.remove('busy','bad','idle-empty');
  if (E.state === 'failed'){ el.classList.add('bad'); t.textContent = 'Engine stopped'; return; }
  if (E.state !== 'ready' || !S.media){ el.classList.add('busy'); t.textContent = E.state === 'restarting' ? 'Restarting the engine…' : 'Starting…'; return; }
  const busy = S.engine && S.engine !== 'Idle' || S.importing;
  el.classList.toggle('busy', !!busy);
  const left = S.files.filter(f => f.status==='queued').length;
  const ready = S.prep && S.prep.stage === 'ready';
  t.textContent = S.importing ? 'Adding files…' :
    busy ? S.engine + (left ? ` · ${left} waiting` : '') :
    S.files.length ? (S.files.some(f=>f.status==='error') ? 'Done, with errors' : 'All files transcribed') :
    ready ? `Ready · ${S.prep.device === 'cuda' ? 'GPU' : 'Processor'}` : 'Ready';
  if (!busy && !S.files.length && !ready) el.classList.add('idle-empty');
}

function renderList(){
  const fs = S.files;
  const done = fs.filter(f => f.status === 'done').length;
  const prog = fs.length ? fs.reduce((a,f) => a + (f.status==='done' ? 1 : f.status==='transcribing' ? f.progress : 0), 0) / fs.length : 0;
  $('#overallBar').style.width = (prog*100) + '%';
  const total = fs.reduce((a,f)=>a+(f.duration||0),0);
  const failed = fs.filter(f => f.status === 'error').length, rb = $('#retryFailed');
  rb.hidden = !failed; if (failed) rb.innerHTML = `${icon('retry')}Retry ${failed} failed`;
  $('#sideSummary').textContent = fs.length ? `${done} of ${fs.length} transcribed · ${tc(total)} of media` : 'Nothing yet';
  const key = /Downloading/.test(S.engine) + JSON.stringify(fs.map(f => [f.id,f.status,Math.round(f.progress*100),f.proxy_status,Math.round(f.proxy_progress*20)])) + sel;
  if (key === lastListKey) return; lastListKey = key;
  if (!fs.length){ $('#files').innerHTML = `<div class="side-empty">Files you add show up here.<br>Drop many at once, they are transcribed one after another.</div>`; return; }
  $('#files').innerHTML = fs.map(f => {
    const pct = f.status==='transcribing' ? f.progress : f.status==='done' ? 1 : 0;
    const prev = f.proxy_status==='making' ? ` · preview ${Math.round(f.proxy_progress*100)}%` : '';
    const isNew = !seenIds.has(f.id); seenIds.add(f.id);
    return `<button class="file ${f.id===sel?'sel':''}${isNew?' new':''}" data-id="${f.id}" title="${esc(f.path)}">
      <span class="kind${thumbOk[f.id]?' has-thumb':''}" ${thumbOk[f.id]?`style="background-image:url('${S.thumbs+f.id}')"`:''}>${icon(f.has_video?'video':'audio')}<span class="dur">${tc(f.duration)}</span></span>
      <span class="name">${esc(f.name)}</span>
      <span class="meta">${f.ext.slice(1).toUpperCase()}${f.vcodec==='hevc'?' · HEVC':''}${prev}</span>
      <span>${chip(f)}</span>
      ${f.status==='transcribing'||f.status==='loading' ? `<span></span><div class="bar"><span style="width:${pct*100}%"></span></div>` : ''}
    </button>`;}).join('');
}
$('#files').addEventListener('click', e => { const b = e.target.closest('.file'); if (b) select(+b.dataset.id); });

// ---------- main pane ----------
function loadThumbs(){
  for (const f of S.files){
    if (!f.has_video || f.id in thumbOk) continue;
    thumbOk[f.id] = false;
    const im = new Image();
    im.onload = () => { thumbOk[f.id] = true; lastListKey = ''; renderList(); const v = $('#vid'); if (v && sel === f.id && v.tagName === 'VIDEO') v.poster = S.thumbs + f.id; };
    im.onerror = () => { delete thumbOk[f.id]; setTimeout(() => { if (!(f.id in thumbOk)) loadThumbs(); }, 4000); };
    im.src = S.thumbs + f.id;
  }
}
const cur = () => S.files.find(f => f.id === sel);
function select(id){ if (sel === id) return; sel = id; tr = {fid:id, segs:[], count:-1, status:null}; lastListKey=''; renderList(); renderMain(); }

function engineCard(){
  if (E.state === 'failed') return `<div class="center"><div class="setup"><div class="top"><span class="badge" style="background:var(--bad-soft);color:var(--bad)">${icon('alert')}</span>
    <div><h1>The engine stopped</h1><p>The part of TakeReview that transcribes could not start. Your files and transcripts are safe.</p></div></div>
    <div class="logbox" style="height:140px;margin-bottom:16px">${esc(E.error || 'No details.')}</div>
    <div class="row"><button class="btn primary" id="eRestart">${icon('retry')}Start it again</button><button class="btn" id="eLogs">${icon('folder')}Open log folder</button></div></div></div>`;
  return `<div class="center"><div class="setup" style="text-align:center"><div class="badge" style="margin:0 auto 14px">${icon('spark')}</div>
    <h1>${E.state === 'restarting' ? 'Restarting the engine…' : 'Starting TakeReview…'}</h1><p class="mute" style="color:var(--muted);margin-top:6px">This takes a few seconds.</p>
    <div class="bar" style="margin-top:18px"><span class="indet"></span></div></div></div>`;
}
function setupCard(){
  const p = S.prep; if (!p || !['downloading'].includes(p.stage)) return '';
  const pct = (a,b) => b ? Math.min(100, a/b*100) : 0;
  const row = (ic, label, a, b) => `<div class="dl ${b && a>=b ? 'ok' : ''}"><b>${icon(b && a>=b ? 'check' : ic)}${label}</b><span class="n">${b && a>=b ? 'Done' : `${(a/1000).toFixed(2)} of ${(b/1000).toFixed(1)} GB`}</span><div class="bar"><span style="width:${pct(a,b)}%"></span></div></div>`;
  return `<div class="setup" id="setupCard"><div class="top"><span class="badge">${icon('download')}</span><div><h1>Getting ready, one time only</h1>
    <p>TakeReview is downloading what it needs to transcribe on this computer. Next time it starts instantly.</p></div></div>
    ${p.model_total_mb ? row('mic', ({'ivrit-turbo':'Hebrew speech model','small':'Light speech model'})[p.model] || 'Speech model', p.model_mb, p.model_total_mb) : ''}
    ${p.gpu_total_mb ? row('spark', 'GPU speed-up (NVIDIA)', p.gpu_mb, p.gpu_total_mb) : ''}
    <p class="foot">${icon('info')}You can already add files. They start as soon as this finishes. Nothing you record is uploaded.</p></div>`;
}
function renderMain(){
  stopPlayer(); wordEls = []; lastOn = null;
  if (E.state !== 'ready' || !S.media){
    $('#main').innerHTML = engineCard();
    if ($('#eRestart')) $('#eRestart').onclick = () => D && D.restartEngine();
    if ($('#eLogs')) $('#eLogs').onclick = async () => D && D.openFolder((await D.info()).logDir);
    return;
  }
  const f = cur();
  if (!f){ $('#main').innerHTML = emptyHTML(); wireEmpty(); return; }
  $('#main').innerHTML = `<div class="wrap">
    <div class="head"><div class="t"><h1 dir="auto">${esc(f.name)}</h1><div class="sub" id="sub"></div></div>
      <div class="acts">
        <button class="icon-btn ghost" id="aRetry" title="Transcribe again">${icon('retry')}</button>
        <button class="icon-btn ghost" id="aReveal" title="Show in folder">${icon('reveal')}</button>
        <button class="icon-btn ghost" id="aRemove" title="Remove from list (the file on disk stays)">${icon('x')}</button>
      </div></div>
    <div id="playerBox"></div>
    <div id="trBox"></div></div>
`;
  $('#aRetry').onclick = () => confirmBox('Transcribe this file again?', 'The current transcript of this file will be replaced.', 'Transcribe again', () => api('retry', f.id).then(()=>{ tr.count=-1; }));
  $('#aReveal').onclick = () => D ? D.show(f.path) : noDesk();
  $('#aRemove').onclick = () => confirmBox('Remove from the list?', `“${f.name}” is only removed from TakeReview. The original file on your disk is not touched.`, 'Remove', () => api('remove_file', f.id));
  mountPlayer(f); refreshMain(true);
}

let player = {el:null, f:null, proxyState:null};
function stopPlayer(){ const v = player.el; if (v){ v.ontimeupdate = v.onplay = v.onpause = v.onerror = null; v.pause(); v.removeAttribute('src'); v.load(); } player.el = null; }
function mountPlayer(f){
  stopPlayer(); player.f = f; player.proxyState = f.proxy_status;
  const box = $('#playerBox');
  const waiting = f.proxy_status === 'queued' || f.proxy_status === 'making';
  const failed = f.proxy_status === 'error';
  const src = S.media + f.id + '?v=' + f.proxy_status;
  if (f.has_video){
    box.innerHTML = `<div class="player" id="pl"><video id="vid" preload="metadata" ${thumbOk[f.id]?`poster="${S.thumbs+f.id}"`:''} ${waiting?'':`src="${src}"`}></video>
      ${waiting ? `<div class="overlay">${icon('film')}<h3>Preparing a smooth preview</h3><p>iPhone HEVC and MKV files get a light copy so they play instantly.<br>Your original stays untouched.</p><div class="bar"><span style="width:${f.proxy_progress*100}%"></span></div></div>`
       : `<button class="big-play" id="bigPlay" title="Play (Space)">${icon('play')}</button>`}
      ${failed ? `<div class="overlay" style="inset:auto 0 0 0;background:none;justify-content:flex-end"><button class="btn" id="pRetry">${icon('retry')}Preview failed. Try again</button></div>` : ''}</div>`;
  } else {
    const bars = Array.from({length:64},(_,i)=>`<i style="height:${18+Math.abs(Math.sin(i*1.7)*Math.cos(i*.33))*52}px"></i>`).join('');
    box.innerHTML = `<div class="player audio" id="pl"><audio id="vid" preload="metadata" ${waiting?'':`src="${src}"`}></audio><div class="wave-art">${bars}</div>
      ${waiting ? `<div class="overlay"><p>Preparing audio preview…</p></div>` : `<button class="big-play" id="bigPlay">${icon('play')}</button>`}</div>`;
  }
  box.insertAdjacentHTML('beforeend', `<div class="controls"><button class="icon-btn" id="pp" title="Play / pause (Space)">${icon('play')}</button>
    <div class="scrub" id="scrub"><span id="scrubFill" style="width:0"></span></div><span class="tc" id="ptc">0:00 / ${tc(f.duration)}</span>
    <span class="keys"><span><kbd>Space</kbd>Play</span><span><kbd>←</kbd><kbd>→</kbd>5 s</span><span><kbd>↑</kbd><kbd>↓</kbd>Files</span></span></div>`);
  const v = $('#vid'); player.el = v;
  const toggle = () => v.src && (v.paused ? v.play() : v.pause());
  $('#pp').onclick = toggle; $('#pp').disabled = !v.getAttribute('src'); if ($('#bigPlay')) $('#bigPlay').onclick = toggle;
  if ($('#pRetry')) $('#pRetry').onclick = () => api('retry_preview', f.id);
  v.onclick = toggle;
  v.onplay = v.onpause = () => { $('#pl').classList.toggle('playing', !v.paused); $('#pp').innerHTML = icon(v.paused?'play':'pause'); };
  v.ontimeupdate = () => { const d = v.duration || f.duration; $('#scrubFill').style.width = (v.currentTime/d*100)+'%';
    $('#ptc').textContent = `${tc(v.currentTime)} / ${tc(d)}`; highlight(v.currentTime); };
  v.onerror = () => { if (v.getAttribute('src')) showAlert({kind:'error', title:'This file cannot be played here', body:'The transcript still works. Turn on “Make smooth previews” in Settings, or check the Log.'}); };
  $('#scrub').onclick = e => { if (!v.src) return; const r = e.currentTarget.getBoundingClientRect(); v.currentTime = (e.clientX-r.left)/r.width*(v.duration||f.duration); };
}
function seek(t, play=true){ const v = player.el; if (!v || !v.getAttribute('src')) return; v.currentTime = Math.max(0, t - 0.05); if (play) v.play(); }

let wordEls = [], lastOn = null;
function highlight(t){
  if (!wordEls.length) return;
  let lo = 0, hi = wordEls.length - 1, hit = null;
  while (lo <= hi){ const m = (lo+hi)>>1, w = wordEls[m]; if (t < w.s) hi = m-1; else if (t > w.e) lo = m+1; else { hit = w; break; } }
  if (hit === lastOn) return;
  lastOn?.el.classList.remove('on'); lastOn?.el.closest('.seg').classList.remove('cur');
  lastOn = hit;
  if (hit){ hit.el.classList.add('on'); const seg = hit.el.closest('.seg'); seg.classList.add('cur');
    if (!player.el.paused){ const r = seg.getBoundingClientRect(); if (r.top < 120 || r.bottom > innerHeight - 60) seg.scrollIntoView({block:'center', behavior:'smooth'}); } }
}

let lastSetup = '';
async function refreshMain(force=false){
  const sc = setupCard();
  if (sc !== lastSetup){
    const had = !!lastSetup; lastSetup = sc;
    const box = $('#setupCard');
    if (box && sc){ box.outerHTML = sc; }
    else if (had !== !!sc) renderMain();
  }
  const f = cur(); if (!f || !$('#sub')) return;
  if (player.f && player.proxyState !== f.proxy_status && !(player.el && !player.el.paused)) mountPlayer(f);
  else if (f.proxy_status==='making'){ const b = $('#pl .overlay .bar span'); if (b) b.style.width = f.proxy_progress*100+'%'; }
  $('#sub').innerHTML = `${chip(f)}<span>${tc(f.duration)}</span><span class="sep"></span><span>${mb(f.size)}</span>
    ${f.vcodec ? `<span class="sep"></span><span>${f.vcodec.toUpperCase()}</span>` : ''}
    ${f.language ? `<span class="sep"></span><span>${LANG[f.language]||f.language}</span>` : ''}`;
  const lt = $('#listenText'); if (lt) lt.textContent = listenText(f);
  if (force || f.segments !== tr.count || f.status !== tr.status){
    tr.count = f.segments; tr.status = f.status;
    tr.segs = f.segments ? await api('transcript', f.id) : [];
    renderTranscript(f);
  }
}

function renderTranscript(f){
  const box = $('#trBox'); if (!box) return;
  const ahead = S.files.filter(x => x.status==='queued' && x.id < f.id).length + S.files.filter(x=>x.status==='transcribing'||x.status==='loading').length;
  let h = `<div class="sec-title">${icon('list')}<h2>Transcript</h2><span class="n">${tr.segs.length ? tr.segs.length + ' lines' : ''}</span><span class="spacer"></span>
    ${tr.segs.length ? `<span class="legend">Click a word to jump · <u>unsure word</u></span>` : ''}</div>`;
  if (f.status === 'error'){
    h += `<div class="state-card error"><div class="ic-wrap">${icon('alert')}</div><div><h3>Transcription failed</h3><p>${esc(f.error)}</p>
      <button class="btn primary" id="sRetry">${icon('retry')}Try again</button> <button class="btn" id="sLog">${icon('list')}Open log</button></div></div>`;
  } else if (f.status === 'queued' && !tr.segs.length && setupCard()){
    h += setupCard().replace('id="setupCard"', 'id="setupCard" style="margin:0 0 14px;width:100%"');
  } else if (f.status === 'queued' && !tr.segs.length){
    h += `<div class="state-card wait"><div class="ic-wrap">${icon('clock')}</div><div><h3>Waiting in line</h3><p>${ahead ? `${ahead} file${ahead>1?'s':''} ahead. ` : ''}Files are transcribed one at a time on your GPU. You can already play the media above.</p></div></div>` + skel(4);
  }
  const ws = [];
  h += tr.segs.map(s => {
    const words = s.words.length ? s.words.map(w => { ws.push(w); return `<span class="w${w[3] < .6 ? ' low' : ''}" data-s="${w[0]}">${esc(w[2])}</span>`; }).join(' ') : esc(s.text);
    const d = isHeb(s.text)?'rtl':'ltr';
    return `<div class="seg" dir="${d}"><button class="tc" dir="ltr" data-s="${s.start}">${tc(s.start, true)}</button><div class="txt" dir="${d}">${words}</div></div>`;
  }).join('');
  if (f.status === 'transcribing' || f.status === 'loading'){
    h += `<div class="listening">${icon('wave','')}<span id="listenText">${listenText(f)}</span></div>` + skel(tr.segs.length ? 2 : 5);
  }
  if (f.status === 'done' && !tr.segs.length) h += `<div class="state-card wait"><div class="ic-wrap">${icon('mic')}</div><div><h3>No speech found</h3><p>The file was processed, but no spoken words were detected.</p></div></div>`;
  box.innerHTML = h;
  wordEls = [...box.querySelectorAll('.w')].map((el,i) => ({el, s:ws[i][0], e:Math.max(ws[i][1], (ws[i+1]||[ws[i][1]])[0])}));
  lastOn = null; if (player.el) highlight(player.el.currentTime);
  if ($('#sRetry')) $('#sRetry').onclick = () => api('retry', f.id);
  if ($('#sLog')) $('#sLog').onclick = () => openSettings('log');
}
function listenText(f){
  const e = S.engine || '';
  if (f.status === 'loading') return /Downloading|Loading/.test(e) ? e : 'Loading the speech model…';
  if (/^Reading audio/.test(e) && !f.progress) return 'Reading the audio…';
  return `Listening… ${Math.round(f.progress*100)}%`;
}
const skel = n => Array.from({length:n},(_,i)=>`<div class="skel"><b style="width:56px"></b><div class="l"><b style="width:${70+((i*37)%28)}%"></b>${i%2?'':'<b style="width:45%"></b>'}</div></div>`).join('');
$('#main').addEventListener('click', e => { const t = e.target.closest('[data-s]'); if (t && t.closest('#trBox')) seek(+t.dataset.s); });

// ---------- empty state ----------
function emptyHTML(){ const sc = setupCard(); return sc ? `<div class="center">${sc}<div class="below-setup">${dropBox()}</div></div>` : `<div class="empty">${dropBox()}</div>`; }
function dropBox(){ return `<div class="drop" style="margin:0 auto">
  <div class="big">${icon('download')}</div><h1>Drop your raw recordings</h1>
  <p>Drag in as many videos or audio files as you like, or a whole folder.<br>Everything stays on this computer.</p>
  <div class="row"><button class="btn primary" id="eFiles">${icon('filePlus')}Choose files</button><button class="btn" id="eFolder">${icon('folder')}Choose folder</button></div>
  <div class="types">${['MP4','MOV · iPhone','MKV','WAV','MP3','M4A'].map(t=>`<span>${t}</span>`).join('')}</div></div>`; }
function wireEmpty(){ $('#eFiles').onclick = pickFiles; $('#eFolder').onclick = pickFolder; }
const noDesk = () => showAlert({kind:'info', title:'Browser test mode', body:'File pickers only work in the desktop app.'});
async function addPaths(paths){
  if (!paths || !paths.length) return;
  await api('add_paths', paths);
  toast('download', paths.length === 1 ? 'Adding 1 item…' : `Adding ${paths.length} items…`);
}
const pickFiles = async () => D ? addPaths(await D.pickFiles()) : noDesk();
const pickFolder = async () => D ? addPaths(await D.pickFolder()) : noDesk();
$('#retryFailed').onclick = () => api('retry_failed');
$('#addFiles').onclick = pickFiles; $('#addFolder').onclick = pickFolder;

// drag & drop: the shell turns dropped files and folders into real paths
let dragN = 0;
addEventListener('dragenter', e => { if ([...e.dataTransfer.types].includes('Files')){ dragN++; document.body.classList.add('dragging'); } });
addEventListener('dragleave', () => { if (--dragN <= 0){ dragN = 0; document.body.classList.remove('dragging'); } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); dragN = 0; document.body.classList.remove('dragging');
  if (!D) return noDesk();
  addPaths(D.pathsOf(e.dataTransfer.files)).catch(err => showAlert({kind:'error', title:'Could not add those files', body:String(err.message||err)})); });

// ---------- modals ----------
const queue = []; let modalOpen = false;
function openModal(html, wide=false, onClose){
  const m = $('#modal'); m.className = 'modal' + (wide?' wide':''); m.innerHTML = html; $('#modalWrap').classList.add('open'); modalOpen = true;
  m._onClose = onClose; m.querySelectorAll('[data-close]').forEach(b => b.onclick = closeModal);
  setTimeout(() => (m.querySelector('.btn.primary')||m.querySelector('button'))?.focus(), 30);
}
function closeModal(){ $('#modalWrap').classList.remove('open'); modalOpen = false; $('#modal')._onClose?.(); setTimeout(() => { if (queue.length && !modalOpen) queue.shift()(); }, 200); }
$('#modalWrap').addEventListener('mousedown', e => { if (e.target.id === 'modalWrap') closeModal(); });
function showAlert(a){
  const open = () => openModal(`<div class="m-head"><span class="badge ${a.kind}">${icon(a.kind==='error'?'alert':'info')}</span><h2>${esc(a.title)}</h2>
    <button class="icon-btn ghost" data-close title="Close">${icon('x')}</button></div><div class="m-body">${esc(a.body)}</div>
    <div class="m-foot">${a.kind==='error'?`<button class="btn" id="mLog">${icon('list')}Open log</button>`:''}<button class="btn primary" data-close>OK</button></div>`);
  modalOpen ? queue.push(open) : open();
  setTimeout(()=>{ const b = $('#mLog'); if (b) b.onclick = () => { closeModal(); setTimeout(()=>openSettings('log'),220); }; }, 0);
}
function confirmBox(title, body, okLabel, onOk){
  openModal(`<div class="m-head"><span class="badge info">${icon('info')}</span><h2>${esc(title)}</h2></div><div class="m-body">${esc(body)}</div>
    <div class="m-foot"><button class="btn" data-close>Cancel</button><button class="btn primary" id="mOk">${esc(okLabel)}</button></div>`);
  $('#mOk').onclick = () => { closeModal(); onOk(); };
}

// ---------- settings ----------
const ACCENTS = {violet:'#8B7CFF', blue:'#5AA9FF', green:'#3DDC97', amber:'#FFB547', rose:'#FF7AA8'};
function applyLook(s){ const d = document.documentElement; d.dataset.accent = s.accent; d.dataset.size = s.text_size; d.dataset.theme = s.theme; D && D.setTheme(true); }
async function loadSettings(){ try{ settings = await api('get_settings'); applyLook(settings); }catch(e){} }
async function openSettings(tab='look'){
  if (E.state !== 'ready'){ tab = 'app'; settings = settings || {}; }
  else settings = await api('get_settings');
  openModal(`<div class="m-head"><span class="badge info">${icon('gear')}</span><h2>Settings</h2><button class="icon-btn ghost" data-close title="Close">${icon('x')}</button></div>
    <div class="settings"><nav class="tabs">
      <button class="tab" data-tab="look">${icon('palette')}Appearance</button>
      <button class="tab" data-tab="speech">${icon('mic')}Transcription</button>
      <button class="tab" data-tab="app">${icon('spark')}App &amp; updates</button>
      <button class="tab" data-tab="log">${icon('list')}Log</button></nav><div class="pane" id="pane"></div></div>`, true);
  document.querySelectorAll('.tab').forEach(b => b.onclick = () => showTab(b.dataset.tab));
  showTab(tab);
}
const segCtl = (key, opts) => `<div class="seg-ctl" data-key="${key}">${opts.map(([v,l]) => `<button data-v="${v}" class="${settings[key]===v?'on':''}">${l}</button>`).join('')}</div>`;
async function showTab(t){
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  const p = $('#pane');
  if (t === 'look') p.innerHTML = `
    <div class="field"><label class="l">Accent color</label><div class="hint">Used for progress, selection and the main buttons.</div>
      <div class="swatches" data-key="accent">${Object.entries(ACCENTS).map(([k,c]) => `<button data-v="${k}" title="${k}" class="${settings.accent===k?'on':''}" style="background:${c}"></button>`).join('')}</div></div>
    <div class="field"><label class="l">Text size</label>${segCtl('text_size', [['s','Small'],['m','Medium'],['l','Large']])}</div>
    <div class="field"><label class="l">Background</label>${segCtl('theme', [['dark','Dark'],['black','Black (OLED)']])}</div>`;
  if (t === 'speech') p.innerHTML = `
    <div class="field"><label class="l">Spoken language</label><div class="hint">Hebrew uses the ivrit.ai model, tuned for Hebrew speech. Applies to files transcribed from now on.</div>
      ${segCtl('language', [['he','Hebrew'],['en','English'],['auto','Detect']])}</div>
    <div class="field"><label class="l">Speech model</label><div class="hint">Now using: <span class="mono">${esc(settings._resolved_model)}</span></div>
      ${segCtl('model', [['auto','Best for language'],['ivrit-turbo','ivrit.ai Hebrew'],['large-v3-turbo','Turbo (fast)'],['large-v3','Large (accurate)'],['small','Small (light)']])}</div>
    <div class="field"><label class="l">Run on</label><div class="hint">Auto uses your NVIDIA GPU and falls back to the processor if the GPU is not ready.</div>
      ${segCtl('device', [['auto','Auto'],['cuda','GPU'],['cpu','Processor']])}</div>
    <div class="field"><label class="toggle"><input type="checkbox" id="prev" ${settings.make_previews?'checked':''}><span><b>Make smooth previews</b><div class="hint" style="margin:2px 0 0">Light H.264 copies for iPhone HEVC and MKV files, so they play instantly.</div></span></label></div>
    <div class="field"><button class="btn" id="redo">${icon('retry')}Transcribe all files again</button></div>`;
  if (t === 'app'){
    const info = D ? await D.info() : {version:'dev', packaged:false};
    p.innerHTML = `<div class="about"><svg class="logo" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="url(#lg)"/><path d="M10 9.5v13l9.5-6.5z" fill="#fff"/><path d="M19.5 20.5l2.4 2.4 4.6-5.4" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <div><h3>TakeReview ${esc(info.version)}</h3><p>Engine ${esc(E.version || S.version || '')} · ${S.prep && S.prep.device === 'cuda' ? 'running on the GPU' : S.prep && S.prep.device === 'cpu' ? 'running on the processor' : 'starting'}</p></div></div>
      <div class="field"><label class="l">App updates</label><div class="hint">TakeReview checks for updates on its own and installs them when you restart.</div>
        <div class="upd-line" id="updLine"></div><div class="row" id="updBtns"></div></div>
      <div class="field"><label class="l">Your data</label><div class="hint">Transcripts, settings, previews and the speech model live here. Your original recordings are never changed, moved or deleted.</div>
        <div class="row"><button class="btn" id="aData">${icon('folder')}Open data folder</button></div></div>`;
    renderUpd();
    $('#aData').onclick = () => D ? D.openFolder(settings._data_dir || info.logDir) : noDesk();
  }
  if (t === 'log'){
    p.innerHTML = `<div class="field"><label class="l">Activity log</label><div class="hint">If something goes wrong, this is what to send.</div>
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
  p.querySelectorAll('.pane > .field [data-key], .pane [data-key]:not(#logWhich)').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => save({[g.dataset.key]: b.dataset.v}, t)));
  if ($('#prev')) $('#prev').onchange = e => save({make_previews: e.target.checked}, t);
  if ($('#redo')) $('#redo').onclick = () => { closeModal(); setTimeout(()=>confirmBox('Transcribe all files again?', 'Every transcript is rebuilt with the current settings. This can take a while.', 'Transcribe all', () => api('requeue_all').then(()=>{tr.count=-1;})), 220); };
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
    : `<button class="btn" id="uCheck" ${['checking','available','progress','dev'].includes(U.s)?'disabled':''}>${icon('retry')}Check now</button>`;
  if ($('#uInstall')) $('#uInstall').onclick = () => D.installUpdate();
  if ($('#uCheck')) $('#uCheck').onclick = () => D && D.checkUpdate();
}
if (D){
  D.update().then(u => { U = u; renderUpd(); });
  D.on('upd', u => {
    const was = U.s; U = u; renderUpd();
    if (u.s === 'ready' && was !== 'ready') toast('spark', `TakeReview ${u.v} is ready`, 'Restart now', () => D.installUpdate(), 0);
  });
}

// ---------- keyboard ----------
addEventListener('keydown', e => {
  if (modalOpen){ if (e.key === 'Escape') closeModal(); return; }
  if (e.target.matches('input,textarea')) return;
  const v = player.el;
  if (e.code === 'Space'){ e.preventDefault(); document.activeElement?.blur?.(); if (v?.getAttribute('src')) v.paused ? v.play() : v.pause(); }
  else if (e.key === 'ArrowRight' && v){ v.currentTime += 5; }
  else if (e.key === 'ArrowLeft' && v){ v.currentTime -= 5; }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); const i = S.files.findIndex(f=>f.id===sel), j = i + (e.key==='ArrowDown'?1:-1); if (S.files[j]) select(S.files[j].id); document.querySelector('.file.sel')?.scrollIntoView({block:'nearest'}); }
  else if (e.ctrlKey && e.key.toLowerCase() === 'o'){ e.preventDefault(); pickFiles(); }
  else if (e.ctrlKey && e.key === ','){ e.preventDefault(); openSettings(); }
});

hydrateIcons();
renderMain(); poll();
