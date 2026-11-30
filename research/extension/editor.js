// Research. Save: a minimal drawing editor over a picture. Only three buttons show at first (cancel, draw, done).
// Draw opens the tools; a tool opens its colours and size; undo appears after the first mark. Nothing else is shown until you ask.
(() => {
  if (window.__researchEditor) return;
  const DEF = { tools: ['pen', 'highlighter', 'arrow', 'box'], colors: ['#ff3b30', '#ffcc00', '#13a068', '#ffffff'], size: 4 };
  const ICON = { pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', highlighter: 'M9 4l11 11-5 5-6-1-2 3H3l3-4-1-6zM13 8l5 5', arrow: 'M5 19L19 5M10 5h9v9', box: 'M5 6h14v12H5z', text: 'M6 6h12M12 6v13M9 19h6' };
  const NAME = { pen: 'Pen', highlighter: 'Highlighter', arrow: 'Arrow', box: 'Box', text: 'Text' };
  const svg = p => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>`;
  window.__researchEditor = (src, prefs) => new Promise(done => {
    const P = Object.assign({}, DEF, prefs || {}); P.tools = (P.tools && P.tools.length ? P.tools : DEF.tools); P.colors = (P.colors && P.colors.length ? P.colors : DEF.colors);
    const host = document.createElement('div'); host.style.cssText = 'position:fixed;inset:0;z-index:2147483647'; const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>*{box-sizing:border-box;font:600 14px/1.3 -apple-system,Segoe UI,Roboto,sans-serif}.bd{position:fixed;inset:0;background:rgba(10,10,12,.86);display:grid;place-items:center;padding:20px 20px 96px}
    .stage{position:relative;display:inline-block;line-height:0;box-shadow:0 20px 60px rgba(0,0,0,.5);border-radius:10px;overflow:hidden}canvas{min-width:min(92vw,520px);max-width:92vw;max-height:calc(100vh - 150px);width:auto;height:auto;display:block}#ink{position:absolute;inset:0;width:100%;height:100%;touch-action:none}#ink.on{cursor:crosshair}
    .bar{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);display:flex;align-items:center;gap:6px;padding:8px;background:#fff;color:#111;border-radius:26px;box-shadow:0 12px 40px rgba(0,0,0,.4);max-width:calc(100vw - 20px);flex-wrap:wrap;justify-content:center}
    button{border:0;background:#f1f1f4;color:#111;min-width:44px;height:44px;border-radius:50%;display:grid;place-items:center;cursor:pointer;padding:0}button.on{background:#111;color:#fff}button.ok{background:#13a068;color:#fff}button[hidden],.grp[hidden]{display:none}
    .grp{display:flex;gap:6px;align-items:center}.sep{width:1px;height:26px;background:#e3e3e8;margin:0 2px}.dot{width:30px!important;min-width:30px!important;height:30px!important;border:3px solid #fff;box-shadow:0 0 0 1px #d5d5da}.dot.on{box-shadow:0 0 0 2px #111}
    .sz{min-width:34px;height:34px}.sz i{display:block;border-radius:50%;background:currentColor}input.t{position:fixed;z-index:3;font-size:22px;padding:4px 8px;border:2px solid #fff;border-radius:8px;background:rgba(0,0,0,.6);color:#fff;outline:0}</style>
    <div class="bd"><div class="stage"><canvas id="base"></canvas><canvas id="ink" aria-label="Drawing area"></canvas></div>
    <div class="bar" role="toolbar" aria-label="Draw"><button id="x" aria-label="Cancel">${svg('M6 6l12 12M18 6L6 18')}</button><button id="draw" aria-label="Draw" aria-pressed="false">${svg(ICON.pen)}</button>
    <div class="grp" id="tools" hidden>${P.tools.map(t => `<button data-t="${t}" aria-label="${NAME[t] || t}">${svg(ICON[t] || ICON.pen)}</button>`).join('')}</div>
    <div class="grp" id="opts" hidden><span class="sep"></span>${P.colors.map(c => `<button class="dot" data-c="${c}" aria-label="${c}" style="background:${c}"></button>`).join('')}<span class="sep"></span>${[2, 4, 8].map(n => `<button class="sz" data-w="${n}" aria-label="Size ${n}"><i style="width:${n + 4}px;height:${n + 4}px"></i></button>`).join('')}</div>
    <button id="undo" aria-label="Undo" hidden>${svg('M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3')}</button><button id="ok" class="ok" aria-label="Done">${svg('M5 12.5l4.5 4.5L19 7.5')}</button></div></div>`;
    document.documentElement.appendChild(host);
    const $ = s => root.querySelector(s), base = $('#base'), ink = $('#ink'), img = new Image(); let tool = null, color = P.colors[0], w = P.size || 4, strokes = [], cur = null;
    const fin = v => { host.remove(); document.removeEventListener('keydown', key, true); done(v) };
    const lw = (s, k = 1) => s.w * Math.max(1, base.width / 900) * (s.t === 'highlighter' ? 4 : 1) * k;
    function paint(ctx, s) {
      ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = ctx.fillStyle = s.c; ctx.lineWidth = lw(s); const a = s.pts[0], b = s.pts[s.pts.length - 1];
      if (s.t === 'highlighter') ctx.globalAlpha = .38;
      if (s.t === 'pen' || s.t === 'highlighter') { ctx.beginPath(); ctx.moveTo(a[0], a[1]); s.pts.forEach(p => ctx.lineTo(p[0], p[1])); if (s.pts.length === 1) ctx.lineTo(a[0] + .1, a[1]); ctx.stroke() }
      else if (s.t === 'box') ctx.strokeRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      else if (s.t === 'arrow') { const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), h = lw(s) * 4; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - h * Math.cos(ang - .45), b[1] - h * Math.sin(ang - .45)); ctx.lineTo(b[0] - h * Math.cos(ang + .45), b[1] - h * Math.sin(ang + .45)); ctx.closePath(); ctx.fill() }
      else if (s.t === 'text') { ctx.font = `800 ${Math.round(lw(s, 5))}px sans-serif`; ctx.lineWidth = lw(s, .8); ctx.strokeStyle = '#000'; ctx.strokeText(s.text, a[0], a[1]); ctx.fillText(s.text, a[0], a[1]) }
      ctx.restore();
    }
    const redraw = () => { const c = ink.getContext('2d'); c.clearRect(0, 0, ink.width, ink.height); strokes.forEach(s => paint(c, s)); if (cur) paint(c, cur); $('#undo').hidden = !strokes.length };
    const pt = e => { const r = ink.getBoundingClientRect(); return [(e.clientX - r.left) * ink.width / r.width, (e.clientY - r.top) * ink.height / r.height] };
    const sync = () => { $('#draw').hidden = !!tool; $('#draw').setAttribute('aria-pressed', !!tool); $('#tools').hidden = !tool; $('#opts').hidden = !tool; ink.classList.toggle('on', !!tool); root.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === tool)); root.querySelectorAll('[data-c]').forEach(b => b.classList.toggle('on', b.dataset.c === color)); root.querySelectorAll('[data-w]').forEach(b => b.classList.toggle('on', +b.dataset.w === w)); $('#opts [data-w]').parentElement.querySelectorAll('.sz').forEach(b => b.style.display = tool === 'highlighter' ? 'none' : '') };
    $('#draw').onclick = () => { tool = tool ? null : P.tools[0]; sync() };
    root.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tool = tool === b.dataset.t ? null : b.dataset.t; sync() });
    root.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { color = b.dataset.c; sync() });
    root.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { w = +b.dataset.w; sync() });
    $('#undo').onclick = () => { strokes.pop(); redraw() };
    $('#x').onclick = () => fin(null);
    $('#ok').onclick = () => { if (!strokes.length) return fin({ drawn: '', none: true }); const c = document.createElement('canvas'); c.width = base.width; c.height = base.height; const x = c.getContext('2d'); x.drawImage(base, 0, 0); x.drawImage(ink, 0, 0); fin({ drawn: c.toDataURL('image/jpeg', .9), strokes: strokes.length }) };
    const key = e => { if (!host.isConnected) return; if (e.key === 'Escape') { e.stopPropagation(); fin(null) } else if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); strokes.pop(); redraw() } if (!/INPUT/.test((e.composedPath()[0] || {}).tagName || '')) e.stopPropagation() };
    document.addEventListener('keydown', key, true);
    ink.onpointerdown = e => {
      if (!tool) return; e.preventDefault(); ink.setPointerCapture(e.pointerId); const p = pt(e);
      if (tool === 'text') { const r = ink.getBoundingClientRect(), inp = document.createElement('input'); inp.className = 't'; inp.style.left = e.clientX + 'px'; inp.style.top = e.clientY + 'px'; root.appendChild(inp); inp.focus(); const ok = () => { if (inp.value.trim()) { strokes.push({ t: 'text', c: color, w, pts: [p], text: inp.value.trim() }); redraw() } inp.remove() }; inp.onkeydown = k => { if (k.key === 'Enter') ok(); if (k.key === 'Escape') inp.remove() }; inp.onblur = ok; return }
      cur = { t: tool, c: color, w, pts: [p] };
    };
    ink.onpointermove = e => { if (!cur) return; const p = pt(e); if (cur.t === 'pen' || cur.t === 'highlighter') cur.pts.push(p); else cur.pts[1] = p; redraw() };
    ink.onpointerup = ink.onpointercancel = () => { if (cur) { strokes.push(cur); cur = null; redraw() } };
    img.onload = () => { base.width = ink.width = img.naturalWidth; base.height = ink.height = img.naturalHeight; base.getContext('2d').drawImage(img, 0, 0); sync() }; img.onerror = () => fin(null); img.src = src;
  });
})();
