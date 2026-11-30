const $ = s => document.querySelector(s);
chrome.storage.local.get({ tags: 'hook, cta, offer, ugc, strong open', appUrl: '' }, o => { $('#u').value = o.appUrl; $('#t').value = o.tags });
$('#s').onclick = () => chrome.storage.local.set({ appUrl: $('#u').value.trim(), tags: $('#t').value }, () => { $('#m').textContent = 'Saved'; setTimeout(() => $('#m').textContent = '', 1500) });
