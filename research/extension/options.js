const $ = s => document.querySelector(s);
const ALL = { tools: ['pen', 'highlighter', 'arrow', 'box', 'text'], card: ['rate', 'tags', 'moment', 'draw'] }, NAME = { pen: 'Pen', highlighter: 'Highlighter', arrow: 'Arrow', box: 'Box', text: 'Text', rate: 'Rate', tags: 'Tags', moment: 'Video moment', draw: 'Draw' };
const D = { tools: ['pen', 'highlighter', 'arrow', 'box'], colors: ['#ff3b30', '#ffcc00', '#13a068', '#ffffff'], size: 4, card: ['rate', 'tags', 'moment', 'draw'] };
chrome.storage.local.get({ prefs: {}, tags: 'hook, cta, offer, ugc, strong open', appUrl: '' }, o => {
  const p = Object.assign({}, D, o.prefs); $('#u').value = o.appUrl; $('#t').value = o.tags; $('#sz').value = p.size;
  for (const g of ['tools', 'card']) $('#' + g).innerHTML = ALL[g].map(k => `<label><input type="checkbox" data-g="${g}" value="${k}" ${p[g].includes(k) ? 'checked' : ''}>${NAME[k]}</label>`).join('');
  $('#cols').innerHTML = p.colors.map(c => `<input type="color" value="${c}" aria-label="Colour">`).join('');
});
$('#s').onclick = () => {
  const pick = g => [...document.querySelectorAll(`[data-g=${g}]:checked`)].map(x => x.value);
  const prefs = { tools: pick('tools').length ? pick('tools') : D.tools, card: pick('card'), colors: [...document.querySelectorAll('#cols input')].map(x => x.value), size: +$('#sz').value };
  chrome.storage.local.set({ prefs, appUrl: $('#u').value.trim(), tags: $('#t').value }, () => { $('#m').textContent = 'Saved'; setTimeout(() => $('#m').textContent = '', 1500) });
};
