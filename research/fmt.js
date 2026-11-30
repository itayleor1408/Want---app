// Research: formats. One document model, many renderers (HTML, Markdown, DOCX, text), plus ZIP, CSV, EDL, moodboard.
const enc = new TextEncoder(), dec = new TextDecoder();
const u8 = s => enc.encode(s);

/* ---------- ZIP (store only, so any tool opens it) and a reader that also handles deflate ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0 };
function zipFiles(files) { // files: [{name, data: Uint8Array|string}]
  const parts = [], cen = []; let off = 0;
  const w16 = (a, n) => a.push(n & 255, n >> 8 & 255), w32 = (a, n) => a.push(n & 255, n >> 8 & 255, n >> 16 & 255, n >> 24 & 255);
  for (const f of files) {
    const d = typeof f.data === 'string' ? u8(f.data) : f.data, nm = u8(f.name), crc = crc32(d), h = [];
    w32(h, 0x04034b50); w16(h, 20); w16(h, 0x0800); w16(h, 0); w16(h, 0); w16(h, 0x21); w32(h, crc); w32(h, d.length); w32(h, d.length); w16(h, nm.length); w16(h, 0);
    parts.push(new Uint8Array(h), nm, d);
    const c = []; w32(c, 0x02014b50); w16(c, 20); w16(c, 20); w16(c, 0x0800); w16(c, 0); w16(c, 0); w16(c, 0x21); w32(c, crc); w32(c, d.length); w32(c, d.length); w16(c, nm.length); w16(c, 0); w16(c, 0); w16(c, 0); w16(c, 0); w32(c, 0); w32(c, off);
    cen.push(new Uint8Array(c), nm); off += h.length + nm.length + d.length;
  }
  let cs = 0; for (const c of cen) cs += c.length; const e = []; w32(e, 0x06054b50); w16(e, 0); w16(e, 0); w16(e, files.length); w16(e, files.length); w32(e, cs); w32(e, off); w16(e, 0);
  return new Blob([...parts, ...cen, new Uint8Array(e)], { type: 'application/zip' });
}
async function unzip(buf) { // → [{name, data}]
  const b = new Uint8Array(buf), v = new DataView(buf); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Not a ZIP file'); const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true); const out = [];
  for (let i = 0; i < n; i++) {
    const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true), name = dec.decode(b.subarray(p + 46, p + 46 + nl));
    const ln = v.getUint16(lo + 26, true), lx = v.getUint16(lo + 28, true), s = lo + 30 + ln + lx; let data = b.subarray(s, s + cs);
    if (m === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); else if (m !== 0) throw new Error('Unsupported ZIP method');
    if (!name.endsWith('/')) out.push({ name, data }); p += 46 + nl + xl + cl;
  }
  return out;
}

/* ---------- images for exports ---------- */
async function scaleImg(blob, max) {
  let bmp; try { bmp = await createImageBitmap(blob) } catch (e) { return null }
  const sc = max && Math.max(bmp.width, bmp.height) > max ? max / Math.max(bmp.width, bmp.height) : 1;
  if (sc === 1 && /jpe?g|png/.test(blob.type)) return { bytes: new Uint8Array(await blobBuf(blob)), w: bmp.width, h: bmp.height, mime: blob.type, ext: /png/.test(blob.type) ? 'png' : 'jpg' };
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .86)); return { bytes: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height, mime: 'image/jpeg', ext: 'jpg' };
}

/* ---------- the document model ---------- */
const itemFacts = it => [['Advertiser', it.adv], ['Ad ID', it.adId], ['Duration', it.dur ? fmtT(it.dur) : ''], ['Hook', it.hook], ['CTA', it.cta], ['Offer', it.offer], ['Format', it.format], ['Editing style', it.style], ['Rating', it.rating ? '★'.repeat(it.rating) : '']].filter(f => f[1]);
const withTime = (u, s) => { try { const x = new URL(u); if (/youtu/.test(x.hostname)) { x.searchParams.set('t', Math.round(s) + 's'); return x.href } if (/vimeo/.test(x.hostname)) return u.split('#')[0] + '#t=' + Math.round(s) + 's' } catch (e) { } return u };
async function buildModel(pid, o = {}) {
  const P = proj(pid) || { name: 'Research', objective: '' }, T = o.tpl ? (typeof o.tpl === 'string' ? tpl(o.tpl) : o.tpl) : tpl(cfg('template', { pid }));
  const roles = o.roles || T.roles, imgMax = +(o.imgMax ?? cfg('imgMax', { pid })), shots = o.shots !== 0;
  const its = (o.items || itemsOf(pid)).filter(i => o.priv || !i.priv).slice().sort((a, b) => a.created - b.created);
  const imgs = {}, byRole = {}, C = cats();
  for (const i of its) { const r = C.find(c => c.id === i.type)?.role || 'notes'; (byRole[r] = byRole[r] || []).push(i) }
  async function pics(i) { const out = []; if (!shots) return out; for (const id of i.media) { if (imgs[id] === undefined) { const m = await mediaOf(id); imgs[id] = m && /^image\//.test(m.type) ? await scaleImg(m.blob, imgMax) : null; if (imgs[id]) imgs[id].id = id } if (imgs[id]) out.push(imgs[id]) } return out }
  const link = i => o.links !== 0 ? i.url : '';
  const obs = async i => ({ k: 'obs', title: i.title || hostOf(i.url) || catName(catOf(i.type)), href: link(i), ts: o.ts !== 0 && i.ts != null ? i.ts : null, imgs: await pics(i), facts: itemFacts(i), text: i.text, tags: i.tags });
  const secs = [];
  for (const r of roles) {
    if (r === 'conclusions' && o.concl === 0) continue; const L = byRole[r] || [], bl = [], title = t(ROLE_NAME[r]);
    if (r === 'objectives') { if (P.objective) bl.push({ k: 'p', t: P.objective }) }
    else if (r === 'summary') { const c = {}; its.forEach(i => { const n = catName(catOf(i.type)); c[n] = (c[n] || 0) + 1 }); bl.push({ k: 'ul', items: [{ t: its.length + ' ' + t('items') }, ...Object.entries(c).map(([n, v]) => ({ t: n + ': ' + v }))] }); const top = its.filter(i => i.rating >= 4); if (top.length) bl.push({ k: 'ul', items: top.slice(0, 5).map(i => ({ t: '★'.repeat(i.rating) + ' ' + (i.title || hostOf(i.url)), href: link(i) })) }) }
    else if (r === 'comparison') { const ads = byRole.ads || []; if (ads.length > 1) bl.push({ k: 'table', head: [t('Advertiser'), t('Hook'), t('CTA'), t('Offer'), t('Format'), t('Rating')], rows: ads.map(i => [{ t: i.adv || i.title, href: link(i) }, { t: i.hook }, { t: i.cta }, { t: i.offer }, { t: i.format }, { t: i.rating ? '★'.repeat(i.rating) : '' }]) }) }
    else if (r === 'timestamps') { const L2 = its.filter(i => i.ts != null).sort((a, b) => (a.adv || '').localeCompare(b.adv || '') || a.ts - b.ts); if (L2.length && o.ts !== 0) bl.push({ k: 'table', head: [t('Timestamp'), t('Notes'), t('Advertiser')], rows: L2.map(i => [{ t: fmtT(i.ts), href: i.url ? withTime(i.url, i.ts) : '' }, { t: [i.title, i.text].filter(Boolean).join(': ') }, { t: i.adv || hostOf(i.url) }]) }) }
    else if (r === 'sources') { const seen = new Set(), U = its.filter(i => i.url && !seen.has(i.url) && seen.add(i.url)); if (U.length) bl.push({ k: 'ul', items: U.map(i => ({ t: (i.title || hostOf(i.url)) + ' (' + hostOf(i.url) + ')', href: i.url })) }) }
    else if (r === 'actions') { if (L.length) bl.push({ k: 'check', items: L.map(i => ({ t: i.title || i.text, done: i.status === 'done' })) }) }
    else if (T.gallery && r === 'shots') { const g = []; for (const i of its) for (const im of await pics(i)) g.push({ img: im, cap: i.title }); if (g.length) bl.push({ k: 'grid', imgs: g }) }
    else for (const i of L) bl.push(await obs(i));
    if (bl.length) secs.push({ id: r, title, blocks: bl });
  }
  return { title: o.title || P.name, subtitle: T.name + ' · ' + day(), cover: !!T.cover, accent: (ACCENTS[cfg('accent', { pid })] || ACCENTS.green)[0], sections: secs, count: its.length, imgs: Object.values(imgs).filter(Boolean) };
}
const imgName = (im, i) => 'media/' + (im.id || i) + '.' + im.ext;
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s) };

function toHtml(m, o = {}) {
  const src = im => o.paths ? imgName(im) : 'data:' + im.mime + ';base64,' + b64(im.bytes), a = m.accent;
  const lk = (tx, h) => h ? `<a href="${esc(h)}">${esc(tx)}</a>` : esc(tx);
  const blk = b => b.k === 'p' ? `<p>${esc(b.t)}</p>` : b.k === 'ul' ? `<ul>${b.items.map(i => `<li>${lk(i.t, i.href)}</li>`).join('')}</ul>` : b.k === 'check' ? `<ul class="ck">${b.items.map(i => `<li>${i.done ? '☑' : '☐'} ${esc(i.t)}</li>`).join('')}</ul>`
    : b.k === 'table' ? `<table><tr>${b.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${b.rows.map(r => `<tr>${r.map(c => `<td>${lk(c.t, c.href)}</td>`).join('')}</tr>`).join('')}</table>`
      : b.k === 'grid' ? `<div class="g">${b.imgs.map(g => `<figure><img src="${src(g.img)}" alt=""><figcaption>${esc(g.cap)}</figcaption></figure>`).join('')}</div>`
        : `<div class="o">${b.imgs.length ? `<div class="oi">${b.imgs.map(im => `<img src="${src(im)}" alt="">`).join('')}</div>` : ''}<div class="ot"><h3>${esc(b.title)}${b.ts != null ? ` <span class="ts">${fmtT(b.ts)}</span>` : ''}</h3>${b.facts.map(f => `<div class="f"><b>${esc(t(f[0]))}</b> ${esc(f[1])}</div>`).join('')}${b.text ? `<p>${esc(b.text).replace(/\n/g, '<br>')}</p>` : ''}${b.href ? `<p><a href="${esc(b.href)}">${esc(hostOf(b.href) || b.href)}</a></p>` : ''}${b.tags && b.tags.length ? `<p class="tg">${b.tags.map(x => '#' + esc(x)).join(' ')}</p>` : ''}</div></div>`;
  return `<!doctype html><html lang="${LANG}" dir="${LANG === 'he' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.title)}</title><style>
body{font:16px/1.5 -apple-system,"SF Pro Text",Inter,system-ui,sans-serif;color:#17171a;max-width:820px;margin:0 auto;padding:${m.cover ? '120px' : '48px'} 24px}h1{font-size:40px;letter-spacing:-.03em;margin:0 0 6px}.sub{color:#8a8a91;margin:0 0 36px}h2{font-size:22px;margin:40px 0 14px;padding-bottom:8px;border-bottom:2px solid ${a}}h3{font-size:17px;margin:0 0 6px}a{color:${a}}
.o{display:flex;gap:18px;margin:0 0 18px;padding:16px;border:1px solid #ebebef;border-radius:14px;break-inside:avoid}.oi{flex:0 0 38%}.oi img{width:100%;border-radius:10px;margin:0 0 8px;display:block}.ot{flex:1;min-width:0}.f{font-size:14px}.f b{color:#8a8a91;font-weight:700;margin-inline-end:6px}.ts{font-size:13px;color:${a};font-variant-numeric:tabular-nums}.tg{color:#8a8a91;font-size:13px}
table{border-collapse:collapse;width:100%;font-size:14px}th{text-align:start;background:#f4f4f6;padding:8px 10px}td{padding:8px 10px;border-top:1px solid #ebebef;vertical-align:top}.ck{list-style:none;padding:0}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}figure{margin:0}figure img{width:100%;border-radius:8px}figcaption{font-size:12px;color:#8a8a91}@media(max-width:600px){.o{flex-direction:column}.g{grid-template-columns:repeat(2,1fr)}}@media print{body{padding:0}}
</style></head><body><h1>${esc(m.title)}</h1><p class="sub">${esc(m.subtitle)}</p>${m.sections.map(s => `<h2>${esc(s.title)}</h2>${s.blocks.map(blk).join('')}`).join('')}</body></html>`;
}
function toMd(m, o = {}) {
  const L = [`# ${m.title}`, '', `_${m.subtitle}_`, ''], lk = (x, h) => h ? `[${x}](${h})` : x, cell = x => String(x || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  for (const s of m.sections) {
    L.push(`## ${s.title}`, '');
    for (const b of s.blocks) {
      if (b.k === 'p') L.push(b.t, ''); else if (b.k === 'ul') L.push(...b.items.map(i => '- ' + lk(i.t, i.href)), ''); else if (b.k === 'check') L.push(...b.items.map(i => `- [${i.done ? 'x' : ' '}] ${i.t}`), '');
      else if (b.k === 'table') L.push('| ' + b.head.join(' | ') + ' |', '|' + b.head.map(() => '---').join('|') + '|', ...b.rows.map(r => '| ' + r.map(c => cell(lk(c.t, c.href))).join(' | ') + ' |'), '');
      else if (b.k === 'grid') { if (o.paths) L.push(...b.imgs.map(g => `![${g.cap || ''}](${imgName(g.img)})`), '') }
      else { L.push(`### ${b.title}${b.ts != null ? ' · ' + fmtT(b.ts) : ''}`, ''); if (o.paths) L.push(...b.imgs.map(im => `![](${imgName(im)})`), ''); L.push(...b.facts.map(f => `- **${t(f[0])}:** ${f[1]}`)); if (b.facts.length) L.push(''); if (b.text) L.push(b.text, ''); if (b.href) L.push(lk(hostOf(b.href) || b.href, b.href), ''); if (b.tags && b.tags.length) L.push(b.tags.map(x => '#' + x).join(' '), '') }
    }
  }
  return L.join('\n');
}
const toText = m => toMd(m).replace(/^#+ /gm, '').replace(/\[([^\]]*)\]\(([^)]*)\)/g, '$1 ($2)').replace(/\*\*/g, '').replace(/^_|_$/gm, '');

/* ---------- DOCX: real Word XML, opens in Word, Pages and Google Docs ---------- */
const X = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
function toDocx(m) {
  const rels = [], media = []; let rid = 10, imgN = 0; const rtl = LANG === 'he', ac = m.accent.slice(1);
  const run = (tx, o = {}) => `<w:r><w:rPr>${o.href ? '<w:rStyle w:val="Hyperlink"/>' : ''}${o.b ? '<w:b/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}${o.sz ? `<w:sz w:val="${o.sz}"/>` : ''}${rtl ? '<w:rtl/>' : ''}</w:rPr><w:t xml:space="preserve">${X(tx)}</w:t></w:r>`;
  const hl = (tx, h, o) => { if (!/^https?:|^mailto:/.test(h || '')) return run(tx, o); const id = 'rId' + (++rid); rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${X(h)}" TargetMode="External"/>`); return `<w:hyperlink r:id="${id}">${run(tx, Object.assign({ href: 1 }, o))}</w:hyperlink>` };
  const P = (inner, o = {}) => `<w:p><w:pPr>${o.style ? `<w:pStyle w:val="${o.style}"/>` : ''}${rtl ? '<w:bidi/>' : ''}${o.keep ? '<w:keepNext/>' : ''}${o.sp != null ? `<w:spacing w:after="${o.sp}"/>` : ''}${o.ind ? `<w:ind w:start="${o.ind}"/>` : ''}</w:pPr>${inner}</w:p>`;
  const pic = (im, wIn) => { const id = 'rId' + (++rid), n = ++imgN, nm = 'image' + n + '.' + im.ext; media.push({ name: 'word/media/' + nm, data: im.bytes }); rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${nm}"/>`); const cx = Math.round(wIn * 914400), cy = Math.round(cx * im.h / im.w); return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Picture ${n}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="${nm}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"/></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>` };
  const bord = c => `<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(s => `<w:${s} w:val="single" w:sz="4" w:color="${c}"/>`).join('')}</w:tblBorders>`;
  const cell = (inner, w, fill) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${fill ? `<w:shd w:val="clear" w:fill="${fill}"/>` : ''}<w:tcMar><w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:start w:w="110" w:type="dxa"/><w:end w:w="110" w:type="dxa"/></w:tcMar></w:tcPr>${inner || P('')}</w:tc>`;
  const tbl = (rows, widths, b) => `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, x) => a + x, 0)}" w:type="dxa"/>${rtl ? '<w:bidiVisual/>' : ''}${bord(b || 'E4E4E8')}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${widths.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows.join('')}</w:tbl>${P('', { sp: 120 })}`;
  const body = [P(run(m.title), { style: 'Title' }), P(run(m.subtitle), { style: 'Subtitle' })];
  for (const s of m.sections) {
    body.push(P(run(s.title), { style: 'Heading1', keep: 1 }));
    for (const b of s.blocks) {
      if (b.k === 'p') body.push(P(run(b.t))); else if (b.k === 'ul') b.items.forEach(i => body.push(P(run('•  ') + hl(i.t, i.href), { ind: 360, sp: 60 }))); else if (b.k === 'check') b.items.forEach(i => body.push(P(run((i.done ? '☑  ' : '☐  ') + i.t), { ind: 360, sp: 60 })));
      else if (b.k === 'table') { const w = Math.floor(9360 / b.head.length); body.push(tbl([`<w:tr>${b.head.map(h => cell(P(run(h, { b: 1, sz: 20 })), w, 'F4F4F6')).join('')}</w:tr>`, ...b.rows.map(r => `<w:tr>${r.map(c => cell(P(hl(c.t || '', c.href, { sz: 20 })), w)).join('')}</w:tr>`)], b.head.map(() => w))) }
      else if (b.k === 'grid') { const rows = []; for (let i = 0; i < b.imgs.length; i += 3) { const ch = b.imgs.slice(i, i + 3); while (ch.length < 3) ch.push(null); rows.push(`<w:tr>${ch.map(g => cell(g ? P(pic(g.img, 1.9)) + P(run(g.cap || '', { sz: 16, color: '8A8A91' })) : '', 3120)).join('')}</w:tr>`) } body.push(tbl(rows, [3120, 3120, 3120], 'FFFFFF')) }
      else {
        const txt = [P(run(b.title, { b: 1, sz: 26 }) + (b.ts != null ? run('   ' + fmtT(b.ts), { color: ac, sz: 20 }) : ''), { sp: 60 }), ...b.facts.map(f => P(run(t(f[0]) + '  ', { b: 1, sz: 19, color: '8A8A91' }) + run(f[1], { sz: 20 }), { sp: 20 }))];
        if (b.text) b.text.split('\n').forEach(l => txt.push(P(run(l), { sp: 60 }))); if (b.href) txt.push(P(hl(hostOf(b.href) || b.href, b.href))); if (b.tags && b.tags.length) txt.push(P(run(b.tags.map(x => '#' + x).join(' '), { sz: 18, color: '8A8A91' })));
        body.push(b.imgs.length ? tbl([`<w:tr>${cell(b.imgs.map(im => P(pic(im, 2.4))).join(''), 3700)}${cell(txt.join(''), 5660)}</w:tr>`], [3700, 5660]) : tbl([`<w:tr>${cell(txt.join(''), 9360, 'FAFAFB')}</w:tr>`], [9360]));
      }
    }
  }
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
  const sty = (id, nm, sz, o = {}) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nm}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:spacing w:before="${o.before || 0}" w:after="${o.after || 120}"/>${o.line ? `<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="4" w:color="${ac}"/></w:pBdr>` : ''}</w:pPr><w:rPr>${o.nob ? '' : '<w:b/>'}<w:color w:val="${o.color || '17171A'}"/><w:sz w:val="${sz}"/></w:rPr></w:style>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Arial"/><w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${sty('Title', 'Title', 56, { after: 60 })}${sty('Subtitle', 'Subtitle', 22, { color: '8A8A91', after: 400, nob: 1 })}${sty('Heading1', 'heading 1', 34, { before: 480, after: 200, line: 1 })}<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="${ac}"/><w:u w:val="single"/></w:rPr></w:style></w:styles>`;
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1273" w:bottom="1134" w:left="1273" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const files = [{ name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>` },
  { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>` },
  { name: 'word/_rels/document.xml.rels', data: `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${rels.join('')}</Relationships>` },
  { name: 'word/styles.xml', data: styles }, { name: 'word/document.xml', data: doc }, ...media];
  return new Blob([zipFiles(files)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

/* ---------- spreadsheets, editor markers, moodboard, reference package ---------- */
const csvCell = v => { v = String(v ?? ''); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v };
const csvOf = rows => '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
const colVal = (c, i) => ({ advertiser: i.adv, link: i.url, adId: i.adId, dur: i.dur ? fmtT(i.dur) : '', hook: i.hook, cta: i.cta, offer: i.offer, format: i.format, style: i.style, notes: [i.title, i.text].filter(Boolean).join(': '), tags: (i.tags || []).join('; '), rating: i.rating || '', captured: day(i.created), status: i.status }[c]);
function sheetRows(items, pid) { const cols = cfg('sheetCols', { pid }); return [cols.map(c => t(COL_NAME[c])), ...items.map(i => cols.map(c => colVal(c, i)))] }
function parseCsv(txt) { txt = txt.replace(/^﻿/, ''); const rows = []; let r = [], c = '', q = false; for (let i = 0; i < txt.length; i++) { const ch = txt[i]; if (q) { if (ch === '"') { if (txt[i + 1] === '"') { c += '"'; i++ } else q = false } else c += ch } else if (ch === '"') q = true; else if (ch === ',') { r.push(c); c = '' } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; r.push(c); c = ''; rows.push(r); r = [] } else c += ch } if (c || r.length) { r.push(c); rows.push(r) } return rows.filter(r => r.some(x => x.trim())) }
const ALIAS = { adv: ['advertiser', 'brand', 'page', 'מפרסם'], url: ['source link', 'advertisement link', 'link', 'url', 'ad link', 'קישור מקור'], adId: ['ad id', 'advertisement id', 'id', 'library id'], dur: ['duration', 'video duration', 'length'], hook: ['hook'], cta: ['cta', 'call to action'], offer: ['offer'], format: ['format', 'creative format'], style: ['editing style', 'style'], text: ['notes', 'research notes', 'note', 'description'], tags: ['tags', 'labels'], rating: ['rating', 'personal rating', 'stars'], status: ['status', 'research status'], title: ['title', 'name', 'headline'] };
const ALIAS_EN = { adv: 'Advertiser', url: 'Source link', adId: 'Ad ID', dur: 'Duration', hook: 'Hook', cta: 'CTA', offer: 'Offer', format: 'Format', style: 'Editing style', text: 'Notes', tags: 'Tags', rating: 'Rating', status: 'Status', title: 'Title' };
function rowsToItems(rows) { const h = rows[0].map(x => x.trim().toLowerCase()), map = {}; for (const [k, al] of Object.entries(ALIAS)) { const he = (HE[ALIAS_EN[k]] || '').toLowerCase(); const ix = h.findIndex(x => al.includes(x) || (he && x === he)); if (ix >= 0) map[k] = ix } return rows.slice(1).map(r => { const o = {}; for (const k in map) o[k] = (r[map[k]] || '').trim(); return { type: 'ad', title: o.title || o.adv || hostOf(o.url), text: o.text || '', url: o.url || '', adv: o.adv || '', adId: o.adId || '', dur: parseT(o.dur) || 0, hook: o.hook || '', cta: o.cta || '', offer: o.offer || '', format: o.format || '', style: o.style || '', tags: splitTags((o.tags || '').replace(/;/g, ',')), rating: Math.min(5, +o.rating || 0), status: ['new', 'reviewing', 'done'].includes(o.status) ? o.status : 'new' } }).filter(x => x.title || x.url) }
const tc = (s, fps) => { s = Math.max(0, s) + 3600; const n = Math.floor(s), f = Math.min(fps - 1, Math.round((s - n) * fps)); return [n / 3600 | 0, n % 3600 / 60 | 0, n % 60, f].map(x => String(x).padStart(2, '0')).join(':') };
function edl(items, title, fps) { // CMX3600 markers: DaVinci Resolve reads them (Timeline > Markers > Import from EDL). The timeline starts at 01:00:00:00.
  const L = ['TITLE: ' + slug(title), 'FCM: NON-DROP FRAME', ''], list = items.filter(i => i.ts != null).sort((a, b) => a.ts - b.ts);
  list.forEach((i, n) => { const a = tc(i.ts, fps), b = tc(i.ts + 1 / fps, fps); L.push(`${String(n + 1).padStart(3, '0')}  001      V     C        ${a} ${b} ${a} ${b}`, ` |C:ResolveColorBlue |M:${(i.title || i.text || 'Marker').replace(/\|/g, '/').slice(0, 120)} |D:1`, '') });
  return L.join('\n');
}
const markerRows = (items, fps) => [['Marker Name', 'Description', 'In (timecode, timeline starts 01:00:00:00)', 'Seconds', 'Source'], ...items.filter(i => i.ts != null).sort((a, b) => a.ts - b.ts).map(i => [i.title || 'Marker', i.text, tc(i.ts, fps), i.ts, i.url])];
const shotRows = items => [['#', 'Image', 'Timestamp', 'Advertiser', 'Observation', 'Editing note', 'Source'], ...items.filter(i => i.type === 'shot' || i.type === 'ad' || i.ts != null).map((i, n) => [n + 1, i.media.length ? 'media/' + i.media[0] : '', i.ts != null ? fmtT(i.ts) : '', i.adv, i.title, [i.style, i.text].filter(Boolean).join(': '), i.url])];
async function refPackage(pid, items, o = {}) {
  const m = await buildModel(pid, Object.assign({}, o, { items, tpl: 'editing' })), files = [], fps = +cfg('fps', { pid }) || 24;
  for (const im of m.imgs) files.push({ name: imgName(im), data: im.bytes });
  files.push({ name: 'reference.md', data: toMd(m, { paths: 1 }) }, { name: 'reference.html', data: toHtml(m, { paths: 1 }) }, { name: 'shot-list.csv', data: csvOf(shotRows(items)) }, { name: 'markers.edl', data: edl(items, proj(pid)?.name || 'Research', fps) }, { name: 'markers.csv', data: csvOf(markerRows(items, fps)) });
  return zipFiles(files);
}

/* ---------- the open archive: everything the user owns, readable without Research (see docs/research-format.md) ---------- */
async function archive(pids, o = {}) {
  const files = [], out = { format: 'research-archive', v: 1, exported: o.stable ? undefined : new Date().toISOString(), projects: [], items: [], media: [], settings: JSON.parse(exportCfg()) };
  for (const pid of pids) {
    out.projects.push(Object.assign({}, proj(pid))); const its = itemsOf(pid).filter(i => o.priv !== false || !i.priv);
    for (const it of its) { out.items.push(it); for (const id of it.media) { if (out.media.some(x => x.id === id)) continue; const m = await mediaOf(id); if (!m) continue; const path = 'media/' + id + '-' + slug(m.name); out.media.push({ id, name: m.name, type: m.type, pid, path }); files.push({ name: path, data: new Uint8Array(await blobBuf(m.blob)) }) } }
  }
  files.unshift({ name: 'research.json', data: JSON.stringify(out, null, 1) }, { name: 'README.txt', data: 'Research archive v1. research.json holds projects, items and settings; media/ holds the files. Format: docs/research-format.md' });
  return zipFiles(files);
}
async function restoreArchive(buf) {
  const F = await unzip(buf), J = F.find(f => f.name === 'research.json'); if (!J) throw new Error('No research.json in this file'); const o = JSON.parse(dec.decode(J.data)); if (o.format !== 'research-archive') throw new Error('Not a Research archive');
  const byPath = Object.fromEntries(F.map(f => [f.name, f.data])); let n = 0;
  for (const m of o.media) { const d = byPath[m.path]; if (d && !(await mediaOf(m.id))) await DB.put('media', { id: m.id, pid: m.pid, name: m.name, type: m.type, size: d.length, blob: new Blob([d], { type: m.type }), created: Date.now() }) }
  for (const p of o.projects) { const i = S.projects.findIndex(x => x.id === p.id); if (i >= 0) S.projects[i] = p; else S.projects.push(p); await DB.put('projects', p) }
  for (const it of o.items) { const i = S.items.findIndex(x => x.id === it.id); if (i >= 0) { if ((S.items[i].updated || 0) >= (it.updated || 0)) continue; S.items[i] = it } else S.items.push(it); await DB.put('items', it); n++ }
  return { projects: o.projects.length, items: n };
}
