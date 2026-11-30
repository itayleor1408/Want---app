// Adds a small "Save" button to every ad on the Meta Ads Library, then a quick-notes card. Runs only on facebook.com/ads/library.
(() => {
  if (window.__researchSave) return; window.__researchSave = 1;
  const ID_RE = /(?:Library ID|מזהה ספרייה|ID ספרייה|ID de la biblioteca|Identifiant de la bibliothèque|Bibliotheks-ID)[^0-9]{0,14}(\d{10,})/i;
  const SKIP = /^(active|inactive|platforms?|see ad details|see summary details|library id|started running|sponsored|open dropdown|ad library|this ad has multiple versions|categories)/i;
  const send = m => new Promise(r => chrome.runtime.sendMessage(m, x => { void chrome.runtime.lastError; r(x) }));
  const CSS = `:host{all:initial}*{box-sizing:border-box;font:600 13px/1.3 -apple-system,Segoe UI,Roboto,sans-serif}
  .b{display:inline-flex;align-items:center;gap:6px;margin-inline-start:8px;padding:5px 10px;border-radius:14px;border:0;background:#13a068;color:#fff;font-weight:800;cursor:pointer;vertical-align:middle}.b.ok{background:#0b7a4d}.b:disabled{opacity:.6}
  .card{position:fixed;z-index:2147483647;width:300px;background:#fff;color:#111;border-radius:18px;padding:14px;box-shadow:0 18px 50px rgba(0,0,0,.28);border:1px solid #e6e6ea}
  textarea{width:100%;min-height:78px;border:0;border-radius:12px;background:#f1f1f4;padding:10px;resize:vertical;color:#111;outline:0}textarea:focus{box-shadow:0 0 0 2px #13a068}
  .row{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.chip{padding:5px 10px;border-radius:12px;background:#f1f1f4;border:0;cursor:pointer;color:#333}.chip.on{background:#111;color:#fff}
  .st button{border:0;background:none;font-size:22px;cursor:pointer;color:#c9c9cf;padding:0 2px}.st button.on{color:#f5a623}
  .top{display:flex;justify-content:space-between;align-items:center;font-weight:800;margin-bottom:8px}.x{border:0;background:#f1f1f4;border-radius:50%;width:26px;height:26px;cursor:pointer}
  input{border:0;border-radius:10px;background:#f1f1f4;padding:7px 10px;width:84px;color:#111;outline:0}.sm{color:#777;font-weight:600;font-size:12px}`;
  const cardOf = el => { let e = el; for (let i = 0; i < 14 && e && e.parentElement; i++) { e = e.parentElement; if (e.getBoundingClientRect().height > 220 && e.querySelector('img,video') && e.querySelectorAll('[data-rsx]').length <= 1) return e } return el.parentElement };
  function read(card, id) {
    const lines = card.innerText.split('\n').map(x => x.trim()).filter(Boolean), copy = lines.filter(l => l.length > 18 && !SKIP.test(l) && !ID_RE.test(l)).sort((a, b) => b.length - a.length)[0] || '';
    const page = [...card.querySelectorAll('a[href]')].find(a => { try { const u = new URL(a.href); return /facebook\.com$/.test(u.hostname.replace(/^www\./, '')) && !/^\/ads\/library/.test(u.pathname) && a.textContent.trim() } catch (e) { return false } });
    const adv = (page ? page.textContent.trim() : lines.find(l => !SKIP.test(l) && l.length < 60) || '').slice(0, 80), since = lines.find(l => /started running/i.test(l)) || '';
    return { adId: id, url: 'https://www.facebook.com/ads/library/?id=' + id, adv, title: adv ? adv + ' · ' + id.slice(-6) : 'Meta ad ' + id, text: copy.slice(0, 1500), since: since.slice(0, 80), video: !!card.querySelector('video'), page: location.href };
  }
  async function picture(card) { // the biggest picture on the card (or the video's poster), fetched by the extension
    const list = [...card.querySelectorAll('img')].map(e => ({ u: e.currentSrc || e.src, a: e.getBoundingClientRect().width * e.getBoundingClientRect().height, w: e.getBoundingClientRect().width })).filter(x => x.u && x.w >= 100);
    const v = card.querySelector('video'); if (v && v.poster) list.push({ u: v.poster, a: 1e9 }); list.sort((a, b) => b.a - a.a); if (!list.length) return '';
    const r = await send({ op: 'img', url: list[0].u }); return (r && r.shot) || '';
  }
  async function notes(host, btn, saved) { // the quick-notes card: a note, stars, tags and (for videos) the moment you mean
    const opt = await send({ op: 'options' }), tags = (opt.tags || '').split(',').map(x => x.trim()).filter(Boolean), it = saved.item, root = host.shadowRoot; root.querySelector('.card')?.remove();
    const c = document.createElement('div'); c.className = 'card'; c.innerHTML = `<div class="top"><span>Saved ✓ ${it.adv ? '' : ''}</span><button class="x" aria-label="Close">✕</button></div><textarea placeholder="What works here? Hook, offer, editing…" aria-label="Note"></textarea><div class="st" aria-label="Rating">${[1, 2, 3, 4, 5].map(n => `<button data-r="${n}" aria-label="${n}">★</button>`).join('')}</div><div class="row">${tags.map(t => `<button class="chip" data-t="${t}">${t}</button>`).join('')}</div>${it.video ? `<div class="sm">Moment <input placeholder="0:12" aria-label="Moment"> in the video</div>` : ''}`;
    root.append(c); const r = btn.getBoundingClientRect(); c.style.left = Math.max(8, Math.min(innerWidth - 316, r.left)) + 'px'; c.style.top = Math.max(8, Math.min(innerHeight - 330, r.bottom + 8)) + 'px';
    const ta = c.querySelector('textarea'); ta.value = it.note || ''; ta.focus(); let tm; const push = p => send({ op: 'update', id: it.id, patch: p });
    const paint = () => { c.querySelectorAll('.st button').forEach(b => b.classList.toggle('on', +b.dataset.r <= (it.rating || 0))); c.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', (it.tags || []).includes(b.dataset.t))) }; paint();
    ta.oninput = () => { it.note = ta.value; clearTimeout(tm); tm = setTimeout(() => push({ note: it.note }), 300) };
    c.querySelectorAll('.st button').forEach(b => b.onclick = () => { it.rating = it.rating === +b.dataset.r ? 0 : +b.dataset.r; paint(); push({ rating: it.rating }) });
    c.querySelectorAll('.chip').forEach(b => b.onclick = () => { const t = b.dataset.t; it.tags = (it.tags || []).includes(t) ? it.tags.filter(x => x !== t) : [...(it.tags || []), t]; paint(); push({ tags: it.tags }) });
    const ti = c.querySelector('input'); if (ti) ti.onchange = () => { const p = ti.value.trim().split(':').map(Number); const s = p.some(isNaN) || !ti.value.trim() ? null : p.reduce((a, n) => a * 60 + n, 0); push({ ts: s }) };
    c.querySelector('.x').onclick = () => c.remove(); c.addEventListener('keydown', e => { if (e.key === 'Escape') c.remove(); e.stopPropagation() }, true);
  }
  function addButton(el, id) {
    const host = document.createElement('span'); host.style.cssText = 'display:inline-block'; el.appendChild(host); const root = host.attachShadow({ mode: 'open' }); root.innerHTML = `<style>${CSS}</style><button class="b" title="Save this ad to Research">＋ Research</button>`; const btn = root.querySelector('.b'); let saved = null;
    btn.onclick = async e => {
      e.stopPropagation(); e.preventDefault(); if (saved) return notes(host, btn, saved);
      btn.disabled = true; btn.textContent = 'Saving…'; const card = cardOf(el), item = read(card, id); try { item.shot = await picture(card) } catch (err) { item.shot = '' }
      const res = await send({ op: 'save', item }); btn.disabled = false; if (!res || res.error) { btn.textContent = '! Retry'; return }
      saved = res; btn.classList.add('ok'); btn.textContent = res.dup ? '✓ Already saved' : '✓ Saved'; notes(host, btn, res);
    };
  }
  let busy = 0; const scan = () => { busy = 0; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const m = ID_RE.exec(n.nodeValue); if (m && n.parentElement && !n.parentElement.dataset.rsx) { n.parentElement.dataset.rsx = 1; addButton(n.parentElement, m[1]) } } };
  new MutationObserver(() => { if (!busy) { busy = 1; setTimeout(scan, 400) } }).observe(document.body, { childList: true, subtree: true }); scan();
})();
