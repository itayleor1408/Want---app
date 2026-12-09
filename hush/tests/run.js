// Hush's panel, checked against a real demo agent in English and Hebrew.
//   node hush/tests/run.js
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');

const PORT = 8799;
const BASE = `http://127.0.0.1:${PORT}`;
const AGENT = path.join(__dirname, '..', 'agent', 'agent.py');
let pass = 0; const fails = [];

const ok = (name, cond) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fails.push(name); console.log('  FAIL ' + name); } };
const post = (p, b) => fetch(BASE + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());
const get = p => fetch(BASE + p).then(r => r.json());
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const py = spawn('python3', [AGENT, '--demo', '--port', String(PORT)], { cwd: path.dirname(AGENT), stdio: 'ignore' });
  const stop = () => { try { py.kill('SIGTERM'); } catch (e) {} };
  process.on('exit', stop);
  for (let i = 0; i < 40; i++) { try { await get('/state'); break; } catch (e) { await wait(250); } }

  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  const errors = [];
  const open = async (w = 340, h = 700) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('#hv', { timeout: 5000 });
    await p.waitForTimeout(500);
    return [ctx, p];
  };
  const text = p => p.evaluate(() => document.getElementById('app').innerText);

  console.log('\nthe panel against a running agent');
  await post('/settings', { lang: 'en', theme: 'dark', mode: 'volume', duck_to: 20, enabled: true });
  await post('/demo', { playing: false, cycle: false, spotify: true });
  await wait(2000);   // let any hold from start-up run out, so "resting" really is resting
  let [ctx, p] = await open();
  let t = await text(p);
  ok('no NaN or undefined on screen', !/NaN|undefined|\[object/.test(t));
  ok('the track is shown', /Teardrop/.test(t));
  ok('resting, it says it is listening', /Listening/.test(t));
  ok('the hero is a number', /^\d+$/.test(await p.evaluate(() => document.querySelector('#hv').textContent.replace('%', '').trim())));

  console.log('\nPremiere makes a sound');
  await post('/demo', { playing: true, cycle: false });
  await p.waitForTimeout(900);
  t = await text(p);
  ok('it says what it did and who caused it', /Turned down/.test(t) && /Premiere Pro/.test(t));
  ok('Spotify is actually lower', (await get('/state')).state.level === 16);
  await post('/demo', { playing: false, cycle: false });
  await p.waitForTimeout(1800);
  ok('and it comes back on its own', (await get('/state')).state.level === 80);

  console.log('\nthe controls');
  await p.evaluate(() => { const s = document.querySelector('#slider'); s.value = 0; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(500);
  ok('the slider saves, and 0 reads as Silent', (await get('/state')).conf.duck_to === 0 && /Silent/.test(await text(p)));
  await p.evaluate(() => [...document.querySelectorAll('#mode button')].find(b => b.dataset.v === 'pause').click());
  await p.waitForTimeout(600);
  ok('Pause mode hides the volume slider, which no longer applies', await p.evaluate(() => document.querySelector('#slwrap').classList.contains('hide')));
  ok('switching to Pause moved the timings with it', (await get('/state')).conf.attack_ms === 250);
  await p.evaluate(() => [...document.querySelectorAll('#mode button')].find(b => b.dataset.v === 'volume').click());
  await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('#bnext').click());
  await p.waitForTimeout(600);
  ok('skip moves to the next track', /Everything In Its Right Place/.test(await text(p)));

  console.log('\nwhen Spotify is closed');
  await post('/demo', { spotify: false });
  await p.waitForTimeout(600);
  ok('it says so instead of showing an empty card', /isn't open on this PC/.test(await text(p)));
  ok('and the transport is greyed out, not silently dead', await p.evaluate(() => document.querySelector('#bplay').disabled));
  await post('/demo', { spotify: true });
  await p.waitForTimeout(400);

  console.log('\npicking the music app by hand');
  await p.evaluate(() => [...document.querySelectorAll('.gh')].find(h => /sound/i.test(h.textContent)).click());
  await p.waitForTimeout(600);
  ok('it lists what Windows is actually mixing', /spotify/i.test(await p.evaluate(() => document.querySelector('#musicrow').innerText)));
  await p.evaluate(() => [...document.querySelectorAll('#musicrow .pill')].find(b => b.textContent.trim().toLowerCase() === 'spotify').click());
  await p.waitForTimeout(500);
  ok('pinning it sticks', (await get('/state')).conf.music === 'spotify.exe');
  ok('and the agent really targets it', (await get('/debug')).music[0] === 'spotify.exe');
  await p.evaluate(() => [...document.querySelectorAll('#musicrow .pill')][0].click());
  await p.waitForTimeout(500);
  ok('and it can go back to finding Spotify by itself', (await get('/state')).conf.music === '');

  console.log('\nthe panel polling must never disturb the audio side');
  await post('/settings', { duck_to: 20 });
  await post('/demo', { playing: true, cycle: false });
  await p.waitForTimeout(500);
  await Promise.all(Array.from({ length: 60 }, () => get('/state')));   // what the panel does, hard
  await p.waitForTimeout(400);
  const after = await get('/state');
  ok('it still sees the apps after 60 reads', after.state.seen.length > 0);
  ok('and it is still ducking', after.state.level === 16);
  await post('/demo', { playing: false, cycle: false });
  await p.waitForTimeout(1600);

  await ctx.close();

  console.log('\nHebrew, right to left');
  await post('/settings', { lang: 'he' });
  await post('/demo', { playing: true, cycle: false, track: 0 });
  [ctx, p] = await open();
  ok('the page is right-to-left', await p.evaluate(() => document.documentElement.dir === 'rtl'));
  ok('it is in Hebrew', /הונמך|מקשיב/.test(await text(p)));
  ok('the number stays 16, not %16', await p.evaluate(() => getComputedStyle(document.querySelector('.hv')).direction === 'ltr'));
  ok('the transport keeps its order (prev, play, next)', await p.evaluate(() => {
    const x = n => document.querySelector(n).getBoundingClientRect().left;
    return x('#bprev') < x('#bplay') && x('#bplay') < x('#bnext');
  }));
  ok('nothing overflows sideways', await p.evaluate(() => document.querySelector('#scroll').scrollWidth <= document.querySelector('#scroll').clientWidth + 1));
  await ctx.close();

  console.log('\nthe smallest panel Adobe allows (260px)');
  [ctx, p] = await open(260, 400);
  ok('still no sideways overflow in Hebrew', await p.evaluate(() => document.querySelector('#scroll').scrollWidth <= document.querySelector('#scroll').clientWidth + 1));
  ok('there is more below, so the edge fades', await p.evaluate(() => document.querySelector('#fade').classList.contains('on')));
  await ctx.close();
  await post('/settings', { lang: 'en' });

  console.log('\nnobody else may touch your music');
  const evil = await fetch(BASE + '/settings', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example.com' }, body: '{"enabled":false}' });
  ok('a web page is refused', evil.status === 403);
  ok('and it changed nothing', (await get('/state')).conf.enabled === true);
  ok('the saved Spotify token is never sent to the panel', !('refresh_token' in (await get('/state')).conf));

  if (errors.length) console.log('   ' + errors.join('\n   '));
  ok('no console errors anywhere', errors.length === 0);
  await browser.close();
  stop();
  console.log('\n' + (fails.length ? `${fails.length} FAILED: ${fails.join(', ')}` : `all ${pass} checks passed`));
  process.exit(fails.length ? 1 : 0);
})();
