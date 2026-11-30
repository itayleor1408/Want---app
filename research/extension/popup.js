const $ = s => document.querySelector(s), send = m => new Promise(r => chrome.runtime.sendMessage(m, x => { void chrome.runtime.lastError; r(x) }));
async function draw() {
  const { items = [] } = (await send({ op: 'list' })) || {}; $('#st').textContent = items.length ? items.length + ' waiting for Research' : 'Nothing waiting';
  $('#ls').innerHTML = items.slice(-5).reverse().map(i => `<li>${(i.title || i.url || '').replace(/</g, '&lt;')}<small>${(i.note || i.adv || '').replace(/</g, '&lt;')}</small></li>`).join('');
  $('#hint').textContent = items.length ? 'They appear in your active project the next time Research is open.' : 'On the Meta Ads Library, use the green ＋ Research button on any ad. Anywhere else: Alt+S, or right-click, Save to Research.';
}
$('#save').onclick = async () => { $('#save').textContent = 'Saving…'; await send({ op: 'saveTab' }); $('#save').textContent = 'Saved ✓'; draw(); setTimeout(() => $('#save').textContent = 'Save this page', 1400) };
$('#draw').onclick = () => { chrome.runtime.sendMessage({ op: 'captureDraw' }); window.close() };
$('#open').onclick = async () => { const o = await send({ op: 'options' }); if (o && o.appUrl) chrome.tabs.create({ url: o.appUrl }); else chrome.runtime.openOptionsPage() };
$('#opt').onclick = e => { e.preventDefault(); chrome.runtime.openOptionsPage() }; draw();
