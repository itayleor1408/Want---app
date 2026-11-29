// Connect (connect/index.html): a real session, saved answers, adaptive flow, profile, history, lessons, pictures, backup, lock.
const { ok } = require('./lib');
const { pathToFileURL } = require('url');
const path = require('path');
const URL_ = pathToFileURL(path.join(__dirname, '../connect/index.html')).href;
const ev = (p, f, a) => p.evaluate(f, a);
const answer = async (p, n = 1) => { const c = await p.locator('.ot').count(); for (let i = 0; i < Math.min(n, c); i++) await p.locator('.ot').nth(i).click() };
const wait = p => p.waitForTimeout(420);

module.exports = async browser => {
  for (const lang of ['he', 'en']) {
    const L = s => `[${lang}] ${s}`;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL_); await p.waitForTimeout(300);
    await ev(p, l => { LANG = l; CFG.lang = l; CFG.motion = 0; applyEnv(); render() }, lang);
    ok(L('page direction follows the language'), await ev(p, l => document.documentElement.dir === (l === 'he' ? 'rtl' : 'ltr'), lang));
    ok(L('bank is loaded (questions, challenges, lesson templates)'), await ev(p, () => QS.length >= 100 && CH.length >= 18 && LS.length >= 10), 'counts');

    // ---- first question with an empty profile
    await p.click('[data-a=start]'); await wait(p);
    const q0 = await ev(p, () => { const { act } = qCtx(); return { fam: act.fam, n: document.querySelectorAll('.ot').length, text: document.querySelector('.qq').textContent, off: document.querySelector('#nx').classList.contains('off'), gm: document.querySelector('#gm').textContent } });
    ok(L('an empty profile starts with an opening games question'), q0.fam === 'gm_played');
    ok(L('4 pictures are shown by default'), q0.n === 4);
    ok(L('Next is grey and the reason is written under it'), q0.off && q0.gm.length > 3);
    await p.click('#nx'); await wait(p);
    ok(L('tapping a grey Next does not move on'), (await ev(p, () => qCtx().act.fam)) === 'gm_played');
    await answer(p, 2);
    ok(L('Next turns on after choosing'), !(await ev(p, () => document.querySelector('#nx').classList.contains('off'))));
    const chosen = await ev(p, () => qCtx().act.draft.sel.slice());
    await p.click('#nx'); await wait(p);
    const a0 = await ev(p, () => { const a = qCtx().ses.log[0], r = cur(a); return { revs: a.revs.length, sel: r.sel, status: r.status, text: a.text, opts: a.opts.length, mode: r.mode } });
    ok(L('the answer is saved with exact chosen options'), JSON.stringify(a0.sel) === JSON.stringify(chosen) && a0.status === 'answered');
    ok(L('the exact displayed question and every option are stored'), a0.text === q0.text && a0.opts === 32);

    // ---- adaptive: Minecraft was chosen (first tile), so Minecraft questions are allowed; Roblox ones too
    const f1 = await ev(p, () => { const F = factsOf(PR); return { mc: has(F, 'game:minecraft'), rb: has(F, 'game:roblox'), ids: rank(openSes()).map(c => c.fam).filter(x => /^(mc_|rb_)/.test(x)) } });
    ok(L('chosen games unlock their own questions'), f1.mc && f1.rb && f1.ids.includes('mc_do') && f1.ids.includes('rb_role'));
    // back keeps the choice; a changed answer is a new version, nothing is lost
    await p.click('[data-a=back]'); await wait(p);
    ok(L('back shows the previous answer still selected'), (await ev(p, () => qCtx().act.draft.sel.length)) === 2);
    await p.locator('.ot').first().click(); await p.click('#nx'); await wait(p);
    const rv = await ev(p, () => { const a = qCtx().ses.log[0]; return { n: a.revs.length, f: has(factsOf(PR), 'game:minecraft'), r: has(factsOf(PR), 'game:roblox') } });
    ok(L('changing an answer adds a version and the profile uses the newest'), rv.n === 2 && !rv.f && rv.r);
    ok(L('a game that is no longer chosen stops unlocking its questions'), await ev(p, () => { const ids = rank(openSes()).map(c => c.fam); return !ids.includes('mc_do') && !ids.includes('mc_rs') && ids.includes('rb_role') }));
    ok(L('after going back the flow continues from where it was'), (await ev(p, () => qCtx().ses.idx)) === 1);

    // ---- none is exclusive, skip is recorded and not repeated
    const nn = await ev(p, () => { const { ses } = qCtx(); ses.log.push(mkAct({ kind: 'q', fam: 'gm_genre', why: [] }, ses)); ses.idx = ses.log.length - 1; render(); return 1 }); await wait(p);
    await p.locator('.ot').first().click(); await p.locator('[data-a=st][data-v=none]').click();
    const ex1 = await ev(p, () => { const d = qCtx().act.draft; return d.sel.length + '|' + d.status });
    await p.locator('.ot').first().click();
    const ex2 = await ev(p, () => { const d = qCtx().act.draft; return d.sel.length + '|' + d.status });
    await p.locator('.ot').first().click();
    ok(L('"none of these" clears the picks, and picking again clears "none"'), ex1 === '0|none' && ex2 === '1|');
    await p.click('[data-a=skip]'); await wait(p);
    const sk = await ev(p, () => { const s = openSes(); const a = s.log.find(x => x.fam === 'gm_genre'); return cur(a).status });
    ok(L('skip is recorded as skipped and the question is not asked again in this session'), sk === 'skipped' && (await ev(p, () => !rank(openSes()).some(c => c.fam === 'gm_genre'))));
    await p.click('[data-a=back]'); await wait(p);
    ok(L('going back to a skipped question opens it empty'), await ev(p, () => qCtx().act.fam === 'gm_genre' && qCtx().act.draft.sel.length === 0 && !hasAns(qCtx().act)));
    await ev(p, () => { const { ses, act } = qCtx(); ses.idx = ses.log.length - 1 });

    // ---- other answer modes
    await ev(p, () => { const { ses } = qCtx(); const c = pickNext(ses); ses.log.push(mkAct(c, ses)); ses.idx = ses.log.length - 1; render() }); await wait(p);
    await p.click('[data-a=rmode][data-v=type]'); await p.fill('textarea', 'my own words'); await p.click('#nx'); await wait(p);
    const ty = await ev(p, () => { const s = openSes(), a = s.log[s.log.length - 2]; const r = cur(a); return r.text + '|' + r.mode });
    ok(L('typed answers are saved as written'), ty === 'my own words|type');
    await p.click('[data-a=rmode][data-v=board]'); await p.locator('.wc').first().click(); await p.locator('.wc').nth(1).click();
    ok(L('the sentence board builds a sentence'), (await ev(p, () => qCtx().act.draft.board.length)) === 2);
    await p.click('[data-a=rmode][data-v=demo]'); await p.fill('textarea', 'showed a door'); await p.click('#nx'); await wait(p);
    const dm = await ev(p, () => { const s = openSes(); const a = s.log.filter(x => x.kind === 'q' && cur(x) && cur(x).demo)[0]; return a ? cur(a).text : '' });
    ok(L('"show me" is recorded as a demonstration with the mentor note'), dm === 'showed a door');

    // ---- communication board: logged, never an automatic answer
    await ev(p, () => { const { ses } = qCtx(); if (!ses.log[ses.idx] || qCtx().act.kind !== 'q') { const c = pickNext(ses); ses.log.push(mkAct(c, ses)); ses.idx = ses.log.length - 1; render() } });
    await p.click('[data-a=comm]'); await p.locator('.cc').first().click(); await wait(p);
    const cm = await ev(p, () => ({ n: openSes().comm.length, ans: hasAns(qCtx().act) }));
    ok(L('a communication card is logged and is not counted as an answer'), cm.n === 1 && !cm.ans);
    await p.keyboard.press('Escape'); await wait(p);

    // ---- pause, reload, resume with the draft
    await answer(p, 1); await p.waitForTimeout(500);
    await p.click('[data-a=menu]'); await p.click('[data-a=pauseses]'); await wait(p);
    await p.reload(); await p.waitForTimeout(500);
    await ev(p, l => { LANG = l; CFG.lang = l; CFG.motion = 0; applyEnv(); render() }, lang);
    ok(L('storage works and the open session survives a reload'), await ev(p, () => STORE_OK && !!openSes() && PR.sessions.length >= 1 && openSes().log.length >= 3), 'IndexedDB');
    await p.click('[data-a=resume]'); await wait(p);
    ok(L('resuming restores the unsent choice'), (await ev(p, () => qCtx().act.draft.sel.length)) >= 1);

    // ---- finish -> summary, profile, history
    await ev(p, () => endSes()); await wait(p);
    ok(L('the summary lists what was found out'), (await p.locator('.cd b').count()) >= 2);
    await ev(p, () => go('prof')); await wait(p);
    ok(L('the profile is built from the answers'), (await p.locator('[data-a=pitem]').count()) >= 2);
    await p.locator('[data-a=pitem]').first().click(); await wait(p);
    const src = await p.locator('.sh').innerText();
    ok(L('a profile item shows its source question and date'), src.length > 40 && /\d/.test(src));
    await p.keyboard.press('Escape'); await wait(p);
    const hid = await ev(p, () => { const a = PR.sessions[0].log[0]; A.hideact({ id: a.id }); const h = PR.hidden.includes(a.id) && !has(factsOf(PR), 'game:roblox'); A.hideact({ id: a.id }); return h && has(factsOf(PR), 'game:roblox') });
    ok(L('hiding an item removes it from the profile and can be undone'), hid);
    await ev(p, () => go('hist')); await wait(p);
    await p.fill('[data-i=hq]', 'zzzz-nothing'); ok(L('history search finds nothing for nonsense'), (await p.locator('#hl [data-a=go]').count()) === 0);
    await p.fill('[data-i=hq]', ''); ok(L('history lists the sessions'), (await p.locator('#hl [data-a=go]').count()) >= 1);

    // ---- challenges: every one can be solved, check is by criteria
    const solv = await ev(p, () => { const out = []; for (const c of CH) { if (c.eng !== 'pick') continue; for (let s = 1; s <= 25; s++) { const g = c.gen(rng(s)), gs = g.groups; let f = false; const rec = (i, sel) => { if (f) return; if (i === gs.length) { if (g.check(sel).ok) f = true; return } const G = gs[i]; if (G.multi) { for (let m = 1; m < (1 << G.opts.length); m++) rec(i + 1, Object.assign({}, sel, { [G.id]: G.opts.filter((_, k) => m >> k & 1).map(o => o.id) })) } else for (const o of G.opts) rec(i + 1, Object.assign({}, sel, { [G.id]: [o.id] })) }; rec(0, {}); if (!f) out.push(c.id + '#' + s) } } return out });
    ok(L('every pick-challenge has a correct answer in every variation'), solv.length === 0, solv.join(','));
    await ev(p, () => { const s = newSession(); s.log.push(mkAct({ kind: 'ch', cid: 'D', why: [] }, s)); go('q') }); await wait(p);
    const g = await ev(p, () => { const { act } = qCtx(), x = CHBYID.D.gen(rng(act.seed)); return x.groups[0].opts.find(o => x.check({ v: [o.id] }).ok).id });
    await p.click(`[data-a=pkopt][data-id="${g}"]`); await p.click('[data-a=pkcheck]'); await wait(p);
    ok(L('a challenge is checked and recorded without a score'), await ev(p, () => { const a = qCtx().act; return a.status === 'solved' && a.att.length === 1 && a.score === undefined }));
    await ev(p, () => { const { act } = qCtx(); act.status = 'open'; act.att = []; act.cs = {}; repaintCh() });
    const wrongId = await ev(p, () => { const { act } = qCtx(), x = CHBYID.D.gen(rng(act.seed)); return x.groups[0].opts.find(o => !x.check({ v: [o.id] }).ok).id });
    await p.click(`[data-a=pkopt][data-id="${wrongId}"]`); await p.click('[data-a=pkcheck]'); await wait(p);
    ok(L('a wrong answer gets a neutral message and a hint, not "wrong"'), await ev(p, () => { const t = document.querySelector('.res').innerText; return !/wrong|שגוי|טעות/i.test(t) && !!document.querySelector('[data-a=hint]') }));
    await ev(p, () => { const s = openSes(); s.status = 'done' });

    // ---- lessons come with evidence and the time adds up
    const lp = await ev(p, () => { const F = factsOf(PR), r = rankLessons(F)[0]; const plans = [15, 30, 45].map(m => { const pl = buildPlan(r.ls, m, r.ev); return pl.stages.reduce((s, x) => s + x.min, 0) === m }); return { ev: r.ev.length, plans } });
    ok(L('the top lesson idea cites what was said'), lp.ev >= 1);
    ok(L('lesson plans add up to 15, 30 and 45 minutes'), lp.plans.every(Boolean));
    await ev(p, () => go('plan')); await wait(p);
    ok(L('planning shows suggestions with their evidence'), (await p.locator('[data-a=lpick]').count()) >= 1);

    // ---- pictures: placeholder first, then the uploaded picture
    await ev(p, () => { const s = newSession(); const c = { kind: 'q', fam: 'gm_played', why: [] }; s.log.push(mkAct(c, s)); go('q') }); await wait(p);
    ok(L('a game without a picture shows a marked placeholder, not a fake image'), (await p.locator('.ot[data-id=geometrydash] .oi.ph').count()) === 1);
    const builtInGames = p.locator('.ot[data-id=minecraft] img, .ot[data-id=roblox] img, .ot[data-id=fortnite] img');
    ok(L('the three built-in game screenshots load'), await builtInGames.count() === 3 && await builtInGames.evaluateAll(imgs => imgs.every(img => img.complete && img.naturalWidth > 0)));
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', 'base64');
    await ev(p, () => { go('imgs'); A.imgone({ id: 'minecraft' }) }); await wait(p);
    await p.setInputFiles('input[data-c=one]', { name: 'a.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(600);
    await p.fill('[data-i=ialt]', 'a test screen'); await p.fill('[data-i=ilic]', 'my own'); await wait(p);
    ok(L('an uploaded picture is stored with alt text and license'), await ev(p, () => !!AS.minecraft && AS.minecraft.data.startsWith('data:image') && AS.minecraft.alt === 'a test screen' && AS.minecraft.lic === 'my own'));
    await ev(p, () => { closeSheet(true); const s = newSession(); s.log.push(mkAct({ kind: 'q', fam: 'gm_played', why: [] }, s)); go('q') }); await wait(p);
    ok(L('the uploaded picture overrides the built-in image'), (await p.locator('.ot[data-id=minecraft] img').getAttribute('src')).startsWith('data:image/'));

    // ---- backup round trip
    const bk = await ev(p, () => { const json = exportJSON(), n = PR.sessions.length; const id = importJSON(json); return DB.mem['prof:' + id].sessions.length === n && JSON.parse(json).assets.length >= 1 });
    ok(L('a JSON backup restores sessions and pictures'), bk);
    ok(L('CSV export has a header and rows'), await ev(p, () => exportCSV().split('\n').length >= 3));

    // ---- lock code
    await ev(p, async () => { CFG.salt = 'abc'; CFG.pin = await hashPin('1234', 'abc'); UNLOCK = 0; go('home') }); await wait(p);
    await p.click('[data-a=nav][data-v=prof]'); await wait(p);
    ok(L('with a lock code the mentor area asks for it'), (await p.locator('.keys').count()) === 1);
    for (const k of '0000') await p.click(`.keys [data-v="${k}"]`); await wait(p);
    ok(L('a wrong code does not open the area'), (await ev(p, () => V.name)) === 'home');
    for (const k of '1234') await p.click(`.keys [data-v="${k}"]`); await p.waitForTimeout(600);
    ok(L('the right code opens it'), (await ev(p, () => V.name)) === 'prof');
    await ev(p, () => { CFG.pin = '' });

    // ---- nothing runs off the screen, in either language
    const over = [];
    for (const v of ['home', 'prof', 'hist', 'plan', 'set', 'imgs']) { await ev(p, v => { V = { name: v }; if (v === 'set') Object.assign(OPEN, { stu: 1, conv: 1, scr: 1, img: 1, q: 1, comm: 1, data: 1 }); render() }, v); await p.waitForTimeout(200); if (await ev(p, () => document.documentElement.scrollWidth > innerWidth + 1)) over.push(v) }
    await ev(p, () => { const s = openSes() || newSession(); const c = pickNext(s); if (c) s.log.push(mkAct(c, s)); s.idx = s.log.length - 1; V = { name: 'q' }; render() });
    for (const m of ['img', 'type', 'board', 'demo']) { await p.click(`[data-a=rmode][data-v=${m}]`).catch(() => { }); await p.waitForTimeout(150); if (await ev(p, () => document.documentElement.scrollWidth > innerWidth + 1)) over.push('q-' + m) }
    ok(L('no screen scrolls sideways'), over.length === 0, over.join(','));
    ok(L('no script errors'), errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
};
