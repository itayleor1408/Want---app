// Research: start-up, global events, paste and drop, links from Shortcuts, due automations.
document.addEventListener('click', e => { const a = e.target.closest('[data-a]'); if (a && ACT[a.dataset.a]) ACT[a.dataset.a](a, e) });
document.addEventListener('click', e => { const b = e.target.closest('.seg button[data-a]'); if (b) { b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); segFix(b.parentNode) } });
const anyProject = async () => needProj() || await newProject(t('New project'));
let dragN = 0; const dz = () => $('.drop');
addEventListener('dragenter', e => { if ([...(e.dataTransfer?.types || [])].some(x => x === 'Files' || x === 'text/uri-list')) { dragN++; dz().classList.add('o') } });
addEventListener('dragleave', () => { if (--dragN <= 0) { dragN = 0; dz().classList.remove('o') } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', async e => {
  e.preventDefault(); dragN = 0; dz().classList.remove('o'); const dt = e.dataTransfer, p = await anyProject();
  await guard(async () => { let n = 0; if (dt.files.length) n += (await importFiles([...dt.files], p.id)).n; else { const u = dt.getData('text/uri-list') || dt.getData('text/plain'); if (u && await importText(p.id, u.split('\n')[0])) n++ } S.view = { n: 'project', pid: p.id }; render(); toast(t('Added') + ' ' + n) });
});
document.addEventListener('paste', async e => {
  const imgs = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/')), inField = /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
  if (imgs.length && cfg('pasteImages')) { e.preventDefault(); const p = await anyProject(); await guard(async () => { if (CUR && item(CUR)) { const it = item(CUR); for (const f of imgs) it.media.push((await addMedia(it.pid, f, f.name || 'pasted.png')).id); await saveItem(it); sheets.slice().forEach(s => s.close()); openItem(it.id); toast('Added') } else { const r = await importFiles(imgs, p.id); S.view = { n: 'project', pid: p.id }; render(); toast(t('Added') + ' ' + r.n) } }); return }
  if (!inField && !sheets.length) { const tx = e.clipboardData?.getData('text'); if (tx) { const p = await anyProject(); const it = await importText(p.id, tx); if (it) { S.view = { n: 'project', pid: p.id }; render(); toast('Added') } } }
});
function checkBanners() {
  S.banner = []; const due = dueRules(), nonG = due.filter(r => !needsGoogle(r)), g = due.filter(needsGoogle), bk = backupDue();
  if (googleOn()) { (async () => { for (const r of [...g, ...nonG]) await runRule(r); if (bk) for (const p of S.projects.filter(x => x.status === 'active' && !x.nobackup)) await driveBackup(p.id).catch(() => { }); })() }
  else if (due.length || (S.pending || []).length || bk) S.banner.push({ msg: due.length + ((S.pending || []).length) ? t('Automations') + ': ' + (due.length + (S.pending || []).length) : t('Backup'), btn: 'Run', a: 'rundue' });
  if (S.view.n === 'home') render();
}
ACT.rundue = () => guard(async () => { const need = dueRules().some(needsGoogle) || (S.pending || []).length || backupDue(); if (need && !googleOn()) await G.connect(); for (const r of dueRules()) await runRule(r); const pend = S.pending || []; S.pending = []; for (const x of pend) await runRule(x.r, x.ctx); if (backupDue()) for (const p of S.projects.filter(x => x.status === 'active' && !x.nobackup)) await driveBackup(p.id); S.banner = []; render(); toast('Sent') });
async function handleParams() {
  const q = new URLSearchParams(location.search); if (![...q.keys()].length) return; const clean = () => history.replaceState(null, '', location.pathname);
  if (q.get('save') === 'ad' && q.get('url')) { clean(); await guard(async () => { const r = await saveAd({ url: q.get('url'), adId: q.get('adid'), title: q.get('title'), text: q.get('text'), note: q.get('note'), rating: q.get('rating'), tags: q.get('tags'), adv: q.get('adv'), since: q.get('since'), ts: q.get('ts') }); S.view = { n: 'project', pid: r.p.id }; S.active = r.p.id; saveMeta('active', r.p.id); render(); if (r.dup) toast(t('Already saved') + ': ' + (r.item.title || '')); else toast(t('Saved to') + ' ' + r.p.name, async () => { await delItem(r.item); render() }) }); return }
  const text = [q.get('url'), q.get('add'), q.get('text')].filter(Boolean).join(' ').trim(), p = (q.get('open') === 'active' || q.has('session') || q.has('voice')) ? activeP() : null;
  if (text) { const pp = await anyProject(), it = await importText(pp.id, text); if (it && q.get('type') && DEF_CATS.some(c => c.id === q.get('type'))) { it.type = q.get('type'); await saveItem(it) } S.view = { n: 'project', pid: pp.id }; render(); toast('Added') }
  else if (p) { S.view = { n: 'project', pid: p.id }; render(); if (q.has('voice')) recordSheet(p) }
  else if (q.has('paste')) { const pp = await anyProject(); S.view = { n: 'project', pid: pp.id }; render(); const s = sheet(`<div class="shd">${t('Paste')}</div><p class="sub" style="text-align:center">${esc(pp.name)}</p><div class="trio"><button class="ib p" style="width:76px;height:76px" data-go aria-label="${t('Paste')}">${ic('clip', 30)}</button></div>`); s.el.querySelector('[data-go]').onclick = () => { s.close(); pasteClip(pp) } }
  else if (q.get('export') === 'today') { const its = S.items.filter(i => day(i.created) === day() && !i.priv); if (!its.length) toast('Nothing here yet'); else { const pid = its[0].pid; S.view = { n: 'project', pid }; render(); sheet(`<div class="shd">${t("Export today's research")}</div><p class="sub" style="text-align:center">${its.length} ${t('items')}</p><div class="trio"><button class="ib p" style="width:76px;height:76px" data-go aria-label="${t('Share')}">${ic('share', 30)}</button></div>`).el.querySelector('[data-go]').onclick = e => { sheets.forEach(s => s.close()); openShare({ scope: 'items', pid, items: its }, { anchor: e.currentTarget }) } } }
  clean();
}
async function pullInbox() { const r = await importInbox(); if (r && r.total) { if (S.view.n === 'project' || S.view.n === 'home') { if (S.view.n === 'home') S.view = { n: 'project', pid: r.p.id }; render() } toast(t('Saved from Chrome') + ': ' + r.total) } }
(async () => {
  await loadAll(); applyEnv();
  if (!S.cfg.global.lang && !S.dev.lang && /^he/i.test(navigator.language)) { S.dev.lang = 'he'; devSave(); applyEnv() }
  if (!S.active || !proj(S.active)) S.active = S.projects[0]?.id || ''; render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });
  await handleParams(); checkBanners(); extStatus().then(x => { if (x) { pullInbox(); setInterval(() => { if (!document.hidden) pullInbox() }, 8000) } }); document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkBanners(); if (S.ext) pullInbox() } }); window.READY = true;
})();
