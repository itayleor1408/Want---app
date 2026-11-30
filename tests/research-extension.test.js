// Research Chrome extension (research/extension): the Save button on the Meta Ads Library, the notes card, the inbox, and the hand-over to the app.
const { ok, chromium } = require('./lib');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const EXT = path.join(__dirname, '../research/extension'), APP = path.join(__dirname, '../research');
const IMG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const PAGE = `<!doctype html><meta charset=utf-8><body style="margin:0;font:16px sans-serif">
${[['111111111111111', 'FitCo', 'Three moves only. Start free for 30 days and see the difference.'], ['222222222222222', 'LiftLab', 'Split screen before and after, shop now with 20% off today.']].map(([id, name, copy]) => `<div style="height:320px;margin:20px;border:1px solid #ccc;padding:12px;position:relative"><div><span>Active</span></div><a href="https://www.facebook.com/${name.toLowerCase()}">${name}</a><div>Started running on 3 Jun 2026</div><div><span>Library ID: ${id}</span></div><div>${copy}</div><img src="${IMG}" style="width:200px;height:120px;background:#c33" alt=""></div>`).join('')}</body>`;

module.exports = async () => {
  const srv = http.createServer((q, r) => { const f = path.join(APP, q.url.split('?')[0].replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end() } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(d) }) }).listen(0);
  const port = srv.address().port, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rx-'));
  let ctx;
  try {
    ctx = await chromium.launchPersistentContext(dir, { headless: false, args: ['--headless=new', '--disable-extensions-except=' + EXT, '--load-extension=' + EXT, '--no-sandbox'], viewport: { width: 1100, height: 900 } });
    let sw = ctx.serviceWorkers()[0]; if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 15000 });
    ok('extension loads and its service worker starts', !!sw);
    const id = sw.url().split('/')[2]; ok('the extension ID matches the one the app expects', id === 'jjpejkbjgegicnkfdjfmdmanoninfbkp', id);
    const inbox = () => sw.evaluate(() => chrome.storage.local.get({ inbox: [] }).then(x => x.inbox));

    await ctx.route('https://www.facebook.com/ads/library/**', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
    const fb = await ctx.newPage(); const errs = []; fb.on('pageerror', e => errs.push(e.message));
    await fb.goto('https://www.facebook.com/ads/library/?q=fitness'); await fb.waitForTimeout(1200);
    const btns = fb.locator('.b'); ok('every ad gets a Save button', (await btns.count()) === 2, String(await btns.count()));
    await btns.first().click(); await fb.waitForSelector('text=✓ Saved', { timeout: 8000 }).catch(() => { });
    ok('one click saves the ad and shows it saved', (await fb.locator('text=✓ Saved').count()) === 1);
    let box = await inbox(); const a = box[0] || {};
    ok('the saved ad has its Library ID, link, advertiser and ad copy', box.length === 1 && a.adId === '111111111111111' && a.url === 'https://www.facebook.com/ads/library/?id=111111111111111' && a.adv === 'FitCo' && /Three moves only/.test(a.text || ''), JSON.stringify({ ...a, shot: (a.shot || '').slice(0, 20) }));
    ok("the ad's own picture is stored with it", /^data:image\/(jpeg|png)/.test(a.shot || '') && (a.shot || '').length > 100, (a.shot || '').slice(0, 30));
    // the notes card
    await fb.locator('textarea').fill('Big caption in the first second; offer after 3s'); await fb.locator('.st button[data-r="4"]').click(); await fb.locator('.chip[data-t="hook"]').click(); await fb.waitForTimeout(700);
    box = await inbox();
    ok('the notes card saves a note, a rating and tags as you go', box[0].note === 'Big caption in the first second; offer after 3s' && box[0].rating === 4 && box[0].tags.join() === 'hook', JSON.stringify([box[0].note, box[0].rating, box[0].tags]));
    await btns.first().click(); await fb.waitForTimeout(500); box = await inbox();
    ok('clicking Save again does not duplicate the ad', box.length === 1);
    await btns.nth(1).click(); await fb.waitForSelector('text=✓ Saved >> nth=1', { timeout: 8000 }).catch(() => { }); await fb.waitForTimeout(500); box = await inbox();
    ok('a second ad goes in as its own entry', box.length === 2 && box[1].adId === '222222222222222');
    ok('the badge shows how many are waiting', await sw.evaluate(() => chrome.action.getBadgeText({})) === '2');
    // whole page save (Alt+S, right-click, toolbar button all use this)
    const pg = await sw.evaluate(async () => { const [t] = await chrome.tabs.query({ url: 'https://www.facebook.com/*' }); const r = await saveTab(t, { url: 'https://www.facebook.com/ads/library/?id=333333333333333', text: 'selected line' }); return { dup: r.dup, adId: r.item.adId, text: r.item.text } });
    ok('saving a page by link (shortcut, menu, toolbar) records its ad ID and selected text', pg.adId === '333333333333333' && pg.text === 'selected line' && !pg.dup, JSON.stringify(pg));
    ok('no page errors in the Ads Library page', errs.length === 0, errs.join('|'));

    // hand-over to the app
    const app = await ctx.newPage(); const aerr = []; app.on('pageerror', e => aerr.push(e.message)); await app.goto(`http://localhost:${port}/index.html`); await app.waitForFunction(() => window.READY);
    await app.waitForFunction(() => S.items.length >= 3, null, { timeout: 15000 }).catch(() => { });
    const got = await app.evaluate(() => ({ ext: !!S.ext, n: S.items.length, ad: S.items.find(i => i.adId === '111111111111111'), proj: S.projects.length }));
    ok('the app finds the extension and pulls the saved ads into the active project', got.ext && got.n === 3 && got.proj === 1, JSON.stringify({ ext: got.ext, n: got.n }));
    ok('imported ads keep note, rating, tags, ad ID, link, category and the screenshot', got.ad && got.ad.type === 'ad' && /Big caption/.test(got.ad.text) && got.ad.rating === 4 && got.ad.tags.includes('hook') && got.ad.tags.includes('meta-ads') && got.ad.media.length === 1 && got.ad.adv === 'FitCo', JSON.stringify(got.ad));
    ok('the inbox is emptied only after the ads are saved in the app', (await inbox()).length === 0);
    const again = await app.evaluate(async () => { const n = S.items.length; await importInbox(); return S.items.length === n });
    ok('pulling again does not duplicate anything', again);
    // merge: save the same ad again with a new note; it merges into the existing finding
    await sw.evaluate(async () => { await save({ adId: '111111111111111', url: 'https://www.facebook.com/ads/library/?id=111111111111111', title: 'x', note: 'Second thought: the CTA is weak', rating: 5, tags: ['cta'], shot: '' }) });
    await app.evaluate(() => importInbox()); const m = await app.evaluate(() => { const i = S.items.filter(i => i.adId === '111111111111111'); return { n: i.length, text: i[0].text, rating: i[0].rating, tags: i[0].tags } });
    ok('saving an ad again later merges the new note into the same finding', m.n === 1 && /Second thought/.test(m.text) && /Big caption/.test(m.text) && m.rating === 5 && m.tags.includes('cta') && m.tags.includes('hook'), JSON.stringify(m));
    // the app says so
    await app.evaluate(() => go('conn')); await app.waitForTimeout(300);
    const cn = await app.evaluate(() => ({ txt: document.querySelector('#app').innerText, dl: !!document.querySelector('[data-a=extdl]') }));
    ok('Connections shows the extension as connected', /Chrome extension/.test(cn.txt) && /Connected/.test(cn.txt) && !cn.dl);
    ok('no page errors in the app', aerr.length === 0, aerr.join('|'));
  } finally { if (ctx) await ctx.close(); srv.close() }
};
